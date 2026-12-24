<p align="center">
  <img src="docs/media/banner.png" alt="react-native-biometrics-kit for React Native: Face ID, Touch ID and Android fingerprint in one call that never throws" width="100%">
</p>

<p align="center">
  <a href="./LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge"></a>
  <a href="#-install"><img alt="Platform: iOS and Android" src="https://img.shields.io/badge/platform-iOS%20%7C%20Android-blue.svg?style=for-the-badge"></a>
  <a href="https://reactnative.dev/"><img alt="React Native 0.79+" src="https://img.shields.io/badge/React%20Native-0.79%2B-61dafb.svg?style=for-the-badge&logo=react&logoColor=black"></a>
  <a href="https://www.typescriptlang.org/"><img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178c6.svg?style=for-the-badge&logo=typescript"></a>
</p>

<p align="center">Face ID, Touch ID, Optic ID and Android <code>BiometricPrompt</code> for React Native, as one small TurboModule.<br>One typed result per prompt, enrollment-bound keys, a hook, no extra native dependencies.</p>

---

<p align="center">
  <img src="docs/media/demo.gif" alt="Four chapters: one call shows the system prompt and returns a typed result; every failure is a typed reason; an enrollment-bound key stops being valid when a new face is added; install and integrate with an AI agent" width="100%">
  <br><sub><b>See how it works:</b> one call, a typed result, a typed reason for every failure, and enrollment-bound keys. The TypeScript is the real API; the phone, the Face ID prompt and the Settings card are a sketch.</sub>
</p>

## 🌟 Highlights

- 🧬 **Strong biometrics by default**: weak biometrics (Android) and the device passcode / PIN are opt-in per call
- 🔢 **Passcode on its own**: ask for only the device passcode / PIN / pattern, for example after a cancelled biometric prompt
- 🔎 **Availability**: is a biometric there, which kind, and if not, why
- 🛟 **Never throws, never rejects**: every call resolves a typed result. A prompt that never answers resolves `timeout` and is dismissed
- 🔑 **Enrollment-bound keys**: create a key under a name you choose (needs one successful scan), check that it is still valid, delete it. Adding a face or fingerprint in Settings invalidates it
- 🧩 **API-level rules handled**: the Android authenticator combinations that the OS cannot show resolve `unsupported` instead of crashing
- 🪝 **`useBiometrics()` hook** with availability, loading and busy state
- 🆕 **TurboModule** for the New Architecture. No Expo modules, no native dependency beyond `androidx.biometric`

## 🤔 Why

Native biometric prompts are two different APIs with different failure vocabularies. This library gives React Native one small async surface over both:

1. One `Promise` per call that always resolves, with the same nine failure reasons on both platforms, so an app branches on `reason` instead of parsing platform errors.
2. Enrollment-bound keys, so a quick-unlock switch can turn itself off when someone adds a face or fingerprint after it was set up.
3. A hang guard and a single in-flight prompt, so a lost callback never leaves the UI waiting.

