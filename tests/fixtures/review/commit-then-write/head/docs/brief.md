# CHK-58: reserve stock when an order is placed

Placing an order must reserve the stock for every item so the warehouse never sells what it does not have.

Facts about the service:

- `placeOrder(db, { tenantId, userId, items })` inserts the order row and returns it.
- `db.transaction(fn)` commits the transaction when `fn` resolves and rolls it back when `fn` throws.
- `db.stock.reserve(tenantId, sku, qty)` and `tx.stock.reserve(tenantId, sku, qty)` both exist. It throws `insufficient stock` when fewer than `qty` units are free.
- The checkout page shows the error and the shopper presses the button again.

Done when: an order for in-stock items reserves each item and an order with an item that is out of stock fails with `insufficient stock`.
