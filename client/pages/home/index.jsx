import {useEffect,useRef,useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowRight,ArrowDown,Sparkles} from 'lucide-react';
import {Action,Heading} from '../../components/common/ui';
import {useSession} from '../../stores/session';
import './story.css';

const scenes=[
 {id:'cuisine',label:'Cuisines',title:'A world of flavours, your way.',description:'Choose dishes across cuisines, personalize ingredients and plan a meal around your guests and schedule.',to:'/menu',cta:'Receive cuisine',photo:'photo-1547592180-85f173990554'},
 {id:'store',label:'Store',title:'Bring the good things home.',description:'Discover sweets, ingredients and prepared dishes, ready to add to your basket.',to:'/shop',cta:'Explore store',photo:'photo-1509440159596-0249088772ff'},
 {id:'artists',label:'Artists & services',title:'Hospitality with a personal touch.',description:'Reserve private chefs for your chosen hours, or arrange cleaning independently.',to:'/artists',cta:'Reserve a service',photo:'photo-1556911220-bff31c812dba'}
];
const clamp=(n)=>Math.max(0,Math.min(1,n));
export default function Home(){
 const story=useRef(null), stage=useRef(null), layers=useRef([]), activeRef=useRef(0);
 const [active,setActive]=useState(0);
 const testimonials=useSession(s=>s.testimonials),events=useSession(s=>s.events);
 useEffect(()=>{
  const root=story.current, screen=stage.current, header=document.querySelector('.header');
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let frame=0;
  function update(){
   frame=0;
   const top=header?.getBoundingClientRect().height??84;
   root.style.setProperty('--story-top',`${top}px`);
   if(motion.matches){layers.current.forEach(node=>node?.style.removeProperty('transform'));return;}
   const distance=Math.max(1,root.offsetHeight-screen.offsetHeight);
   const progress=clamp((top-root.getBoundingClientRect().top)/distance)*2;
   // Each incoming panel covers the stationary previous panel from bottom to top.
   layers.current.forEach((node,i)=>{if(node)node.style.transform=`translate3d(0,${i===0?0:(1-clamp(progress-i+1))*100}%,0)`;});
   const next=Math.min(2,Math.floor(progress+.5));
   if(next!==activeRef.current){activeRef.current=next;setActive(next);}
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(update);}
  function jumpToHash(){const index=scenes.findIndex(s=>`#${s.id}`===window.location.hash);if(index>=0)goTo(index,false);}
  const observer=new ResizeObserver(schedule);observer.observe(root);if(header)observer.observe(header);
  update();jumpToHash();window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule);window.addEventListener('hashchange',jumpToHash);motion.addEventListener('change',schedule);
  return()=>{cancelAnimationFrame(frame);observer.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',schedule);window.removeEventListener('hashchange',jumpToHash);motion.removeEventListener('change',schedule);};
 },[]);
 function goTo(index,smooth=true){
  const root=story.current,screen=stage.current;if(!root||!screen)return;
  const top=document.querySelector('.header')?.getBoundingClientRect().height??84;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target=reduced?layers.current[index].getBoundingClientRect().top+window.scrollY-top:root.getBoundingClientRect().top+window.scrollY-top+(root.offsetHeight-screen.offsetHeight)*index/2;
  window.scrollTo({top:target,behavior:smooth&&!reduced?'smooth':'instant'});
 }
 return <>
  <section ref={story} className="cinematic-story" aria-label="Explore Islands to Cedars">
   <div ref={stage} className="cinematic-stage">
    {scenes.map((scene,i)=><article key={scene.id} id={scene.id} ref={node=>{layers.current[i]=node;}} className={`cinematic-panel ${active===i?'is-active':''}`} style={{zIndex:i+1,backgroundImage:`url(https://images.unsplash.com/${scene.photo}?auto=format&fit=crop&w=1800&q=80)`}}>
     <div className="wrap cinematic-copy"><span className="eyebrow">0{i+1} / {scene.label}</span>{i===0?<h1>{scene.title}</h1>:<h2>{scene.title}</h2>}<p>{scene.description}</p><Action to={scene.to}>{scene.cta} <ArrowRight size={17}/></Action>{i===2&&<Link className="secondary-cta" to="/booking?service=cleaning"><Sparkles size={18}/> Book cleaning</Link>}</div>
    </article>)}
    <nav className="cinematic-controls" aria-label="Marketing sections">{scenes.map((scene,i)=><button key={scene.id} type="button" aria-current={active===i?'step':undefined} onClick={()=>goTo(i)}><span>0{i+1}</span> {scene.label}</button>)}</nav>
    <button className="cinematic-next" type="button" onClick={()=>active<2?goTo(active+1):document.getElementById('experience').scrollIntoView({behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}><ArrowDown size={19}/> {active<2?'Scroll to explore':'Discover more'}</button>
   </div>
  </section>
  <section id="experience" className="wrap section"><Heading eyebrow="YOUR EXPERIENCE" title="Made around you"/><div className="grid3">{['Choose your dishes and services','Tell us your dates and guest count','Receive a quotation and confirm'].map((x,i)=><div key={x}><span className="step-number">0{i+1}</span><h2>{x}</h2></div>)}</div><Heading eyebrow="KIND WORDS" title="Guest testimonials"/>{testimonials.length?testimonials.map(t=><blockquote className="panel" key={t.id}>{t.text}<p>{t.name}</p></blockquote>):<p className="muted">Approved testimonials will appear here.</p>}<Heading eyebrow="WHAT’S ON" title="Upcoming events"/>{events.length?events.map(e=><article className="panel" key={e.id}><h2>{e.name}</h2><p>{e.text}</p></article>):<p className="muted">New events will be announced here.</p>}</section>
 </>;
}
