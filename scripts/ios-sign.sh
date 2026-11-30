#!/bin/bash
# Signs the iPhone app with a certificate kept in GitHub secrets (never in the code: the repository is public).
#   IOS_CERT_ZIP       the certificate zip, in base64: a .p12, a .mobileprovision and password.txt (only the .p12 password)
#   IOS_CERT_PASSWORD  optional: used only when the zip has no password.txt
# Makes SpaceShip-iOS.ipa (signed) and SpaceShip-iOS.plist (the manifest for the itms-services:// install link).
# Usage: scripts/ios-sign.sh <App.app> <version> <ipa url> [title] [output name] [bundle suffix]
#   SpaceShip Dev: ... "SpaceShip Dev" SpaceShip-Dev-iOS .dev  (its own bundle id, so it installs next to the regular game;
#   the ipa url can be __IPA_URL__, filled in by the website when it serves the manifest)
# Without the secrets it does nothing (the release keeps only the unsigned .ipa).
set -euo pipefail
APP_IN="$1"; VERSION="$2"; IPA_URL="$3"; TITLE="${4:-SpaceShip}"; OUT="${5:-SpaceShip-iOS}"; SUFFIX="${6:-}"
if [ -z "${IOS_CERT_ZIP:-}" ]; then echo "No IOS_CERT_ZIP secret: skipping signing"; exit 0; fi
W="${RUNNER_TEMP:-/tmp}/ios-sign"; rm -rf "$W"; mkdir -p "$W/c"
# accept plain base64 or Windows "certutil -encode" output (with BEGIN/END lines)
printf '%s' "$IOS_CERT_ZIP" | grep -v -- '-----' | tr -d ' \r\n' | base64 --decode > "$W/cert.zip"
unzip -q -o "$W/cert.zip" -d "$W/c"
P12=$(find "$W/c" -iname '*.p12' -not -path '*/__MACOSX/*' | head -1)
PROV=$(find "$W/c" -iname '*.mobileprovision' -not -path '*/__MACOSX/*' | head -1)
[ -n "$P12" ] && [ -n "$PROV" ] || { echo "::error::The zip needs a .p12 and a .mobileprovision"; exit 1; }

PWF=$(find "$W/c" -iname 'password.txt' -not -path '*/__MACOSX/*' | head -1)
if [ -n "$PWF" ]; then
  IFS= read -r CERT_PW < "$PWF" || true          # the first line only
  CERT_PW="${CERT_PW#$'\xEF\xBB\xBF'}"; CERT_PW="${CERT_PW%$'\r'}"   # Windows Notepad: BOM and CRLF
  CERT_PW="${CERT_PW#"${CERT_PW%%[![:space:]]*}"}"; CERT_PW="${CERT_PW%"${CERT_PW##*[![:space:]]}"}"
else CERT_PW="${IOS_CERT_PASSWORD:-}"; fi
KC="$W/sign.keychain-db"; KP=$(openssl rand -hex 16)
security create-keychain -p "$KP" "$KC"
security set-keychain-settings -lut 21600 "$KC"
security unlock-keychain -p "$KP" "$KC"
security import "$P12" -k "$KC" -P "$CERT_PW" -T /usr/bin/codesign -f pkcs12 >/dev/null \
  || { echo "::error::Could not open the .p12 (wrong password in password.txt?)"; exit 1; }
security set-key-partition-list -S apple-tool:,apple: -s -k "$KP" "$KC" >/dev/null
security list-keychains -d user -s "$KC" $(security list-keychains -d user | tr -d '"')
IDENT=$(security find-identity -v -p codesigning "$KC" | awk 'NR==1 && $2 ~ /^[0-9A-F]{40}$/ {print $2}')
[ -n "$IDENT" ] || { echo "::error::No signing identity in the .p12"; exit 1; }

security cms -D -i "$PROV" > "$W/prov.plist"
PB=/usr/libexec/PlistBuddy
EXP=$($PB -c 'Print :ExpirationDate' "$W/prov.plist" || true); echo "Profile: $($PB -c 'Print :Name' "$W/prov.plist" || true), expires $EXP"
TEAM=$($PB -c 'Print :TeamIdentifier:0' "$W/prov.plist")
APPID=$($PB -c 'Print :Entitlements:application-identifier' "$W/prov.plist")
PAT="${APPID#"$TEAM".}"

rm -rf "$W/Payload"; mkdir -p "$W/Payload"; cp -R "$APP_IN" "$W/Payload/App.app"; APP="$W/Payload/App.app"
BUNDLE=$($PB -c 'Print :CFBundleIdentifier' "$APP/Info.plist")
# the profile decides the bundle id: exact, "prefix.*" or "*"
case "$PAT" in
  '*') ;;
  *'*') BUNDLE="${PAT%\*}spaceship$SUFFIX" ;;
  *) BUNDLE="$PAT"; [ -n "$SUFFIX" ] && echo "::warning::The profile allows only $PAT: this build replaces the other SpaceShip on the phone" ;;
esac
$PB -c "Set :CFBundleIdentifier $BUNDLE" "$APP/Info.plist"
$PB -x -c 'Print :Entitlements' "$W/prov.plist" > "$W/ent.plist"
$PB -c "Set :application-identifier $TEAM.$BUNDLE" "$W/ent.plist"
cp "$PROV" "$APP/embedded.mobileprovision"

# inner parts first, then the app
find "$APP" -depth \( -name '*.framework' -o -name '*.dylib' -o -name '*.appex' \) -print0 | while IFS= read -r -d '' f; do
  codesign -f -s "$IDENT" --keychain "$KC" "$f"
done
codesign -f -s "$IDENT" --keychain "$KC" --entitlements "$W/ent.plist" "$APP"
codesign -v "$APP"
(cd "$W" && zip -qr "$OLDPWD/$OUT.ipa" Payload)

cat > "$OUT.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict><key>items</key><array><dict>
  <key>assets</key><array><dict><key>kind</key><string>software-package</string><key>url</key><string>$IPA_URL</string></dict></array>
  <key>metadata</key><dict>
    <key>bundle-identifier</key><string>$BUNDLE</string>
    <key>bundle-version</key><string>$VERSION</string>
    <key>kind</key><string>software</string>
    <key>title</key><string>$TITLE</string>
  </dict>
</dict></array></dict></plist>
EOF
security delete-keychain "$KC" || true
rm -rf "$W"
echo "Signed: $OUT.ipa ($BUNDLE)"
