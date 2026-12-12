import {Link} from 'react-router-dom';
import {Button} from '@/components/ui/button';
export function Heading({eyebrow,title,children}){return <div className="section-heading"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{children&&<p>{children}</p>}</div>}
export function Action({to,children}){return <Button asChild><Link to={to}>{children}</Link></Button>}
export function Field({label,children}){return <label className="field"><span>{label}</span>{children}</label>}
export function Empty({children}){return <div className="panel muted">{children}</div>}
