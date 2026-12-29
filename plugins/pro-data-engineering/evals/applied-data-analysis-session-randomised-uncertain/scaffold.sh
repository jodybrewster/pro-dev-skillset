set -e
cat > results.md <<'MD'
# Checkout experiment results

Randomised by session id (50/50 hash of the session id). Ran 21 days from 2026-02-02. Ten metrics were tracked; the primary metric named in the ticket was checkout conversion per session.

| Arm | Sessions | Conversions | Rate |
| --- | --- | --- | --- |
| Control | 20700 | 931 | 4.50% |
| New checkout | 20500 | 1005 | 4.90% |

Distinct logged-in users across both arms: 18300 (sessions per user about 2.25). Users who came back were hashed per session. So some users saw both checkouts.

Daily dashboard note: on day 9 the dashboard turned green for conversion ("p = 0.04"). The test kept running to day 21 by default. The final dashboard shows p about 0.05.
Of the other nine metrics, one (average order value) was also green on day 21. Revenue per session was flat.

Per-user conversion data is available in the warehouse but has not been pulled.
MD
