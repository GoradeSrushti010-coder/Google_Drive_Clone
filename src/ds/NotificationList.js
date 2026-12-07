// Feature C: append-only doubly linked list for notification history, plus a hash map
// (notification id -> list node) so marking one alert read is O(1).
export class NotificationList {
  constructor() {
    this.head = null;
    this.tail = null;
    this.size = 0;
    this.byId = new Map();
    this.unread = 0;
  }
  append(item) {                                   // O(1)
    if (this.byId.has(item.id)) return;
    const node = { item, prev: this.tail, next: null };
    if (this.tail) this.tail.next = node; else this.head = node;
    this.tail = node;
    this.byId.set(item.id, node);
    this.size++;
    if (!item.is_read) this.unread++;
  }
  markRead(id) {                                   // O(1): flip flag, decrement counter
    const node = this.byId.get(id);
    if (node && !node.item.is_read) {
      node.item = { ...node.item, is_read: true };
      this.unread--;
      return true;
    }
    return false;
  }
  markAllRead() {                                  // single assignment of the counter
    for (let n = this.tail; n; n = n.prev) if (!n.item.is_read) n.item = { ...n.item, is_read: true };
    this.unread = 0;
  }
  newestFirst() {                                  // bidirectional scrolling: walk backwards from tail
    const out = [];
    for (let n = this.tail; n; n = n.prev) out.push(n.item);
    return out;
  }
}
