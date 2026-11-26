# react-native-biometrics-kit

> Face ID, Touch ID and Android `BiometricPrompt` for React Native as one small TurboModule: availability, typed authentication that never rejects, optional passcode / PIN fallback, and enrollment-bound keys that notice when biometrics change.

[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](./LICENSE)
[![Platform](https://img.shields.io/badge/platform-Android%20%7C%20iOS-blue.svg?style=for-the-badge)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg?style=for-the-badge&logo=typescript)](https://www.typescriptlang.org/)

## Highlights

- **TurboModule** for the **New Architecture**. No Expo modules, no third-party native dependencies beyond `androidx.biometric`.
- **Never throws, never rejects**: every call resolves a typed result.
- **Hang guard**: a prompt that never answers resolves `timeout` and is dismissed.
- **Strength and passcode options**: `strength: 'weak'` (Android) and `allowDeviceCredential`, with the Android API-level rules handled for you. Combinations the OS cannot show resolve `unsupported` instead of crashing.
- **Enrollment-change detection**: create a key bound to the current biometric enrollment under a name you choose, check later whether it still holds, delete it.
- `useBiometrics()` hook with availability, loading and busy state.

## Install

```sh
npm install react-native-biometrics-kit
```

| Requirement | Version |
| --- | --- |
| `react-native` | `>=0.79`, New Architecture |
| `react` | `>=18.3` |
| iOS | 15.1+ (RN minimum) |
| Android | minSdk 24+, the Activity must be a `FragmentActivity` (`ReactActivity` is) |

### iOS setup

Add a Face ID usage string to `Info.plist`. Without it, iOS terminates the app the first time Face ID is evaluated:

```xml
<key>NSFaceIDUsageDescription</key>
<string>Use Face ID to confirm it's you.</string>
```

Then `cd ios && pod install`.

### Android setup

Nothing to add. The library manifest declares `USE_BIOMETRIC` and autolinking registers the package.

## Usage

```ts
import {
  authenticate,
  getAvailability,
  createEnrollmentKey,
  isEnrollmentKeyValid,
  deleteEnrollmentKey,
} from "react-native-biometrics-kit";

const availability = await getAvailability();

const result = await authenticate({
  title: "Confirm it's you",
  subtitle: "Authenticate to continue",
  cancelLabel: "Cancel",
  fallbackLabel: "Use password",
  strength: "strong",
  allowDeviceCredential: false,
  timeoutMs: 60_000,
});

if (result.success) {
  proceed();
} else if (result.reason === "fallback") {
  showOwnLogin();
}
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

`useBiometrics({ refreshOnForeground, kit })` refreshes availability when the app returns to the foreground (default `true`) and after a `lockout` or `unavailable` result. `pending` names the running action (`authenticate`, `createEnrollmentKey`, `deleteEnrollmentKey`) and `busy` is `pending !== null`.

## API

### `getAvailability(): Promise<Availability>`

```ts
type Availability = {
  available: boolean;
  biometryType: "faceID" | "touchID" | "opticID" | "fingerprint" | "face" | "iris" | "multiple" | "none";
  reason?: "notEnrolled" | "noHardware" | "lockout" | "weakOnly" | "unknown";
};
```

Reports whether strong biometrics can be used right now. On Android, `weakOnly` means the device only has Class 2 (weak) biometrics; `authenticate({ strength: 'weak' })` can still use them.

### `authenticate(options): Promise<AuthResult>`

| Option | Type | Default | Notes |
| --- | --- | --- | --- |
| `title` | `string` | required | iOS shows it as the reason text |
| `subtitle` | `string` | | |
| `cancelLabel` | `string` | system | iOS cancel button; Android negative button when no `fallbackLabel` |
| `fallbackLabel` | `string` | hidden | see below |
| `timeoutMs` | `number` | `60000` | clamped to 2^31-1 |
| `strength` | `'strong' \| 'weak'` | `'strong'` | Android only; iOS biometrics are always strong |
| `allowDeviceCredential` | `boolean` | `false` | passcode / PIN / pattern fallback |

```ts
type AuthResult =
  | { success: true }
  | {
      success: false;
      reason: "cancelled" | "fallback" | "lockout" | "unavailable" | "unsupported" | "timeout" | "busy" | "error";
      message?: string;
    };
```

- `fallbackLabel`, biometrics only: iOS shows it as the fallback button and Android as the negative button. Tapping it resolves `fallback`. Without it, iOS hides the fallback button and the Android negative button shows `cancelLabel` (or "Cancel") and resolves `cancelled`.
- `allowDeviceCredential: true`: iOS uses `deviceOwnerAuthentication`, so the passcode is offered after a failed scan (`fallbackLabel` renames that button). Android adds `DEVICE_CREDENTIAL` and shows no negative button, because Android forbids one when device credential is allowed.
- Android authenticator rules:

| `strength` | `allowDeviceCredential` | Android 7-8.1 | Android 9-10 | Android 11+ |
| --- | --- | --- | --- | --- |
| `strong` | `false` | yes | yes | yes |
| `weak` | `false` | yes | yes | yes |
| `weak` | `true` | yes | yes | yes |
| `strong` | `true` | yes | `unsupported` | yes |

- Only one prompt runs at a time; a second call resolves `busy`.

### `cancel(): void`

Dismisses the active prompt. Its promise resolves `cancelled`.

### Enrollment-bound keys

```ts
createEnrollmentKey(name: string, options: PromptOptions): Promise<AuthResult>;
isEnrollmentKeyValid(name: string): Promise<boolean>;
deleteEnrollmentKey(name: string): Promise<void>;
```

`createEnrollmentKey` shows a strong-biometric prompt (no passcode) and, on success, stores a key bound to the current enrollment under `name`. `isEnrollmentKeyValid` returns `true` while the enrollment is unchanged; once a face or finger is added or removed it returns `false` and deletes the stored state. `deleteEnrollmentKey` removes it and cancels a pending creation for the same name. `PromptOptions` is the `authenticate` options without `strength` and `allowDeviceCredential`.

`name` is 1-128 characters of `A-Z a-z 0-9 . _ -`. Use a reverse-DNS name owned by your app, for example `com.example.app.biometrics`. It maps to storage like this:

| Platform | Storage |
| --- | --- |
| iOS | Keychain generic password, service `name`, account `policyDomainState`, holding the `LAContext` domain state; plus `NSUserDefaults` bool `name + ".enabled"` |
| Android | `SharedPreferences` file `name` with `enabled` (bool) and `keyAlias` (string); an AES-GCM Android Keystore key with alias `name + ".key." + uuid`, `setInvalidatedByBiometricEnrollment(true)` |

A creation that times out is cancelled, and if it still succeeds late the key is deleted again.

#### Reading state written by react-native-biometric-gate

Pass `com.kuraydev.biometricgate` as the name. On both platforms that library stores its enabled state in exactly the layout above with that name (iOS Keychain service `com.kuraydev.biometricgate`, account `policyDomainState`, `NSUserDefaults` key `com.kuraydev.biometricgate.enabled`; Android preferences file `com.kuraydev.biometricgate` and Keystore aliases `com.kuraydev.biometricgate.key.<uuid>`). So `isEnrollmentKeyValid("com.kuraydev.biometricgate")` returns what its `isEnabled()` returned, and `deleteEnrollmentKey` with that name is its `disable()`.

### `createBiometricsKit(native, config)`

Builds an independent instance, mainly for tests and for injecting into `useBiometrics({ kit })`. `config.queryTimeoutMs` (default `5000`) bounds `getAvailability`, `isEnrollmentKeyValid` and `deleteEnrollmentKey`.

## Example app

`example/` is a bare React Native app that exercises every call. See [example/README.md](./example/README.md).

## Development

```sh
npm install
npm run typecheck
npm run lint
npm test
npm run build
```

## License

MIT
