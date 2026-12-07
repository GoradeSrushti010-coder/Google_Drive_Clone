import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  List, LayoutGrid, MoreVertical, Star, Users, ArrowUp, Download, Share2, Pencil, FolderInput, Trash2,
  RotateCcw, FolderOpen, Eye, X, Folder, UploadCloud,
} from 'lucide-react';
import { useDrive } from '../context/DriveContext';
import { formatBytes, formatDate, daysLeftInTrash } from '../lib/format';
import { collectDropped } from '../lib/dropFiles';
import ItemIcon from './ItemIcon';
import ContextMenu from './ContextMenu';
import PromptDialog from './PromptDialog';
import ShareDialog from './ShareDialog';
import MoveDialog from './MoveDialog';
import PreviewModal from './PreviewModal';
import ConfirmDialog from './ConfirmDialog';

const INTERNAL = 'application/x-drive-item';

export default function ItemBrowser({
  items, header, mode = 'drive', uploadParent, defaultSort, dateLabel = 'Last modified', dateOf, emptyTitle = 'Nothing here yet', emptyHint,
}) {
  const d = useDrive();
  const nav = useNavigate();
  const [view, setView] = useState(() => localStorage.getItem('drive-view') || 'list');
  const [selKey, setSelKey] = useState(null);
  const [menu, setMenu] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [sort, setSort] = useState(defaultSort || { by: 'name', dir: 1 });
  const [dropKey, setDropKey] = useState(null);
  const [fileDrag, setFileDrag] = useState(false);

  const inBin = mode === 'trash';
  const dateFor = dateOf || ((i) => i.modified_at);
  const setViewMode = (v) => { setView(v); localStorage.setItem('drive-view', v); };

  const sorted = useMemo(() => {
    const cmp = {
      name: (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }),
      date: (a, b) => +new Date(dateFor(a)) - +new Date(dateFor(b)),
      size: (a, b) => (a.size || 0) - (b.size || 0),
    }[sort.by];
    return [...items].sort((a, b) => (a.type !== b.type ? (a.type === 'folder' ? -1 : 1) : cmp(a, b) * sort.dir));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, sort]);

  const sel = sorted.find((i) => i.key === selKey) || null;
  const folders = sorted.filter((i) => i.type === 'folder');
  const files = sorted.filter((i) => i.type === 'file');

  const open = (item) => {
    if (inBin) return d.notify("Can't open items in the bin. Restore it first.");
    d.touch(item);
    if (item.type === 'folder') nav(`/folders/${item.id}`);
    else setDialog({ kind: 'preview', item });
  };

  const menuFor = (item) => {
    const owner = d.isOwner(item), editor = d.can(item, 'editor');
    if (inBin) return [
      { label: 'Restore', icon: RotateCcw, onClick: () => d.restoreItem(item) },
      { label: 'Delete forever', icon: Trash2, onClick: () => setDialog({ kind: 'purge', items: [item] }) },
    ];
    return [
      { label: 'Open', icon: item.type === 'folder' ? FolderOpen : Eye, onClick: () => open(item) },
      item.type === 'file' && { label: 'Download', icon: Download, onClick: () => d.downloadFile(item) },
      { divider: true },
      { label: 'Share', icon: Share2, disabled: !owner, onClick: () => setDialog({ kind: 'share', item }) },
      { label: item.starred ? 'Remove from starred' : 'Add to starred', icon: Star, disabled: !owner, onClick: () => d.toggleStar(item) },
      { divider: true },
      { label: 'Rename', icon: Pencil, disabled: !editor, onClick: () => setDialog({ kind: 'rename', item }) },
      { label: 'Move to', icon: FolderInput, disabled: !editor, onClick: () => setDialog({ kind: 'move', item }) },
      { divider: true },
      { label: 'Move to bin', icon: Trash2, disabled: !owner, onClick: () => d.trashItem(item) },
    ].filter(Boolean);
  };

  const openMenu = (e, item) => { e.preventDefault(); e.stopPropagation(); setSelKey(item.key); setMenu({ x: e.clientX, y: e.clientY, item }); };

  // ---- drag and drop: move items between folders, or drop files/folders from the computer ----
  const startDrag = (e, item) => { e.dataTransfer.setData(INTERNAL, JSON.stringify({ type: item.type, id: item.id })); e.dataTransfer.effectAllowed = 'move'; };
  const hasType = (e, t) => [...(e.dataTransfer?.types || [])].includes(t);
  const folderDrop = (item) => item.type === 'folder' && !inBin ? {
    onDragOver: (e) => { if (hasType(e, INTERNAL) || hasType(e, 'Files')) { e.preventDefault(); e.stopPropagation(); setDropKey(item.key); } },
    onDragLeave: () => setDropKey(null),
    onDrop: async (e) => {
      e.preventDefault(); e.stopPropagation(); setDropKey(null); setFileDrag(false);
      if (!d.can(item, 'editor')) return d.notify("You don't have permission to add items to this folder.");
      if (hasType(e, INTERNAL)) {
        const { type, id } = JSON.parse(e.dataTransfer.getData(INTERNAL));
        const moved = (type === 'file' ? d.fileIndex : d.folderIndex).get(id);
        if (moved) d.moveItem({ ...moved, type, parent: type === 'file' ? moved.folder_id : moved.parent_id }, item.id);
      } else d.uploadEntries(await collectDropped(e.dataTransfer), item.id);
    },
  } : {};
  const area = uploadParent === undefined ? {} : {
    onDragOver: (e) => { if (hasType(e, 'Files')) { e.preventDefault(); setFileDrag(true); } },
    onDragLeave: (e) => { if (e.currentTarget === e.target) setFileDrag(false); },
    onDrop: async (e) => { e.preventDefault(); setFileDrag(false); d.uploadEntries(await collectDropped(e.dataTransfer), uploadParent); },
  };

  const rowProps = (item) => ({
    tabIndex: 0,
    draggable: !inBin && d.can(item, 'editor'),
    onDragStart: (e) => startDrag(e, item),
    onClick: (e) => { e.stopPropagation(); setSelKey(item.key); },
    onDoubleClick: () => open(item),
    onContextMenu: (e) => openMenu(e, item),
    onKeyDown: (e) => { if (e.key === 'Enter') open(item); if (e.key === 'Delete' && d.isOwner(item) && !inBin) d.trashItem(item); },
    'aria-selected': selKey === item.key,
    ...folderDrop(item),
  });

  const sortBy = (by) => setSort((s) => (s.by === by ? { by, dir: -s.dir } : { by, dir: 1 }));
  const SortHead = ({ by, children, className }) => (
    <button className={`th ${className || ''}`} onClick={() => sortBy(by)} aria-label={`Sort by ${children}`}>
      {children}{sort.by === by && <ArrowUp size={14} style={{ transform: sort.dir < 0 ? 'rotate(180deg)' : 'none' }} />}
    </button>
  );

  const toolbar = sel ? (
    <div className="selbar" role="toolbar" aria-label="Actions for selected item">
      <button className="icon-btn" onClick={() => setSelKey(null)} aria-label="Clear selection"><X size={20} /></button>
      <span className="sel-count">1 selected</span>
      {inBin ? <>
        <button className="icon-btn" title="Restore" aria-label="Restore" onClick={() => d.restoreItem(sel)}><RotateCcw size={20} /></button>
        <button className="icon-btn" title="Delete forever" aria-label="Delete forever" onClick={() => setDialog({ kind: 'purge', items: [sel] })}><Trash2 size={20} /></button>
      </> : <>
        <button className="icon-btn" title="Share" aria-label="Share" disabled={!d.isOwner(sel)} onClick={() => setDialog({ kind: 'share', item: sel })}><Share2 size={20} /></button>
        {sel.type === 'file' && <button className="icon-btn" title="Download" aria-label="Download" onClick={() => d.downloadFile(sel)}><Download size={20} /></button>}
        <button className="icon-btn" title="Move to" aria-label="Move to" disabled={!d.can(sel, 'editor')} onClick={() => setDialog({ kind: 'move', item: sel })}><FolderInput size={20} /></button>
        <button className="icon-btn" title="Star" aria-label="Toggle star" disabled={!d.isOwner(sel)} onClick={() => d.toggleStar(sel)}><Star size={20} fill={sel.starred ? '#f9ab00' : 'none'} color={sel.starred ? '#f9ab00' : 'currentColor'} /></button>
        <button className="icon-btn" title="Move to bin" aria-label="Move to bin" disabled={!d.isOwner(sel)} onClick={() => d.trashItem(sel)}><Trash2 size={20} /></button>
      </>}
    </div>
  ) : header;

  const NameCell = ({ item }) => (
    <span className="name-cell">
      <ItemIcon item={item} />
      <span className="name-text" title={item.name}>{item.name}</span>
      {item.share_count > 0 && <Users size={14} className="mini" aria-label="Shared" />}
      {item.starred && <Star size={14} className="mini" fill="#5f6368" aria-label="Starred" />}
    </span>
  );

  return (
    <div className={`browser ${fileDrag ? 'drag-active' : ''}`} {...area} onClick={() => setSelKey(null)}>
      <div className="browser-head">
        <div className="head-left">{toolbar}</div>
        <div className="view-toggle" role="group" aria-label="Layout">
          <button className={view === 'list' ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setViewMode('list'); }} aria-label="List layout" aria-pressed={view === 'list'}><List size={20} /></button>
          <button className={view === 'grid' ? 'on' : ''} onClick={(e) => { e.stopPropagation(); setViewMode('grid'); }} aria-label="Grid layout" aria-pressed={view === 'grid'}><LayoutGrid size={20} /></button>
        </div>
      </div>

      {inBin && items.length > 0 && (
        <div className="bin-note">
          Items in the bin are deleted forever after 30 days.
          <button className="btn text primary" onClick={() => setDialog({ kind: 'purge', items: items.filter((i) => d.isOwner(i)) })}>Empty bin</button>
        </div>
      )}

      {sorted.length === 0 ? (
        <div className="empty">
          <div className="empty-art">{inBin ? <Trash2 size={56} /> : <Folder size={56} />}</div>
          <h2>{emptyTitle}</h2>
          {emptyHint && <p>{emptyHint}</p>}
        </div>
      ) : view === 'list' ? (
        <div className="list" role="table" aria-label="Files and folders">
          <div className="row head" role="row">
            <SortHead by="name" className="c-name">Name</SortHead>
            <span className="c-owner th">Owner</span>
            <SortHead by="date" className="c-date">{dateLabel}</SortHead>
            <SortHead by="size" className="c-size">File size</SortHead>
            <span className="c-act" />
          </div>
          {sorted.map((item) => (
            <div key={item.key} {...rowProps(item)} role="row" className={`row ${selKey === item.key ? 'selected' : ''} ${dropKey === item.key ? 'drop' : ''}`}>
              <span className="c-name"><NameCell item={item} /></span>
              <span className="c-owner">{d.nameOf(item.owner_id)}</span>
              <span className="c-date">{inBin ? `${daysLeftInTrash(item.trashed_at)} days left` : formatDate(dateFor(item))}</span>
              <span className="c-size">{item.type === 'file' ? formatBytes(item.size) : '—'}</span>
              <span className="c-act">
                <button className="icon-btn" aria-label={`More actions for ${item.name}`} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu({ preventDefault() {}, stopPropagation() {}, clientX: r.left - 160, clientY: r.bottom }, item); }}><MoreVertical size={20} /></button>
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-view">
          {folders.length > 0 && <>
            <h3 className="section-label">Folders</h3>
            <div className="chips">
              {folders.map((item) => (
                <div key={item.key} {...rowProps(item)} role="button" className={`chip ${selKey === item.key ? 'selected' : ''} ${dropKey === item.key ? 'drop' : ''}`}>
                  <NameCell item={item} />
                  <button className="icon-btn" aria-label={`More actions for ${item.name}`} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu({ preventDefault() {}, stopPropagation() {}, clientX: r.left - 160, clientY: r.bottom }, item); }}><MoreVertical size={18} /></button>
                </div>
              ))}
            </div>
          </>}
          {files.length > 0 && <>
            <h3 className="section-label">Files</h3>
            <div className="cards">
              {files.map((item) => (
                <div key={item.key} {...rowProps(item)} role="button" className={`card ${selKey === item.key ? 'selected' : ''}`}>
                  <div className="card-top"><NameCell item={item} />
                    <button className="icon-btn" aria-label={`More actions for ${item.name}`} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu({ preventDefault() {}, stopPropagation() {}, clientX: r.left - 160, clientY: r.bottom }, item); }}><MoreVertical size={18} /></button>
                  </div>
                  <div className="card-thumb"><ItemIcon item={item} size={56} /></div>
                </div>
              ))}
            </div>
          </>}
        </div>
      )}

      {fileDrag && <div className="drop-overlay"><UploadCloud size={48} /><strong>Drop files or folders to upload</strong></div>}

      {menu && <ContextMenu x={menu.x} y={menu.y} items={menuFor(menu.item)} onClose={() => setMenu(null)} />}
      {dialog?.kind === 'rename' && <PromptDialog title="Rename" initial={dialog.item.name} onSubmit={(n) => d.renameItem(dialog.item, n)} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'share' && <ShareDialog item={dialog.item} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'move' && <MoveDialog item={dialog.item} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'preview' && <PreviewModal file={dialog.item} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'purge' && (
        <ConfirmDialog title={dialog.items.length === 1 ? `Delete "${dialog.items[0].name}" forever?` : 'Empty bin?'}
          message="Items you delete forever can't be restored." onConfirm={() => d.deleteForever(dialog.items)} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}
