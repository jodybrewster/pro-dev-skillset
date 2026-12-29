set -e
cat > ab-results.csv <<'DATA'
arm,visitors,conversions
control,20800,624
treatment,19200,672
DATA
cat > setup-notes.txt <<'DATA'
Assignment: control stays on the original URL. Treatment visitors are sent by a client-side redirect to /landing-v2 after the page starts loading.
Planned: 20,000 visitors per arm, one read at the end.
Bot filtering is applied in analytics only.
DATA
