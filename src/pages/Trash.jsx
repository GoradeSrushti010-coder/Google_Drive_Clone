import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import ItemBrowser from '../components/ItemBrowser';

export default function Trash() {
  const d = useDrive();
  const items = useMemo(() => d.allItems.filter((i) => i.owner_id === d.me && i.trashed_at && !d.tree.hasTrashedAncestor(i.parent)), [d.allItems, d.tree]);
  return <ItemBrowser mode="trash" items={items} dateOf={(i) => i.trashed_at} dateLabel="Time left"
    header={<h1 className="page-title">Bin</h1>} emptyTitle="Bin is empty" emptyHint="Items moved to the bin will be deleted forever after 30 days." />;
}
