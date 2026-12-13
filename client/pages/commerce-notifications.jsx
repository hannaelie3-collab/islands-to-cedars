import {useQuery,useQueryClient} from '@tanstack/react-query';
import {commerce} from '../api/commerce';
import {toast} from 'sonner';
export default function CommerceNotifications(){const qc=useQueryClient();const {data=[],error,isPending}=useQuery({queryKey:['commerce-notifications'],queryFn:()=>commerce('notifications')});return <div className="panel">{error?<p role="alert">{error.message}</p>:isPending?<p>Loading…</p>:!data.length?<p>No notifications.</p>:data.map(n=><div key={n.id}><p>{n.message}</p>{!n.read&&<button onClick={()=>commerce('notifications/'+n.id,'PATCH').then(()=>qc.invalidateQueries({queryKey:['commerce-notifications']})).catch(e=>toast.error(e.message))}>Mark as read</button>}</div>)}</div>}
