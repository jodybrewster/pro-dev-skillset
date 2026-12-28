# C4 diagrams in Mermaid

The C4 model has four levels.
Draw a level only when it answers a question someone has.

## Which level

| Level | Shows | Draw when |
| --- | --- | --- |
| Context | The system, its users and neighbouring systems | New audiences need orientation, or an integration is being added |
| Container | Deployable parts: services, databases, queues | Topology or ownership is in question, almost always worth drawing |
| Component | Modules inside one container | One container is complex or being split |
| Code | Classes and functions | Rarely, the code is the diagram |

Default to context plus container.
Add a component diagram for the one container under change.
Skip code level.

## Context

```mermaid
flowchart TB
  shopper([Shopper])
  support([Support agent])
  shop[Order system]
  payments[[Payment provider]]
  mail[[Email service]]
  shopper -->|places orders| shop
  support -->|views orders| shop
  shop -->|charges cards| payments
  shop -->|sends receipts| mail
```

## Container

```mermaid
flowchart LR
  web[Web app]
  api[Order API]
  worker[Payment worker]
  db[(Orders database)]
  bus{{Message broker}}
  provider[[Payment provider]]
  web -->|HTTPS| api
  api -->|SQL, orders and outbox| db
  api -->|publishes outbox rows| bus
  bus -->|payment.requested| worker
  worker -->|charge with key| provider
  worker -->|SQL, dedupe and status| db
```

## Component

```mermaid
flowchart TB
  subgraph Order API
    http[HTTP handlers]
    app[Order service]
    dom[Order aggregate]
    repo[Order repository]
    relay[Outbox relay]
  end
  http --> app --> dom
  app --> repo
  relay --> repo
```

## Rules for useful diagrams

- Every box has a name and a one-line role.
- Every arrow has a label stating the protocol or the message.
- One diagram, one level.
  Do not mix a database with a class.
- Show boundaries that matter: trust, ownership or deployment.
- Keep to about a dozen nodes.
  Split if more.
- Mark async edges differently from sync ones, for example with a dotted arrow: `a -.->|event| b`.
- Date the diagram or tie it to a commit, since diagrams go stale.
- Store the source in the repository next to the design so it is reviewed with the change.

## Sequence view for a flow

C4 shows structure.
Use a sequence diagram for behaviour over time, such as the retry path.

```mermaid
sequenceDiagram
  participant W as Worker
  participant D as Dedupe table
  participant P as Provider
  W->>D: insert key (unique)
  W->>P: charge (key)
  P--xW: timeout
  W->>P: query by key
  P-->>W: charged
  W->>D: mark done
```

## Check

A reader unfamiliar with the system should answer three questions from the diagrams alone: what runs where, who talks to whom and what happens when one piece is down.
If not, add the missing label or the sequence view.
