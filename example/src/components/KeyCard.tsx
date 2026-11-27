import { StyleSheet, Text, View } from "react-native";

import { KEY_NAME, keyLabel, keyTone } from "../model";
import type { KeyState } from "../model";
import type { IconName } from "../icons";
import { mono, toneColor, toneSoft } from "../theme";
import type { Palette } from "../theme";
import Icon from "./Icon";
import Press from "./Press";

type Props = {
  palette: Palette;
  reduceMotion: boolean;
  keyState: KeyState;
  bioGlyph: IconName;
  disabled: boolean;
  onCreate: () => void;
  onStatus: () => void;
  onVerify: () => void;
  onDelete: () => void;
};

type ButtonProps = {
  palette: Palette;
  reduceMotion: boolean;
  icon: IconName;
  label: string;
  hint: string;
  danger?: boolean;
  disabled: boolean;
  onPress: () => void;
};

const KeyButton = ({
  palette,
  reduceMotion,
  icon,
  label,
  hint,
  danger,
  disabled,
  onPress,
}: ButtonProps) => {
  const color = danger ? palette.danger : palette.text;
  return (
    <View style={styles.cell}>
      <Press
        label={label}
        hint={hint}
        reduceMotion={reduceMotion}
        disabled={disabled}
        onPress={onPress}
        style={[styles.button, { backgroundColor: danger ? palette.dangerSoft : palette.surface2 }]}
      >
        <Icon name={icon} size={18} color={color} />
        <Text style={[styles.buttonText, { color }]}>{label}</Text>
      </Press>
    </View>
  );
};

const KeyCard = ({
  palette,
  reduceMotion,
  keyState,
  bioGlyph,
  disabled,
  onCreate,
  onStatus,
  onVerify,
  onDelete,
}: Props) => {
  const tone = keyTone(keyState);
  const color = toneColor(palette, tone);
  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: palette.border }]}>
      <View style={styles.head}>
        <Icon name="key" size={18} color={palette.text} />
        <View style={styles.grow}>
          <Text style={[styles.title, { color: palette.text }]}>Enrollment-bound key</Text>
          <Text numberOfLines={1} style={[styles.name, { color: palette.text3, fontFamily: mono }]}>
            {KEY_NAME}
          </Text>
        </View>
        <View
          testID="key"
          accessibilityLabel={`Key status ${keyLabel(keyState)}`}
          style={[styles.pill, { backgroundColor: toneSoft(palette, tone) }]}
        >
          <View style={[styles.dot, { backgroundColor: color }]} />
          <Text style={[styles.pillText, { color }]}>{keyLabel(keyState)}</Text>
        </View>
      </View>
      <View style={styles.row}>
        <KeyButton
          palette={palette}
          reduceMotion={reduceMotion}
          icon="plus"
          label="Create"
          hint="Scans, then creates the key"
          disabled={disabled}
          onPress={onCreate}
        />
        <KeyButton
          palette={palette}
          reduceMotion={reduceMotion}
          icon="search"
          label="Status"
          hint="Checks whether the key is still valid"
          disabled={disabled}
          onPress={onStatus}
        />
        <KeyButton
          palette={palette}
          reduceMotion={reduceMotion}
          icon={bioGlyph}
          label="Verify"
          hint="Checks the key, then authenticates"
          disabled={disabled}
          onPress={onVerify}
        />
        <KeyButton
          palette={palette}
          reduceMotion={reduceMotion}
          icon="trash"
          label="Delete"
          hint="Deletes the key"
          danger
          disabled={disabled}
          onPress={onDelete}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 12, marginTop: 14 },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 2,
    paddingBottom: 10,
  },
  grow: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: "600" },
  name: { fontSize: 11.5, marginTop: 2 },
  pill: {
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pillText: { fontSize: 12.5, fontWeight: "600" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  row: { flexDirection: "row", gap: 8 },
  cell: { flex: 1 },
  button: {
    height: 58,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  buttonText: { fontSize: 12.5, fontWeight: "600" },
});

export default KeyCard;
