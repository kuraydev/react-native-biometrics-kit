import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Switch,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { useBiometrics } from "react-native-biometrics-kit";
import type { AuthResult, BiometricStrength } from "react-native-biometrics-kit";

const KEY_NAME = "com.kuraydev.biometricskitexample.demo";

const describeResult = (result: AuthResult) =>
  result.success
    ? "success"
    : `${result.reason}${result.message ? ` (${result.message})` : ""}`;

const Button = ({
  title,
  onPress,
  disabled,
  tone = "primary",
}: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "primary" | "secondary";
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.button,
      tone === "secondary" && styles.buttonSecondary,
      (pressed || disabled) && styles.buttonDim,
    ]}
  >
    <Text style={[styles.buttonText, tone === "secondary" && styles.buttonTextSecondary]}>
      {title}
    </Text>
  </Pressable>
);

const App = () => {
  const dark = useColorScheme() === "dark";
  const biometrics = useBiometrics();
  const [strength, setStrength] = useState<BiometricStrength>("strong");
  const [allowDeviceCredential, setAllowDeviceCredential] = useState(false);
  const [keyValid, setKeyValid] = useState<boolean | null>(null);
  const [log, setLog] = useState<string[]>([]);

  const push = useCallback((line: string) => {
    setLog((previous) => [`${new Date().toLocaleTimeString()}  ${line}`, ...previous].slice(0, 20));
  }, []);

  const authenticate = useCallback(async () => {
    const result = await biometrics.authenticate({
      title: "Confirm it's you",
      subtitle: "Authenticate to continue",
      cancelLabel: "Cancel",
      fallbackLabel: allowDeviceCredential ? undefined : "Use another method",
      strength,
      allowDeviceCredential,
    });
    push(`authenticate(${strength}${allowDeviceCredential ? " + credential" : ""}) → ${describeResult(result)}`);
  }, [allowDeviceCredential, biometrics, push, strength]);

  const createKey = useCallback(async () => {
    const result = await biometrics.createEnrollmentKey(KEY_NAME, {
      title: "Create enrollment key",
      subtitle: "Scan to bind a key to the current biometrics",
      cancelLabel: "Cancel",
    });
    push(`createEnrollmentKey → ${describeResult(result)}`);
    setKeyValid(await biometrics.isEnrollmentKeyValid(KEY_NAME));
  }, [biometrics, push]);

  const checkKey = useCallback(async () => {
    const valid = await biometrics.isEnrollmentKeyValid(KEY_NAME);
    setKeyValid(valid);
    push(`isEnrollmentKeyValid → ${valid}`);
  }, [biometrics, push]);

  const deleteKey = useCallback(async () => {
    await biometrics.deleteEnrollmentKey(KEY_NAME);
    setKeyValid(false);
    push("deleteEnrollmentKey → done");
  }, [biometrics, push]);

  const colors = useMemo(
    () => ({
      background: dark ? "#0f1115" : "#f5f6f8",
      card: dark ? "#1a1d24" : "#ffffff",
      text: dark ? "#f2f3f5" : "#14161a",
      muted: dark ? "#9aa1ad" : "#5b6270",
    }),
    [dark],
  );

  const availability = biometrics.availability;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>react-native-biometrics-kit</Text>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Availability</Text>
          <Text testID="availability" style={[styles.value, { color: colors.text }]}>
            {biometrics.loading || !availability
              ? "checking…"
              : availability.available
                ? `available · ${availability.biometryType}`
                : `unavailable · ${availability.biometryType} · ${availability.reason ?? "unknown"}`}
          </Text>
          <Text style={[styles.value, { color: colors.muted }]}>
            {biometrics.pending ? `busy · ${biometrics.pending}…` : "idle"}
          </Text>
          <Button title="Refresh" tone="secondary" onPress={biometrics.refresh} disabled={biometrics.busy} />
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Authenticate</Text>
          <View style={styles.toggle}>
            <Text style={[styles.value, { color: colors.text }]}>Weak biometrics (Android)</Text>
            <Switch
              value={strength === "weak"}
              onValueChange={(weak) => setStrength(weak ? "weak" : "strong")}
            />
          </View>
          <View style={styles.toggle}>
            <Text style={[styles.value, { color: colors.text }]}>Allow passcode / PIN</Text>
            <Switch value={allowDeviceCredential} onValueChange={setAllowDeviceCredential} />
          </View>
          <View style={styles.row}>
            <Button title="Authenticate" onPress={authenticate} disabled={biometrics.busy} />
            <Button title="Cancel prompt" tone="secondary" onPress={biometrics.cancel} />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Enrollment key</Text>
          <Text testID="key" style={[styles.value, { color: colors.text }]}>
            {keyValid === null ? "not checked" : keyValid ? "valid" : "missing or invalidated"}
          </Text>
          <View style={styles.row}>
            <Button title="Create" onPress={createKey} disabled={biometrics.busy || !availability?.available} />
            <Button title="Check" tone="secondary" onPress={checkKey} disabled={biometrics.busy} />
            <Button title="Delete" tone="secondary" onPress={deleteKey} disabled={biometrics.busy} />
          </View>
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Results</Text>
          {log.length === 0 ? (
            <Text style={[styles.log, { color: colors.muted }]}>Nothing yet.</Text>
          ) : (
            log.map((line, index) => (
              <Text key={`${index}-${line}`} style={[styles.log, { color: colors.text }]}>
                {line}
              </Text>
            ))
          )}
        </View>

        <View style={[styles.card, { backgroundColor: colors.card }]}>
          <Text style={[styles.label, { color: colors.muted }]}>Try the failure paths</Text>
          <Text style={[styles.log, { color: colors.muted }]}>
            Fallback: tap "Use another method" in the system prompt.{"\n"}
            Cancel: dismiss the prompt.{"\n"}
            Invalidation: create the key, then change enrollment (iOS Simulator: Features → Face ID
            → Enrolled off and on; Android emulator: add a fingerprint in Settings) and check the key
            again.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { padding: 20, paddingTop: 72, gap: 16 },
  title: { fontSize: 22, fontWeight: "700" },
  card: { borderRadius: 16, padding: 16, gap: 10 },
  label: { fontSize: 12, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.6 },
  value: { fontSize: 16, fontWeight: "500" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  toggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  button: {
    backgroundColor: "#3b5bfd",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  buttonSecondary: { backgroundColor: "transparent", borderWidth: 1, borderColor: "#3b5bfd" },
  buttonDim: { opacity: 0.5 },
  buttonText: { color: "#ffffff", fontWeight: "600" },
  buttonTextSecondary: { color: "#3b5bfd" },
  log: { fontSize: 13, lineHeight: 19, fontFamily: "Menlo" },
});

export default App;
