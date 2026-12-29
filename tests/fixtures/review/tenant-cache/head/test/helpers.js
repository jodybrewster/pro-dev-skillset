export function fakeDb(rows) {
  const calls = { findOne: 0 };
  return {
    calls,
    plans: {
      async findOne({ tenantId, code }) {
        calls.findOne += 1;
        return rows.find((r) => r.tenantId === tenantId && r.code === code) ?? null;
      },
    },
  };
}
