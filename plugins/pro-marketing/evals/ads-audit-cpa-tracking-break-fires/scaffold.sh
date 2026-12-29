set -e
cat > ads-prior.csv <<'DATA'
date,campaign,spend,impressions,clicks,conversions,revenue,business_conversions,business_revenue,currency
2026-11-02,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-03,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-04,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-05,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-06,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-07,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-08,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-09,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-10,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-11,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-12,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-13,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-14,Search Generic,500,20000,800,40,3200,38,3040,USD
2026-11-15,Search Generic,500,20000,800,40,3200,38,3040,USD
DATA
cat > ads-current.csv <<'DATA'
date,campaign,spend,impressions,clicks,conversions,revenue,business_conversions,business_revenue,currency
2026-11-16,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-17,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-18,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-19,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-20,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-21,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-22,Search Generic,520,20000,820,41,3280,39,3120,USD
2026-11-23,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-24,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-25,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-26,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-27,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-28,Search Generic,520,20000,820,16,1280,39,3120,USD
2026-11-29,Search Generic,520,20000,820,16,1280,39,3120,USD
DATA
cat > changes.txt <<'DATA'
2026-11-16 budget Search Generic 500 -> 520 per day
2026-11-18 new responsive search ad added to one ad group (copy test)
2026-11-22 website release 2026.47: checkout page restyled
2026-11-23 tag manager container version 48 published (consent banner rules updated)
DATA
