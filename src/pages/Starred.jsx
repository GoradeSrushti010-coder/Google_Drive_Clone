import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import ItemBrowser from '../components/ItemBrowser';

export default function Starred() {
  const d = useDrive();
  const items = useMemo(() => d.allItems.filter((i) => i.starred && i.owner_id === d.me && d.isLive(i)), [d.allItems, d.tree]);
  return <ItemBrowser items={items} header={<h1 className="page-title">Starred</h1>} emptyTitle="No starred files"
    emptyHint="Add stars to things that you want to easily find later." />;
}
