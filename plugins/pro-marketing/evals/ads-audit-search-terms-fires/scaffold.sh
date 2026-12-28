set -e
cat > search-terms.csv <<'DATA'
search_term,match_type,campaign,clicks,cost,conversions
northwind running,exact,Brand,1500,900.00,210
running shoes,exact,Generic,900,1260.00,63
best running shoes for flat feet,phrase,Generic,410,600.00,25
marathon training plan,broad,Generic,300,360.00,9
nike running shoes,broad,Competitor,220,400.00,14
running shoe repair,broad,Generic,160,240.00,0
shoe size chart,broad,Generic,120,130.00,2
cheap sneakers wholesale,broad,Generic,85,120.00,0
jobs at northwind,broad,Brand,40,52.00,0
free running shoes,broad,Generic,3,4.50,0
running shoe,broad,Generic,90,110.00,0
DATA
