import { useEffect, useState } from 'react';
import { X, Download } from 'lucide-react';
import { useDrive } from '../context/DriveContext';
import { kindOf } from '../lib/format';
import ItemIcon from './ItemIcon';

export default function PreviewModal({ file, onClose }) {
  const { signedUrl, downloadFile } = useDrive();
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState('');
  const [text, setText] = useState(null);
  const kind = kindOf(file).key;
  const isText = (file.mime_type || '').startsWith('text/') || ['json', 'md', 'csv', 'txt'].includes(file.name.split('.').pop());

  useEffect(() => {
    let alive = true;
    signedUrl(file).then(async (u) => {
      if (!alive) return;
      setUrl(u);
      if (isText && file.size < 500000) { try { setText(await (await fetch(u)).text()); } catch { /* fall back to download */ } }
    }).catch((e) => alive && setErr(e.message));
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => { alive = false; window.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  return (
    <div className="preview" role="dialog" aria-modal="true" aria-label={`Preview ${file.name}`}>
      <header>
        <button className="icon-btn light" onClick={onClose} aria-label="Close preview"><X size={22} /></button>
        <ItemIcon item={file} />
        <span className="preview-name">{file.name}</span>
        <button className="icon-btn light" onClick={() => downloadFile(file)} aria-label="Download"><Download size={22} /></button>
      </header>
      <div className="preview-stage" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
        {err && <p className="preview-msg">{err}</p>}
        {!url && !err && <p className="preview-msg">Loading…</p>}
        {url && kind === 'image' && <img src={url} alt={file.name} />}
        {url && kind === 'video' && <video src={url} controls autoPlay />}
        {url && kind === 'audio' && <audio src={url} controls autoPlay />}
        {url && kind === 'pdf' && <iframe src={url} title={file.name} />}
        {url && text !== null && <pre className="preview-text">{text}</pre>}
        {url && !['image', 'video', 'audio', 'pdf'].includes(kind) && text === null && (
          <div className="preview-msg">
            <p>No preview available for this file type.</p>
            <button className="btn filled" onClick={() => downloadFile(file)}>Download</button>
          </div>
        )}
      </div>
    </div>
  );
}
