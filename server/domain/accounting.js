import {fail} from './commerce.js';
import {cents,paymentSummary,today} from './payments.js';

export const categories=Object.freeze(['Ingredients','Chef compensation','Cleaner compensation','Transport','Equipment','Marketing','Inventory purchases','Utilities','Other']);
export const STAFF_CATEGORIES=['Chef compensation','Cleaner compensation'];
export function dateOf(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value)fail('Invalid accounting date');
 return value;
}
export const businessDate=value=>{if(!value||!Number.isFinite(new Date(value).getTime()))return null;return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Beirut',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value));};
export function periodOf(start,end,asOf=today()){
 start=dateOf(start);end=dateOf(end);if(start>end||end>asOf||(Date.parse(end)-Date.parse(start))/86400000>366)fail('Choose a valid reporting range of at most 367 days, ending today or earlier');return {start,end};
}
function text(value,max=200){if(typeof value!=='string'||!value.trim()||value.trim().length>max)fail('Invalid accounting text');return value.trim();}
export const categoryOf=value=>text(value,80);
export function expenseOf(input,allowed,asOf=today()){
 const x=input||{},category=categoryOf(x.category),date=dateOf(x.date);
 if(!allowed.includes(category)||STAFF_CATEGORIES.includes(category))fail('Choose a valid non-staff expense category');
 if(date>asOf)fail('Expense payment date cannot be in the future');
 return {category,date,amountCents:cents(x.amountCents,{zero:false}),description:text(x.description,500),method:methodOf(x.method),reference:text(x.reference,120),currency:'USD'};
}
function methodOf(value){if(!['Cash','Whish','Bank transfer','Card','Other'].includes(value))fail('Invalid expense payment method');return value;}
export function compensationOf(input,assignment,entries,asOf=today()){
 const x=input||{},a=assignment?.data;if(!a||a.status!=='Completed'||!['chef','cleaner'].includes(a.role))fail('Only completed staff assignments can be paid',409);
 if(entries.some(e=>e.data.assignmentId===assignment.id&&e.data.type==='expense'&&!entries.some(r=>r.data.reversesId===e.id)))fail('Assignment already has a recorded compensation payment',409);
 const date=dateOf(x.date),completed=businessDate(a.completedAt)||a.item?.date;
 if(!completed||date<completed||date>asOf)fail('Payment date must be on or after completion and not in the future');
 return {category:a.role==='chef'?'Chef compensation':'Cleaner compensation',date,amountCents:cents(x.amountCents,{zero:false}),description:text(x.description,500),method:methodOf(x.method),reference:text(x.reference,120),currency:'USD',assignmentId:assignment.id,bookingId:a.bookingId,staffId:assignment.owner,staffName:a.name||assignment.owner};
}
export function reversalOf(entry,entries,reason,date=today()){
 if(!entry||entry.data.type!=='expense'||entries.some(e=>e.data.reversesId===entry.id))fail('Expense is missing or already reversed',409);
 return {type:'reversal',reversesId:entry.id,category:entry.data.category,date:dateOf(date),amountCents:entry.data.amountCents,currency:'USD',description:text(reason,500),method:entry.data.method,reference:entry.data.reference,assignmentId:entry.data.assignmentId||null};
}
const inRange=(date,range)=>!!date&&date>=range.start&&date<=range.end;
function sum(a,b){const n=a+b;if(!Number.isSafeInteger(n))fail('Accounting total exceeds safe integer range',409);return n;}
// Recognize gross and VAT only when a whole billing period is completed.
// Allocate VAT using cumulative rounding so the allocations add up to the invoice VAT.
export function allocateVat(periods,total,vat){
 cents(total,{zero:false});cents(vat);if(vat>total||periods.reduce((n,p)=>sum(n,cents(p.amountCents,{zero:false})),0)!==total)fail('Invalid billing allocation');
 let cumulative=0,previous=0;return periods.map(p=>{cumulative+=p.amountCents;const next=Number((BigInt(cumulative)*BigInt(vat)+BigInt(Math.floor(total/2)))/BigInt(total));const v=next-previous;previous=next;return v;});
}
export function accountingReport({records=[],payments=[],entries=[],range,asOf=today()}){
 const metrics={receivedCents:0,refundsCents:0,netReceiptsCents:0,expensesCents:0,expenseReversalsCents:0,netExpensesCents:0,netCashMovementCents:0,earnedGrossCents:0,earnedVatCents:0,earnedRevenueCents:0,estimatedOperatingResultCents:0};
 const balances={outstandingCents:0,dueCents:0,pendingCents:0,refundDueCents:0,unearnedReceiptsCents:0};
 const transactions=[],outstanding=[],issues=[],byCategory=Object.create(null),byDay=new Map(),bySource={shopping:0,reservations:0};
 const inc=(obj,key,amount)=>{obj[key]=sum(obj[key]||0,amount);};
 const dayFor=date=>{if(!byDay.has(date))byDay.set(date,{date,receivedCents:0,refundsCents:0,expensesCents:0,expenseReversalsCents:0,earnedRevenueCents:0});return byDay.get(date);};
 const grouped=new Map();const recordIds=new Set(records.map(r=>r.id));
 for(const p of payments){const d=p.data;if(d.gateway?.state==='review')issues.push({id:p.id,reason:'Online gateway payment requires reconciliation'});if(d.gateway?.testOnly||d.testOnly)issues.push({id:p.id,reason:'TEST gateway transaction; not real money'});if(!grouped.has(d.recordId))grouped.set(d.recordId,[]);grouped.get(d.recordId).push(d);if(!['Verified','Refunded'].includes(d.status))continue;const date=businessDate(d.decidedAt);if(!date||!recordIds.has(d.recordId)){issues.push({id:p.id,reason:'Payment has no reliable decision date or linked record'});if(!date)continue;}if(!inRange(date,range))continue;const amount=cents(d.amountCents,{zero:false}),key=d.status==='Verified'?'receivedCents':'refundsCents';inc(metrics,key,amount);inc(dayFor(date),key,amount);transactions.push({id:p.id,date,type:d.status==='Verified'?'receipt':'refund',amountCents:amount,category:d.recordKind,reference:d.reference||'',actor:d.decidedBy||'',recordId:d.recordId,method:d.method,recordedAt:d.decidedAt});}
 for(const e of entries){const d=e.data;if(!inRange(d.date,range))continue;const amount=cents(d.amountCents,{zero:false}),reverse=d.type==='reversal',key=reverse?'expenseReversalsCents':'expensesCents';inc(metrics,key,amount);inc(dayFor(d.date),key,amount);inc(byCategory,d.category,reverse?-amount:amount);transactions.push({id:e.id,date:d.date,type:d.type,amountCents:amount,category:d.category,reference:d.reference,actor:d.actor,description:d.description,method:d.method,reversesId:d.reversesId||null,recordId:d.bookingId||null,assignmentId:d.assignmentId||null,recordedAt:d.recordedAt||null});}
 for(const r of records){const d=r.data,rows=grouped.get(r.id)||[],s=paymentSummary(d,r.kind,rows,asOf);if(!s){if(r.kind==='orders'||d.quote?.status==='Accepted'||rows.length)issues.push({id:r.id,reason:'Legacy record without financial snapshot'});continue;}
  let earned=0,unknown=false;
  function recognize(gross,vat,date){earned=sum(earned,gross);if(!date){unknown=true;issues.push({id:r.id,reason:'Completed sale without reliable recognition date'});return;}if(!inRange(date,range))return;inc(metrics,'earnedGrossCents',gross);inc(metrics,'earnedVatCents',vat);inc(dayFor(date),'earnedRevenueCents',gross-vat);inc(bySource,r.kind==='orders'?'shopping':'reservations',gross-vat);}
  if(r.kind==='orders'&&['Delivered','Completed'].includes(d.status)){if(Number.isSafeInteger(d.pricing.vatCents)&&d.pricing.vatCents>=0&&d.pricing.vatCents<=s.totalCents)recognize(s.totalCents,d.pricing.vatCents,businessDate(d.deliveredAt));else{unknown=true;issues.push({id:r.id,reason:'Order missing VAT snapshot'});}}
  if(r.kind==='bookings'&&d.quote?.status==='Accepted'&&(d.completedItems||[]).length){if(d.status==='Cancelled'){unknown=true;issues.push({id:r.id,reason:'Cancelled after service; requires manual revenue reconciliation'});}else if(!Number.isSafeInteger(d.quote.vatCents)||d.quote.vatCents<0||d.quote.vatCents>s.totalCents||!Array.isArray(d.quote.periods)){unknown=true;issues.push({id:r.id,reason:'Booking missing financial snapshot'});}else {let vat;try{vat=allocateVat(d.quote.periods,s.totalCents,d.quote.vatCents);}catch(e){if(e.statusCode!==400)throw e;unknown=true;issues.push({id:r.id,reason:'Invalid legacy billing allocation'});}for(const [i,p] of d.quote.periods.entries()){if(!vat||!p.itemIndexes.every(n=>d.completedItems.includes(n)))continue;const dates=p.itemIndexes.map(n=>businessDate(d.itemCompletedAt?.[n]));recognize(p.amountCents,vat[i],dates.every(Boolean)?dates.sort().at(-1):null);}}}
  const unearned=d.status==='Cancelled'||unknown?0:Math.max(0,s.netCents-earned);
  for(const key of ['outstandingCents','dueCents','pendingCents','refundDueCents'])inc(balances,key,s[key]);inc(balances,'unearnedReceiptsCents',unearned);
  if(s.outstandingCents||s.pendingCents||s.refundDueCents)outstanding.push({id:r.id,kind:r.kind,name:d.name||d.contact?.name||r.owner,status:d.status,outstandingCents:s.outstandingCents,dueCents:s.dueCents,pendingCents:s.pendingCents,refundDueCents:s.refundDueCents});
 }
 metrics.netReceiptsCents=sum(metrics.receivedCents,-metrics.refundsCents);metrics.netExpensesCents=sum(metrics.expensesCents,-metrics.expenseReversalsCents);metrics.netCashMovementCents=sum(metrics.netReceiptsCents,-metrics.netExpensesCents);metrics.earnedRevenueCents=sum(metrics.earnedGrossCents,-metrics.earnedVatCents);metrics.estimatedOperatingResultCents=sum(metrics.earnedRevenueCents,-metrics.netExpensesCents);
 return {currency:'USD',range,asOf,metrics,balances,byCategory:Object.entries(byCategory).map(([category,amountCents])=>({category,amountCents})),bySource,daily:[...byDay.values()].sort((a,b)=>a.date.localeCompare(b.date)),transactions:transactions.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),outstanding,issues};
}
export function transactionsCsv(rows){const keys=['id','date','type','category','amountCents','method','reference','actor','recordId','assignmentId','reversesId','recordedAt','description'];const escape=value=>{let s=String(value??'');if(/^[\s]*[=+@-]|^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};return [keys.join(','),...rows.map(r=>keys.map(k=>escape(r[k])).join(','))].join('\r\n')+'\r\n';}
