# Server-side tagging, enhanced conversions and offline conversions

This is a review and planning reference.
It covers what to expect in an export and what to ask the implementer.
Writing the tags and containers belongs to the coding session or the owner's analytics engineer.
The reply never asks for names, emails, phone numbers or click-level identifiers: aggregate counts and column names are enough.

## Server-side tagging

What it changes: the browser sends data to a server the owner controls, which forwards it to vendors.
Benefits: a first-party context so identifiers live longer in some browsers, less client code, a place to filter and control what leaves the site, resilience to some blocking.
It does not bypass consent: the server must receive and respect the consent state and it does not make blocked or denied traffic measurable.
It adds cost and a new failure point: when the server is down, all downstream tags go quiet.

Checks from exports:

- A step in conversions on the date of a container change.
- Duplicate counts: the same purchase sent from the browser and from the server with no shared event id is counted twice.
  Look for pairs of purchase rows within seconds with different sources or transport and the same order id.
- A transaction id and event id shared across browser and server events is how a platform deduplicates: check both are present and match.
- Latency or dropped events: backend orders against received events by day.

## Enhanced conversions and advanced matching

Idea: send hashed first-party contact data from the conversion form to help a platform match a conversion to an ad interaction.
The hashing and sending happen in the owner's tag configuration.
This plugin does not collect, view or transform that data.

What to check without seeing personal data:

- The match rate or diagnostics percentage the platform reports: ask the owner to paste the percentage, not the data.
- Whether the field mapping is complete (which form fields feed it): ask for field names, not values.
- Whether consent gates the data: a legal and configuration question for the owner.
- A change in conversion count after enablement: expect a rise in matched conversions and a small shift in attribution, not in orders.

## Offline conversion import

Idea: send the outcome of a lead (qualified, closed, revenue) back to the platform, linked by a click identifier or hashed contact data, so bidding can optimise for real outcomes.
Requirements: the click identifier is captured on the landing page and stored with the lead record, the CRM stage change triggers an upload and the upload happens within the vendor's allowed window after the click (read the current limit).

Checks from aggregate data:

- Upload counts by day against closed deals by day: a gap is lost matches or a failed job.
- Lag: the median days from click to import: lag longer than the allowed window drops conversions.
- Conversion value: whether it is revenue, margin or a placeholder: a placeholder breaks value-based bidding.
- A sudden zero: the import job failed or credentials expired.
- Click identifier capture rate on the form: the share of leads with an identifier.

Interpretation traps:

- Imported conversions arrive late, so recent days look worse until they land: do not judge the last weeks of a lead campaign.
- Switching bidding to an imported goal restarts learning: expect a volatile period.
- Importing every lead stage as a conversion trains the platform to find form-fillers, not customers.

## Questions to ask the implementer

1. Which events are sent from the browser and which from the server and do they share an event id?
2. Where is the consent state read and enforced?
3. What is the click identifier capture rate and the import success rate?
4. Who gets an alert when the server container or the import fails?
5. When was each configuration last changed?
