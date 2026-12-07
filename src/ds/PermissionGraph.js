// Feature A: directed graph as a hash-indexed adjacency list plus a reverse index.
//   edge u --relation--> object   (owner | editor | commenter | viewer)
//   parent edge: object -> containing folder (access is inherited through it)
// Edge test O(1) avg · access check O(h) · space O(V + E)
export const RANK = { owner: 4, editor: 3, commenter: 2, viewer: 1 };
export const rank = (r) => RANK[r] || 0;

export class PermissionGraph {
  constructor() {
    this.adj = new Map();      // userId -> Map(objectKey -> relation)
    this.radj = new Map();     // objectKey -> Map(userId -> relation)
    this.parent = new Map();   // objectKey -> parent objectKey
  }
  addEdge(user, obj, relation) {
    if (!this.adj.has(user)) this.adj.set(user, new Map());
    if (!this.radj.has(obj)) this.radj.set(obj, new Map());
    this.adj.get(user).set(obj, relation);
    this.radj.get(obj).set(user, relation);
  }
  removeEdge(user, obj) {
    this.adj.get(user)?.delete(obj);
    this.radj.get(obj)?.delete(user);
  }
  setParent(obj, parentObj) { this.parent.set(obj, parentObj); }
  direct(user, obj) { return this.adj.get(user)?.get(obj); }
  peopleWithAccess(obj) { return [...(this.radj.get(obj) || [])]; }

  // Algorithm 1 (direct edge, then walk up the parent chain). A visited set prevents loops.
  hasAccess(user, obj, need = 'viewer') {
    const seen = new Set();
    let node = obj;
    while (node && !seen.has(node)) {
      seen.add(node);
      if (rank(this.direct(user, node)) >= rank(need)) return true;
      node = this.parent.get(node);
    }
    return false;
  }
  // Which relation gives access, and through which object (for the "inherited" rows in Share)
  inheritedFrom(user, obj) {
    const seen = new Set([obj]);
    let node = this.parent.get(obj);
    while (node && !seen.has(node)) {
      seen.add(node);
      const r = this.direct(user, node);
      if (r) return { node, relation: r };
      node = this.parent.get(node);
    }
    return null;
  }
  // Objects two users have in common: iterate the smaller set, probe the larger. O(min(dA, dB))
  commonObjects(a, b) {
    const A = this.adj.get(a), B = this.adj.get(b);
    if (!A || !B) return [];
    const [small, big] = A.size <= B.size ? [A, B] : [B, A];
    const out = [];
    for (const obj of small.keys()) if (big.has(obj)) out.push(obj);
    return out;
  }
  // Undirected "collaborators" projection derived from the directed graph
  collaborators(user) {
    const out = new Set();
    for (const obj of this.adj.get(user)?.keys() || [])
      for (const other of this.radj.get(obj)?.keys() || []) if (other !== user) out.add(other);
    return [...out];
  }
}
