# react-native-biometrics-kit example

A bare React Native 0.88 app (New Architecture, no Expo) that exercises every part of the library behind one demo screen, the same design as the Biometrics Demo sample of the Unity sibling, [unity-biometrics](https://github.com/kuraydev/unity-biometrics).

## Run

From the repo root:

```sh
npm install
cd example
npm install
cd ios && pod install && cd ..
npm run ios      # or: npm run android
```

The example resolves `react-native-biometrics-kit` from `../src` through Metro and autolinks the native code from `..`, so library changes show up without publishing.

## The screen

- **Ring**: tap to `authenticate`. It pulses while the prompt is on screen and then shows a check, a cross, or a neutral or amber state, with the result text and the duration.
- **Chip**: availability (`getAvailability`); tap it to check again.
- **Weak** (Android) and **Passcode / PIN**: `strength: 'weak'` and `allowDeviceCredential` for the next prompt.
- **Cancel prompt**: `cancel()`, shown while a prompt is in flight.
- **Enrollment-bound key**: Create (`createEnrollmentKey`), Status (`isEnrollmentKeyValid`), Verify and Delete (`deleteEnrollmentKey`). The pill reads Unchecked, Valid, Not valid (missing or invalidated, the library does not tell them apart) or Unavailable. **Verify** checks `isEnrollmentKeyValid` and then calls `authenticate`, because the library has no key-bound `authenticate`.
- **History**: a bottom sheet with every call and its typed result.
- Light and dark follow the system (`useColorScheme`); the moon / sun button overrides it. Animations use React Native's `Animated` API and are shortened to fades when reduce motion is on.

The code is split into `App.tsx` (state and the calls into the library), `src/model.ts` (hero text, tones and history entries, no React), `src/theme.ts` and `src/components/`. Icons in `src/icons` are bundled PNGs tinted at runtime. The font is the system font, so no font files are bundled.

## What to try

- Authenticate with the default options, then with "Weak" and "Passcode / PIN" switched on.
- On an Android 9 or 10 device, strong biometrics plus passcode resolves `unsupported` instead of showing a prompt.
- Tap the fallback button in the system prompt to get `fallback`; dismiss the prompt to get `cancelled`; tap "Cancel prompt" while it is open to get `cancelled` from `cancel()`.
- Create the enrollment key, change enrollment (iOS Simulator: Features → Face ID → Enrolled off and on; Android emulator: add a fingerprint in Settings), then tap Status or Verify: the key reports not valid and is removed.

## Safe areas

The example adds no native dependency. On iOS the content sits in `SafeAreaView`. On Android (edge to edge) it pads by `StatusBar.currentHeight` at the top and a fixed 24 at the bottom; an app that needs exact insets should use `react-native-safe-area-context`.
