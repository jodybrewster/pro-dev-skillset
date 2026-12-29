# SQL Server plans, Query Store and parameter sniffing

Return to [SKILL.md](SKILL.md) for the rules.
Applies to SQL Server and Azure SQL.
Features below depend on version, compatibility level and tier: check current documentation for the one in use.

## Capture it properly

- Prefer the actual execution plan (it has `RunTimeInformation`) over the estimated plan.
  A cached plan from `sys.dm_exec_query_plan` has run-time counters only through `sys.dm_exec_query_plan_stats` where lightweight profiling is available.
- Query Store keeps plans and run-time statistics per query over intervals.
  Use it to compare what the query did before and after a change, which no single plan can show.
- Record the compatibility level.
  It selects the cardinality estimator version and optimizer behaviour.
- Record the parameters: the compiled value and the runtime value both appear in the plan.

## Reading a plan

1. Start at the statement header: `StatementEstRows`, `CompileTime`, `CompileMemory`, `StatementOptmLevel`, `StatementOptmEarlyAbortReason`.
   `TimeOut` or `MemoryLimitExceeded` as an early abort reason means the plan is not a thorough search.
2. Find the thick arrows and the operators with the highest cost, then compare `ActualRows` with `EstimateRows` times the estimated executions at each.
   `EstimateRows` is per execution and `ActualRows` is the total over all executions.
   SSMS 18.5 and later label them "Estimated Number of Rows Per Execution" and "Actual Number of Rows for All Executions".
   `ActualExecutions` says how often the operator ran.
   The plan shows the estimated executions as `EstimateExecutions` or "Estimated Number of Executions" where it has them.
   Do not multiply `ActualRows` by `ActualExecutions` again.
3. Read the warnings on operators: spill to tempdb (`SpillToTempDb`), `NoJoinPredicate`, `PlanAffectingConvert`, `ColumnsWithNoStatistics`, memory grant excess or shortfall.
4. Look at the `ParameterList`: `ParameterCompiledValue` against `ParameterRuntimeValue`.
   If they differ and the shapes of the data differ, sniffing is a candidate.
5. Look at `Missing Indexes` last.
   It is a hint from one compile, with no knowledge of existing indexes, write cost or other queries.
6. Check the memory grant: `MemoryGrantInfo` with `GrantedMemory`, `MaxUsedMemory` and `DesiredMemory`.
   A grant far above use wastes memory and can queue other queries (`RESOURCE_SEMAPHORE` waits).
   A grant too small spills.

## Parameter sniffing

The engine compiles a plan with the first parameter values it sees and reuses it.
That is a feature when the data is uniform and a fault when the values are skewed.

Signature:

- Same query text, fast for some values and slow for others.
- Plan shape is right for the compiled value and wrong for the runtime value, for example a nested loop with a seek for a rare status, run against a status that holds 40 percent of the table.
- Restarting, `sp_recompile` or a statistics update changes who is fast.
  That "fix" is evidence for sniffing and not a cure.

Options, in the order to consider them:

| Option | Use when | Cost |
| --- | --- | --- |
| Parameter-sensitive plan optimisation (compat level 160, Azure SQL) | The skew is on an equality predicate and the version has it | Check current docs for limits and the plans it makes |
| `OPTION (RECOMPILE)` | The query is not run very often or compile time is small against run time | CPU on every call and no cached plan history |
| `OPTION (OPTIMIZE FOR (@p = value))` | One value is the real workload | Wrong for the others |
| `OPTION (OPTIMIZE FOR UNKNOWN)` | A middling plan is better than a bimodal one | Plans from average density, rarely best |
| Query Store hint (`sp_query_store_set_hints`) | The text cannot change, the version supports it | Hint rides on query id, review after changes |
| Force a plan in Query Store | A known good plan exists and a regression must stop now | Can fail to apply after schema change, hides the underlying skew |
| Split the procedure or branch on a selectivity test | The two shapes are distinct and permanent | Code change, more plans to own |
| Better statistics or a filtered statistic | The estimate is wrong for a reason a statistic can fix | Maintenance |
| Covering index that removes the key lookups | The query is hot enough to pay for the write and storage cost and the lookup versus scan tipping point is what makes it sniffing-sensitive | Wider index, more write cost, must be tested at the small and the large parameter values |

Never recommend `OPTION (RECOMPILE)` or `OPTIMIZE FOR UNKNOWN` as a reflex without saying what they cost.

## Plan regressions and Query Store

1. Open the regressed queries report or query `sys.query_store_plan` and `sys.query_store_runtime_stats` for the query across the intervals around the change.
2. Compare plan ids: did the plan change, or did the same plan get slower?
   Same plan and slower means data, blocking, memory or a resource change, not the optimizer.
3. If the plan changed, find the trigger: statistics update, index change, upgrade, compatibility level change, schema change, a recompile after a restart.
4. Check wait statistics for the query where Query Store waits are on.
   A plan that reads the same rows and waits on locks is a blocking problem.
5. Choose between forcing the old plan, fixing the cause or accepting the new plan.
   Record the forced plan as debt with an owner.
   Check current documentation for automatic plan correction on the version.

## Statistics

- Auto-update triggers on a modification threshold that is a fraction of the rows on older compat levels and shrinks with table size from compat level 130 (dynamic threshold).
  A large table can still go a long time between updates.
- The histogram has at most 200 steps.
  Skew beyond that is invisible to the optimizer.
