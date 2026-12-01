# Changelog

## Unreleased

- Example app: Verify with an invalid enrollment key now reports as "Verify with key" ("Key not valid, create it again") instead of "Key status", and still does not show the prompt.

## 0.1.0

First release.

- `getAvailability()` with biometry type and a typed reason.
- `authenticate(options)` with `strength` (Android), `allowDeviceCredential`, cancel / fallback labels and a timeout guard; resolves a typed result and never rejects. Nine failure reasons; `failed` (iOS) reports a biometric that did not match when the prompt gives up, instead of `error`.
- Android authenticator combinations follow the API-level rules; strong biometrics with device credential on Android 9-10 resolves `unsupported`.
- `cancel()`.
- Enrollment-bound keys: `createEnrollmentKey(name, options)`, `isEnrollmentKeyValid(name)`, `deleteEnrollmentKey(name)`, with the same storage layout as react-native-biometric-gate under the name `com.kuraydev.biometricgate`.
- `useBiometrics()` hook and `createBiometricsKit()` factory.
- iOS: LocalAuthentication, enrollment snapshot in the Keychain. A prompt still on screen when the JS runtime reloads is dismissed.
- Android: `BiometricPrompt` and an Android Keystore key invalidated by biometric enrollment.
- Installing from Git builds `lib/` and the TypeScript declarations through the `prepare` script.
- Example app with a demo screen: availability chip, result ring, weak and passcode options, cancel, enrollment key card and history sheet.
- AI agent integration: `docs/agent-integration.md`, `llms.txt` and `AGENTS.md`, shipped in the package.
