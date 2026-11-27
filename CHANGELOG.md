# Changelog

## Unreleased

- Example app: new demo screen with an availability chip, a result ring with pulse, pop and press motion, weak and passcode options, a cancel control, an enrollment key card, a latest-result row and a history sheet. Light and dark, safe areas, reduce motion.
- AI agent integration: `docs/agent-integration.md` (preconditions, ordered steps, decision rules, verification checklist), `llms.txt` and `AGENTS.md`, all shipped in the package, and a README section with a copy-paste prompt.
- README rewritten: highlights, install from Git, setup, API tables, result reasons, enrollment keys, the react-native-biometric-gate interop, the example app and what is verified.

## 0.1.0

- First release.
- `getAvailability()` with biometry type and a typed reason.
- `authenticate(options)` with `strength` (Android), `allowDeviceCredential`, cancel / fallback labels and a timeout guard; resolves a typed result and never rejects.
- Android authenticator combinations follow the API-level rules; strong biometrics with device credential on Android 9-10 resolves `unsupported`.
- `cancel()`.
- Enrollment-bound keys: `createEnrollmentKey(name, options)`, `isEnrollmentKeyValid(name)`, `deleteEnrollmentKey(name)`.
- `useBiometrics()` hook and `createBiometricsKit()` factory.
- iOS: LocalAuthentication, enrollment snapshot in the Keychain.
- Android: `BiometricPrompt` and an Android Keystore key invalidated by biometric enrollment.
