#!/bin/bash
set -euo pipefail

if xcrun --find safari-web-extension-packager >/dev/null 2>&1; then
  converter=safari-web-extension-packager
else
  converter=safari-web-extension-converter
fi
root="$PWD/dist/apple"
mkdir -p "$root"
xcrun "$converter" "$PWD/dist/safari" \
  --project-location "$root" --app-name "Gestor de Me gusta" \
  --bundle-identifier me.alvarezjose.gestorlikes --no-prompt --no-open --copy-resources
project=$(find "$root" -name '*.xcodeproj' -print -quit)
test -n "$project"
xcodebuild -project "$project" -list -json > "$PWD/dist/targets.json"
for sdk in macosx iphonesimulator; do
  target=$(node -e '
    const { targets } = require("./dist/targets.json").project;
    const platform = process.argv[1] === "macosx" ? "macOS" : "iOS";
    const app = targets.find(t => t.includes(platform) && !t.includes("Extension"));
    if (!app) throw Error(targets.join(", "));
    process.stdout.write(app);
  ' "$sdk")
  xcodebuild -quiet -project "$project" -target "$target" -configuration Release -sdk "$sdk" \
    CODE_SIGNING_ALLOWED=NO SYMROOT="$PWD/dist/xcode-build" OBJROOT="$PWD/dist/xcode-temp" build
done
