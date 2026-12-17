import {createStore,useStore} from 'zustand';
import {createContext,useContext} from 'react';
export const roles={admin:'Administrator',booking:'Booking Manager',store:'Store Manager',accountant:'Accountant',chef:'Chef',cleaner:'Cleaner'};
const grants={booking:['calendar','bookings','quotations','menu','jobs'],store:['products','orders'],accountant:['payments','accounting'],chef:['jobs'],cleaner:['jobs']};
export const allowed=(role,section)=>Object.hasOwn(roles,role)&&(['messages','notifications'].includes(section)||section===''||role==='admin'||grants[role]?.includes(section));
export const createStaffStore=(identity=null)=>createStore(set=>({user:identity,users:[],records:null,settings:{rate:'',whatsapp:'',calendar:''},assignments:{},login:user=>set({user}),logout:()=>set({user:null})}));
export function assignedJobs(bookings,assignments,user){return bookings.filter(b=>user.role==='chef'?(assignments[b.id]?.chefs||[]).includes(user.id):user.role==='cleaner'?(assignments[b.id]?.cleaners||[]).includes(user.id):true)}

export const StaffContext=createContext(null);
export function useStaff(selector=s=>s){return useStore(useContext(StaffContext),selector)}
export function useStaffStore(){return useContext(StaffContext)}
