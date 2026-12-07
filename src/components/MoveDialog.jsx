import { useState } from 'react';
import { ChevronRight, HardDrive } from 'lucide-react';
import Modal from './Modal';
import { useDrive } from '../context/DriveContext';

export default function MoveDialog({ item, onClose }) {
  const { tree, me, can, isLive, moveItem } = useDrive();
  const [target, setTarget] = useState(item.parent ?? null);
  const [open, setOpen] = useState(() => new Set(tree.pathTo(item.parent).map((f) => f.id)));

  const blocked = (f) => item.type === 'folder' && (f.id === item.id || !tree.canMove(item.id, f.id));
  const eligible = (f) => isLive({ ...f, parent: f.parent_id }) && can({ ...f, type: 'folder' }, 'editor');
  const roots = tree.childrenOf(null).filter((f) => f.owner_id === me && eligible(f));

  const Row = ({ f, depth }) => {
    const kids = tree.childrenOf(f.id).filter(eligible);
    const isOpen = open.has(f.id);
    const dis = blocked(f);
    return (
      <>
        <li role="treeitem" aria-expanded={kids.length ? isOpen : undefined}
          className={`tree-row ${target === f.id ? 'sel' : ''} ${dis ? 'dis' : ''}`} style={{ paddingLeft: 12 + depth * 20 }}
          onClick={() => !dis && setTarget(f.id)}>
          <button className="tree-caret" aria-label={isOpen ? 'Collapse' : 'Expand'} style={{ visibility: kids.length ? 'visible' : 'hidden' }}
            onClick={(e) => { e.stopPropagation(); const n = new Set(open); isOpen ? n.delete(f.id) : n.add(f.id); setOpen(n); }}>
            <ChevronRight size={16} style={{ transform: isOpen ? 'rotate(90deg)' : 'none' }} />
          </button>
          <span className="tree-name">{f.name}</span>
        </li>
        {isOpen && kids.map((k) => <Row key={k.id} f={k} depth={depth + 1} />)}
      </>
    );
  };

  return (
    <Modal title={`Move "${item.name}"`} onClose={onClose} width={480}
      footer={<>
        <button className="btn text" onClick={onClose}>Cancel</button>
        <button className="btn text primary" disabled={target === (item.parent ?? null)} onClick={() => { moveItem(item, target); onClose(); }}>Move here</button>
      </>}>
      <ul className="tree" role="tree">
        <li role="treeitem" className={`tree-row ${target === null ? 'sel' : ''}`} onClick={() => setTarget(null)}>
          <HardDrive size={18} /><span className="tree-name">My Drive</span>
        </li>
        {roots.map((f) => <Row key={f.id} f={f} depth={1} />)}
      </ul>
    </Modal>
  );
}
