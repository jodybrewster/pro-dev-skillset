set -e
mkdir -p src/screens
cat > src/screens/Transfer.tsx <<'T'
import React, { useState } from 'react';
import { Modal, Pressable, Text, View, Image } from 'react-native';

export function Transfer({ balance, onConfirm }: { balance: number; onConfirm: () => void }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <View>
      <View style={{ height: 48, flexDirection: 'row' }}>
        <Text style={{ fontSize: 14, color: '#9a9a9a' }}>Checking</Text>
        <Text style={{ fontSize: 14 }}>Balance</Text>
        <Text style={{ fontSize: 14 }}>${balance.toFixed(2)}</Text>
      </View>
      <Pressable onPress={() => setConfirming(true)} style={{ width: 28, height: 28 }}>
        <Image source={require('../assets/arrow-send.png')} />
      </Pressable>
      <Modal visible={confirming} transparent>
        <View>
          <Text>Send this transfer?</Text>
          <Pressable onPress={() => { setConfirming(false); onConfirm(); }}>
            <Text>OK</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
T
cat > .eslintrc.json <<'T'
{ "extends": ["plugin:react-native-a11y/basic"] }
T
