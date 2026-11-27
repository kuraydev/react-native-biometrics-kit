import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
  useColorScheme,
} from "react-native";
import { getAvailability, useBiometrics } from "react-native-biometrics-kit";
import type { AuthResult } from "react-native-biometrics-kit";

import { CancelButton, OptionChip, StatusChip } from "./src/components/Chips";
import { HistorySheet, LastRow } from "./src/components/History";
import Icon from "./src/components/Icon";
import KeyCard from "./src/components/KeyCard";
import Press from "./src/components/Press";
import Ring from "./src/components/Ring";
import {
  KEY_NAME,
  OP_AUTHENTICATE,
  OP_AVAILABILITY,
  OP_CREATE,
  OP_DELETE,
  OP_STATUS,
  OP_VERIFY,
  availabilityEntry,
  computeHero,
  infoEntry,
  isAuthentication,
  resultEntry,
  showsFingerprint,
  typeName,
} from "./src/model";
import type { Entry, KeyState } from "./src/model";
import { dark as darkPalette, light as lightPalette } from "./src/theme";
import { useReduceMotion } from "./src/useReduceMotion";

const ANDROID = Platform.OS === "android";
const MAX_ENTRIES = 50;
const ANDROID_TOP = StatusBar.currentHeight ?? 24;
const BOTTOM_INSET = ANDROID ? 24 : 34;

