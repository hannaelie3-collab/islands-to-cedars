import {CommerceRecord} from '../../domain/commerce.js';
import {accountingReport,categories} from '../../domain/accounting.js';
export const entryKind='accounting-entry';
export const categoryKind='expense-category';
export const entriesOf=em=>em.find(CommerceRecord,{kind:entryKind});
export async function categoriesOf(em){return [...categories,...(await em.find(CommerceRecord,{kind:categoryKind})).map(r=>r.data.name)];}
export async function reportOf(em,range){const records=await em.find(CommerceRecord,{kind:{$in:['orders','bookings']}});const payments=await em.find(CommerceRecord,{kind:'payment'});return accountingReport({records,payments,entries:await entriesOf(em),range});}
export const entryView=r=>({...r.data,id:r.id,createdAt:r.createdAt});
