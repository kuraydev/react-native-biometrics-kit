import { StyleSheet, Text, View } from "react-native";

import { mono, toneColor, toneSoft } from "../theme";
import type { Palette, Tone } from "../theme";
import Icon from "./Icon";
import Press from "./Press";

type StatusChipProps = {
  palette: Palette;
  reduceMotion: boolean;
  available: boolean | null;
  name: string;
  reason?: string;
  disabled: boolean;
  onPress: () => void;
};

export const StatusChip = ({
  palette,
  reduceMotion,
  available,
  name,
  reason,
  disabled,
  onPress,
}: StatusChipProps) => {
  const tone: Tone = available === null ? "neutral" : available ? "ok" : "warn";
  const color = toneColor(palette, tone);
  return (
    <Press
      label={
        available === null
          ? "Checking biometrics"
          : available
            ? `${name} available`
            : `${name} unavailable, ${reason}`
      }
      hint="Checks availability again"
      reduceMotion={reduceMotion}
      scale={0.97}
      disabled={disabled}
      onPress={onPress}
      style={[styles.status, { backgroundColor: toneSoft(palette, tone) }]}
    >
      {available === null ? (
        <Text style={[styles.statusText, { color }]}>Checking…</Text>
      ) : available ? (
        <>
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.statusText, { color }]}>{name} available</Text>
        </>
      ) : (
        <>
          <Icon name="alert" size={15} color={color} />
          <Text style={[styles.statusText, { color }]}>
            {name} · <Text style={[styles.reason, { fontFamily: mono }]}>{reason}</Text>
          </Text>
        </>
      )}
    </Press>
  );
};

type OptionChipProps = {
  palette: Palette;
  reduceMotion: boolean;
  label: string;
  tag?: string;
  on: boolean;
  disabled: boolean;
  onPress: () => void;
};

export const OptionChip = ({
  palette,
  reduceMotion,
  label,
  tag,
  on,
  disabled,
  onPress,
}: OptionChipProps) => {
  const color = on ? palette.accent : palette.text2;
  return (
    <Press
      label={tag ? `${label}, ${tag} only` : label}
      reduceMotion={reduceMotion}
      scale={0.97}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.opt,
        {
          backgroundColor: on ? palette.accentSoft : "transparent",
          borderColor: on ? palette.accent : palette.borderStrong,
        },
      ]}
    >
      <View
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        style={[
          styles.box,
          { borderColor: color, backgroundColor: on ? palette.accent : "transparent" },
        ]}
      >
        {on ? <Icon name="check" size={12} color="#FFFFFF" /> : null}
      </View>
      <Text style={[styles.optText, { color }]}>{label}</Text>
      {tag ? (
        <View
          style={[styles.tag, { backgroundColor: palette.surface2, borderColor: palette.border }]}
        >
          <Text style={[styles.tagText, { color: palette.text2 }]}>{tag}</Text>
        </View>
      ) : null}
    </Press>
  );
};

type CancelProps = {
  palette: Palette;
  reduceMotion: boolean;
  onPress: () => void;
};

export const CancelButton = ({ palette, reduceMotion, onPress }: CancelProps) => (
  <Press
    label="Cancel prompt"
    reduceMotion={reduceMotion}
    scale={0.97}
    onPress={onPress}
    style={[styles.cancel, { backgroundColor: palette.dangerSoft }]}
  >
    <Text style={[styles.cancelText, { color: palette.danger }]}>Cancel prompt</Text>
  </Press>
);

const styles = StyleSheet.create({
  status: {
    height: 30,
    paddingHorizontal: 12,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  statusText: { fontSize: 13.5, fontWeight: "600" },
  reason: { fontSize: 12.5 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  opt: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  optText: { fontSize: 13.5, fontWeight: "500" },
  box: {
    width: 16,
    height: 16,
    borderRadius: 5,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  tag: {
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 5,
    borderWidth: 1,
    justifyContent: "center",
  },
  tagText: { fontSize: 10.5, fontWeight: "600", letterSpacing: 0.2 },
  cancel: {
    width: 160,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  cancelText: { fontSize: 16, fontWeight: "600" },
});
