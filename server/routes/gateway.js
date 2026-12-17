import {CommerceRecord,fail} from '../domain/commerce.js';
import {depositFor} from '../domain/payments.js';
import {gatewayAmount,gatewayTransition,gatewayMatches,gatewayRefundAmount} from '../domain/gateway.js';
import {financialLock,getRecord,relatedPayments,summary,notify,admin,paymentView} from '../application/payments/service.js';
import {gatewayProvider} from '../infrastructure/payments/providers.js';

export default async function gatewayRoutes(app,{development=false,provider=gatewayProvider(process.env,{development})}={}) {
  const base='/api/v1/commerce/';
  const guard=async(req,reply)=>{await app.authenticate(req);reply.header('Cache-Control','no-store');if(req.method!=='GET'&&req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)fail('Invalid origin',403);};
  const adminGuard=async(req,reply)=>{await guard(req,reply);admin(req);if(!req.identity.permissions.includes('payment.manage'))fail('Permission required',403);};
  const tx=fn=>app.orm.em.transactional(async em=>{await financialLock(em);return fn(em);},{clear:true});
  const config=em=>em.findOne(CommerceRecord,{kind:'gateway-settings'});
  const getPayment=async(em,id)=>{const p=await em.findOne(CommerceRecord,{id,kind:'payment'});if(!p?.data.gateway)fail('Gateway payment not found',404);return p;};
  const ownerAccess=(req,r)=>{if(r.owner!==req.identity.id||!req.identity.permissions.includes(r.kind==='orders'?'order.own.manage':'booking.own.manage'))fail('Not found',404);};
  const active=async em=>!!provider&&(await config(em))?.data?.enabled===true;
  const info=async em=>({configured:!!provider,enabled:await active(em),provider:provider?.name||null,testOnly:true});
  app.get(base+'gateway',{preHandler:guard},()=>info(app.orm.em));
  app.put(base+'gateway',{preHandler:adminGuard},async req=>tx(async em=>{if(typeof req.body?.enabled!=='boolean')fail('Choose enabled or disabled');if(req.body.enabled&&!provider)fail('Configure a gateway on the server first',409);const data={enabled:req.body.enabled,changedBy:req.identity.id,changedAt:new Date().toISOString()};const old=await config(em);if(old)old.data=data;else em.persist(new CommerceRecord(req.identity.id,'gateway-settings',data));return {...data,configured:!!provider,provider:provider?.name||null,testOnly:true};}));
  const result=p=>({id:p.id,status:p.data.status,provider:p.data.gateway.provider,state:p.data.gateway.state,redirectUrl:p.data.status==='Pending'?p.data.gateway.redirectUrl||null:null,amountCents:p.data.amountCents});
  app.post(base+'finance/:id/gateway',{preHandler:guard,config:{rateLimit:{max:10,timeWindow:'1 minute'}}},async req=>{
    const created=await tx(async em=>{const r=await getRecord(em,req.params.id);ownerAccess(req,r);if(!await active(em))fail('Online payments unavailable',409);const rows=await relatedPayments(em,r);const pending=rows.find(p=>p.data.status==='Pending'&&p.data.gateway);if(pending){if(pending.data.gateway.provider!==provider.name)fail('Previous provider payment requires reconciliation',409);return {payment:pending,kind:r.kind,reused:true};}const amount=gatewayAmount(r,summary(r,rows),req.body?.choice);const p=new CommerceRecord(r.owner,'payment',{recordId:r.id,recordKind:r.kind,amountCents:amount,currency:'USD',method:provider.name==='mock'?'Mock online (TEST)':'MontyPay (TEST)',status:'Pending',submittedBy:r.owner,gateway:{provider:provider.name,state:'creating',description:'Islands to Cedars payment',testOnly:true}});em.persist(p);return {payment:p,kind:r.kind,reused:false};});
    if(created.reused)return result(created.payment);
    // Never hold a DB lock over an external request. The durable pending row prevents duplicates.
    let session;
    try{session=await provider.create(created.payment,created.kind);}catch(error){await tx(async em=>{const p=await getPayment(em,created.payment.id);if(p.data.status==='Pending')p.data={...p.data,gateway:{...p.data.gateway,state:'review'}};});throw error;}
    return tx(async em=>{const p=await getPayment(em,created.payment.id);if(p.data.status==='Pending'&&p.data.gateway.state==='creating')p.data={...p.data,gateway:{...p.data.gateway,state:'ready',redirectUrl:session.redirectUrl}};return result(p);});
  });
  app.get(base+'gateway/:id',{preHandler:guard},async req=>{const em=app.orm.em,p=await getPayment(em,req.params.id),r=await getRecord(em,p.data.recordId);ownerAccess(req,r);return result(p);});
  async function apply(em,p,outcome,providerId){
    const r=await getRecord(em,p.data.recordId),g=p.data.gateway;
    if(g.providerId&&g.providerId!==providerId)fail('Gateway identifier changed; reconciliation required',409);
    const all=await em.find(CommerceRecord,{kind:'payment'});
    if(all.some(q=>q.id!==p.id&&q.data.gateway?.provider===g.provider&&q.data.gateway.providerId===providerId))fail('Provider payment already linked',409);
    const patch={...g,providerId};
    if(g.state==='refunded')return paymentView(p);
    if(outcome==='refunded'){
      const rows=await relatedPayments(em,r),s=summary(r,rows);
      if(rows.some(x=>x.data.originalPaymentId===p.id&&x.data.status==='Refunded'&&x.data.amountCents===p.data.amountCents))return paymentView(p);
      if(p.data.status==='Verified'&&r.kind==='bookings'&&r.data.status==='Cancelled'&&g.refundRequest&&s&&!s.pendingCents&&s.refundDueCents>=p.data.amountCents&&!rows.some(x=>x.data.originalPaymentId===p.id&&x.data.status==='Refunded')){
        em.persist(new CommerceRecord(r.owner,'payment',{recordId:r.id,recordKind:r.kind,originalPaymentId:p.id,currency:'USD',amountCents:p.data.amountCents,method:'MontyPay (TEST)',testOnly:true,status:'Refunded',reference:`montypay-refund:${providerId}`,note:g.refundRequest.note,decidedBy:g.refundRequest.actor,decidedAt:new Date().toISOString()}));
        p.data={...p.data,gateway:{...patch,state:'refunded',refundRequest:{...g.refundRequest,status:'confirmed'}}};notify(em,r.owner,'TEST provider refund confirmed; receipt available',r.id);return paymentView(p);
      }
      outcome='review';
    }
    const action=gatewayTransition(p.data.status,outcome);
    // A provider dispute, refund, or reversal is never converted into a new receipt.
    if(outcome==='review'||action==='conflict'){
      if(g.state!=='review')notify(em,r.owner,'Online payment requires support reconciliation',r.id);
      p.data={...p.data,gateway:{...patch,state:'review'}};return paymentView(p);
    }
    if(action==='unchanged'){if(p.data.status==='Pending'&&!g.providerId)p.data={...p.data,gateway:patch};if(outcome==='decline'&&p.data.status==='Verified'){p.data={...p.data,gateway:{...patch,state:'review'}};notify(em,r.owner,'Online payment requires support reconciliation',r.id);}return paymentView(p);}
    if(action==='verify'){
      const s=summary(r,await relatedPayments(em,r));
      if(!s||r.data.status==='Cancelled'||p.data.amountCents>s.outstandingCents){p.data={...p.data,gateway:{...patch,state:'review'}};notify(em,r.owner,'Online payment requires support reconciliation',r.id);return paymentView(p);}
      p.data={...p.data,status:'Verified',reference:`${g.provider}:${providerId}`,decidedAt:new Date().toISOString(),decidedBy:`gateway:${g.provider}`,gateway:{...patch,state:'settled',redirectUrl:null}};
      if(r.kind==='bookings'&&r.data.status==='Awaiting deposit'&&s.netCents+p.data.amountCents>=depositFor(s.totalCents))r.data={...r.data,status:'Confirmed'};
      notify(em,r.owner,'TEST online payment verified; receipt available',r.id);
    }else{p.data={...p.data,status:'Rejected',decidedAt:new Date().toISOString(),decidedBy:`gateway:${g.provider}`,gateway:{...patch,state:'decline',redirectUrl:null}};notify(em,r.owner,'Online payment declined',r.id);}
    return paymentView(p);
  }
  app.post(base+'gateway/:id/mock-result',{preHandler:guard},async req=>tx(async em=>{if(provider?.name!=='mock')fail('Not found',404);const p=await getPayment(em,req.params.id),r=await getRecord(em,p.data.recordId);ownerAccess(req,r);if(p.data.gateway.provider!=='mock'||!['settled','decline'].includes(req.body?.outcome))fail('Invalid mock result');if(p.data.status==='Pending'&&p.data.gateway.state!=='ready')fail('Mock session not ready',409);return apply(em,p,req.body.outcome,`mock-${p.id}`);}));
  // Scoped form parser: no dependency or parser changes for the rest of the API.
  await app.register(async scope=>{
    scope.addContentTypeParser('application/x-www-form-urlencoded',{parseAs:'string',bodyLimit:32768},(_req,body,done)=>done(null,body));
    scope.post('/api/v1/payment-webhooks/montypay',{bodyLimit:32768,config:{rateLimit:{max:120,timeWindow:'1 minute'}}},async(req,reply)=>{
      if(provider?.name!=='montypay')fail('Not found',404);
      const event=provider.parseEvent(req.body);
      const p=await getPayment(app.orm.em,event.orderId);if(p.data.gateway.provider!==provider.name)fail('Wrong provider',409);gatewayMatches(p,event);
      const outcome=await provider.status(event);
      await tx(async em=>{const fresh=await getPayment(em,event.orderId);gatewayMatches(fresh,event);return apply(em,fresh,outcome,event.providerId);});
      return reply.code(200).send({received:true});
    });
  });
  app.post(base+'gateway/:id/mock-refund',{preHandler:adminGuard},async req=>tx(async em=>{
    if(provider?.name!=='mock')fail('Not found',404);const p=await getPayment(em,req.params.id),r=await getRecord(em,p.data.recordId);if(p.data.gateway.provider!=='mock'||r.kind!=='bookings'||r.data.status!=='Cancelled')fail('Refund unavailable',409);
    const rows=await relatedPayments(em,r),s=summary(r,rows);const amount=gatewayRefundAmount(p,rows,req.body?.amountCents);if(!s||s.pendingCents||amount>s.refundDueCents)fail('Refund exceeds balance',409);
    const note=typeof req.body?.note==='string'?req.body.note.trim().slice(0,500):'';if(!note)fail('Refund reason required');
    // One full remaining refund per original payment in test mode; prevents duplicate partial requests.
    const refunded=rows.filter(x=>x.data.originalPaymentId===p.id&&x.data.status==='Refunded').reduce((n,x)=>n+x.data.amountCents,0);if(amount!==p.data.amountCents-refunded)fail('Mock refunds must refund the remaining original payment in full',409);
    const row=new CommerceRecord(r.owner,'payment',{recordId:r.id,recordKind:r.kind,originalPaymentId:p.id,currency:'USD',amountCents:amount,method:'Mock online (TEST)',testOnly:true,status:'Refunded',reference:`mock-refund:${p.id}`,note,decidedBy:req.identity.id,decidedAt:new Date().toISOString()});em.persist(row);notify(em,r.owner,'TEST online refund recorded',r.id);return paymentView(row);
  }));
  // Full sandbox refunds only. Accepted does not mean money was returned; reconcile via the status API.
  app.post(base+'gateway/:id/refund',{preHandler:adminGuard,config:{rateLimit:{max:5,timeWindow:'1 minute'}}},async req=>{
    if(provider?.name!=='montypay')fail('Not found',404);
    const request=await tx(async em=>{
      const p=await getPayment(em,req.params.id),r=await getRecord(em,p.data.recordId),g=p.data.gateway;
      if(g.provider!=='montypay'||!g.providerId||g.state!=='settled'||g.refundRequest||p.data.status!=='Verified'||r.kind!=='bookings'||r.data.status!=='Cancelled')fail('Provider refund unavailable or already requested',409);
      const rows=await relatedPayments(em,r),s=summary(r,rows),amount=gatewayRefundAmount(p,rows,p.data.amountCents);
      if(!s||s.pendingCents||amount>s.refundDueCents)fail('Refund exceeds balance',409);
      const note=typeof req.body?.note==='string'?req.body.note.trim().slice(0,500):'';if(!note)fail('Refund reason required');
      p.data={...p.data,gateway:{...g,state:'refund-requested',refundRequest:{actor:req.identity.id,note,requestedAt:new Date().toISOString(),status:'requested'}}};
      return {id:p.id,providerId:g.providerId,amount};
    });
    // Only send once. Any timeout stays reserved for reconciliation, never an automatic retry.
    try{
      const state=await provider.status({orderId:request.id,providerId:request.providerId});
      if(state==='refunded')return tx(async em=>apply(em,await getPayment(em,request.id),state,request.providerId));
      if(state!=='settled')fail('Payment requires provider reconciliation',409);
      await provider.refund(request.providerId,request.amount);
    }catch(error){await tx(async em=>{const p=await getPayment(em,request.id),g=p.data.gateway;if(g.state!=='refunded')p.data={...p.data,gateway:{...g,state:'review',refundRequest:{...g.refundRequest,status:'uncertain'}}};});throw error;}
    return tx(async em=>{const p=await getPayment(em,request.id),g=p.data.gateway;if(g.state==='refund-requested')p.data={...p.data,gateway:{...g,refundRequest:{...g.refundRequest,status:'accepted'}}};return paymentView(p);});
  });
  app.post(base+'gateway/:id/reconcile',{preHandler:adminGuard,config:{rateLimit:{max:10,timeWindow:'1 minute'}}},async req=>{
    if(provider?.name!=='montypay')fail('Not found',404);
    const p=await getPayment(app.orm.em,req.params.id),g=p.data.gateway;if(g.provider!=='montypay'||!g.providerId)fail('No authenticated provider identifier; review the merchant dashboard',409);
    const outcome=await provider.status({orderId:p.id,providerId:g.providerId});
    return tx(async em=>apply(em,await getPayment(em,p.id),outcome,g.providerId));
  });
}
