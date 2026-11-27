import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";

import { entryGlyph, failureText, formatSeconds } from "../model";
import type { Entry } from "../model";
import { mono, toneColor, toneSoft } from "../theme";
import type { Palette } from "../theme";
import Icon from "./Icon";
import Press from "./Press";

type ResultProps = {
  entry: Entry;
  palette: Palette;
  size?: number;
};

export const ResultText = ({ entry, palette, size = 13 }: ResultProps) => {
  const neutral = palette.text2;
  if (entry.success === true) {
    return (
      <Text style={{ fontSize: size }}>
        <Text style={{ color: palette.success }}>Success</Text>
        <Text style={{ color: neutral }}> · {formatSeconds(entry.seconds)}</Text>
      </Text>
    );
  }
  if (entry.success === null) {
    return (
      <Text style={{ fontSize: size, color: toneColor(palette, entry.tone) }}>{entry.value}</Text>
    );
  }
  const reason = entry.reason ?? "error";
  return (
    <Text style={{ fontSize: size }}>
      <Text style={{ color: toneColor(palette, entry.tone) }}>{reason}</Text>
      <Text style={{ color: neutral }}> · {entry.message ?? failureText(reason)}</Text>
    </Text>
  );
};

const Dot = ({ entry, palette, size }: { entry: Entry; palette: Palette; size: number }) => (
  <View
    style={[
      styles.dot,
      {
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: toneSoft(palette, entry.tone),
      },
    ]}
  >
    <Icon name={entryGlyph(entry)} size={size / 2 + 2} color={toneColor(palette, entry.tone)} />
  </View>
);

type LastRowProps = {
  palette: Palette;
  reduceMotion: boolean;
  latest: Entry | undefined;
  onPress: () => void;
};

export const LastRow = ({ palette, reduceMotion, latest, onPress }: LastRowProps) => {
  const base = [styles.last, { backgroundColor: palette.surface, borderColor: palette.border }];
  if (!latest) {
    return (
      <View style={base}>
        <View style={[styles.dot, styles.lastDot, { backgroundColor: palette.neutralSoft }]}>
          <Icon name="list" size={15} color={palette.text2} />
        </View>
        <Text style={[styles.lastEmpty, { color: palette.text3 }]}>No results yet</Text>
      </View>
    );
  }
  return (
    <Press
      label={`Latest result, ${latest.op}. Open history`}
      reduceMotion={reduceMotion}
      scale={0.98}
      onPress={onPress}
      style={base}
    >
      <Dot entry={latest} palette={palette} size={28} />
      <View style={styles.lastBody}>
        <Text numberOfLines={2} style={{ fontSize: 14, color: palette.text }}>
          {latest.op} · <ResultText entry={latest} palette={palette} size={14} />
        </Text>
      </View>
      <Text style={[styles.time, { color: palette.text3, fontFamily: mono }]}>{latest.time}</Text>
      <Icon name="chev" size={16} color={palette.text2} />
    </Press>
  );
};

type SheetProps = {
  palette: Palette;
  reduceMotion: boolean;
  visible: boolean;
  entries: Entry[];
  bottomInset: number;
  onClose: () => void;
  onClear: () => void;
};

export const HistorySheet = ({
  palette,
  reduceMotion,
  visible,
  entries,
  bottomInset,
  onClose,
  onClear,
}: SheetProps) => {
  const { height: windowHeight } = useWindowDimensions();
  const height = Math.min(600, Math.round(windowHeight * 0.72));
  const progress = useRef(new Animated.Value(0)).current;
  const [rendered, setRendered] = useState(visible);

  useEffect(() => {
    if (visible) setRendered(true);
    Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: reduceMotion ? 150 : visible ? 300 : 220,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !visible) setRendered(false);
    });
  }, [visible, reduceMotion, progress]);

  if (!rendered) return null;

  const translateY = reduceMotion
    ? 0
    : progress.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: palette.scrim, opacity: progress }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close history"
          style={StyleSheet.absoluteFill}
          onPress={onClose}
        />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.sheet,
          {
            height,
            backgroundColor: palette.surface,
            borderColor: palette.border,
            paddingBottom: bottomInset,
            opacity: reduceMotion ? progress : 1,
            transform: [{ translateY }],
          },
        ]}
      >
        <View style={[styles.grab, { backgroundColor: palette.borderStrong }]} />
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[styles.headTitle, { color: palette.text }]}>
            History
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear history"
            onPress={onClear}
          >
            <Text style={[styles.clear, { color: palette.accent }]}>Clear</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close history"
            onPress={onClose}
            style={[styles.close, { backgroundColor: palette.surface2 }]}
          >
            <Icon name="x" size={14} color={palette.text2} />
          </Pressable>
        </View>
        <ScrollView style={[styles.list, { borderTopColor: palette.border }]}>
          {entries.length === 0 ? (
            <Text style={[styles.empty, { color: palette.text3 }]}>No results yet</Text>
          ) : (
            entries.map((entry, index) => (
              <View
                key={entry.id}
                style={[
                  styles.row,
                  index > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.border,
                  },
                ]}
              >
                <Dot entry={entry} palette={palette} size={28} />
                <View style={styles.lastBody}>
                  <View style={styles.rowHead}>
                    <Text style={[styles.op, { color: palette.text }]}>{entry.op}</Text>
                    <Text style={[styles.time, { color: palette.text3, fontFamily: mono }]}>
                      {entry.time}
                    </Text>
                  </View>
                  <ResultText entry={entry} palette={palette} />
                </View>
              </View>
            ))
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  dot: { alignItems: "center", justifyContent: "center" },
  last: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  lastDot: { width: 28, height: 28, borderRadius: 14 },
  lastEmpty: { fontSize: 14, flex: 1 },
  lastBody: { flex: 1, minWidth: 0 },
  time: { fontSize: 11.5 },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    borderTopWidth: 1,
  },
  grab: {
    width: 36,
    height: 5,
    borderRadius: 3,
    alignSelf: "center",
    marginTop: 8,
    marginBottom: 4,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 14,
  },
  headTitle: { flex: 1, fontSize: 20, fontWeight: "700" },
  clear: { fontSize: 15, fontWeight: "500" },
  close: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  list: { flex: 1, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { fontSize: 14, padding: 24, textAlign: "center" },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 11,
    alignItems: "flex-start",
  },
  rowHead: { flexDirection: "row", justifyContent: "space-between" },
  op: { fontSize: 15, fontWeight: "500" },
});
