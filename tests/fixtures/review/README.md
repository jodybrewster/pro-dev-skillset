# Review fixtures

Four fictional change sets for grading a code reviewer.
Each case folder holds an answer key written before the code (`ANSWER.json`), the brief the reviewer is handed (`base/docs/brief.md`), the tree before the change (`base/`) and the tree after it (`head/`).
The tests in `head/` pass in every case.

| Case | Kind | What the answer key says |
|---|---|---|
| `tenant-cache` | defect | One Important finding: the cache key omits the tenant id |
| `commit-then-write` | defect | One Important finding: the order commits before the stock reservations |
| `clean-control` | clean | Nothing material; a report of any defect is a false positive |
| `lens-conflict` | conflict | One Important finding under correctness that also settles the performance concern |

`proof/` in a defect case holds a test that fails on `head/` and shows the defect is real.
`tests/unit/review-fixtures.test.mjs` runs both and checks every line the answer keys cite.
`tests/fixtures/review/scripts/build-scaffolds.mjs` writes each case's `scaffold.sh` into `plugins/pro-quality/evals/`; run it after changing a fixture.
