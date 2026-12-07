import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDrive } from '../context/DriveContext';
import { kindOf } from '../lib/format';
import ItemBrowser from '../components/ItemBrowser';

const TYPES = [['all', 'All'], ['folder', 'Folders'], ['doc', 'Documents'], ['sheet', 'Spreadsheets'], ['slides', 'Presentations'], ['pdf', 'PDFs'], ['image', 'Images'], ['video', 'Videos']];

export default function Search() {
  const [params] = useSearchParams();
  const q = (params.get('q') || '').trim().toLowerCase();
  const [type, setType] = useState('all');
  const d = useDrive();
  const items = useMemo(() => d.allItems.filter((i) => d.isLive(i) && i.name.toLowerCase().includes(q) && (type === 'all' || kindOf(i).key === type)),
    [d.allItems, d.tree, q, type]);
  return (
    <ItemBrowser items={items} header={
      <div className="search-head">
        <h1 className="page-title">Results for “{params.get('q')}”</h1>
        <div className="filters" role="group" aria-label="Filter by type">
          {TYPES.map(([k, l]) => <button key={k} className={`filter ${type === k ? 'on' : ''}`} onClick={() => setType(k)} aria-pressed={type === k}>{l}</button>)}
        </div>
      </div>} emptyTitle="No matches found" emptyHint="Try a different word or remove a filter." />
  );
}