const App = () => {
  const scheme = useColorScheme();
  const reduceMotion = useReduceMotion();
  const biometrics = useBiometrics();
  const { availability, authenticate, createEnrollmentKey, deleteEnrollmentKey } = biometrics;
  const { isEnrollmentKeyValid, refresh, cancel } = biometrics;
  const [override, setOverride] = useState<"light" | "dark" | null>(null);
  const [weak, setWeak] = useState(false);
  const [passcode, setPasscode] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [keyValid, setKeyValid] = useState<boolean | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [sheet, setSheet] = useState(false);

  const dark = (override ?? scheme) === "dark";
  const palette = dark ? darkPalette : lightPalette;
  const latest = entries[0];

  const push = useCallback((entry: Entry) => {
    setEntries((previous) => [entry, ...previous].slice(0, MAX_ENTRIES));
  }, []);

  const checkKey = useCallback(async () => {
    const valid = await isEnrollmentKeyValid(KEY_NAME);
    setKeyValid(valid);
    return valid;
  }, [isEnrollmentKeyValid]);

  const hasAvailability = availability !== null;
  useEffect(() => {
    if (hasAvailability) checkKey();
  }, [hasAvailability, checkKey]);

  const run = useCallback(async (op: string, work: () => Promise<void>) => {
    setBusy(op);
    try {
      await work();
    } finally {
      setBusy(null);
    }
  }, []);

  const timed = useCallback(
    async (op: string, call: () => Promise<AuthResult>) => {
      const started = Date.now();
      const result = await call();
      push(resultEntry(op, result, (Date.now() - started) / 1000));
    },
    [push],
  );

  const onAuthenticate = useCallback(
    () =>
      run(OP_AUTHENTICATE, () =>
        timed(OP_AUTHENTICATE, () =>
          authenticate({
            title: "Confirm it's you",
            subtitle: "Biometrics demo",
            cancelLabel: "Cancel",
            fallbackLabel: passcode ? undefined : "Not now",
            strength: weak ? "weak" : "strong",
            allowDeviceCredential: passcode,
          }),
        ),
      ),
    [authenticate, passcode, run, timed, weak],
  );

  const onCreate = useCallback(
    () =>
      run(OP_CREATE, async () => {
        await timed(OP_CREATE, () =>
          createEnrollmentKey(KEY_NAME, {
            title: "Create enrollment key",
            subtitle: "Scan to bind a key to the current biometrics",
            cancelLabel: "Cancel",
            fallbackLabel: "Not now",
          }),
        );
        await checkKey();
      }),
    [checkKey, createEnrollmentKey, run, timed],
  );

  const onStatus = useCallback(
    () =>
      run(OP_STATUS, async () => {
        const valid = await checkKey();
        push(
          infoEntry(OP_STATUS, valid ? "Valid" : "Missing or invalidated", valid ? "ok" : "warn"),
        );
      }),
    [checkKey, push, run],
  );

  const onVerify = useCallback(
    () =>
      run(OP_VERIFY, async () => {
        const valid = await checkKey();
        if (!valid) {
          push(infoEntry(OP_STATUS, "Key missing or invalidated, create it first", "warn"));
          return;
        }
        await timed(OP_VERIFY, () =>
          authenticate({
            title: "Confirm it's you",
            subtitle: "Key is valid, scan to continue",
            cancelLabel: "Cancel",
            fallbackLabel: "Not now",
            strength: "strong",
            allowDeviceCredential: false,
          }),
        );
        await checkKey();
      }),
    [authenticate, checkKey, push, run, timed],
  );

  const onDelete = useCallback(
    () =>
      run(OP_DELETE, async () => {
        await deleteEnrollmentKey(KEY_NAME);
        setKeyValid(false);
        push(infoEntry(OP_DELETE, "Deleted", "neutral"));
      }),
    [deleteEnrollmentKey, push, run],
  );

  const onAvailability = useCallback(
    () =>
      run(OP_AVAILABILITY, async () => {
        push(availabilityEntry(await getAvailability()));
        await refresh();
      }),
    [push, refresh, run],
  );

  const hero = useMemo(
    () => computeHero({ availability, busy, latest, weak, passcode, android: ANDROID }),
    [availability, busy, latest, weak, passcode],
  );

  const type = availability?.biometryType;
  const bioGlyph = showsFingerprint(type, ANDROID) ? "fingerprint" : "faceid";
  const locked = busy !== null;
  const popKey = latest && isAuthentication(latest) && !busy ? latest.id : 0;

  let keyState: KeyState = "unchecked";
  if (availability && !availability.available) keyState = "unavailable";
  else if (keyValid !== null) keyState = keyValid ? "valid" : "invalid";

  const content = (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.text }]}>
          Biometrics demo
        </Text>
        <Press
          label={dark ? "Switch to light theme" : "Switch to dark theme"}
          reduceMotion={reduceMotion}
          scale={0.94}
          onPress={() => setOverride(dark ? "light" : "dark")}
          style={[styles.theme, { backgroundColor: palette.surface2 }]}
        >
          <Icon name={dark ? "sun" : "moon"} size={18} color={palette.text} />
        </Press>
        <Press
          label={`History, ${entries.length} results`}
          reduceMotion={reduceMotion}
          scale={0.96}
          onPress={() => setSheet(true)}
          style={[styles.hist, { backgroundColor: palette.surface2 }]}
        >
          <Icon name="list" size={16} color={palette.text} />
          <Text style={[styles.histText, { color: palette.text }]}>History</Text>
          <View style={[styles.count, { backgroundColor: palette.text }]}>
            <Text style={[styles.countText, { color: palette.bg }]}>{entries.length}</Text>
          </View>
        </Press>
      </View>

      <View style={styles.hero}>
        <View testID="availability" style={{ opacity: hero.busy ? 0.5 : 1 }}>
          <StatusChip
            palette={palette}
            reduceMotion={reduceMotion}
            available={availability ? availability.available : null}
            name={typeName(type)}
            reason={availability?.reason}
            disabled={locked}
            onPress={onAvailability}
          />
        </View>
        <Ring
          hero={hero}
          palette={palette}
          reduceMotion={reduceMotion}
          popKey={popKey}
          onPress={onAuthenticate}
          disabled={locked}
        />
        <Text style={[styles.title, { color: palette.text }]}>{hero.title}</Text>
        <Text style={[styles.sub, { color: palette.text2 }]}>{hero.subtitle}</Text>
        <View style={styles.ctl}>
          {hero.busy ? (
            <CancelButton palette={palette} reduceMotion={reduceMotion} onPress={cancel} />
          ) : (
            <View style={styles.opts}>
              <OptionChip
                palette={palette}
                reduceMotion={reduceMotion}
                label="Weak"
                tag="ANDROID"
                on={weak}
                disabled={locked}
                onPress={() => setWeak((value) => !value)}
              />
              <OptionChip
                palette={palette}
                reduceMotion={reduceMotion}
                label="Passcode / PIN"
                on={passcode}
                disabled={locked}
                onPress={() => setPasscode((value) => !value)}
              />
            </View>
          )}
        </View>
      </View>

      <KeyCard
        palette={palette}
        reduceMotion={reduceMotion}
        keyState={keyState}
        bioGlyph={bioGlyph}
        disabled={locked}
        onCreate={onCreate}
        onStatus={onStatus}
        onVerify={onVerify}
        onDelete={onDelete}
      />
      <LastRow
        palette={palette}
        reduceMotion={reduceMotion}
        latest={latest}
        onPress={() => setSheet(true)}
      />
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: palette.bg }]}>
      <StatusBar barStyle={dark ? "light-content" : "dark-content"} />
      {Platform.OS === "ios" ? (
        <SafeAreaView style={styles.root}>{content}</SafeAreaView>
      ) : (
        <View style={styles.android}>{content}</View>
      )}
      <HistorySheet
        palette={palette}
        reduceMotion={reduceMotion}
        visible={sheet}
        entries={entries}
        bottomInset={BOTTOM_INSET}
        onClose={() => setSheet(false)}
        onClear={() => setEntries([])}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  android: { flex: 1, paddingTop: ANDROID_TOP, paddingBottom: BOTTOM_INSET },
  wrap: { flex: 1, paddingHorizontal: 16, paddingTop: 2, paddingBottom: 8 },
  top: { flexDirection: "row", alignItems: "center", height: 44, gap: 8, paddingHorizontal: 2 },
  heading: { flex: 1, fontSize: 17, fontWeight: "600" },
  theme: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  hist: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  histText: { fontSize: 14, fontWeight: "600" },
  count: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    justifyContent: "center",
  },
  countText: { fontSize: 12, fontWeight: "600" },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  title: { fontSize: 22, fontWeight: "700", letterSpacing: -0.3, textAlign: "center" },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    maxWidth: 300,
    marginTop: -8,
    minHeight: 40,
  },
  ctl: { height: 44, alignItems: "center", justifyContent: "center" },
  opts: { flexDirection: "row", gap: 8, justifyContent: "center" },
});

export default App;
