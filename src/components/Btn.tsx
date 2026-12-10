import type { ReactNode } from 'react';
import { Pressable, Text, View, StyleSheet, Platform, type ViewStyle } from 'react-native';
import { radius, fonts, makeStyles, useColors, type Palette } from '../constants/theme';

type Variant = 'solid' | 'dark' | 'outline' | 'ghost';

type Props = {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: ReactNode;
  disabled?: boolean;
  style?: ViewStyle;
};

const bgFor = (c: Palette, v: Variant, hover: boolean) =>
  v === 'solid' ? (hover ? c.primaryDark : c.primary)
  : v === 'dark' ? (hover ? c.muted : c.inverse)
  : hover ? c.subtle : 'transparent';

export function Btn({ title, onPress, variant = 'solid', size = 'md', icon, disabled, style }: Props) {
  const s = useS();
  const colors = useColors();
  const light = variant === 'outline' || variant === 'ghost';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled }}
      style={(state: any) => [
        s.btn,
        size === 'sm' && s.sm,
        { backgroundColor: bgFor(colors, variant, !!state.hovered && !disabled) },
        variant === 'solid' && s.solid,
        variant === 'dark' && s.darkEdge,
        variant === 'outline' && s.outline,
        disabled && s.disabled,
        state.pressed && !disabled && s.pressed,
        Platform.OS === 'web' && ({ cursor: disabled ? 'not-allowed' : 'pointer', transitionDuration: '120ms' } as any),
        style,
      ]}
    >
      <View style={s.row}>
        {icon}
        <Text style={[s.txt, size === 'sm' && s.txtSm, { color: light ? colors.text : variant === 'dark' ? colors.onInverse : colors.onPrimary }]} numberOfLines={1}>
          {title}
        </Text>
      </View>
    </Pressable>
  );
}

const useS = makeStyles((colors) => ({
  btn: { minHeight: 50, paddingVertical: 13, paddingHorizontal: 18, borderRadius: radius, alignItems: 'center', justifyContent: 'center' },
  sm: { minHeight: 38, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 19 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  solid: { borderBottomWidth: 3, borderBottomColor: colors.primaryDark },
  darkEdge: { borderBottomWidth: 3, borderBottomColor: colors.muted },
  outline: { borderWidth: 2, borderColor: colors.text },
  disabled: { opacity: 0.35 },
  pressed: { transform: [{ translateY: 1 }, { scale: 0.97 }], opacity: 0.92 },
  txt: { color: colors.onPrimary, fontSize: 17, fontFamily: fonts.bold },
  txtSm: { fontFamily: fonts.regular, fontSize: 14 },
}));
