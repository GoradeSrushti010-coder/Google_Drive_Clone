import { useNavigate } from 'react-router-dom';
import { Sparkles, Users } from 'lucide-react';
import { useDrive } from '../context/DriveContext';
import ItemIcon from './ItemIcon';
import PreviewModal from './PreviewModal';
import { useState } from 'react';

// Feature B: "Suggested folders" and "Suggested files" — top-K from the max-heap
export default function SuggestedSection() {
  const { suggestions, touch, tree } = useDrive();
  const nav = useNavigate();
  const [preview, setPreview] = useState(null);

  const openItem = (item) => {
    touch(item);
    if (item.type === 'folder') nav(`/folders/${item.id}`); else setPreview(item);
  };
  const where = (item) => (item.parent ? tree.get(item.parent)?.name : null) || 'My Drive';

  if (!suggestions.files.length && !suggestions.folders.length) return null;
  return (
    <section className="suggested" aria-label="Suggestions">
      {suggestions.folders.length > 0 && <>
        <h2 className="section-title"><Sparkles size={18} /> Suggested folders</h2>
        <div className="sug-folders">
          {suggestions.folders.map((f) => (
            <button key={f.key} className="sug-folder" onClick={() => openItem(f)}>
              <ItemIcon item={f} size={24} />
              <span className="sug-text"><strong title={f.name}>{f.name}</strong><small>{f.reason}</small></span>
            </button>
          ))}
        </div>
      </>}
      {suggestions.files.length > 0 && <>
        <h2 className="section-title"><Sparkles size={18} /> Suggested files</h2>
        <div className="sug-files">
          {suggestions.files.map((f) => (
            <button key={f.key} className="sug-file" onClick={() => openItem(f)}>
              <span className="sug-thumb"><ItemIcon item={f} size={52} /></span>
              <span className="sug-meta">
                <span className="sug-title"><ItemIcon item={f} size={16} /><strong title={f.name}>{f.name}</strong>{f.share_count > 0 && <Users size={13} className="mini" />}</span>
                <small>{f.reason}</small>
                <small className="sug-where">{where(f)}</small>
              </span>
            </button>
          ))}
        </div>
      </>}
      {preview && <PreviewModal file={preview} onClose={() => setPreview(null)} />}
    </section>
  );
}
