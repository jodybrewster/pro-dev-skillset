# Fitness checks

A fitness function is a check that fails when the architecture drifts from the design.
A rule that no check enforces is a wish.
Pick the check that matches the language and run it in CI or a pre-push step.

## Which checks

| Design rule | Check type |
| --- | --- |
| Domain imports nothing from infrastructure | Dependency rule |
| No cycles between modules | Cycle detection |
| Only the `payments` module calls the provider SDK | Import restriction |
| Public events stay compatible | Contract test or schema compatibility check |
| Endpoint p95 under the agreed budget | Latency test with a stated budget |
| Every outbound call has a timeout | Static search or lint rule |
| No migration drops a column in the same release that stops using it | Migration lint |

## dependency-cruiser (JavaScript and TypeScript)

```javascript
// .dependency-cruiser.cjs
module.exports = {
  forbidden: [
    {
      name: "domain-is-pure",
      severity: "error",
      from: { path: "^src/domain" },
      to: { path: "^src/(infrastructure|interface)" },
    },
    {
      name: "no-circular",
      severity: "error",
      from: {},
      to: { circular: true },
    },
  ],
};
```

Run: `npx depcruise src --config .dependency-cruiser.cjs`.

## ArchUnit (Java)

```java
@ArchTest
static final ArchRule domainIsPure =
    noClasses().that().resideInAPackage("..domain..")
        .should().dependOnClassesThat().resideInAnyPackage("..infrastructure..", "..interface..");

@ArchTest
static final ArchRule noCycles =
    slices().matching("com.example.shop.(*)..").should().beFreeOfCycles();
```

## Plain script check

When no tool fits, a script is enough:

```bash
# fail if domain code imports infrastructure
if grep -rEn "from ['\"].*infrastructure" src/domain; then
  echo "domain imports infrastructure" >&2
  exit 1
fi
```

## Latency budget

A budget is a decision, so the number comes from the owner, not from the author of the check.

```javascript
// k6 style threshold, budget value supplied by the owner
export const options = {
  thresholds: { http_req_duration: ["p(95)<BUDGET_MS"] },
};
```

Replace `BUDGET_MS` with the agreed figure.
If none is agreed, list "latency budget" as an open question and do not invent one.

## Contract check

- Keep a recorded example of each event and response.
- On every change, validate new output against the old schema and old examples against the new reader.
- Fail on a removed field, a narrowed type or a changed meaning that a test can detect.

## Writing a good check

- It fails on a real violation and passes on the current code.
  Prove both by introducing a violation once.
- The message says which rule broke and where.
- It runs in under a minute so people keep it on.
- An exception is a named entry with a reason and an owner, not a wider glob.

## Where to run

| Check | Where |
| --- | --- |
| Dependency and cycle rules | Pre-push and CI |
| Contract tests | CI |
| Latency tests | Scheduled or before release, not on every commit |
| Migration lint | CI |

List each check in the design with its command and the rule it guards.
