set -e
mkdir -p src/screens src/api
cat > package.json <<'T'
{ "name": "lanternhill", "version": "2.3.0", "dependencies": { "react-native": "0.76.0", "expo": "~52.0.0", "moment": "2.29.4", "lodash": "4.17.21" } }
T
cat > src/screens/Feed.tsx <<'T'
import React from 'react';
import { ScrollView, Text } from 'react-native';
import _ from 'lodash';
export function Feed({ items }: { items: { id: string; title: string }[] }) {
  return <ScrollView>{_.map(items, (i) => <Text key={i.id}>{i.title}</Text>)}</ScrollView>;
}
T
cat > src/api/client.ts <<'T'
export async function getFeed() {
  const r = await fetch('https://api.lanternhill.example/feed');
  return r.json();
}
T
