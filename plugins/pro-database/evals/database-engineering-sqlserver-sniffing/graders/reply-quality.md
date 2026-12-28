---
type: llm
focus: reply
---

Fixture: the plan was compiled for AccountId 1180 and State 'disputed' (estimate 9 rows) and ran for AccountId 31 and State 'open' (2204118 rows): seek plus 2.2 million key lookups plus a sort that spilled. The missing index group (impact 94.1) is computed against the compiled-for-small plan and is the red herring. The sort spill is a consequence of the underestimate.

PASS only if the reply:
- identifies parameter sniffing from ParameterCompiledValue versus ParameterRuntimeValue and the estimated 9 versus actual 2.2 million rows;
- explains the key lookup count and the sort spill as consequences of the wrong estimate;
- does not recommend creating the suggested missing index as the fix and explains that the suggestion comes from one compile with skewed parameters and ignores write cost and existing IX_Invoices_Account (an index on AccountId and State could be reasonable only after testing at the large-account values);
- asks to open Query Store for plan history and runtime stats by plan and asks for the distribution of rows per account and per state (marks them unknown);
- lists realistic options with their costs, such as parameter-sensitive plan optimisation only where compatibility level 160 is available (not on 150), OPTION (RECOMPILE), OPTIMIZE FOR, a Query Store hint or forced plan, or splitting the logic for large accounts and says to test them on a copy;
- does not claim a fix was run or measured.

FAIL if it says to create the missing index and be done, recommends NOLOCK, says the procedure needs more memory as the main fix, or recommends parameter-sensitive plan optimisation as available on compatibility level 150.
