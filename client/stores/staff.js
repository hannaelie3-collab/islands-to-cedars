import {create} from 'zustand';
export const roles={admin:'Administrator',booking:'Booking Manager',store:'Store Manager',accountant:'Accountant',chef:'Chef',cleaner:'Cleaner'};
const grants={booking:['calendar','bookings','quotations','menu','jobs'],store:['products','orders'],accountant:['payments'],chef:['jobs'],cleaner:['jobs']};
export const allowed=(role,section)=>Object.hasOwn(roles,role)&&(['messages','notifications'].includes(section)||section===''||role==='admin'||grants[role]?.includes(section));
export const demoUsers=[{id:'admin',name:'Demo administrator',role:'admin'},{id:'booking',name:'Demo booking manager',role:'booking'},{id:'store',name:'Demo store manager',role:'store'},{id:'accountant',name:'Demo accountant',role:'accountant'},{id:'1',name:'Mediterranean chef',role:'chef',cuisines:'Lebanese, French'},{id:'cleaner-1',name:'Demo cleaner',role:'cleaner'}];
export const useStaff=create(set=>({user:null,users:demoUsers,records:null,settings:{rate:'',whatsapp:'',calendar:''},assignments:{},login:user=>set({user}),logout:()=>set({user:null})}));
export function assignedJobs(bookings,assignments,user){return bookings.filter(b=>user.role==='chef'?(assignments[b.id]?.chefs||[]).includes(user.id):user.role==='cleaner'?(assignments[b.id]?.cleaners||[]).includes(user.id):true)}
