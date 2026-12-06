import { Pressable, Text, StyleSheet, type ViewStyle } from 'react-native';
import { colors, radius } from '../constants/theme';

type Props = {
  title: string;
  onPress: () => void;
  variant?: 'solid' | 'outline';
  disabled?: boolean;
  style?: ViewStyle;
};

export function Btn({ title, onPress, variant = 'solid', disabled, style }: Props) {
  const outline = variant === 'outline';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        s.btn,
        outline ? s.outline : s.solid,
        disabled && s.disabled,
        pressed && { transform: [{ translateY: 1 }], opacity: 0.9 },
        style,
      ]}
    >
      <Text style={[s.txt, outline && { color: colors.text }]}>{title}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  btn: { paddingVertical: 15, paddingHorizontal: 18, borderRadius: radius, alignItems: 'center' },
  solid: { backgroundColor: colors.primary, borderBottomWidth: 3, borderBottomColor: '#A93A18' },
  outline: { backgroundColor: 'transparent', borderWidth: 2, borderColor: colors.text },
  disabled: { opacity: 0.4 },
  txt: { color: '#fff', fontSize: 17, fontWeight: '700' },
});
