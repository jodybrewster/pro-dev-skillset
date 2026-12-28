// Offline mutation queue for the React Native client.

export interface Mutation {
  orderId: string;
  field: string;
  value: unknown;
  queuedAt: number;
}

const queue: Mutation[] = [];

export function enqueue(m: Omit<Mutation, 'queuedAt'>): void {
  queue.push({ ...m, queuedAt: Date.now() });
}

export async function flush(api: { patchOrder: (orderId: string, body: unknown) => Promise<void> }): Promise<void> {
  while (queue.length > 0) {
    const m = queue[0];
    try {
      // Send the queued mutation.
      // Drop it from the queue once the server accepts it.
      await api.patchOrder(m.orderId, { [m.field]: m.value });
      queue.shift();
    } catch {
      // Network error: leave the mutation at the head and retry on the next flush.
      return;
    }
  }
}
