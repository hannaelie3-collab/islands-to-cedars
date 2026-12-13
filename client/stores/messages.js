import {createStore,useStore} from 'zustand';
import {createContext,useContext} from 'react';
export const createMessagesStore=()=>createStore(set=>({messages:[],read:{},windows:{},send:(thread,actor,body,file)=>set(s=>({messages:[...s.messages,{id:crypto.randomUUID(),thread,actor:actor.id,name:actor.name,body,file,time:new Date().toISOString()}]})),mark:(thread,actor)=>set(s=>({read:{...s.read,[actor+':'+thread]:s.messages.filter(m=>m.thread===thread).length}})),window:(id,patch)=>set(s=>({windows:{...s.windows,[id]:{...s.windows[id],...patch}}}))}));
export const MessagesContext=createContext(null);
export const useMessages=()=>useStore(useContext(MessagesContext));