- Ascending keys (identity, dates) put new values beyond the last histogram step, so the estimate for recent rows is low until the next update.
- Sampled statistics miss skew.
  `UPDATE STATISTICS ... WITH FULLSCAN` for a suspect statistic and compare the plan.
- Inspect with `DBCC SHOW_STATISTICS` and `sys.dm_db_stats_properties` (rows, rows sampled, modification counter, last updated).
- Multi-column correlation is not captured except through the density vector on a multi-column statistic.
  Check how the estimator version treats correlation: check current documentation.

## Worked example: sniffing with a tempting missing index

Fictional company Larkspur Supply, SQL Server 2019 compat 150.
The procedure `dbo.OpenOrdersForTenant @TenantId, @Status` is slow for tenant 17 and fast for tenant 902.
An actual plan for tenant 17 (trimmed):

```xml
<StmtSimple StatementText="SELECT o.OrderId, o.Total FROM dbo.Orders o WHERE o.TenantId = @TenantId AND o.Status = @Status ORDER BY o.CreatedAt DESC"
            StatementEstRows="12" StatementOptmLevel="FULL" StatementSubTreeCost="0.0182">
  <QueryPlan CachedPlanSize="32" CompileTime="2" CompileCPU="2" CompileMemory="256">
    <MissingIndexes>
      <MissingIndexGroup Impact="96.8">
        <MissingIndex Database="[Larkspur]" Schema="[dbo]" Table="[Orders]">
          <ColumnGroup Usage="EQUALITY"><Column Name="[Status]"/><Column Name="[TenantId]"/></ColumnGroup>
          <ColumnGroup Usage="INCLUDE"><Column Name="[Total]"/><Column Name="[CreatedAt]"/></ColumnGroup>
        </MissingIndex>
      </MissingIndexGroup>
    </MissingIndexes>
    <RelOp NodeId="1" PhysicalOp="Nested Loops" LogicalOp="Inner Join" EstimateRows="12">
      <RunTimeInformation>
        <RunTimeCountersPerThread Thread="0" ActualRows="1840233" ActualExecutions="1" ActualElapsedms="9120"/>
      </RunTimeInformation>
      <RelOp NodeId="2" PhysicalOp="Index Seek" LogicalOp="Index Seek" EstimateRows="12" EstimateExecutions="1">
        <RunTimeInformation>
          <RunTimeCountersPerThread Thread="0" ActualRows="1840233" ActualExecutions="1"/>
        </RunTimeInformation>
      </RelOp>
      <RelOp NodeId="3" PhysicalOp="Key Lookup" LogicalOp="Key Lookup" EstimateRows="1" EstimateExecutions="12">
        <RunTimeInformation>
          <RunTimeCountersPerThread Thread="0" ActualRows="1840233" ActualExecutions="1840233"/>
        </RunTimeInformation>
      </RelOp>
    </RelOp>
    <ParameterList>
      <ColumnReference Column="@Status" ParameterDataType="varchar(20)"
          ParameterCompiledValue="'cancelled'" ParameterRuntimeValue="'open'"/>
      <ColumnReference Column="@TenantId" ParameterDataType="int"
          ParameterCompiledValue="902" ParameterRuntimeValue="17"/>
    </ParameterList>
  </QueryPlan>
</StmtSimple>
```

Reading it:

1. The seek estimated 12 rows from one execution and returned 1840233.
   The key lookup estimated 1 row per execution for 12 executions (12 rows in all) and ran 1840233 times, returning 1840233 rows in all.
   The plan is correct for the compiled values (a small tenant and a rare status) and wrong for the runtime values.
2. `ParameterCompiledValue` differs from `ParameterRuntimeValue` on both parameters.
   That is the sniffing signature.
3. The missing index group (impact 96.8) is a hypothesis and not the fix.
   The impact is estimated against the compiled-for-small plan.
   It lists the equality columns in its own order and puts `CreatedAt` in `INCLUDE` so the sort stays.
   Do not create it as given.
   It does point at the real cost: 1.8 million key lookups, one per row.
   A seek plus a lookup is cheap for 12 rows and ruinous for 1.8 million.
   The optimizer flips between lookups and a scan at a tipping point and that flip is what makes the query sniffing-sensitive.
   A covering index removes the lookups and with them the tipping point.
   Adapt the suggestion: key `(TenantId, Status, CreatedAt)` or `(Status, TenantId, CreatedAt)`, chosen by which leading column the other queries on the table filter on, with `INCLUDE (Total)`.
   Both equality columns lead and `CreatedAt` follows so rows come out in `ORDER BY` order (a backward scan for `DESC`) with no sort.
   Test it on a copy at the values for tenant 17 and for tenant 902 and state its write cost.
4. Next steps: look at Query Store for this query id across plans and across tenants, compare runtime and logical reads for the two plans, check `dbo.Orders` density for `Status` and tenant and then pick from the option table.
   A likely fit is parameter-sensitive plan optimisation if compat 160 is available, otherwise a procedure split on tenant size or a Query Store hint, after a test on a copy.
5. Ask for: the Query Store plan history, the row counts per status and per tenant for the top tenants and the call mix.
   Mark them UNSET until supplied.

## When the evidence is thin

- A single estimated plan: say it cannot show sniffing or any run-time cost.
- A plan for a fast case only: ask for the slow one with its parameters.
- "It was fine until the weekend": ask for the maintenance job history, compat level and version changes, statistics update times and Query Store plan changes.
