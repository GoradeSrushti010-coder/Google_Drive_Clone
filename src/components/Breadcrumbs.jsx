import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

// crumbs: [{ label, to? }] — the last one is the current location
export default function Breadcrumbs({ crumbs }) {
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      {crumbs.map((c, i) => (
        <span key={i} className="crumb">
          {i > 0 && <ChevronRight size={20} aria-hidden="true" />}
          {i < crumbs.length - 1 ? <Link to={c.to}>{c.label}</Link> : <h1 aria-current="page">{c.label}</h1>}
        </span>
      ))}
    </nav>
  );
}
