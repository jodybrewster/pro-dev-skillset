# Sources

Checked 2026-12-28 with `curl -sL`.
The guidance is written in our own words.

| Page | Used for |
|---|---|
| https://sre.google/workbook/implementing-slos/ | SLI and SLO method, error budgets |
| https://sre.google/workbook/alerting-on-slos/ | Burn-rate alerts with long and short windows. The example table in [slos-and-alerting.md](slos-and-alerting.md) (2 percent over 1 hour at 14.4, 5 percent over 6 hours at 6, 10 percent over 3 days at 1) comes from this page. It is an example and not a recommendation for any service |
| https://sre.google/workbook/postmortem-culture/ | Blameless postmortems |
| https://opentelemetry.io/docs/concepts/context-propagation/ | `traceparent` and propagation across services |
| https://opentelemetry.io/docs/concepts/sampling/ | Head and tail sampling and their costs |
| https://opentelemetry.io/docs/concepts/semantic-conventions/ | Standard attribute names |

Capacity and recovery drill guidance rests on general practice and was not fetched.
Check current documentation for the OpenTelemetry SDK and convention versions before naming attributes.
