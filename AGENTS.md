# AGENTS.md

## Using the library in an app

Read `docs/agent-integration.md` and follow it: preconditions, ordered steps, decision rules and a verification checklist. In an installed app it is at `node_modules/react-native-biometrics-kit/docs/agent-integration.md`.

## Working on this repository

React Native TurboModule (New Architecture) for biometrics. TypeScript core, Objective-C++ on iOS, Java on Android.

### Where things live

- `src/BiometricsKit.ts`: the core (`createBiometricsKit`), normalisation, timeouts, key-name validation
- `src/types.ts`: public types
- `src/NativeBiometricsKit.ts`: the TurboModule spec, used by codegen
- `src/useBiometrics.ts`: the hook
- `src/index.ts`: public exports and the default instance
- `src/__tests__/`: Jest tests
- `ios/BiometricsKit.mm`: iOS implementation (LocalAuthentication, Keychain)
- `android/`: Android implementation (`BiometricPrompt`, Android Keystore) and JUnit tests in `android/src/test`
- `example/`: bare React Native app with the demo screen; `example/src` holds its model, theme and components
- `scripts/`: example build scripts for iOS and Android
- `docs/agent-integration.md`: the consumer guide for agents

### Commands

- `npm run typecheck`, `npm run lint:ci`, `npm run format:ci`, `npm test -- --ci`, `npm run build`
- `bash scripts/build-example-ios.sh` and `bash scripts/build-example-android.sh` build the example apps
- The `verify` command in `.forge/land.json` runs all of the above. Run the verify script before handing work back.
- In `example/`: `npm run typecheck`

### Rules

- No code comments. Rationale goes in the commit message.
- Conventional commits.
- Every call in the public API resolves; nothing rejects. Keep it that way and keep the failure reasons in sync across `src/types.ts`, `src/BiometricsKit.ts`, the native code and the docs.
- Keep `README.md`, `docs/agent-integration.md`, `llms.txt` and `CHANGELOG.md` accurate to `src/` and the native code. Do not claim features, platforms or devices that have not been run.
- The package is not on npm yet: no npm version or download badges.
- The example adds no native dependencies.
