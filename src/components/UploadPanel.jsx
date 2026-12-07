import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, X, Check, AlertCircle } from 'lucide-react';
import { useDrive } from '../context/DriveContext';
import ItemIcon from './ItemIcon';

export default function UploadPanel() {
  const { uploader } = useDrive();
  const [jobs, setJobs] = useState([]);
  const [collapsed, setCollapsed] = useState(false);
  useEffect(() => uploader.subscribe(setJobs), [uploader]);
  if (!jobs.length) return null;

  const active = jobs.filter((j) => j.status === 'queued' || j.status === 'uploading').length;
  const failed = jobs.filter((j) => j.status === 'failed').length;
  const title = active ? `Uploading ${active} item${active > 1 ? 's' : ''}` : failed ? `${failed} upload${failed > 1 ? 's' : ''} failed` : `${jobs.length} upload${jobs.length > 1 ? 's' : ''} complete`;

  return (
    <section className="upload-panel" aria-label="Uploads">
      <header>
        <strong>{title}</strong>
        <span>
          <button className="icon-btn dark" onClick={() => setCollapsed((c) => !c)} aria-label={collapsed ? 'Expand' : 'Collapse'}>
            {collapsed ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </button>
          <button className="icon-btn dark" onClick={() => uploader.dismissFinished()} aria-label="Close" disabled={!!active}><X size={20} /></button>
        </span>
      </header>
      {!collapsed && (
        <ul>
          {jobs.map((j) => (
            <li key={j.id}>
              <ItemIcon item={{ type: 'file', name: j.name, mime_type: j.file.type }} />
              <div className="upload-name">
                <span title={j.name}>{j.name}</span>
                {j.status === 'uploading' && <div className="bar"><div style={{ width: `${Math.round(j.progress * 100)}%` }} /></div>}
                {j.status === 'queued' && <small>{j.attempts ? `Retrying (${j.attempts}/${uploader.maxRetries})` : 'Waiting…'}</small>}
                {j.status === 'failed' && <small className="err">{j.error}</small>}
              </div>
              {j.status === 'done' && <Check size={20} color="#188038" aria-label="Uploaded" />}
              {j.status === 'failed' && <AlertCircle size={20} color="#d93025" aria-label="Failed" />}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
