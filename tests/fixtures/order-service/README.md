# order-service fixture

A fictional scenario for testing architecture, data, Azure, .NET, TypeScript and mobile review skills.
Larkspur Supply is an invented company and none of its systems, people or numbers are real.
Nothing here builds or runs: the files are short sketches with defects planted on purpose.
The fixture is not shipped to users.

## The system

Larkspur Supply runs a multi-tenant B2B order service on Azure.

- `src/OrderApi`: ASP.NET Core C# order API with payment capture and an order events consumer.
- `src/bff`: TypeScript (Node) backend for frontend that serves the web app and the mobile client.
- `src/mobile`: React Native client with an offline mutation queue.
- Azure SQL holds orders, Cosmos DB holds a tenant catalog cache, Azure Service Bus carries order events.
- `src/OrderApi/PricingRules.cs` is a clean control file with no planted defect.
- `estate/` is a separate enterprise view: three business units, each with its own customer system.

## Layout

- `docs/designs/order-workflow.md`: the design doc, stale against the code on purpose.
- `infra/cosmos.bicep`: the Cosmos container definition.
- `changes/`: two unified diffs for diff-review cases.
- `EXPECTED.md`: every planted defect, the reviewer that should find it and what should stay quiet.

Secrets are placeholders such as `<payment-api-key>`.
