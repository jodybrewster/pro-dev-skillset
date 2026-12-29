# Contracts

Read when two parts of a system agree on a shape and one team can change it without the other noticing: an event, a queue message, an HTTP body, a shared file.

## What a contract test proves

It proves that what the producer really emits satisfies what the consumer really reads.
It does not prove that either side behaves correctly.
Behavior belongs to unit and integration tests on each side.

## Consumer-driven

The consumer writes down the fields it reads and their types.
That file lives where the producer's CI can see it.
The producer's build checks its real output against every consumer file and fails when one is no longer satisfied.

- Take the producer output from the real code path, not from a hand-written sample. A consumer test that feeds a sample from the day the consumer was built proves nothing about today.
- Write only what the consumer reads. Extra fields in the message are allowed. A contract that lists every field makes every addition a breaking change.
- Pact is the standard tool for HTTP and message pacts, with a broker and a can-i-deploy gate. It is optional here: the bridged `contract-testing` skill covers it after `/pro-core:pro-dev install`. Without it, a small JSON file and a checker like the one in `tests/fixtures/testing/contract-check.mjs` give the core of it.

## Schema compatibility

A change is backward compatible when every existing reader keeps working.

| Change to a field | Breaks existing readers? |
|---|---|
| Add an optional field | No, if readers ignore unknown fields |
| Add a required field to a request | Yes, for every old caller |
| Remove a field | Yes, for every reader of it |
| Rename a field | Yes. It is a remove plus an add |
| Change a type, including integer to string or cents to a decimal | Yes |
| Change the unit or meaning with the same name and type | Yes, silently. Only a human or a semantic test notices |
| Add a value to an enum a reader switches over | Often yes. Check for exhaustive switches |
| Tighten validation on a request | Yes, for callers that sent the now-invalid value |
| Loosen validation on a response | Yes, for readers that assumed the old range |

A rename is done in three releases: add the new name beside the old one, move every consumer, then remove the old name once no contract requires it.
The `fixed/producer.mjs` in the worked example is the first step.

For HTTP APIs with an OpenAPI description, a schema diff in CI catches the table above before any consumer exists. `oasdiff` is one such tool. It is a project dependency, so mark it optional until it is installed.
For events, keep the schema in a registry or a versioned file and diff it the same way.

## Where this goes wrong

- Both sides share one model class, so a rename updates both and nothing fails. The break appears only for a consumer in another repo or a message already in a queue.
- Messages already in flight or stored keep the old shape for as long as the retention lasts. A reader must handle both until they expire.
- The consumer test mocks the producer with a stub that has the old shape.
- A contract file nobody runs against the real producer. Check that the producer build reads it.

## In a plan

State the contract file, who owns it, which build runs the check and what the check is run against (real output, never a sample).
