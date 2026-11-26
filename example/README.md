# react-native-biometrics-kit example

A bare React Native 0.88 app (New Architecture, no Expo) that exercises every part of the library: availability, `authenticate` with strength and passcode options, and an enrollment-bound key.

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

## What to try

- Authenticate with the default options, then with "Weak biometrics" and "Allow passcode / PIN" switched on.
- On an Android 9 or 10 device, strong biometrics plus passcode resolves `unsupported` instead of showing a prompt.
- Tap "Use another method" in the system prompt to get `fallback`; dismiss the prompt to get `cancelled`.
- Create the enrollment key, change enrollment, and check the key again: it reports invalid and is removed.
