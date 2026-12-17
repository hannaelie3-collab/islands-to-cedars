import {CommerceRecord,fail} from '../domain/commerce.js';
import {categoryOf,expenseOf,compensationOf,reversalOf,periodOf,transactionsCsv} from '../domain/accounting.js';
import {financialLock} from '../application/payments/service.js';
import {entryKind,categoryKind,entriesOf,categoriesOf,reportOf,entryView} from '../application/accounting/service.js';
export default async function accounting(app){
 const base='/api/v1/commerce/accounting';
 const guard=async(req,reply)=>{await app.requirePermission('payment.manage')(req,reply);if(!req.identity.roles.some(r=>['admin','accountant'].includes(r)))fail('Accounting access required',403);reply.header('Cache-Control','no-store');if(req.method!=='GET'&&req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)fail('Invalid origin',403);};
 const tx=fn=>app.orm.em.transactional(async em=>{await financialLock(em);return fn(em);});
 const save=(em,req,data)=>{const r=new CommerceRecord(req.identity.id,entryKind,{...data,actor:req.identity.id,recordedAt:new Date().toISOString()});em.persist(r);return entryView(r);};
 const keyOf=x=>{if(typeof x!=='string'||!/^[a-zA-Z0-9_-]{16,80}$/.test(x))fail('Request identifier required');return x;};
 function duplicate(entries,key){if(entries.some(e=>e.data.requestKey===key))fail('This request was already recorded; refresh the ledger',409);}
 app.get(base+'/report',{preHandler:guard},async req=>tx(em=>reportOf(em,periodOf(req.query.start,req.query.end))));
 app.get(base+'/export',{preHandler:guard},async(req,reply)=>{const range=periodOf(req.query.start,req.query.end);const report=await tx(em=>reportOf(em,range));return reply.header('Content-Disposition',`attachment; filename="accounting-${range.start}-${range.end}.csv"`).type('text/csv; charset=utf-8').send(transactionsCsv(report.transactions));});
 app.get(base+'/categories',{preHandler:guard},()=>categoriesOf(app.orm.em));
 app.post(base+'/categories',{preHandler:guard},async req=>tx(async em=>{const name=categoryOf(req.body?.name);if((await categoriesOf(em)).some(c=>c.toLowerCase()===name.toLowerCase()))fail('Category already exists',409);em.persist(new CommerceRecord(req.identity.id,categoryKind,{name,actor:req.identity.id}));return {name};}));
 app.get(base+'/expenses',{preHandler:guard},async()=>{const entries=await entriesOf(app.orm.em);const reversed=new Set(entries.filter(e=>e.data.type==='reversal').map(e=>e.data.reversesId));return entries.map(e=>({...entryView(e),reversed:reversed.has(e.id)})).sort((a,b)=>b.date.localeCompare(a.date)||String(b.recordedAt).localeCompare(String(a.recordedAt)));});
 app.post(base+'/expenses',{preHandler:guard},async req=>tx(async em=>{const key=keyOf(req.body?.requestKey);const entries=await entriesOf(em);duplicate(entries,key);return save(em,req,{...expenseOf(req.body,await categoriesOf(em)),type:'expense',requestKey:key});}));
 app.post(base+'/expenses/:id/reverse',{preHandler:guard},async req=>tx(async em=>{const entries=await entriesOf(em);return save(em,req,reversalOf(entries.find(e=>e.id===req.params.id),entries,req.body?.reason));}));
 app.get(base+'/staff',{preHandler:guard},async()=>{const em=app.orm.em,entries=await entriesOf(em),assignments=await em.find(CommerceRecord,{kind:'assignment'});const reversed=new Set(entries.filter(e=>e.data.type==='reversal').map(e=>e.data.reversesId));const paid=new Map(entries.filter(e=>e.data.type==='expense'&&e.data.assignmentId&&!reversed.has(e.id)).map(e=>[e.data.assignmentId,e.data.amountCents]));return assignments.filter(a=>a.data.status==='Completed'&&['chef','cleaner'].includes(a.data.role)).map(a=>({id:a.id,name:a.data.name||a.owner,role:a.data.role,bookingId:a.data.bookingId,date:a.data.item?.date,completedAt:a.data.completedAt||null,paidCents:paid.get(a.id)??null}));});
 app.post(base+'/staff/:id/pay',{preHandler:guard},async req=>tx(async em=>{const key=keyOf(req.body?.requestKey),entries=await entriesOf(em);duplicate(entries,key);const a=await em.findOne(CommerceRecord,{id:req.params.id,kind:'assignment'});return save(em,req,{...compensationOf(req.body,a,entries),type:'expense',requestKey:key});}));
}
