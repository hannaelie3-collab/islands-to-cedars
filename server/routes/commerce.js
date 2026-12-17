import gateway from './gateway.js';
import accounting from './accounting.js';
import payments from './payments.js';
import {financialLock,pricing} from '../application/payments/service.js';
import workforce from './workforce.js';
import {checkoutRevision,quoteRevision} from '../domain/payments.js';
import {LockMode} from '@mikro-orm/core';
import {CommerceRecord,normalizeCart,contactOf,orderItems,bookingItem,fail} from '../domain/commerce.js';
import {CatalogItem} from '../domain/catalog/item.js';
import {User} from '../domain/identity/entities/user.js';
const empty=()=>({cart:[],saved:{shopping:[],reservation:[]}});
const view=r=>({...r.data,id:r.id,owner:r.owner,createdAt:r.createdAt,...(r.kind==='bookings'&&r.data.quote?{quoteRevision:quoteRevision(r.data.quote)}:{})});
export default async function commerceRoutes(app,options={}){
 const base='/api/v1/commerce';
 await workforce(app);
 await payments(app);
 await accounting(app);
 await gateway(app,options);
 const guard=permission=>async(req,reply)=>{await app.requirePermission(permission)(req,reply);reply.header('Cache-Control','no-store');if(req.method!=='GET'&&req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)fail('Invalid origin',403);};
 const tx=(req,fn)=>app.orm.em.transactional(async em=>{await financialLock(em);await em.findOneOrFail(User,req.identity.id,{lockMode:LockMode.PESSIMISTIC_WRITE});return fn(em,req.identity.id);});
 const cartRow=(em,owner)=>em.findOne(CommerceRecord,{owner,kind:'cart'});
 app.get(base+'/cart',{preHandler:guard('profile.own.manage')},async req=>(await cartRow(app.orm.em,req.identity.id))?.data||empty());
 app.put(base+'/cart',{preHandler:guard('profile.own.manage')},async req=>tx(req,async(em,owner)=>{const data=normalizeCart(req.body);let r=await cartRow(em,owner);if(r)r.data=data;else em.persist(new CommerceRecord(owner,'cart',data));return data;}));
 for(const [kind,permission,staff] of [['orders','order.own.manage','order.manage'],['bookings','booking.own.manage','booking.manage']]){
 app.get(base+'/'+kind,{preHandler:guard(permission)},async req=>(await app.orm.em.find(CommerceRecord,{owner:req.identity.id,kind},{orderBy:{createdAt:'DESC'}})).map(view));
 app.get(base+'/staff/'+kind,{preHandler:guard(staff)},async()=> (await app.orm.em.find(CommerceRecord,{kind},{orderBy:{createdAt:'DESC'}})).map(view));
 app.post(base+'/'+kind,{preHandler:guard(permission)},async(req,reply)=>{const result=await tx(req,async(em,owner)=>{const r=await cartRow(em,owner);const items=r?.data.cart||[];if(!items.length||items.some(i=>(i.kind==='service')!==(kind==='bookings')))fail('Cart is empty or wrong mode',409);const contact=contactOf(req.body);const rows=await em.find(CatalogItem,{},kind==='orders'?{lockMode:LockMode.PESSIMISTIC_WRITE,orderBy:{id:'ASC'}}:{});let data;if(kind==='orders'){const lines=orderItems(items,rows);const price=await pricing(em,lines,req.body?.promotionCode,owner);if(req.body?.expectedTotalCents!==price.totalCents||req.body?.expectedCheckoutRevision!==checkoutRevision(lines,price))fail('Checkout pricing or items changed; refresh pricing',409);for(const line of lines){const p=rows.find(x=>x.id===line.id);line.stockReserved=!p.madeToOrder;if(line.stockReserved)p.stock-=line.quantity;}data={contact,address:contact.address,name:contact.name,items:lines,pricing:price,invoice:{items:lines,price,issuedAt:new Date().toISOString(),contact},total:price.totalCents/100,status:'Pending review'};}else data={contact:{...contact,payment:'Whish'},items:items.map(i=>bookingItem(i,rows)),status:'Pending review',name:contact.name,date:items[0].date};const record=new CommerceRecord(owner,kind,data);em.persist(record);em.persist(new CommerceRecord(owner,'notification',{message:kind==='orders'?'Order received':'Reservation request received',read:false,reference:record.id}));r.data={...r.data,cart:[]};return view(record);});return reply.code(201).send(result);});
 }
 app.get(base+'/notifications',{preHandler:guard('notification.own.read')},async req=>(await app.orm.em.find(CommerceRecord,{owner:req.identity.id,kind:'notification'},{orderBy:{createdAt:'DESC'}})).map(view));
 app.patch(base+'/notifications/:id',{preHandler:guard('notification.own.read')},async req=>tx(req,async(em,owner)=>{const r=await em.findOne(CommerceRecord,{id:req.params.id,owner,kind:'notification'});if(!r)fail('Not found',404);r.data={...r.data,read:true};return view(r);}));
}
