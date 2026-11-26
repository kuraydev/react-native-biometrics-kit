#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
EXAMPLE="$ROOT/example"

if [ ! -d "$EXAMPLE/node_modules" ]; then
  (cd "$EXAMPLE" && npm ci --no-audit --no-fund)
fi

cd "$EXAMPLE/ios"
export RCT_NEW_ARCH_ENABLED=1
pod install

set -o pipefail
xcodebuild \
  -workspace BiometricsKitExample.xcworkspace \
  -scheme BiometricsKitExample \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination "generic/platform=iOS Simulator" \
  -derivedDataPath "$EXAMPLE/ios/build" \
  CODE_SIGN_IDENTITY=- \
  CODE_SIGN_STYLE=Manual \
  DEVELOPMENT_TEAM= \
  COMPILER_INDEX_STORE_ENABLE=NO \
  build 2>&1 | tee "$EXAMPLE/ios/build-ios.log" | grep -E "error:|warning: .*BiometricsKit|\*\* BUILD" || true

if ! grep -q "\*\* BUILD SUCCEEDED \*\*" "$EXAMPLE/ios/build-ios.log"; then
  tail -n 80 "$EXAMPLE/ios/build-ios.log"
  echo "iOS example build failed"
  exit 1
fi

APP="$(find "$EXAMPLE/ios/build/Build/Products" -maxdepth 2 -name "BiometricsKitExample.app" -type d | head -n 1)"
echo "iOS example built: $APP"
