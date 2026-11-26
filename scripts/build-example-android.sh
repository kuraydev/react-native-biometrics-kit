#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXAMPLE="$ROOT/example"
NDK_VERSION="27.1.12297006"
PLATFORM="android-37.0"
BUILD_TOOLS="37.0.0"
CMDLINE_TOOLS_URL="https://dl.google.com/android/repository/commandlinetools-mac-13114758_latest.zip"

java_major() {
  "$1/bin/java" -version 2>&1 | sed -n 's/.*version "\([0-9]*\).*/\1/p' | head -n 1
}

if [ -n "${JAVA_HOME_17_X64:-}" ]; then
  export JAVA_HOME="$JAVA_HOME_17_X64"
fi
if [ -z "${JAVA_HOME:-}" ] || [ "$(java_major "$JAVA_HOME")" != "17" ]; then
  if [ "$(uname)" = "Darwin" ] && /usr/libexec/java_home -v 17 >/dev/null 2>&1; then
    export JAVA_HOME="$(/usr/libexec/java_home -v 17)"
  elif [ "$(uname)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    brew list openjdk@17 >/dev/null 2>&1 || HOMEBREW_NO_AUTO_UPDATE=1 brew install --quiet openjdk@17
    export JAVA_HOME="$(brew --prefix openjdk@17)/libexec/openjdk.jdk/Contents/Home"
  fi
fi
echo "JAVA_HOME=${JAVA_HOME:-unset}"

export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Library/Android/sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
SDKMANAGER="$(ls "$ANDROID_HOME"/cmdline-tools/*/bin/sdkmanager 2>/dev/null | head -n 1 || true)"
if [ -z "$SDKMANAGER" ]; then
  if [ "$(uname)" != "Darwin" ]; then
    echo "Android SDK command-line tools not found in $ANDROID_HOME"
    exit 1
  fi
  mkdir -p "$ANDROID_HOME/cmdline-tools"
  TMP_ZIP="$(mktemp -d)/cmdline-tools.zip"
  curl -fsSL "$CMDLINE_TOOLS_URL" -o "$TMP_ZIP"
  rm -rf "$ANDROID_HOME/cmdline-tools/latest" "$ANDROID_HOME/cmdline-tools/cmdline-tools"
  unzip -q "$TMP_ZIP" -d "$ANDROID_HOME/cmdline-tools"
  mv "$ANDROID_HOME/cmdline-tools/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
  rm -f "$TMP_ZIP"
  SDKMANAGER="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
fi

yes | "$SDKMANAGER" --licenses >/dev/null 2>&1 || true
"$SDKMANAGER" --install "platform-tools" "platforms;$PLATFORM" "build-tools;$BUILD_TOOLS" "ndk;$NDK_VERSION" >/dev/null || echo "sdkmanager could not preinstall every package; Gradle will try"

if [ ! -d "$EXAMPLE/node_modules" ]; then
  (cd "$EXAMPLE" && npm ci --no-audit --no-fund)
fi

cd "$EXAMPLE/android"
./gradlew :react-native-biometrics-kit:testDebugUnitTest assembleDebug \
  --no-daemon \
  --console=plain \
  -PreactNativeArchitectures="${REACT_NATIVE_ARCHITECTURES:-arm64-v8a}"

APK="$EXAMPLE/android/app/build/outputs/apk/debug/app-debug.apk"
test -f "$APK"
echo "Android example built: $APK"
