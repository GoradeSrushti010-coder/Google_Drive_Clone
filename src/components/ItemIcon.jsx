import { kindOf } from '../lib/format';

export default function ItemIcon({ item, size = 20 }) {
  const { Icon, color } = kindOf(item);
  return <Icon size={size} color={color} fill={item.type === 'folder' ? color : 'none'} strokeWidth={item.type === 'folder' ? 1.5 : 1.75} aria-hidden="true" />;
}
