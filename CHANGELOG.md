# Changelog

## Unreleased

- `authenticateWithDeviceCredential(options)`: asks for the device passcode / PIN / pattern only, without a biometric step first. Same reasons, timeout, `busy` and `cancel()` behaviour as `authenticate`; no passcode set resolves `unavailable`. iOS evaluates a passcode-only access control; Android 11+ uses `BiometricPrompt`, Android 7-10 the system confirm-credential screen, which may itself offer an enrolled biometric. The iOS Simulator does not support it and resolves `error`.
- `isDeviceCredentialAvailable()`: whether a passcode / PIN / pattern is set.
- `useBiometrics()` returns both, and `BiometricsAction` gains `authenticateWithDeviceCredential`.

## 0.1.1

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
