import { MikroORM } from '@mikro-orm/mariadb';
import config from '../mikro-orm.config.js';
import { CatalogItem } from '../server/domain/catalog/item.js';
import { CommerceRecord } from '../server/domain/commerce.js';
import { products,cuisines } from '../client/mocks/catalog.js';
import { createHash } from 'node:crypto';
import { mkdir,stat,rename,rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root=fileURLToPath(new URL('../public/uploads/',import.meta.url));
const idFor=key=>{const h=createHash('sha256').update(key).digest('hex');return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-a${h.slice(17,20)}-${h.slice(20,32)}`;};
const photos={tea:'1544787219-7f47ccb76574','bread-kit':'1509440159596-0249088772ff',truffles:'1549007994-cb92caebd54b',lebanese:'1547592180-85f173990554',chinese:'1569718212165-3a8278d5f624',french:'1476224203421-9ac39bcb3327',malagasy:'1547592180-85f173990554',japanese:'1579871494447-9811cf80d66c',chef:'1556911220-bff31c812dba',cleaner:'1581578731548-c64695cc6952',ingredients:'1542838132-92c53300491e'};
const entries=[]; const add=(kind,key,photo)=>entries.push({id:idFor(kind+':'+key),folder:'catalog/'+kind,name:idFor(kind+':'+key),photo});
for(const p of products)add('products',p.id,photos[p.id]);
const ingredients=new Set();for(const c of cuisines){add('cuisines',c.id,photos[c.id]);for(const g of c.categories){add('categories',c.id+g.name,photos[c.id]);for(const d of g.items){add('dishes',c.id+d.id,photos[c.id]);for(const n of d.ingredients)if(!ingredients.has(n)){ingredients.add(n);add('ingredients',n,photos.ingredients);}}}}
async function download(folder,name,photo,width=800){const dir=join(root,folder);await mkdir(dir,{recursive:true});const dest=join(dir,name+'.webp');if(await stat(dest).then(s=>s.size>0).catch(()=>false))return '/uploads/'+folder+'/'+name+'.webp';const raw=dest+'.download',tmp=dest+'.tmp.webp';try{execFileSync('curl',['--fail','--location','--retry','2','--max-time','60','--max-filesize','10000000','-sS','-o',raw,`https://images.unsplash.com/photo-${photo}?auto=format&fit=crop&w=${width}&q=80`],{stdio:'inherit'});execFileSync('cwebp',['-quiet','-q','78',raw,'-o',tmp],{stdio:'inherit'});await rename(tmp,dest);return '/uploads/'+folder+'/'+name+'.webp';}finally{await rm(raw,{force:true});await rm(tmp,{force:true});}}
const orm=await MikroORM.init(config);let failures=0,updated=0;async function apply(label,fn){try{await fn();}catch(e){failures++;console.error(label,e.message);}}
try{const em=orm.em.fork();for(const e of entries){const row=await em.findOne(CatalogItem,{id:e.id});if(!row||row.imageUrl)continue;await apply(e.name,async()=>{row.imageUrl=await download(e.folder,e.name,e.photo);await em.flush();updated++;});}for(const row of await em.find(CommerceRecord,{kind:'staff-profile'})){const role=row.data.role;if(row.data.imageUrl||!['chef','cleaner'].includes(role))continue;await apply(role,async()=>{row.data={...row.data,imageUrl:await download('workforce/'+role+'s','sample-'+role,photos[role],400)};await em.flush();updated++;});}console.log(`Updated ${updated} records; ${failures} failures.`);if(failures)process.exitCode=1;}finally{await orm.close(true);}
