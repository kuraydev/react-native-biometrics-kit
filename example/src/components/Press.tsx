import { useCallback, useRef } from "react";
import type { ReactNode } from "react";
import { Animated, Easing, Pressable } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";

type Props = {
  onPress?: () => void;
  disabled?: boolean;
  scale?: number;
  reduceMotion: boolean;
  style?: StyleProp<ViewStyle>;
  label: string;
  hint?: string;
  children: ReactNode;
};

const Press = ({
  onPress,
  disabled,
  scale = 0.96,
  reduceMotion,
  style,
  label,
  hint,
  children,
}: Props) => {
  const value = useRef(new Animated.Value(1)).current;

  const animate = useCallback(
    (to: number) => {
      if (reduceMotion) return;
      Animated.timing(value, {
        toValue: to,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [reduceMotion, value],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => animate(scale)}
      onPressOut={() => animate(1)}
    >
      <Animated.View
        style={[style, { transform: [{ scale: value }], opacity: disabled ? 0.4 : 1 }]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
};

export default Press;
