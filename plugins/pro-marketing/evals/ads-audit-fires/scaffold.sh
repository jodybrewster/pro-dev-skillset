set -e
cat > ads-weekly.csv <<'CSV'
date,campaign,ad,impressions,clicks,spend,conversions
2026-11-02,Brand Search,Ad A,40000,2000,800.00,100
2026-11-09,Brand Search,Ad A,41000,1950,790.00,98
2026-11-16,Brand Search,Ad A,40500,1900,780.00,95
2026-11-23,Brand Search,Ad A,40200,1850,770.00,90
2026-11-02,Prospecting Social,Ad B,90000,1800,900.00,36
2026-11-09,Prospecting Social,Ad B,92000,1500,910.00,30
2026-11-16,Prospecting Social,Ad B,95000,1100,920.00,20
2026-11-23,Prospecting Social,Ad B,96000,700,930.00,9
2026-11-02,Test Video,Ad C,3000,20,15.00,0
2026-11-09,Test Video,Ad C,3200,18,16.00,1
2026-11-16,Test Video,Ad C,3100,15,15.00,0
2026-11-23,Test Video,Ad C,3300,10,16.00,0
CSV
