set -e
cat > invoices-proc.sql <<'SQL'
CREATE PROCEDURE dbo.GetOpenInvoices @AccountId int, @State varchar(12)
AS
SELECT i.InvoiceId, i.Amount, i.DueDate
FROM dbo.Invoices i
WHERE i.AccountId = @AccountId AND i.State = @State
ORDER BY i.DueDate;
SQL
cat > showplan-excerpt.xml <<'XML'
<!-- actual execution plan, trimmed, for @AccountId = 31, @State = 'open' -->
<StmtSimple StatementText="SELECT i.InvoiceId, i.Amount, i.DueDate FROM dbo.Invoices i WHERE i.AccountId = @AccountId AND i.State = @State ORDER BY i.DueDate"
            StatementEstRows="9" StatementOptmLevel="FULL" StatementSubTreeCost="0.0141">
  <QueryPlan CachedPlanSize="24" CompileTime="1" CompileCPU="1" CompileMemory="208">
    <MissingIndexes>
      <MissingIndexGroup Impact="94.1">
        <MissingIndex Database="[Brightwell]" Schema="[dbo]" Table="[Invoices]">
          <ColumnGroup Usage="EQUALITY"><Column Name="[AccountId]"/><Column Name="[State]"/></ColumnGroup>
          <ColumnGroup Usage="INCLUDE"><Column Name="[Amount]"/><Column Name="[DueDate]"/></ColumnGroup>
        </MissingIndex>
      </MissingIndexGroup>
    </MissingIndexes>
    <RelOp NodeId="0" PhysicalOp="Sort" EstimateRows="9">
      <Warnings><SpillToTempDb SpillLevel="1" SpilledThreadCount="1"/></Warnings>
      <RunTimeInformation><RunTimeCountersPerThread Thread="0" ActualRows="2204118" ActualExecutions="1" ActualElapsedms="10870"/></RunTimeInformation>
      <RelOp NodeId="1" PhysicalOp="Nested Loops" LogicalOp="Inner Join" EstimateRows="9">
        <RunTimeInformation><RunTimeCountersPerThread Thread="0" ActualRows="2204118" ActualExecutions="1"/></RunTimeInformation>
        <RelOp NodeId="2" PhysicalOp="Index Seek" LogicalOp="Index Seek" EstimateRows="9" EstimateExecutions="1">
          <Object Index="[IX_Invoices_Account]"/>
          <RunTimeInformation><RunTimeCountersPerThread Thread="0" ActualRows="2204118" ActualExecutions="1"/></RunTimeInformation>
        </RelOp>
        <RelOp NodeId="3" PhysicalOp="Clustered Index Seek" LogicalOp="Key Lookup" EstimateRows="1" EstimateExecutions="9">
          <RunTimeInformation><RunTimeCountersPerThread Thread="0" ActualRows="2204118" ActualExecutions="2204118"/></RunTimeInformation>
        </RelOp>
      </RelOp>
    </RelOp>
    <ParameterList>
      <ColumnReference Column="@State" ParameterDataType="varchar(12)" ParameterCompiledValue="'disputed'" ParameterRuntimeValue="'open'"/>
      <ColumnReference Column="@AccountId" ParameterDataType="int" ParameterCompiledValue="1180" ParameterRuntimeValue="31"/>
    </ParameterList>
  </QueryPlan>
</StmtSimple>
XML
cat > notes.md <<'MD'
Invoices has an IX_Invoices_Account index on AccountId. Query Store is enabled but nobody has opened it. Account 31 is the largest customer. Compatibility level 150.
MD
