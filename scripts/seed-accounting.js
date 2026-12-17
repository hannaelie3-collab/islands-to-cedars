import {MikroORM} from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import {CommerceRecord} from '../server/domain/commerce.js';
import {User} from '../server/domain/identity/entities/user.js';
import {financialLock} from '../server/application/payments/service.js';
import {entryKind} from '../server/application/accounting/service.js';
import {today} from '../server/domain/payments.js';
const args=process.argv.slice(2),email=args[args.indexOf('--email')+1];
if(!args.includes('--demo')||!args.includes('--email')||!email||process.env.NODE_ENV==='production')throw new Error('Development database only: node --env-file=.env scripts/seed-accounting.js --demo --email your-test-account@example.com');
const orm=await MikroORM.init(config);
try{await orm.em.fork().transactional(async em=>{await financialLock(em);const user=await em.findOne(User,{email:email.toLowerCase()});if(!user)throw new Error('Sign in with the test account first');const entries=await em.find(CommerceRecord,{kind:entryKind});if(entries.some(e=>e.owner===user.id&&e.data.demoKey==='v090')){console.log('Accounting demo entries already exist');return;}const now=new Date().toISOString(),date=today();for(const [category,amountCents,description] of [['Ingredients',4200,'Vegetables and meat'],['Transport',1200,'Delivery fuel'],['Marketing',2500,'Sample advertisement'],['Equipment',1800,'Kitchen tools']])em.persist(new CommerceRecord(user.id,entryKind,{demoKey:'v090',type:'expense',category,amountCents,date,currency:'USD',method:'Cash',reference:'DEMO-'+category,description:'DEMO only — '+description,actor:user.id,recordedAt:now}));
// Only enrich the earlier explicitly labelled demo records, never real transactions.
for(const r of await em.find(CommerceRecord,{owner:user.id,kind:{$in:['orders','bookings']}})){if(r.data.demoKey==='v080-cash'&&r.data.status==='Delivered'&&!r.data.deliveredAt)r.data={...r.data,deliveredAt:now};if(r.data.demoKey==='v080-recurring'&&!r.data.itemCompletedAt){const times=Object.fromEntries((r.data.completedItems||[]).map(i=>[i,r.data.items[i].date+'T12:00:00Z']));r.data={...r.data,itemCompletedAt:times};}}
console.log('Created four fictitious paid expenses and enriched earlier v0.8 demo recognition dates. No money moved. Staff compensation: complete a test assignment and enter a test payment in CMS.');});}finally{await orm.close(true);}
