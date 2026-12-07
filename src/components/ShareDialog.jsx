import { useMemo, useState } from 'react';
import Modal from './Modal';
import { useDrive } from '../context/DriveContext';

const RELATIONS = [['viewer', 'Viewer'], ['commenter', 'Commenter'], ['editor', 'Editor']];

function Avatar({ name }) { return <span className="avatar sm">{(name || '?')[0].toUpperCase()}</span>; }

export default function ShareDialog({ item, onClose }) {
  const { profileById, tree, shareItem, setRelation, removeAccess, me, permsFor } = useDrive();
  const [email, setEmail] = useState('');
  const [relation, setRelationState] = useState('viewer');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const perms = permsFor(item);
  const owner = profileById.get(item.owner_id);

  // Access inherited from parent folders (the "parent" edges of the sharing graph)
  const inherited = useMemo(() => {
    const out = [];
    let node = tree.get(item.parent);
    while (node) {
      for (const p of permsFor({ type: 'folder', id: node.id })) out.push({ ...p, via: node.name });
      node = node.parent_id ? tree.get(node.parent_id) : null;
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id, perms.length]);

  const submit = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true); setError('');
    const res = await shareItem(item, email.trim(), relation);
    setBusy(false);
    if (res.error) setError(res.error); else setEmail('');
  };

  return (
    <Modal title={`Share "${item.name}"`} onClose={onClose} width={560} footer={<button className="btn filled" onClick={onClose}>Done</button>}>
      <form className="share-add" onSubmit={submit}>
        <input className="field" type="email" placeholder="Add people by email" value={email} onChange={(e) => setEmail(e.target.value)} aria-label="Email address" autoFocus />
        <select className="field select" value={relation} onChange={(e) => setRelationState(e.target.value)} aria-label="Access level">
          {RELATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <button className="btn filled" disabled={busy || !email.trim()}>Share</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}

      <h3 className="section-label">People with access</h3>
      <ul className="people">
        <li>
          <Avatar name={owner?.name || owner?.email} />
          <div className="person"><strong>{owner?.name || 'Owner'}{item.owner_id === me && ' (you)'}</strong><small>{owner?.email}</small></div>
          <span className="muted">Owner</span>
        </li>
        {perms.map((p) => {
          const pr = profileById.get(p.subject_id);
          return (
            <li key={p.id}>
              <Avatar name={pr?.name || pr?.email} />
              <div className="person"><strong>{pr?.name || 'User'}</strong><small>{pr?.email}</small></div>
              <select className="select plain" value={p.relation} aria-label={`Access for ${pr?.name}`}
                onChange={(e) => e.target.value === 'remove' ? removeAccess(p) : setRelation(p, e.target.value)}>
                {RELATIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                <option value="remove">Remove access</option>
              </select>
            </li>
          );
        })}
        {inherited.map((p) => {
          const pr = profileById.get(p.subject_id);
          return (
            <li key={`i-${p.id}`}>
              <Avatar name={pr?.name || pr?.email} />
              <div className="person"><strong>{pr?.name || 'User'}</strong><small>Inherited from folder "{p.via}"</small></div>
              <span className="muted">{p.relation[0].toUpperCase() + p.relation.slice(1)}</span>
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
