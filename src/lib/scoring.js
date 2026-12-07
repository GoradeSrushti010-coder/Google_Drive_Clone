// Feature B: s(f) = w1·e^(−λΔt) + w2·log(1 + opens) + w3·log(1 + collaborators)
// Δt is measured in days since the item was last opened or modified.
const DAY = 86400000;
export const W = { recency: 3, opens: 1.2, collab: 0.8 };
export const LAMBDA = 0.12;

export function scoreItem(item, act, now = Date.now()) {
  const last = Math.max(act?.last_opened ? +new Date(act.last_opened) : 0, +new Date(item.modified_at));
  const days = Math.max(0, (now - last) / DAY);
  return W.recency * Math.exp(-LAMBDA * days) + W.opens * Math.log1p(act?.open_count || 0) + W.collab * Math.log1p(item.share_count || 0);
}

export function reasonFor(item, act, me, ownerName) {
  const rel = (d) => {
    const days = Math.floor((Date.now() - +new Date(d)) / DAY);
    if (days <= 0) return 'today';
    if (days === 1) return 'yesterday';
    if (days < 7) return `${days} days ago`;
    return new Date(d).toLocaleDateString([], { month: 'short', day: 'numeric' });
  };
  if (act?.last_opened && Date.now() - +new Date(act.last_opened) < 14 * DAY) return `You opened ${rel(act.last_opened)}`;
  if (item.owner_id !== me) return `Shared by ${ownerName}`;
  if (Date.now() - +new Date(item.modified_at) < 14 * DAY) return `You modified ${rel(item.modified_at)}`;
  if (item.share_count > 0) return 'Shared with others';
  return 'Frequently used';
}
