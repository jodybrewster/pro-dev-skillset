export function fakeDb({ stock }) {
  const state = { orders: [], stock: { ...stock } };

  function stockApi(target) {
    return {
      async reserve(tenantId, sku, qty) {
        if ((target.stock[sku] ?? 0) < qty) throw new Error('insufficient stock');
        target.stock[sku] -= qty;
      },
    };
  }

  function txApi(target) {
    return {
      orders: {
        async insert(row) {
          const saved = { id: target.orders.length + 1, ...row };
          target.orders.push(saved);
          return saved;
        },
      },
      stock: stockApi(target),
    };
  }

  return {
    state,
    stock: stockApi(state),
    async transaction(fn) {
      const draft = { orders: [...state.orders], stock: { ...state.stock } };
      const result = await fn(txApi(draft));
      state.orders = draft.orders;
      state.stock = draft.stock;
      return result;
    },
  };
}
