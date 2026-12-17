import {LockMode} from '@mikro-orm/core';
import {CommerceRecord,fail} from '../../domain/commerce.js';
import {Role} from '../../domain/identity/entities/role.js';
import {codeOf,priceOrder,paymentSummary} from '../../domain/payments.js';
export const financialLock=em=>em.findOneOrFail(Role,{code:'booking'},{lockMode:LockMode.PESSIMISTIC_WRITE});
export const notify=(em,owner,message,reference)=>em.persist(new CommerceRecord(owner,'notification',{message,reference,read:false}));
export const view=r=>({...r.data,id:r.id,owner:r.owner,createdAt:r.createdAt});
export const configRow=em=>em.findOne(CommerceRecord,{kind:'payment-settings'});
export const getSettings=async em=>(await configRow(em))?.data||null;
export async function pricing(em,lines,code,owner) {const settings=await getSettings(em);let promo=null;if(code!=null&&typeof code!=='string')fail('Invalid promotion code');if(code?.trim()){const normalized=codeOf(code);const rows=await em.find(CommerceRecord,{kind:'promotion'});promo=rows.find(p=>p.data.code===normalized)?.data;if(!promo?.active||promo.expiresAt&&promo.expiresAt<new Date().toISOString().slice(0,10))fail('Promotion unavailable',409);const uses=(await em.find(CommerceRecord,{kind:'orders'})).filter(r=>r.data.pricing?.promotionCode===normalized&&r.data.status!=='Cancelled');if(promo.maxUses&&uses.length>=promo.maxUses||promo.perCustomer&&uses.filter(r=>r.owner===owner).length>=promo.perCustomer)fail('Promotion usage limit reached',409);if(lines.reduce((n,l)=>n+Math.round(l.price*100)*l.quantity,0)<promo.minimumCents)fail('Promotion minimum not met',409);}return priceOrder(lines,settings,promo);}
export async function relatedPayments(em,record) {return (await em.find(CommerceRecord,{kind:'payment',owner:record.owner},{orderBy:{createdAt:'ASC'}})).filter(r=>r.data.recordId===record.id);}
export const summary=(record,payments)=>paymentSummary(record.data,record.kind,payments.map(p=>p.data));
export async function getRecord(em,id){const record=await em.findOne(CommerceRecord,{id,kind:{$in:['orders','bookings']}});if(!record)fail('Not found',404);return record;}
export function canRead(req,record){if(record.owner!==req.identity.id&&!req.identity.roles.includes('admin')&&!req.identity.permissions.includes('payment.manage')&&!(record.kind==='orders'&&req.identity.permissions.includes('order.manage'))&&!(record.kind==='bookings'&&req.identity.permissions.includes('booking.manage')))fail('Not found',404);}
export function admin(req){if(!req.identity.roles.includes('admin'))fail('Administrator required',403);}
export const paymentView=p=>{const data=view(p);if(data.gateway){const {provider,state,testOnly}=data.gateway;data.gateway={provider,state,testOnly};}return {...data,hasEvidence:!!p.data.evidenceId};};
