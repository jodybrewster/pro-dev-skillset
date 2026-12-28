set -e
mkdir -p src/auth src/navigation
cat > src/auth/session.ts <<'TS'
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function saveSession(accessToken: string, refreshToken: string) {
  await AsyncStorage.setItem('accessToken', accessToken);
  await AsyncStorage.setItem('refreshToken', refreshToken);
}

export async function refresh(): Promise<string | null> {
  const refreshToken = await AsyncStorage.getItem('refreshToken');
  if (!refreshToken) return null;
  const res = await fetch('https://api.larkspur.example/token', {
    method: 'POST',
    body: JSON.stringify({ refreshToken }),
  });
  const json = await res.json();
  await saveSession(json.accessToken, json.refreshToken);
  return json.accessToken;
}
TS
cat > src/navigation/linking.ts <<'TS'
import { Linking } from 'react-native';
import { navigate } from './root';

export function installLinkHandler() {
  Linking.addEventListener('url', ({ url }) => {
    const parsed = new URL(url);
    if (parsed.pathname.startsWith('/account')) {
      // opened straight from the link, no sign-in check
      navigate('Account', { userId: parsed.searchParams.get('userId') });
    }
  });
}
TS
cat > app.json <<'JSON'
{ "expo": { "name": "Larkspur Courier", "scheme": "larkspur", "ios": { "bundleIdentifier": "example.larkspur.courier" }, "android": { "package": "example.larkspur.courier" } } }
JSON
