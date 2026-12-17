import {useState} from 'react';
import {Finance,OrderActions,BookingCompletion} from './payments';
import {BookingActions} from './workforce';
import {useQuery} from '@tanstack/react-query';
import {commerce} from '../api/commerce';

const money=n=>`$${Number(n).toFixed(2)}`;
function Line({item,booking,index}){
  return <div className="panel">
    {booking?<>
      <strong>Service {index+1} · {item.service}</strong>
      <p>{item.date} · {item.time} · {item.address}</p>
      {item.guests>0&&<p>{item.guests} guests</p>}
      {item.hours>0&&<p>Chef service: {item.hours} hours</p>}
      {item.cleaningHours>0&&<p>Cleaning: {item.cleaningHours} hours</p>}
      {item.dishes?.map(d=><p key={d.id}>{d.cuisine} · {d.name}{d.removed?.length?' · Omit '+d.removed.join(', '):''}{d.notes?' · '+d.notes:''}</p>)}
      {item.notes&&<p>Notes: {item.notes}</p>}
    </>:<><strong>{item.name}</strong><p>{item.quantity} × {money(item.price)} = {money(item.price*item.quantity)}</p></>}
  </div>;
}
function RecordDetails({record:r,kind}){
  const [open,setOpen]=useState(false),booking=kind==='bookings';
  const total=booking?r.quote?.amountCents!=null?r.quote.amountCents/100:null:r.total;
  return <details onToggle={e=>{if(e.target===e.currentTarget)setOpen(e.currentTarget.open);}}>
    <summary>{r.name||r.contact?.name||'Customer'} · {r.status}{total!=null?' · '+money(total):''}</summary>
    {open&&<div className="form">
      <p>Reference: {r.id}</p>
      <p>{r.contact?.phone} · {r.contact?.address}</p>
      {r.items.map((item,i)=><Line key={i} item={item} booking={booking} index={i}/>)}
      {booking?<><BookingActions booking={r}/><BookingCompletion record={r}/></>:<OrderActions record={r}/>}
      <Finance id={r.id} staff/>
    </div>}
  </details>;
}
export default function CommerceStaff({kind}){
  const {data=[],isPending,error}=useQuery({queryKey:['staff-commerce',kind],queryFn:()=>commerce('staff/'+kind)});
  const [search,setSearch]=useState(''),[status,setStatus]=useState('');
  const statuses=[...new Set(data.map(r=>r.status))].sort();
  const term=search.trim().toLowerCase();
  const visible=data.filter(r=>(!status||r.status===status)&&(!term||[r.id,r.name,r.contact?.name,r.contact?.phone,r.contact?.address].some(v=>String(v||'').toLowerCase().includes(term))));
  return <div className="ad-card"><h2>{kind==='orders'?'Incoming orders':'Reservation requests'}</h2>
    <div className="ad-form"><label>Find a request<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Customer, reference or phone"/></label><label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option>{statuses.map(s=><option key={s}>{s}</option>)}</select></label></div>
    {isPending?<p>Loading…</p>:error?<p role="alert">{error.message}</p>:!visible.length?<p>{data.length?'No matching requests.':'No requests yet.'}</p>:<><p>{visible.length} of {data.length} requests</p>{visible.map(r=><RecordDetails key={r.id} record={r} kind={kind}/>)}</>}
  </div>;
}