It has been run on one iPhone 12 by its author and driven on an iOS Simulator. The Android side has not been run on a device or emulator yet; it is covered by the JUnit tests and an example build only (see [What is verified](#-what-is-verified)).

## 🤖 Integrate with an AI agent

Most integrations will be done by a coding agent, so this is the primary path. Give your agent (Claude Code, Cursor, Codex, Copilot, or any other) this prompt:

```text
Integrate react-native-biometrics-kit into this app. Read
node_modules/react-native-biometrics-kit/docs/agent-integration.md and follow it
exactly: check the preconditions, run the steps in order, apply the decision rules,
and finish with the verification checklist. Report what you ran and what you could
not verify.
```

If the package is not installed yet, point the agent at the guide by URL instead:

```text
https://raw.githubusercontent.com/kuraydev/react-native-biometrics-kit/main/docs/agent-integration.md
```

The agent checks your React Native version, the New Architecture, the iOS and Android minimums and the main activity, installs the package, adds `NSFaceIDUsageDescription`, runs `pod install`, wires the calls with an app-owned fallback path, and reports. You verify by reading its report and running the app: the typecheck and both platform builds should be green, and the prompt itself can only be checked on a device or simulator. [`llms.txt`](./llms.txt) and [`AGENTS.md`](./AGENTS.md) at the repo root index the same material for agents.

The sections below are the by-hand route.

## 📦 Install

```sh
npm install react-native-biometrics-kit
```

To track `main` instead, install from Git. The package's `prepare` script runs `bob build`, so a Git install gets `lib/` and the TypeScript declarations too:

```sh
npm install github:kuraydev/react-native-biometrics-kit
```

| Requirement | Version |
| --- | --- |
| `react-native` | `>=0.79`, New Architecture |
| `react` | `>=18.3` |
| iOS | 15.1+ (React Native minimum) |
| Android | minSdk 24+, the Activity must be a `FragmentActivity` (`ReactActivity` is) |

## 🛠️ Setup

### iOS

Add a Face ID usage string to `Info.plist`. Without it, iOS terminates the app the first time Face ID is evaluated:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Use Face ID to confirm it's you.</string>
```

Then `cd ios && pod install`. The pod links `LocalAuthentication` and `Security`.

### Android

Nothing to add. The library manifest declares `USE_BIOMETRIC` and autolinking registers the package. The prompt is hosted by the current activity, so it must be a `FragmentActivity`; `ReactActivity` already is.

## 🚀 Quick start

```ts
import { authenticate, getAvailability } from "react-native-biometrics-kit";

const availability = await getAvailability();
if (!availability.available) {
  console.log(`No biometrics: ${availability.reason}`);
  return;
}

const result = await authenticate({
  title: "Confirm it's you",
  subtitle: "Unlock your saved settings",
  fallbackLabel: "Use password",
});

if (result.success) unlock();
else if (result.reason === "fallback") showPasswordScreen();
```

### Hook

```tsx
import { useBiometrics } from "react-native-biometrics-kit";

const Screen = () => {
  const { availability, loading, busy, authenticate } = useBiometrics();
  if (loading || !availability?.available) return null;
  return (
    <Button
      title="Unlock"
      disabled={busy}
      onPress={() => authenticate({ title: "Unlock" })}
    />
  );
};
```

`useBiometrics({ refreshOnForeground, kit })` refreshes availability when the app returns to the foreground (default `true`) and after a `lockout` or `unavailable` result. `pending` names the running action (`authenticate`, `authenticateWithDeviceCredential`, `createEnrollmentKey`, `deleteEnrollmentKey`) and `busy` is `pending !== null`. It also returns `refresh`, `isDeviceCredentialAvailable`, `isEnrollmentKeyValid` and `cancel`.

## 📖 API

Everything is exported from `react-native-biometrics-kit`, as named exports and as the default export object.

```ts
getAvailability(): Promise<Availability>;
authenticate(options: AuthenticateOptions): Promise<AuthResult>;
isDeviceCredentialAvailable(): Promise<boolean>;
authenticateWithDeviceCredential(options: PromptOptions): Promise<AuthResult>;
cancel(): void;
createEnrollmentKey(name: string, options: PromptOptions): Promise<AuthResult>;
isEnrollmentKeyValid(name: string): Promise<boolean>;
deleteEnrollmentKey(name: string): Promise<void>;
createBiometricsKit(native, config): BiometricsKit;
```

None of the promises reject. `isDeviceCredentialAvailable`, `isEnrollmentKeyValid` and `deleteEnrollmentKey` also resolve (`false` / nothing) when the module is missing, the name is invalid or the query times out.

### `Availability`

| Member | Type | Notes |
| --- | --- | --- |
| `available` | `boolean` | Whether strong biometrics can be used right now |
| `biometryType` | `BiometryType` | `faceID`, `touchID`, `opticID`, `fingerprint`, `face`, `iris`, `multiple`, `none` |
| `reason` | `AvailabilityReason` | Set only when `available` is `false` |

| `AvailabilityReason` | Meaning |
| --- | --- |
| `notEnrolled` | Hardware is there, nothing enrolled (or no passcode set on iOS) |
| `noHardware` | No biometric hardware |
| `lockout` | Too many failed attempts |
| `weakOnly` | Android: only Class 2 (weak) biometrics; `authenticate({ strength: 'weak' })` can still use them |
| `unknown` | Anything else, including a missing native module or a query that timed out |

On Android `biometryType` comes from the device's hardware features; `multiple` means more than one is present, not that all of them are strong.

### `authenticate(options)`

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | required | iOS shows it as the reason text |
| `subtitle` | `string` | | |
| `cancelLabel` | `string` | system | iOS cancel button; Android negative button when no `fallbackLabel` |
| `fallbackLabel` | `string` | hidden | See below |
| `timeoutMs` | `number` | `60000` | Clamped to 2^31-1 |
| `strength` | `'strong' \| 'weak'` | `'strong'` | Android only; iOS biometrics are always strong |
| `allowDeviceCredential` | `boolean` | `false` | Passcode / PIN / pattern fallback |

- `fallbackLabel`, biometrics only: iOS shows it as the fallback button and Android as the negative button. Tapping it resolves `fallback`. Without it, iOS hides the fallback button and the Android negative button shows `cancelLabel` (or "Cancel") and resolves `cancelled`.
- `allowDeviceCredential: true`: iOS uses `deviceOwnerAuthentication`, so the passcode is offered after a failed scan (`fallbackLabel` renames that button). Android adds `DEVICE_CREDENTIAL` and shows no negative button, because Android forbids one when device credential is allowed.
- Only one prompt runs at a time; a second call resolves `busy`.
- `cancel()` dismisses the active prompt; its promise resolves `cancelled`.

Android authenticator rules:

| `strength` | `allowDeviceCredential` | Android 7-8.1 | Android 9-10 | Android 11+ |
| --- | --- | --- | --- | --- |
| `strong` | `false` | yes | yes | yes |
| `weak` | `false` | yes | yes | yes |
| `weak` | `true` | yes | yes | yes |
| `strong` | `true` | yes | `unsupported` | yes |

### `authenticateWithDeviceCredential(options)`

Asks for the device passcode / PIN / pattern straight away. Use it as the second step after a biometric prompt was cancelled or failed; `allowDeviceCredential: true` would start with biometrics again.

```ts
const result = await authenticate({ title: "Unlock", cancelLabel: "Use passcode" });
if (result.success) return unlock();
if (await isDeviceCredentialAvailable()) {
  const second = await authenticateWithDeviceCredential({ title: "Unlock" });
  if (second.success) unlock();
}
```

A system cancel also resolves `cancelled`. To act only on a tap, set `fallbackLabel` and check for `fallback`; iOS shows that button only after a failed scan.

- Takes `PromptOptions`: `title`, `subtitle`, `cancelLabel` and `timeoutMs`. `fallbackLabel` has no effect, and Android ignores `cancelLabel` because the system draws that screen.
- It shares the single prompt slot, the timeout and `cancel()` with `authenticate`. No passcode set resolves `unavailable`.
- `isDeviceCredentialAvailable()` shows no prompt. It is `true` when a passcode / PIN / pattern is set.

| Platform | What is shown |
| --- | --- |
| iOS | `evaluateAccessControl` with a `devicePasscode` access control |
| Android 11+ | `BiometricPrompt` with `DEVICE_CREDENTIAL` only |
| Android 7-10 | The system confirm-credential screen (`createConfirmDeviceCredentialIntent`). The OS may offer an enrolled biometric on it; there is no public API to turn that off |

The iOS Simulator does not support this call: it resolves `error` there, although `isDeviceCredentialAvailable()` is `true`. Test it on an iPhone. It has not been run on a physical iPhone or on Android yet.

### `AuthResult`

```ts
type AuthResult =
  | { success: true }
  | { success: false; reason: AuthFailureReason; message?: string };
```

`message` is a platform diagnostic; do not branch on it or show it to users.

| `reason` | When |
| --- | --- |
| `cancelled` | The user or system dismissed the prompt, or `cancel()` was called |
| `fallback` | The user tapped `fallbackLabel` |
| `failed` | iOS: the face or finger did not match and the prompt gave up (`LAErrorAuthenticationFailed`). Android never resolves it: its prompt stays open after a mismatch and ends in `lockout` |
| `lockout` | Too many failed attempts (temporary or permanent) |
| `unavailable` | No hardware, nothing enrolled, no passcode set (`authenticateWithDeviceCredential`), or the native module is not linked |
| `unsupported` | Android 9 and 10 cannot show strong biometrics together with the device credential |
| `timeout` | The prompt was not answered within `timeoutMs`; it was dismissed |
| `busy` | Another prompt is already open |
| `error` | Invalid options or key name, or anything unexpected (see `message`) |

The same nine reasons are returned by the sibling [unity-biometrics](https://github.com/kuraydev/unity-biometrics) package.

## 🔑 Enrollment-bound keys

```ts
const KEY = "com.example.app.quickUnlock";

const created = await createEnrollmentKey(KEY, { title: "Turn on quick unlock" });
const valid = await isEnrollmentKeyValid(KEY);
await deleteEnrollmentKey(KEY);
```

A key snapshots the biometric enrollment at the time it was created. It stays valid until a face or fingerprint is added or removed.

- `createEnrollmentKey` shows one strong-biometric prompt (no passcode) and, on success, stores the key under `name`. `PromptOptions` is the `authenticate` options without `strength` and `allowDeviceCredential`.
- `isEnrollmentKeyValid` shows no prompt. It returns `true` while the enrollment is unchanged; once it changed it returns `false` and deletes the stored state. A key that never existed also returns `false`, so "missing" and "invalidated" are not told apart.
- `deleteEnrollmentKey` removes the key and cancels a pending creation for the same name. A creation that times out is cancelled, and if it still succeeds late the key is deleted again.
- There is no key-bound `authenticate`: to gate something on a key, check `isEnrollmentKeyValid` and then call `authenticate`.

`name` is 1-128 characters of `A-Z a-z 0-9 . _ -`; anything else resolves `error` (or `false` / nothing for the query calls). Use a reverse-DNS name owned by your app. It maps to storage like this:

| Platform | Storage |
| --- | --- |
| iOS | Keychain generic password, service `name`, account `policyDomainState`, holding the `LAContext` domain state; plus `NSUserDefaults` bool `name + ".enabled"` |
| Android | `SharedPreferences` file `name` with `enabled` (bool) and `keyAlias` (string); an AES-GCM Android Keystore key with alias `name + ".key." + uuid`, `setInvalidatedByBiometricEnrollment(true)` |

### Sharing state with react-native-biometric-gate

Pass `com.kuraydev.biometricgate` as the name to read state written by [react-native-biometric-gate](https://github.com/kuraydev/react-native-biometric-gate). On both platforms that library stores its enabled state in exactly the layout above with that name (iOS Keychain service `com.kuraydev.biometricgate`, account `policyDomainState`, `NSUserDefaults` key `com.kuraydev.biometricgate.enabled`; Android preferences file `com.kuraydev.biometricgate` and Keystore aliases `com.kuraydev.biometricgate.key.<uuid>`).

- `isEnrollmentKeyValid("com.kuraydev.biometricgate")` returns what its `isEnabled()` returned.
- `deleteEnrollmentKey("com.kuraydev.biometricgate")` is its `disable()`.

Any other name keeps the two libraries independent.

### `createBiometricsKit(native, config)`

Builds an independent instance, mainly for tests and for injecting into `useBiometrics({ kit })`. `config.queryTimeoutMs` (default `5000`) bounds `getAvailability`, `isDeviceCredentialAvailable`, `isEnrollmentKeyValid` and `deleteEnrollmentKey`.

## 🎛️ Example app

`example/` is a bare React Native 0.88 app (New Architecture, no Expo) with the same demo screen as the Unity sibling's sample.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/media/screen-dark.png">
    <img src="docs/media/screen-light.png" alt="The example demo screen at rest with Face ID available: the availability chip, the big ring, the weak and passcode options, the enrollment key card and the latest-result row" width="260">
  </picture>
</p>

<p align="center"><sub>The demo screen at rest on an iOS Simulator with Face ID enrolled, light or dark to match your GitHub theme.</sub></p>

- The big ring authenticates and then shows the latest result: a check, a cross, or a neutral or amber state for cancel, fallback, timeout and busy, with the duration.
- The chip above it shows availability; tap it to check again and log the result.
- **Weak** (Android) and **Passcode / PIN** set `strength` and `allowDeviceCredential` for the next prompt.
- While a prompt is on screen the ring pulses and **Cancel prompt** calls `cancel()`.
- The key card creates, checks and deletes an enrollment-bound key and shows its status. **Verify** checks the key, then authenticates (the library has no key-bound `authenticate`).
- **History** opens a bottom sheet with every call and its typed result.
- The screen follows the system light or dark theme; the moon / sun button overrides it. Motion respects the system reduce-motion setting.

It is plain Views, bundled PNG icons and React Native's `Animated` API, in the system font; it adds no native dependency. See [example/README.md](./example/README.md) to run it.

The example has been run on one iPhone 12 by the author and on an iOS Simulator. It has not been run on Android.

## 📱 Testing on devices

- **iOS Simulator**: Features → Face ID → Enrolled, then Matching / Non-matching Face during a prompt. Toggle Enrolled off and on to invalidate a key. The app must be code signed for the Keychain to work.
- **Android emulator**: set a PIN, add a fingerprint in Settings, then `adb -e emu finger touch 1` during a prompt. Add a second fingerprint to invalidate a key.

## ✅ What is verified

- `npm run typecheck`, `npm run lint`, `npm run format:ci` and `npm test` (Jest, covering the JS core, the timeout guard and the hook) on every push.
- `npm run build` (`react-native-builder-bob`).
- The example app builds for the iOS Simulator and for Android (`scripts/build-example-ios.sh`, `scripts/build-example-android.sh`). The Android script also runs the library's JUnit tests (`AuthRulesTest`, `KeyGuardTest`, `KeyErrorsTest`).
- iOS Simulator (Release build, Face ID enrolled through `simctl`): availability, a matching face, `cancel()`, the timeout guard, `busy` from both the JS guard and the native module, an enrollment key created and checked as valid, unenrolling Face ID invalidating it, and deleting a key while it is being created. Tapping the system buttons (user cancel, fallback) cannot be scripted there and was not run.
- `npm pack` contents are checked, and a Git install into a throwaway app builds `lib/` and type-checks an import.
- Run on one iPhone 12 by the author. The Android side has not been run on a device or emulator.

## 🧰 Development

```sh
npm install
npm run typecheck
npm run lint
npm run format:ci
npm test
npm run build
```

## 📄 License

MIT © [FreakyCoder](https://github.com/kuraydev)
