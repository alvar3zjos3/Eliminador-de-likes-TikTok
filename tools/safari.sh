#!/bin/bash
set -euo pipefail

if xcrun --find safari-web-extension-packager >/dev/null 2>&1; then
  converter=safari-web-extension-packager
else
  converter=safari-web-extension-converter
fi
destino="$PWD/dist/apple"
[[ ! -e "$destino" ]] || { echo "Ya existe el destino de Safari"; exit 1; }
# El empaquetador de Xcode puede fallar al abrir el proyecto recién creado.
# Cada intento usa una carpeta distinta para no distribuir archivos parciales.
for intento in 1 2; do
  carpeta=$(mktemp -d "$PWD/dist/xcode-proyecto.XXXXXX")
  if xcrun "$converter" "$PWD/dist/safari" \
    --project-location "$carpeta" --app-name "Gestor de actividad" \
    --bundle-identifier me.alvarezjose.gestorlikes --no-prompt --no-open --copy-resources; then
    root="$carpeta"
    break
  else
    codigo=$?
    if [[ "$codigo" != 70 || "$intento" == 2 ]]; then exit "$codigo"; fi
    echo "Xcode devolvió 70 al generar el proyecto. Se repetirá una vez."
    sleep 5
  fi
done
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
mv "$root" "$destino"
