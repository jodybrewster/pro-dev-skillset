set -e
cat > links.csv <<'CSV'
url,utm_source,utm_medium,utm_campaign,utm_content
https://shop.example.test/spring?ref=partner-a#reviews,Newsletter,email,Spring Sale,hero-button
https://shop.example.test/spring,LinkedIn,paid_social,Spring Sale,
https://shop.example.test/spring,linkedin,paid-social,spring-sale,
https://shop.example.test/gifts?utm_source=old-list,Newsletter,email,Spring Sale,footer
https://shop.example.test/sale,Newsletter,email,Spring Sale,pat.lee@example.test
CSV
