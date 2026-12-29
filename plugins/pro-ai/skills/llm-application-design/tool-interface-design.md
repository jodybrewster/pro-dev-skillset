# Tool interface design

[structured-outputs-and-tools.md](structured-outputs-and-tools.md) covers permissions and approval.
This file covers the other half: whether the model can use the tool correctly.
A safe tool that the model calls wrongly 20 percent of the time is a product defect.
Tool design is closer to writing an API for a new colleague with no context than to writing one for a program.

## Principles

1. Design around tasks the model performs, not around your internal endpoints.
   A model that must call `list_users`, `list_events` and `create_event` to schedule a meeting does three calls and may get one wrong.
   A single `schedule_meeting` tool that takes attendee emails and a window does the lookup in code.
   Merge calls that are always made together.
   Keep calls apart when the model must decide between them.
2. Return what the next decision needs and no more.
   Ids the model never uses, internal timestamps and whole database rows waste context and invite errors.
   Prefer human-readable names beside ids.
   A `detail` or `format` parameter with `concise` and `detailed` values lets the model ask for more only when it needs it.
3. Make errors teach.
   "Error 400" produces a blind retry.
   "end_date must be after start_date; you sent 2026-03-01 and 2026-02-28" produces a correct second call.
   Say what was wrong, what a valid value looks like and what to try next.
4. Make a wrong call hard.
   Use enums for closed sets.
   Use distinct parameter names (`customer_email` over `email` and `user`).
   Reject ambiguous input with a clear error instead of guessing.
5. Name tools so related ones group together.
   Common prefixes by service or resource, such as `crm_`, `calendar_` and `billing_`, help the model choose among dozens of tools.
   Test names and prefixes, because the effect on selection varies by model and set of tools (see [sources.md](sources.md)).
6. Limit the size of responses.
   Paginate, filter and truncate by default with a note that says the output was cut and how to get the rest.
   An unbounded `search` that returns 80,000 tokens damages the rest of the run.
7. Make writes idempotent where you can.
   Accept a client-supplied request id or derive one, so a retry after a timeout does not duplicate an order.
8. Describe each tool as you would brief a new hire.
   State what it is for, when not to use it, what each parameter means with an example value and what the output contains.
   Describe formats that the model will not guess, such as date format, currency units and id patterns.

## Tool description checklist

- One sentence on purpose and one on when to prefer another tool.
- Every parameter has a type, a meaning, a format example and its default.
- Units and time zones are explicit.
- Required and optional parameters are marked.
- Side effects and reversibility are stated.
- The output fields are listed, with what an empty result means.
- Limits (page size, rate, maximum rows) are stated.

## How many tools

Selection accuracy falls as the number of similar tools rises and the descriptions consume context on every call.
There is no universal limit.
Measure selection accuracy on your own task set at 5, 15 and 40 tools.
When the count rises, options include grouping tools into namespaces, exposing only the tools relevant to the current step or a first call that searches the tool catalogue.
Check the provider's current documentation for features that load tool definitions on demand and verify them against your own eval rather than trusting a claim.

## Evaluate the tools themselves

Build a set of realistic tasks that each need one to several tool calls.
Prefer tasks that need the model to chain calls and handle an error, not toy single-call prompts.
Record for each run:

- task success judged by a check of the final state, not by the model's description of it
- number of tool calls and which were redundant
- calls that errored and whether the next call fixed the error
- tokens consumed by tool results
- wall time

Then read the transcripts.
The pattern in the transcripts, such as repeated calls with an invalid date, tells you which description to rewrite.
Change the tool description and re-run the same tasks.
A held-out set of tasks guards against tuning descriptions to the examples you looked at.

## Failure modes

- Wrapping every REST endpoint as a tool.
- Tools that return raw JSON with dozens of unused fields.
- An error string that is a stack trace.
- A `query` parameter that accepts free-form SQL or a shell string, which is a permission problem as well as a usability problem.
- Two tools with overlapping purposes and no note on how they differ.
- Relative references the model cannot resolve, such as "the previous result".
- No cap on a loop that retries the same bad call.

## Difficult case

An agent for a field-service company kept booking technicians on the wrong day.
The suspected cause was the model's weak date reasoning and a bigger model was proposed.
The transcripts showed the `book_visit` tool took `date` as free text, the description said nothing about time zone and the service returned a bare "ok" with the stored date in UTC.
The model saw "ok" and told the customer the visit was booked for the requested local date.
Fix: the tool takes an ISO date and a time zone name, validates both and returns the stored visit in the customer's local time with the technician name.
The retry on the same task set cut the wrong-day failures without changing the model.
This is the finding to look for before blaming the model: the interface hid the error from it.

## What to ask when evidence is missing

If someone reports that the agent "uses tools badly" and offers no transcripts, ask for three failing transcripts, the tool definitions as sent to the model and the tool responses.
Do not recommend a model change or a new framework before reading them.
