set -e
cat > requirements.md <<'MD'
# Brightwell Payments data requirements

Current store: PostgreSQL 15 (one primary, one replica), a team of five who know SQL and nothing else. No graph skills in the team.

## R1 Org chart
About 3,000 employees. Query: "all reports under manager X, up to 4 levels", run a few hundred times a day by an internal tool. p95 under 1 second is enough.

## R2 Fraud rings
About 40M accounts, 600M edges (shared device, shared card, shared address, transfer between accounts), growing 5 percent a month.
Query: during a payout decision, find every account within 5 hops of the applicant that has a confirmed fraud flag, via any mix of edge types.
Peak 50 decisions per second. Decision budget 250 ms at p95 for this query. Edge types are added every quarter by the risk team.
A prototype recursive CTE on a 5M-edge sample took 30 s for a 5-hop query.
Edges are written continuously from the payments service. A 5 second delay in a new edge being visible is acceptable.

## Not known
Backup and restore objectives, the cost of running a second database and who would be on call for it.
MD
