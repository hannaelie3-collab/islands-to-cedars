import {CatalogItem,kinds} from '../domain/catalog/item.js';
import {dto,publicCatalog,validateReferences} from '../application/catalog/service.js';
export default async function catalogRoutes(app){
 app.get('/api/v1/catalog/:kind',async(req,reply)=>{if(!['products','cuisines'].includes(req.params.kind))return reply.code(404).send();return publicCatalog(await app.orm.em.find(CatalogItem,{}),req.params.kind);});
 const path='/api/v1/admin/catalog/:kind';
 const guard=async(req,reply)=>{if(!kinds.includes(req.params.kind))return reply.code(404).send();await app.requirePermission(req.params.kind==='products'?'store.manage':'catalog.manage')(req,reply);if(reply.sent)return;if(req.method!=='GET'&&req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin)return reply.code(403).send({error:'Invalid origin'});};
 app.get(path,{preHandler:guard},async(req,reply)=>{reply.header('Cache-Control','no-store');return (await app.orm.em.find(CatalogItem,{kind:req.params.kind})).map(dto);});
 app.post(path,{preHandler:guard},async(req,reply)=>{const item=new CatalogItem(req.params.kind,req.body||{});await validateReferences(app.orm.em,item);app.orm.em.persist(item);await app.orm.em.flush();return reply.code(201).send(dto(item));});
 app.patch(path+'/:id',{preHandler:guard},async(req,reply)=>{const item=await app.orm.em.findOne(CatalogItem,{id:req.params.id,kind:req.params.kind});if(!item)return reply.code(404).send();item.update({...dto(item),...req.body});await validateReferences(app.orm.em,item);await app.orm.em.flush();return dto(item);});
 app.delete(path+'/:id',{preHandler:guard},async(req,reply)=>{const item=await app.orm.em.findOne(CatalogItem,{id:req.params.id,kind:req.params.kind});if(!item)return reply.code(404).send();item.active=false;await app.orm.em.flush();return reply.code(204).send();});
}
