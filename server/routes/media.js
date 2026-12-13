import {mkdir,writeFile,readdir,stat,readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {folders,imageUrl} from '../domain/media.js';
import {CommerceRecord} from '../domain/commerce.js';
export const uploadRoot=fileURLToPath(new URL('../../public/uploads/',import.meta.url));
export const slots={'homepage/cuisine':'homepage','homepage/store':'homepage','homepage/artists':'homepage','services/chefs':'services','services/delivery':'services','services/cleaning':'services','about/cover':'about','branding/logo':'branding'};
export async function websiteMedia(em){const rows=await em.find(CommerceRecord,{kind:'website-media'});return Object.fromEntries(rows.map(r=>[r.data.slot,r.data.url]));}
export default async function media(app){
 app.addContentTypeParser('image/webp',{parseAs:'buffer',bodyLimit:4*1024*1024},(req,body,done)=>done(null,body));
 const guard=async(req,reply)=>{const f=req.params.group+'/'+req.params.folder;if(!folders.includes(f))return reply.code(404).send();await app.requirePermission(f==='catalog/products'?'store.manage':f.startsWith('catalog/')?'catalog.manage':f.startsWith('workforce/')?'workforce.manage':'content.manage')(req,reply);if(!reply.sent&&req.method!=='GET'&&req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)return reply.code(403).send();};
 app.get('/uploads/:group/:folder/:name',async(req,reply)=>{const {group,folder,name}=req.params; if(!folders.includes(group+'/'+folder)||!/^[-a-zA-Z0-9]+\.webp$/.test(name))return reply.code(404).send();try{return reply.type('image/webp').send(await readFile(resolve(uploadRoot,group,folder,name)));}catch(e){if(e.code==='ENOENT')return reply.code(404).send();throw e;}});
 const path='/api/v1/media/:group/:folder';
 app.get(path,{preHandler:guard},async req=>{const f=req.params.group+'/'+req.params.folder;return (await readdir(resolve(uploadRoot,f)).catch(e=>{if(e.code==='ENOENT')return [];throw e;})).filter(n=>/^[-a-zA-Z0-9]+\.webp$/.test(n)).map(n=>'/uploads/'+f+'/'+n);});
 app.post(path,{preHandler:guard,bodyLimit:4*1024*1024},async(req,reply)=>{const b=req.body;if(!Buffer.isBuffer(b)||b.length<30||b.toString('ascii',0,4)!=='RIFF'||b.toString('ascii',8,12)!=='WEBP'||b.readUInt32LE(4)!==b.length-8||!['VP8 ','VP8L','VP8X'].includes(b.toString('ascii',12,16)))return reply.code(400).send({error:'Invalid WebP'});const f=req.params.group+'/'+req.params.folder;const dir=resolve(uploadRoot,f);await mkdir(dir,{recursive:true});const name=randomUUID()+'.webp';await writeFile(resolve(dir,name),b,{flag:'wx'});return reply.code(201).send({url:'/uploads/'+f+'/'+name});});
 app.get('/api/v1/website-media',async()=>websiteMedia(app.orm.em));
 app.put('/api/v1/website-media',{preHandler:app.requirePermission('content.manage')},async(req,reply)=>{if(req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)return reply.code(403).send();const {slot,url}=req.body||{};if(!Object.hasOwn(slots,slot))return reply.code(400).send();const value=imageUrl(url,'website/'+slots[slot]);if(value)await stat(resolve(uploadRoot,value.slice('/uploads/'.length)));await app.orm.em.transactional(async em=>{const rows=await em.find(CommerceRecord,{kind:'website-media'});const old=rows.find(r=>r.data.slot===slot);if(old)old.data={slot,url:value};else em.persist(new CommerceRecord(req.identity.id,'website-media',{slot,url:value}));});return {slot,url:value};});
}
