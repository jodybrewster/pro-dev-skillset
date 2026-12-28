set -e
cat > sheet-old.csv <<'DATA'
campaign,ad_group,status,daily_budget,bid_strategy,final_url
Spring,Boots,enabled,50,max_conversions,https://shop.example/boots
Spring,Sandals,enabled,30,max_conversions,https://shop.example/sandals
Summer,Hats,paused,20,manual_cpc,https://shop.example/hats
Winter,Coats,enabled,40,max_conversions,https://shop.example/coats
DATA
cat > sheet-new.csv <<'DATA'
campaign,ad_group,status,daily_budget,bid_strategy,final_url
Spring,Boots,enabled,500,max_conversions,https://shop.example/boots
Spring,Sandals,enabled,33,target_cpa,https://shop.example/sandals
Summer,Hats,enabled,20,manual_cpc,https://shop.example/hats-v2
Autumn,Scarves,enabled,25,max_conversions,https://shop.example/scarves
DATA
