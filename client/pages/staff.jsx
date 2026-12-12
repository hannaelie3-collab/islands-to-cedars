import {Link,useNavigate} from 'react-router-dom';
import {ShieldCheck,ArrowLeft,LogIn} from 'lucide-react';
import {roles,useStaff} from '../stores/staff';
import './admin.css';
export default function StaffLogin(){const users=useStaff(s=>s.users),login=useStaff(s=>s.login),navigate=useNavigate();return <main className="ad-login"><div className="ad-login-card"><ShieldCheck size={32}/><h1>Staff workspace</h1><p>Choose a demonstration account. No real credentials are required.</p><div className="ad-role-grid">{users.map(u=><button key={u.role+u.id} onClick={()=>{login(u);navigate('/admin')}}><strong>{roles[u.role]}</strong><span>{u.name}</span><LogIn size={18}/></button>)}</div><Link to="/"><ArrowLeft size={16}/> Public website</Link><p className="ad-muted">Frontend preview only. Permissions are not a security boundary.</p></div></main>}
