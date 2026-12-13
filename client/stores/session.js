import {commerce} from '../api/commerce';
import {createStore,useStore} from 'zustand';
import {createContext,useContext} from 'react';
export const modeOf=x=>x?.kind==='service'?'reservation':'shopping';
export const createSessionStore=(identity=null)=>createStore((set,get)=>({cart:[],saved:{shopping:[],reservation:[]},bookings:[],orders:[],testimonials:[],events:[],customer:identity,authReady:true,
add:product=>get().addMany([product]),addMany:items=>{if(!items.length)return false;const mode=modeOf(items[0]),s=get(),old=modeOf(s.cart[0]);if(items.some(x=>modeOf(x)!==mode))return false;if(s.cart.length&&old!==mode&&!window.confirm('Save your current cart and switch to '+mode+'?'))return false;set(s=>{const switching=s.cart.length&&old!==mode;const saved={...s.saved};let cart=switching?[...saved[mode]]:[...s.cart];if(switching){saved[old]=s.cart;saved[mode]=[]}for(const item of items){const found=cart.find(x=>x.id===item.id);cart=found?cart.map(x=>x.id===item.id?{...x,quantity:x.quantity+1}:x):[...cart,{...item,quantity:1}]}return {cart,saved}});return true},
restore:mode=>set(s=>{if(!s.saved[mode]?.length)return {};const saved={...s.saved,[mode]:[]};if(s.cart.length)saved[modeOf(s.cart[0])]=s.cart;return {cart:s.saved[mode],saved}}),quantity:(id,quantity)=>set(s=>({cart:s.cart.map(x=>x.id===id?{...x,quantity}:x).filter(x=>x.quantity>0)})),
submit:async contact=>{const s=get();if(!s.customer||!s.cart.length)return false;const kind=modeOf(s.cart[0])==='reservation'?'bookings':'orders';set({submitting:true});try{await commerce('cart','PUT',{cart:s.cart,saved:s.saved});const record=await commerce(kind,'POST',contact);set({[kind]:[record,...get()[kind]],cart:[]});return true}finally{set({submitting:false})}},login:customer=>set({customer}),saveItem:(key,item)=>set(s=>({[key]:[...s[key],{...item,id:crypto.randomUUID()}]})),removeItem:(key,id)=>set(s=>({[key]:s[key].filter(x=>x.id!==id)}))}));

export const SessionContext=createContext(null);
export function useSession(selector=s=>s){return useStore(useContext(SessionContext),selector)}
export function useSessionStore(){return useContext(SessionContext)}
