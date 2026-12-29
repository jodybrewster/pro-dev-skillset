set -e
mkdir -p src
cat > src/messages.mjs <<'EOF_FIXTURE'
export const RECEIPT_TITLE = "Recieved with thanks";
export const RECEIPT_FOOTER = "Keep this receipt for your records";
EOF_FIXTURE
