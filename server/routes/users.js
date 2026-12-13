import { LockMode } from '@mikro-orm/core';
import { User } from '../domain/identity/entities/user.js';
import { Role } from '../domain/identity/entities/role.js';
import { UserRole } from '../domain/identity/entities/user-role.js';
import { validateUserChange } from '../application/identity/manage-users.js';
export default async function usersRoutes(app) {
 const preHandler = app.requirePermission('identity.manage');
 const path = '/api/v1/admin/users';
 app.get(path,{preHandler},async (req,reply)=>{
  reply.header('Cache-Control','no-store');
  const page=Math.max(1,Math.min(100000,Number.parseInt(req.query.page)||1));
  const search=String(req.query.search||'').slice(0,150);
  const where=search?{$or:[{name:{$like:`%${search}%`}},{email:{$like:`%${search}%`}}]}:{};
  const [users,total]=await app.orm.em.findAndCount(User,where,{limit:25,offset:(page-1)*25,orderBy:{email:'asc'}});
  const assignments=users.length?await app.orm.em.find(UserRole,{user:{$in:users.map(u=>u.id)}},{populate:['role']}):[];
  return {total,page,users:users.map(u=>({id:u.id,name:u.name,email:u.email,active:u.isActive,roles:assignments.filter(a=>a.user.id===u.id).map(a=>a.role.code)}))};
 });
 app.patch(path+'/:id',{preHandler},async req=>{
  if(req.headers.origin!==new URL(process.env.APP_URL||'http://localhost:3000').origin) throw Object.assign(new Error('Invalid origin'),{statusCode:403});
  return app.orm.em.transactional(async em=>{
   const admin=await em.findOneOrFail(Role,{code:'admin'},{lockMode:LockMode.PESSIMISTIC_WRITE});
   const actor=await em.findOne(User,req.identity.id);
   if(!actor?.isActive||!await em.findOne(UserRole,{user:actor.id,role:admin.id})) throw Object.assign(new Error('Permission denied'),{statusCode:403});
   const user=await em.findOne(User,req.params.id);
   if(!user) throw Object.assign(new Error('User not found'),{statusCode:404});
   const old=await em.find(UserRole,{user:user.id},{populate:['role']});
   const admins=await em.find(UserRole,{role:admin.id},{populate:['user']});
   const {active,roles}=req.body||{};
   validateUserChange({actorId:actor.id,targetId:user.id,active,roles,activeAdmins:admins.filter(a=>a.user.isActive).length,wasActiveAdmin:user.isActive&&old.some(a=>a.role.code==='admin')});
   const desired=await em.find(Role,{code:{$in:roles}});
   if(desired.length!==roles.length) throw Object.assign(new Error('Unknown role'),{statusCode:400});
   for(const a of old) if(!roles.includes(a.role.code)) em.remove(a);
   for(const role of desired) if(!old.some(a=>a.role.id===role.id)) em.persist(new UserRole({user,role,assignedBy:actor}));
   if(active) user.activate(); else user.suspend();
   await em.flush(); return {ok:true};
  });
 });
}
