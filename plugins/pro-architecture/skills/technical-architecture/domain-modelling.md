# Domain modelling

Use this when module boundaries are unclear or two parts of the system keep changing together.
All names below are fictional.

## Bounded contexts

A bounded context is a boundary inside which one model and one vocabulary hold.
The same word can mean different things on each side.
"Customer" in billing is a payer with a tax id.
"Customer" in support is a person with a ticket history.
Do not force one shared `Customer` class across both.

How to find the boundary:

1. List the nouns and verbs used in the brief, the schema and the tickets.
2. Mark every word that means two things.
3. Mark every table that two teams write.
4. Draw a line where the language changes or the owner changes.

| Signal | Likely meaning |
| --- | --- |
| One word, two definitions | Two contexts |
| Two teams edit the same table | Missing boundary or missing owner |
| A change here always needs a change there | Wrong boundary or hidden coupling |
| A module imports half of another | The line is in the wrong place |

## Aggregates

An aggregate is a cluster of objects changed together under one consistency rule.
It has one root.
Outside code holds a reference to the root only.
One transaction changes one aggregate.

```text
Order (root)
  OrderLine[]       changed only through Order
  PaymentAttempt[]  changed only through Order
```

Size rule: keep the aggregate as small as its invariants allow.
A large aggregate means lock contention and slow writes.
A tiny aggregate means an invariant that no code can enforce.

| Question | If yes |
| --- | --- |
| Must these two things be consistent at the instant of commit? | Same aggregate |
| Can one lag the other by seconds? | Separate aggregates, link by id, use an event |
| Do two users often edit them at once? | Split, or version the root |

## Invariants

An invariant is a rule that must be true after every committed change.
Write each one as a sentence and name the single place that enforces it.

- An order total equals the sum of its lines.
  Enforced in `Order.addLine`.
- A shipped order cannot gain a line.
  Enforced in `Order.addLine` through the state check.
- A payment attempt count never exceeds the retry budget.
  Enforced in `Order.recordAttempt`.

An invariant spanning two aggregates is not an invariant of either.
Handle it with an event, a saga or a reconciliation job and say that it is eventually true.

## Dependency direction

```text
interface  ->  application  ->  domain  <-  infrastructure
```

The domain imports nothing from the other layers.
Infrastructure implements interfaces the domain declares.
See [fitness-checks.md](fitness-checks.md) for a check that enforces this.

## Common mistakes

- Modelling tables first and calling the result a domain.
- One god aggregate that holds the whole customer history.
- Cross-context foreign keys that make deletion and migration a joint operation.
- Anemic domain objects with all rules in service classes, so no one place owns an invariant.
- Sharing a database between contexts and calling it integration.
