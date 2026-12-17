import {MikroORM} from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import {User} from '../server/domain/identity/entities/user.js';
import {CommerceRecord} from '../server/domain/commerce.js';
import {depositFor,billingPlan,priceOrder,percent} from '../server/domain/payments.js';
import {financialLock,getSettings} from '../server/application/payments/service.js';
const args=process.argv.slice(2);
if(!args.includes('--demo')||process.env.NODE_ENV==='production'||!args.includes('--email')||!args[args.indexOf('--email')+1])throw new Error('Development only: node --env-file=.env scripts/seed-payments.js --demo --email your-test-account@example.com [--configure-demo]');
const email=args[args.indexOf('--email')+1].toLowerCase();
const orm=await MikroORM.init(config);
try{await orm.em.fork().transactional(async em=>{
 await financialLock(em);const user=await em.findOne(User,{email});if(!user)throw new Error('Sign in with the test account first');
 const existing=await em.find(CommerceRecord,{owner:user.id,kind:'bookings'});if(existing.some(r=>r.data.demoKey==='v080-deposit')){console.log('Demo records already exist for this account');return;}
 let settings=await getSettings(em);if(!settings){if(!args.includes('--configure-demo'))throw new Error('Configure real development settings in CMS, or explicitly use --configure-demo for placeholder settings');settings={deliveryCents:500,vatBps:1100,vatOnDelivery:true,whishNumber:'00000000'};em.persist(new CommerceRecord(user.id,'payment-settings',{...settings,demo:true}));console.log('DEMO only: fake Whish number, illustrative VAT and fee; replace before any real use.');}
 const date=offset=>new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
 const contact={name:'DEMO '+user.name,phone:'00000000',address:'DEMO address (not a delivery location)',payment:'Whish'};
 const item=offset=>({service:'cleaning',date:date(offset),time:'10:00',address:contact.address,guests:0,hours:0,cleaningHours:2,notes:'DEMO only',dishes:[]});
 function booking(key,items,subtotal,_vat,allocations,status,completedItems=[]){const vat=percent(subtotal,settings.vatBps),amount=subtotal+vat;if(allocations)allocations=[Math.floor(amount/2),amount-Math.floor(amount/2)];const quote={amountCents:amount,depositCents:depositFor(amount),subtotalCents:amount-vat,vatCents:vat,vatBps:settings.vatBps,currency:'USD',notes:'DEMO agreement; no real payment',status:'Accepted',periods:billingPlan(items,amount,allocations)};const data={demoKey:key,contact,items,name:contact.name,date:items[0].date,status,quote,completedItems,invoice:{items,price:quote,contact,issuedAt:new Date().toISOString()}};const r=new CommerceRecord(user.id,'bookings',data);em.persist(r);return r;}
 const pending=booking('v080-deposit',[item(7)],10000,0,null,'Awaiting deposit');
 const proof=new CommerceRecord(user.id,'payment-evidence',{demoKey:'v080-evidence',mime:'image/png',base64:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+XJH0AAAAASUVORK5CYII='});em.persist(proof);
 function payment(r,amount,status,ref,evidenceId=null){em.persist(new CommerceRecord(user.id,'payment',{demoKey:'v080-payment',recordId:r.id,recordKind:r.kind,amountCents:amount,currency:'USD',method:'Whish',reference:'DEMO-'+r.id+'-'+ref,evidenceId,status,submittedBy:user.id,...(status==='Verified'?{decidedBy:user.id,decidedAt:new Date().toISOString(),note:'DEMO simulated verification; no funds transferred'}:{})}));}
 payment(pending,pending.data.quote.depositCents,'Pending','DEPOSIT',proof.id);
 const recurring=booking('v080-recurring',[item(-22),item(-20),item(2),item(4)],40000,0,[20000,20000],'In progress',[0,1]);payment(recurring,recurring.data.quote.depositCents,'Verified','DEPOSIT');
 const cancelled=booking('v080-refund',[item(8)],20000,0,null,'Cancelled');payment(cancelled,cancelled.data.quote.depositCents,'Verified','DEPOSIT');
 const lines=[{id:'demo-made-to-order',name:'DEMO prepared product',price:25,quantity:2,stockReserved:false}];const pricing=priceOrder(lines,settings);const orderContact={...contact,payment:'Cash'};const order=new CommerceRecord(user.id,'orders',{demoKey:'v080-cash',contact:orderContact,address:contact.address,name:contact.name,items:lines,pricing,total:pricing.totalCents/100,status:'Delivered',invoice:{items:lines,price:pricing,contact:orderContact,issuedAt:new Date().toISOString()}});em.persist(order);
 console.log('Created demo pending deposit, recurring balance, refund owed and cash delivery. All are fictitious.');
 });}finally{await orm.close(true);}
