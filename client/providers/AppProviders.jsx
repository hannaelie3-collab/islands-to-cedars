import CommerceSync from './CommerceSync';
import {useState} from 'react';
import {MessagesContext,createMessagesStore} from '../stores/messages';
import {SessionContext,createSessionStore} from '../stores/session';
import {StaffContext,createStaffStore,roles} from '../stores/staff';
import {QueryClientProvider,HydrationBoundary} from '@tanstack/react-query';
import {TooltipProvider} from '@/components/ui/tooltip';
import {Toaster} from '@/components/ui/sonner';
export default function AppProviders({client,identity=null,queryState,children}) {
 const [messages]=useState(createMessagesStore);
 const [session]=useState(()=>createSessionStore(identity));
 const [staff]=useState(()=>{const role=identity?.roles.includes('admin')?'admin':identity?.roles.find(r=>Object.hasOwn(roles,r));return createStaffStore(role?{...identity,role}:null)});
 return <MessagesContext.Provider value={messages}><SessionContext.Provider value={session}><StaffContext.Provider value={staff}><QueryClientProvider client={client}><HydrationBoundary state={queryState}><TooltipProvider><CommerceSync session={session} identity={identity}/>{children}<Toaster/></TooltipProvider></HydrationBoundary></QueryClientProvider></StaffContext.Provider></SessionContext.Provider></MessagesContext.Provider>;
}
