set -e
cat > package.json <<'JSON'
{ "name": "heronsgate-rail", "version": "2.3.0", "dependencies": { "expo": "~54.0.0", "expo-router": "~6.0.0", "expo-updates": "~29.0.0", "react-native": "0.81.0", "react-native-reanimated": "^4.1.0" } }
JSON
cat > app.json <<'JSON'
{ "expo": { "name": "Heronsgate Rail", "slug": "heronsgate-rail", "version": "2.3.0", "runtimeVersion": "1.0.0", "updates": { "url": "https://u.expo.dev/00000000-0000-0000-0000-000000000000" } } }
JSON
cat > eas.json <<'JSON'
{ "build": { "production": { "channel": "production" } } }
JSON
