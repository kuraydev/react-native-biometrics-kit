import { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";

import type { Hero } from "../model";
import type { Palette } from "../theme";
import Icon from "./Icon";

type Props = {
  hero: Hero;
  palette: Palette;
  reduceMotion: boolean;
  popKey: number;
  onPress: () => void;
  disabled: boolean;
};

const TONES = ["busy", "accent", "ok", "bad", "warn", "neutral"] as const;

const ringColors = (palette: Palette) => ({
  busy: { bg: palette.accentSoft, border: palette.accentSoft, glyph: palette.accent },
  accent: { bg: palette.accentSoft, border: palette.accent, glyph: palette.accent },
  ok: { bg: palette.successSoft, border: palette.success, glyph: palette.success },
  bad: { bg: palette.dangerSoft, border: palette.danger, glyph: palette.danger },
  warn: { bg: palette.warnSoft, border: palette.warn, glyph: palette.warn },
  neutral: { bg: palette.surface2, border: palette.borderStrong, glyph: palette.text2 },
});

const Ring = ({ hero, palette, reduceMotion, popKey, onPress, disabled }: Props) => {
  const key = hero.busy ? "busy" : hero.tone;
  const index = TONES.indexOf(key);
  const colors = useMemo(() => ringColors(palette), [palette]);
  const tone = useRef(new Animated.Value(index)).current;
  const press = useRef(new Animated.Value(1)).current;
  const halo = useRef(new Animated.Value(0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const firstPop = useRef(true);

  useEffect(() => {
    Animated.timing(tone, {
      toValue: index,
      duration: reduceMotion ? 0 : 200,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    }).start();
  }, [index, reduceMotion, tone]);

  useEffect(() => {
    if (!hero.busy || reduceMotion) {
      halo.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(halo, {
        toValue: 1,
        duration: 1400,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [hero.busy, reduceMotion, halo]);

  useEffect(() => {
    if (firstPop.current) {
      firstPop.current = false;
      return;
    }
    pop.setValue(0);
    Animated.timing(pop, {
      toValue: 1,
      duration: reduceMotion ? 150 : 300,
      easing: reduceMotion ? Easing.out(Easing.quad) : Easing.out(Easing.back(1.7)),
      useNativeDriver: true,
    }).start();
  }, [popKey, reduceMotion, pop]);

  const inputRange = TONES.map((_, position) => position);
  const background = tone.interpolate({
    inputRange,
    outputRange: TONES.map((name) => colors[name].bg),
  });
  const border = tone.interpolate({
    inputRange,
    outputRange: TONES.map((name) => colors[name].border),
  });

  const animatePress = (to: number) => {
    if (reduceMotion) return;
    Animated.timing(press, {
      toValue: to,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  };

  const glyphSize = hero.glyph === "check" || hero.glyph === "x" ? 68 : 76;
  const popScale = reduceMotion
    ? 1
    : pop.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] });

  return (
    <View style={styles.wrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            borderColor: palette.accent,
            opacity: hero.busy
              ? halo.interpolate({ inputRange: [0, 1], outputRange: [0.55, 0] })
              : 0,
            transform: [
              { scale: halo.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1.04] }) },
            ],
          },
        ]}
      />
      <Pressable
        testID="ring"
        accessibilityRole="button"
        accessibilityLabel={`${hero.title}. ${hero.subtitle}`}
        accessibilityState={{ disabled, busy: hero.busy }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => animatePress(0.97)}
        onPressOut={() => animatePress(1)}
      >
        <Animated.View style={{ transform: [{ scale: press }] }}>
          <Animated.View
            style={[styles.ring, { backgroundColor: background, borderColor: border }]}
          >
            <Animated.View style={{ opacity: pop, transform: [{ scale: popScale }] }}>
              <Icon name={hero.glyph} size={glyphSize} color={colors[key].glyph} />
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { width: 196, height: 196, alignItems: "center", justifyContent: "center", marginTop: 6 },
  halo: {
    position: "absolute",
    width: 196,
    height: 196,
    borderRadius: 98,
    borderWidth: 2,
  },
  ring: {
    width: 164,
    height: 164,
    borderRadius: 82,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
});

export default Ring;
