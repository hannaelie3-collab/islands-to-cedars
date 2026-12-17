import {montyProvider} from './montypay.js';

// Both modes are explicitly non-production until merchant acceptance is complete.
export function gatewayProvider(env=process.env,{development=false}={}) {
  const mode=env.PAYMENT_GATEWAY||'disabled';
  if(mode==='disabled')return null;
  if(!development||env.NODE_ENV==='production'||env.PAYMENT_TEST_DATABASE_ACK!=='yes')throw new Error('Payment testing requires dev mode and a dedicated test database');
  if(mode==='mock')return {name:'mock',async create(){return {redirectUrl:null};}};
  if(mode==='montypay-sandbox')return montyProvider({checkoutOrigin:env.MONTYPAY_CHECKOUT_ORIGIN,redirectOrigin:env.MONTYPAY_REDIRECT_ORIGIN,merchantKey:env.MONTYPAY_MERCHANT_KEY,password:env.MONTYPAY_PASSWORD,digest:env.MONTYPAY_DIGEST||'md5',appOrigin:env.APP_URL});
  throw new Error('Unknown or unapproved payment gateway mode');
}
