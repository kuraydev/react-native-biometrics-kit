# Integrating react-native-biometrics-kit (guide for AI agents)

You are integrating `react-native-biometrics-kit` into a React Native app. Follow the steps in order. Do not skip the preconditions or the verification. Report what you could not verify.

The package gives one typed async surface over Face ID, Touch ID, Optic ID and Android `BiometricPrompt`: availability, `authenticate`, `cancel`, enrollment-bound keys, and a `useBiometrics()` hook. Types are in `src/types.ts` of the package.

## 1. Preconditions

Check each one. If one fails, stop and tell the developer which one and what to change; do not work around it.

1. `react-native` in `package.json` is `>=0.79` and `react` is `>=18.3`.
2. The New Architecture is on. It is the default since React Native 0.76. Confirm it is not disabled: `newArchEnabled` in `android/gradle.properties` is not `false`, and on React Native below 0.82 iOS pods were installed without `RCT_NEW_ARCH_ENABLED=0`.
3. The project is a bare React Native app or an Expo app with a native `ios/` and `android/` (prebuild or development build). Expo Go cannot load this module.
4. iOS deployment target is 15.1 or higher (`platform :ios` in `ios/Podfile`, or `min_ios_version_supported`).
5. Android `minSdkVersion` is 24 or higher.
6. The main Android activity extends `FragmentActivity`. `ReactActivity` (the React Native default) does. Check `android/app/src/main/java/**/MainActivity.kt` (or `.java`). If it extends something else, stop.
7. Find the package manager from the lockfile (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`, `bun.lock`) and use it for every command below.

## 2. Steps

Run them in this order.

1. Install the package:

   ```sh
   npm install react-native-biometrics-kit
   ```

   Use the equivalent command of the project's package manager. If the developer asks for the Git source instead, use `npm install github:kuraydev/react-native-biometrics-kit`; its `prepare` script builds `lib/` and the type declarations on install. If the package is already in `node_modules`, skip this step.
2. iOS: add `NSFaceIDUsageDescription` to the app target's `Info.plist` if it is missing. iOS terminates the app the first time Face ID is evaluated without it.

   ```xml
   <key>NSFaceIDUsageDescription</key>
   <string>Use Face ID to confirm it's you.</string>
   ```

   Write a string that says why this app asks for Face ID. If the app is localised, add the same key to each `InfoPlist.strings` the app already has, with a translation; do not invent locales the app does not ship.
3. iOS: run `pod install` in `ios/` (`bundle exec pod install` when the project has a `Gemfile`).
4. Android: nothing to configure. The library manifest declares `USE_BIOMETRIC` and autolinking registers the package. Do not add the permission, a dependency or a package registration by hand.
5. Add the usage code from section 3 where the app needs biometrics. Reuse the app's own screens and strings; do not add a new screen unless asked.
6. Run the verification in section 6.

## 3. Minimal correct usage

```ts
import { authenticate, getAvailability } from "react-native-biometrics-kit";

export const unlockWithBiometrics = async (): Promise<boolean> => {
  const availability = await getAvailability();
  if (!availability.available) return false;

  const result = await authenticate({
    title: "Confirm it's you",
    subtitle: "Unlock your saved settings",
    cancelLabel: "Cancel",
    fallbackLabel: "Use password",
  });

  if (result.success) return true;
  return false;
};
```

In a component, use the hook. It tracks availability, refreshes it when the app returns to the foreground, and exposes `busy`:

```tsx
import { useBiometrics } from "react-native-biometrics-kit";

const { availability, loading, busy, authenticate } = useBiometrics();
```

Exports of the package: `getAvailability`, `authenticate`, `isDeviceCredentialAvailable`, `authenticateWithDeviceCredential`, `cancel`, `createEnrollmentKey`, `isEnrollmentKeyValid`, `deleteEnrollmentKey`, `useBiometrics`, `createBiometricsKit`, and the types `Availability`, `AvailabilityReason`, `AuthResult`, `AuthFailureReason`, `AuthenticateOptions`, `PromptOptions`, `BiometricStrength`, `BiometryType`.

## 4. Decision rules

1. **Nothing rejects.** Every call resolves. Do not wrap calls in `try/catch` for flow control and do not add `.catch` to handle failures. Branch on the result.
2. **Branch on `result.reason`**, never on `result.message`. `message` is a platform diagnostic; do not show it to users. The reasons are `cancelled`, `fallback`, `failed`, `lockout`, `unavailable`, `unsupported`, `timeout`, `busy`, `error`.
3. **Always keep an app-owned fallback path.** Biometrics can be unavailable, locked out, cancelled or unsupported at any time. Every `authenticate` call site needs a way forward that does not need biometrics (a password, a PIN, a parental gate, whatever the app already has). `fallback` means the user tapped `fallbackLabel`: show that path.
4. **Defaults are strong biometrics with no device credential.** Pass `allowDeviceCredential: true` only when the developer wants the passcode / PIN offered. That option starts with biometrics; to ask for the passcode / PIN / pattern alone, for example after a cancelled biometric prompt, call `authenticateWithDeviceCredential({ title })`, after checking `isDeviceCredentialAvailable()`. On Android 7-10 the system screen it opens may still offer an enrolled biometric. The iOS Simulator does not support the call and resolves `error`; it needs a physical iPhone. Pass `strength: "weak"` only when the developer accepts Class 2 biometrics (Android only; iOS ignores it).
5. **`unsupported`** appears on Android 9 and 10 when `strength` is `"strong"` and `allowDeviceCredential` is `true`: the OS cannot show that combination. Treat it as a configuration problem: either drop `allowDeviceCredential`, or use `strength: "weak"` with it, or go to the app's fallback.
6. **One prompt at a time.** A second call while a prompt is open resolves `busy`. Disable the trigger while a call is in flight (`busy` from the hook) instead of retrying on `busy`.
7. **`lockout`** is temporary or permanent: do not retry in a loop. Send the user to the app's fallback. **`failed`** (iOS only) means the biometric did not match and the prompt gave up; it is a normal user outcome, not an error to report. Let the user try again or use the fallback.
8. **Availability** is `{ available, biometryType, reason? }`. `reason` is set only when `available` is `false`: `notEnrolled`, `noHardware`, `lockout`, `weakOnly`, `unknown`. `weakOnly` (Android) means only weak biometrics exist; `authenticate({ strength: "weak" })` can still use them.
9. **Timeouts.** A prompt resolves `timeout` after `timeoutMs` (default 60000) and is dismissed. Do not add your own timer.
10. **Enrollment keys** let a "quick unlock" switch turn itself off when someone adds or removes a face or fingerprint.
    - `createEnrollmentKey(name, options)` shows one strong-biometric prompt and, on success, stores a key bound to the current enrollment. `options` is `PromptOptions` (`title` required; no `strength`, no `allowDeviceCredential`).
    - `isEnrollmentKeyValid(name)` shows no prompt and returns `true` while enrollment is unchanged. After a change it returns `false` and removes the key. A key that never existed also returns `false`.
    - `deleteEnrollmentKey(name)` removes it.
    - There is no key-bound `authenticate`. To gate something on a key, call `isEnrollmentKeyValid(name)` and, if `true`, call `authenticate`.
    - `name` is 1 to 128 characters of `A-Z a-z 0-9 . _ -`. Use a reverse-DNS name the app owns, for example `com.example.app.quickUnlock`, taken from the app's bundle identifier. Check `isEnrollmentKeyValid` when the app starts and when it returns to the foreground, and switch the feature off when it is `false`.
    - **Interop with react-native-biometric-gate**: if the app also uses `react-native-biometric-gate`, pass the fixed name `com.kuraydev.biometricgate` to read or change that library's enabled state. `isEnrollmentKeyValid("com.kuraydev.biometricgate")` equals its `isEnabled()`, and `deleteEnrollmentKey("com.kuraydev.biometricgate")` is its `disable()`. Use any other name for keys that are this library's own.

## 5. Mistakes to avoid

- Calling `authenticate` without `title`: it resolves `error` ("Prompt title must be a non-empty string").
- Passing an invalid key name: `createEnrollmentKey` resolves `error`; `isEnrollmentKeyValid` returns `false`; `deleteEnrollmentKey` does nothing.
- Forgetting `NSFaceIDUsageDescription`: the iOS app is terminated at the first Face ID evaluation.
- Treating `cancelled` as an error: it is the user's choice. Do not show an error message for it.
- Showing `result.message` to users, or parsing it.
- Calling `authenticate` again from the result handler of a failed call without user input.
- Assuming `strength: "weak"` does something on iOS: it does not.
- Adding `USE_BIOMETRIC` or `androidx.biometric` to the app by hand.
- Using this module in Expo Go.
- Checking availability once at startup and caching it: enrollment can change. The hook refreshes it on foreground; if you call `getAvailability` yourself, call it when you need it.

## 6. Verification checklist

Run each item and report its outcome. Do not claim an item passed unless you ran it.

1. Typecheck the app (`tsc --noEmit` or the project's script). Imports resolve and `AuthResult` is narrowed with `result.success` before `result.reason` is read.
2. Lint and tests, if the project has them.
3. `Info.plist` contains `NSFaceIDUsageDescription` with a non-empty string.
4. iOS builds: `pod install` succeeded and the app target builds for the simulator.
5. Android builds: `./gradlew assembleDebug` in `android/` succeeds (JDK 17 for current React Native).
6. Every `authenticate` call site has a non-biometric path for `fallback`, `lockout`, `unavailable` and `unsupported`.
7. State plainly what cannot be verified without a device: that a real prompt appears, that Face ID, Touch ID or fingerprint match, and that enrollment changes invalidate a key. On the iOS Simulator the developer can use Features → Face ID → Enrolled and Matching Face; on an Android emulator, add a fingerprint and run `adb -e emu finger touch 1` during a prompt. This library has been run on one iPhone 12 by its author and on an iOS Simulator, and not on Android.

End your report with: what you changed (files), what you ran and its result, and what is left for the developer to check on a device.
