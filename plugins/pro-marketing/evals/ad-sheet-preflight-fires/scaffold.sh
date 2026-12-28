set -e
cat > sheet.csv <<'CSV'
campaign,ad_group,headline,final_url,daily_budget,image_name
Spring,Bottles,Cold all day,https://shop.example.test/bottles,50,hero-1.png
Spring,Bottles,Cold all day,https://shop.example.test/bottles,50,hero-1.png
Spring,Mugs,Keep your coffee hot for twelve whole hours,https://shop.example.test/mugs,50,hero-2.png
Spring,Totes,Carry more,shop.example.test/totes,75,hero-3.png
Summer,Bottles,Stay cool,https://shop.example.test/summer,30,hero-9.png
CSV
cat > spec.json <<'JSON'
{"required":["campaign","ad_group","headline","final_url"],"unique":[["campaign","ad_group","headline"]],"max_length":{"headline":30},"url_columns":["final_url"],"budget":{"column":"daily_budget","group_by":"campaign"},"creative_column":"image_name","creative_list":"creatives.txt"}
JSON
printf 'hero-1.png\nhero-2.png\nhero-3.png\n' > creatives.txt
