import { useParams } from 'react-router-dom';
import { useMemo } from 'react';
import { useDrive } from '../context/DriveContext';
import ItemBrowser from '../components/ItemBrowser';
import Breadcrumbs from '../components/Breadcrumbs';
import NotFound from './NotFound';

// My Drive root (/drive) and any folder (/folders/:id)
export default function Browse() {
  const { id } = useParams();
  const d = useDrive();
  const folder = id ? d.tree.get(id) : null;
  const items = useMemo(
    () => d.allItems.filter((i) => d.isLive(i) && (id ? i.parent === id : i.parent === null && i.owner_id === d.me)),
    [d.allItems, d.tree, id]);

  if (id && (!folder || d.tree.hasTrashedAncestor(id))) return <NotFound message="This folder isn't available. It may be in the bin or you may not have access." />;

  let crumbs = [{ label: 'My Drive' }];
  if (folder) {
    const path = d.tree.pathTo(id);
    const mine = path[0].owner_id === d.me && !path[0].parent_id;
    crumbs = [mine ? { label: 'My Drive', to: '/drive' } : { label: 'Shared with me', to: '/shared' },
      ...path.map((f) => ({ label: f.name, to: `/folders/${f.id}` }))];
  }
  const editable = !folder || d.can({ ...folder, type: 'folder' }, 'editor');

  return (
    <ItemBrowser key={id || 'root'} items={items} header={<Breadcrumbs crumbs={crumbs} />} uploadParent={editable ? (id || null) : undefined}
      emptyTitle="Drop files here" emptyHint='Or use the "New" button.' />
  );
}
