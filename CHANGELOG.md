# Changelog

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
