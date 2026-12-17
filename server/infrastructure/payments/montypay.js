import {createHash,timingSafeEqual} from 'node:crypto';
import {fail} from '../../domain/commerce.js';
import {cents} from '../../domain/payments.js';

// MontyPay Checkout protocol; do not reuse these hashes for another provider.
export function checkoutHash(parts,password,digest='md5',ascii=false) {
  if(!['md5','sha256'].includes(digest)||!password)throw new Error('Invalid gateway signing configuration');
  const raw=[...parts,password].join('');
  const upper=ascii?raw.replace(/[a-z]/g,c=>c.toUpperCase()):raw.toUpperCase();
  return createHash('sha1').update(createHash(digest).update(upper).digest('hex')).digest('hex');
}
export function parseUsd(value) {
  if(typeof value!=='string'||!/^\d{1,10}\.\d{2}$/.test(value))fail('Invalid gateway USD amount');
  const [whole,fraction]=value.split('.');return cents(Number(whole)*100+Number(fraction),{zero:false});
}
export function parseCallback(body) {
  if(typeof body!=='string')fail('Invalid callback body');
  const fields=Object.create(null);
  for(const [key,value] of new URLSearchParams(body)) {if(Object.hasOwn(fields,key))fail('Duplicate callback parameter');fields[key]=value;}
  return fields;
}
export function verifyCallback(fields,password,digest='md5') {
  const keys=['id','order_number','order_amount','order_currency','order_description'];
  if(keys.some(k=>typeof fields[k]!=='string'||!fields[k]||fields[k].length>1024)||!/^([a-f0-9]{40})$/i.test(fields.hash||''))fail('Invalid callback signature',401);
  const expected=checkoutHash(keys.map(k=>fields[k]),password,digest,true);
  if(!timingSafeEqual(Buffer.from(expected,'hex'),Buffer.from(fields.hash,'hex')))fail('Invalid callback signature',401);
  // The documented hash does NOT authenticate status fields. Never settle on them alone.
  return {orderId:fields.order_number,providerId:fields.id,amountCents:parseUsd(fields.order_amount),currency:fields.order_currency,description:fields.order_description};
}
export function httpsOrigin(value) {
  let u;try{u=new URL(value);}catch{throw new Error('Invalid gateway URL');}
  if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw new Error('Gateway must be an HTTPS origin');
  return u.origin;
}
export function trustedRedirect(value,origin) {
  let u;try{u=new URL(value);}catch{fail('Invalid gateway redirect',502);}
  if(u.origin!==origin||u.protocol!=='https:'||u.username||u.password)fail('Untrusted gateway redirect',502);
  return u.href;
}
export function montyProvider({checkoutOrigin,redirectOrigin,merchantKey,password,digest='md5',appOrigin,fetcher=fetch}) {
  const endpoint=httpsOrigin(checkoutOrigin),redirect=httpsOrigin(redirectOrigin),app=httpsOrigin(appOrigin);
  if(!merchantKey||!password||!['md5','sha256'].includes(digest))throw new Error('Incomplete MontyPay configuration');
  const post=async(path,data)=>{
    let response;try{response=await fetcher(endpoint+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,merchant_key:merchantKey}),redirect:'error',signal:AbortSignal.timeout(12000)});}catch{fail('Gateway connection uncertain; contact support before retrying',502);}
    if(!response.ok)fail('Gateway request not confirmed; contact support',502);
    try{return await response.json();}catch{fail('Invalid gateway response',502);}
  };
  return {
    name:'montypay',
    async create(payment,kind) {
      const order={number:payment.id,amount:(payment.data.amountCents/100).toFixed(2),currency:'USD',description:payment.data.gateway.description};
      const back=app+'/account/'+(kind==='bookings'?'bookings':'orders');
      const result=await post('/api/v1/session',{operation:'purchase',order,success_url:back,cancel_url:back,hash:checkoutHash(Object.values(order),password,digest)});
      if(result?.redirect_method!=='GET')fail('Unsupported gateway redirect method',502);
      return {redirectUrl:trustedRedirect(result.redirect_url,redirect)};
    },
    parseEvent(body){return verifyCallback(parseCallback(body),password,digest);},
    async status(event) {
      // Query by OUR unique order ID and cross-check the payment ID signed in the callback.
      const result=await post('/api/v1/payment/status',{order_id:event.orderId,hash:checkoutHash([event.orderId],password,digest)});
      if(!result||result.payment_id!==event.providerId)fail('Gateway status does not match payment',409);
      if(result.status==='settled')return 'settled';
      if(result.status==='decline')return 'decline';
      if(result.status==='refund')return 'refunded';
      if(['prepare','pending','3ds','redirect'].includes(result.status))return 'pending';
      return 'review';
    },
    async refund(paymentId,amountCents) {
      const amount=(cents(amountCents,{zero:false})/100).toFixed(2);
      const result=await post('/api/v1/payment/refund',{payment_id:paymentId,amount,hash:checkoutHash([paymentId,amount],password,digest)});
      if(result?.result!=='accepted')fail('Refund was not confirmed; reconcile with provider before retrying',502);
      return {accepted:true};
    }
  };
}
