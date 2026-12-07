// Feature C: FIFO queue as a singly linked list with head and tail pointers. enqueue / dequeue: O(1).
export class Queue {
  constructor() { this.head = null; this.tail = null; this.size = 0; }
  get isEmpty() { return this.size === 0; }
  enqueue(value) {
    const node = { value, next: null };
    if (this.tail) this.tail.next = node; else this.head = node;
    this.tail = node;
    this.size++;
  }
  dequeue() {
    if (!this.head) return undefined;
    const node = this.head;
    this.head = node.next;
    if (!this.head) this.tail = null;
    this.size--;
    return node.value;
  }
  peek() { return this.head ? this.head.value : undefined; }
}
