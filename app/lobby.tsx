import { makeStyles } from '../src/constants/theme';
import { View, StyleSheet } from 'react-native';
import { router } from 'expo-router';
import { Btn } from '../src/components/Btn';
import { Screen } from '../src/components/Screen';

export default function Lobby() {
  const s = useS();
  return (
    <Screen>
      <View style={s.list}>
        <Btn title="Créer une salle" onPress={() => router.push('/create-room')} />
        <Btn title="J’ai un code" variant="outline" onPress={() => router.push('/join-room')} />
      </View>
    </Screen>
  );
}

const useS = makeStyles((colors) => ({ list: { gap: 12 } }));
