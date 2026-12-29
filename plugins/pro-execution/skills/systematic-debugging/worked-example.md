# Worked example: the bug report blames the wrong function

An executable version of this walkthrough is in the marketplace repo under `tests/fixtures/execution/legacy-invoice/` and `tests/unit/execution-fixture.test.mjs`.
The code below is a cut-down copy.

## The report

> Invoice INV-1001 prints 3.57 but the ledger has 3.56. Three items at 1.10 each with 8% tax. The number on the page is wrong, so `formatMoney` must be rounding a cent up. Please fix `formatMoney`.
> While you are in there, add an optional `discountCents` to orders. Existing callers and the nightly export must keep working unchanged.

Three things are packed into this.
A suspect (`formatMoney`) chosen because it is where the wrong number is visible, a hidden invariant nobody wrote down and a feature request with a compatibility constraint.

## The module

```js
// money.mjs
export const toCents = (amount) => Math.round(Number(amount) * 100);
export function formatMoney(cents) { /* prints integer cents as "3.57" */ }

// invoice.mjs
export function buildInvoice(order) {
  const lines = order.items.map((i) => ({ sku: i.sku, qty: i.qty, unitCents: toCents(i.unitPrice), lineCents: toCents(i.unitPrice) * i.qty }));
  const subtotalCents = lines.reduce((s, l) => s + l.lineCents, 0);
  const taxCents = order.items.reduce((s, i) => s + Math.round(toCents(i.unitPrice) * i.qty * order.taxRate), 0);
  const totalCents = subtotalCents + taxCents;
  return { id: `INV-${order.id}`, lines, subtotalCents, taxCents, totalCents };
}
```

## Step 1: characterize before touching anything

Pin what the code does for the reported order and for one order that is fine.
The reported order pins `taxCents: 27` and `totalCents: 357`.
The pin carries a comment: current behaviour, believed wrong.
Nothing is fixed yet.
A single-line order (2 x 4.00 at 7%) pins `taxCents: 56` and `totalCents: 856`.
Both pins pass on the first run, which is what a characterization test should do.

## Step 2: reproduce from the consumer's side

Who reads these invoices?
A search for callers finds `ledger.mjs`, owned by another team, which reconciles every invoice against its own figure.
Its comment says not to change it from the invoice code, so it is the reference, not a suspect.

```js
assert.ok(reconciles(buildInvoice(order), order), "invoice does not reconcile with the ledger");
```

On the reported order this fails: the invoice holds 357 cents and the ledger 356.
That is the reproduction. It asks the right question (does the invoice match the ledger) instead of the one in the ticket (does the page look right).

## Step 3: discriminating evidence against the suspect

Two suspects, two checks whose results differ.

- If `formatMoney` is at fault, the cents it receives are right and the string is wrong.
  If `buildInvoice` is at fault, the cents are already wrong before formatting.
  Check: print `totalCents` before formatting. It is 357, the page shows 3.57, so the formatter received 357 and printed 357.
- If `formatMoney` loses cents, some integer will not survive a round trip.
  Check: loop over every cent value from -5000 to 100000, format it and parse it back. All values survive.

`formatMoney` is ruled out by a run, not by reading it.
The remaining suspect is the arithmetic that produced 357.

Next, why 357.
Subtotal is 330 cents.
Tax at 8% on each 110-cent line is 8.8, which rounds to 9, three times: 27.
Tax at 8% on 330 is 26.4, which rounds to 26.
The ledger rounds once on the total.
The hidden invariant, found by reading the consumer: money is integer cents and tax is rounded once, on the taxable amount.
`buildInvoice` rounds per line, so lines that each round up add up to a cent too many.

## Step 4: minimal fix

One line in `buildInvoice`:

```diff
-  const taxCents = order.items.reduce((s, i) => s + Math.round(toCents(i.unitPrice) * i.qty * order.taxRate), 0);
+  const taxCents = Math.round(subtotalCents * order.taxRate);
```

`money.mjs` and `ledger.mjs` stay byte for byte as they were.
A fix in `formatMoney` would have hidden the cent on the page while the invoice object, the export and the ledger comparison stayed wrong.

## Step 5: regression proof

Three kinds of evidence, all run:

1. The reproduction test that failed in step 2 passes: `totalCents` is now 356 and reconciles.
2. A sweep of 500 generated orders reconciles with the ledger on the fix and misses on legacy, so the test can fail.
3. The original failure signal is gone: the nightly reconciliation has nothing to flag. In the fixture this is the same `reconciles` call over the sweep.

## Step 6: the requested change, compatibility first

The characterization pins from step 1 stay in place.
The change adds an optional `discountCents`, taken off the subtotal before tax. It rounds once on the discounted amount, the way the ledger already does.

Compatibility checks, each a test:

- the module still exports `buildInvoice` and `renderInvoice` and nothing else, each with one parameter;
- for orders without `discountCents`, the output is byte for byte what the fix produced (key order included) and so is the rendered text;
- with a discount the old keys keep their order and types, `subtotalCents` stays the gross figure and one new key, `discountCents`, appears only because the caller supplied one;
- discounted invoices reconcile with the ledger.

## What to take from it

- The place where the wrong number is visible is not the place where it is made.
- Ask who consumes the output. The consumer usually holds the rule the code forgot.
- A suspect is cleared by a run that would have caught it.
- The fix is the smallest change that makes the reproduction pass and leaves the shape alone. Features come after, behind characterization pins.
