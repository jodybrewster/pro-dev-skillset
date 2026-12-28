set -e
mkdir -p costs docs
cat > costs/weekly-export.csv <<'CSV'
week_start,service,meter,resource,cost_usd
2026-11-04,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1180
2026-11-04,Container Apps,vCPU and memory,cae-orders-prod,940
2026-11-04,Log Analytics,Data Ingestion,law-platform-prod,310
2026-11-04,Bandwidth,Data Transfer Out,various,120
2026-11-11,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1190
2026-11-11,Container Apps,vCPU and memory,cae-orders-prod,940
2026-11-11,Log Analytics,Data Ingestion,law-platform-prod,305
2026-11-11,Bandwidth,Data Transfer Out,various,118
2026-11-18,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1200
2026-11-18,Container Apps,vCPU and memory,cae-orders-prod,945
2026-11-18,Log Analytics,Data Ingestion,law-platform-prod,315
2026-11-18,Bandwidth,Data Transfer Out,various,121
2026-11-25,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1195
2026-11-25,Container Apps,vCPU and memory,cae-orders-prod,940
2026-11-25,Log Analytics,Data Ingestion,law-platform-prod,312
2026-11-25,Bandwidth,Data Transfer Out,various,119
2026-12-02,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1215
2026-12-02,Container Apps,vCPU and memory,cae-orders-prod,950
2026-12-02,Log Analytics,Data Ingestion,law-platform-prod,318
2026-12-02,Bandwidth,Data Transfer Out,various,122
2026-12-09,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1230
2026-12-09,Container Apps,vCPU and memory,cae-orders-prod,945
2026-12-09,Log Analytics,Data Ingestion,law-platform-prod,1900
2026-12-09,Bandwidth,Data Transfer Out,various,121
2026-12-16,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1235
2026-12-16,Container Apps,vCPU and memory,cae-orders-prod,950
2026-12-16,Log Analytics,Data Ingestion,law-platform-prod,2100
2026-12-16,Bandwidth,Data Transfer Out,various,123
2026-12-23,Azure Cosmos DB,Autoscale RU/s,cosmos-orders-prod,1228
2026-12-23,Container Apps,vCPU and memory,cae-orders-prod,948
2026-12-23,Log Analytics,Data Ingestion,law-platform-prod,2050
2026-12-23,Bandwidth,Data Transfer Out,various,120
CSV
cat > docs/changes.md <<'MD'
# Recent changes (fictional)
2026-12-04: Cosmos DB autoscale max RU/s raised from 20000 to 30000 ahead of the holiday sale. Peak orders per hour rose 4 percent week on week.
2026-12-08: orders-api log level set to Debug in production to chase a payment timeout. Not reverted.
MD
