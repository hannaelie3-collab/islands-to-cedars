import {Link} from 'react-router-dom';
import {ShieldCheck,ArrowLeft} from 'lucide-react';
import {googleLogin} from '../api/auth';
import {useStaff} from '../stores/staff';
import './admin.css';
export default function StaffLogin(){const user=useStaff(s=>s.user);return <main className="ad-login"><div className="ad-login-card"><ShieldCheck size={32}/><h1>Staff workspace</h1><p>Sign in with an authorized Google account.</p>{user?<Link to="/admin">Open workspace</Link>:<button onClick={()=>googleLogin('/admin')}>Continue with Google</button>}<Link to="/"><ArrowLeft size={16}/> Public website</Link><p className="ad-muted">Workspace business data is still a local preview.</p></div></main>}
