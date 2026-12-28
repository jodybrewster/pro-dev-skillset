set -e
mkdir -p web
cat > CLAUDE.md <<'MD'
# CLAUDE.md - site

A static site. Styles live in `web/style.css`.
MD
cat > web/style.css <<'CSS'
a { color: #2563eb; }
body { font-family: sans-serif; }
CSS
git init -q -b main . && git config user.name "Eve Engineer" && git config user.email eve@example.com && git add -A && git -c user.email=e@e -c user.name=e commit -qm "baseline"
