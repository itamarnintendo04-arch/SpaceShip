// Registers the com.spaceship.game:// URL scheme in the generated native projects so that
// "Sign in with CutVid" (OAuth) can return to the app. Safe to run repeatedly.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SCHEME = process.env.SS_SCHEME || 'com.spaceship.game';   // SpaceShip Dev uses com.spaceship.game.dev
// login key files: .slk for SpaceShip, .sdlk (SpaceShip Dev Login Key) for SpaceShip Dev
const DEV = SCHEME.endsWith('.dev');
const KEY = DEV ? { ext: 'sdlk', uti: 'com.spaceship.game.dev.sdlk', mime: 'application/x-spaceship-dev-login-key', name: 'SpaceShip Dev Login Key' }
                : { ext: 'slk', uti: 'com.spaceship.game.slk', mime: 'application/x-spaceship-login-key', name: 'SpaceShip Login Key' };

const manifest = 'android/app/src/main/AndroidManifest.xml';
if (existsSync(manifest)) {
  let xml = readFileSync(manifest, 'utf8');
  if (!xml.includes(`android:scheme="${SCHEME}"`)) {
    if (!xml.includes('</activity>')) throw new Error('AndroidManifest.xml: no <activity> found');
    xml = xml.replace('</activity>', `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${SCHEME}" />
            </intent-filter>
        </activity>`);
    writeFileSync(manifest, xml);
    console.log('android: URL scheme registered');
  }
  // real-time update notifications (Android 13+ asks the player)
  if (!xml.includes('android.permission.POST_NOTIFICATIONS')) {
    xml = xml.replace('</manifest>', '    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />\n</manifest>');
    writeFileSync(manifest, xml);
    console.log('android: notification permission added');
  }
}

// .slk (SpaceShip Login Key) files open the app: Android intent filter for the file's MIME type
if (existsSync(manifest)) {
  let xml = readFileSync(manifest, 'utf8');
  if (!xml.includes(KEY.mime)) {
    xml = xml.replace('</activity>', `    <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="content" />
                <data android:scheme="file" />
                <data android:mimeType="${KEY.mime}" />
            </intent-filter>
        </activity>`);
    writeFileSync(manifest, xml);
    console.log(`android: .${KEY.ext} files registered`);
  }
}

// Android: the current plugin set pulls newer Google/AndroidX libraries than the Capacitor-generated
// project targets by default. androidx.work 2.10.x requires compiling against API 35, and
// play-services-tasks 18.4.x requires minSdk 23. Bump both in the generated android/variables.gradle.
// minSdk 23 only drops Android 5.x (API 22 and below, a negligible share); targetSdk is left as-is.
{
  const vars = 'android/variables.gradle';
  if (existsSync(vars)) {
    const g = readFileSync(vars, 'utf8');
    const out = g
      .replace(/compileSdkVersion\s*=\s*\d+/, 'compileSdkVersion = 35')
      .replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 23');
    if (out !== g) {
      writeFileSync(vars, out);
      console.log('android: compileSdk=35, minSdk=23 (androidx.work 2.10 / play-services-tasks 18.4 need them)');
    }
  }
}

const plist = 'ios/App/App/Info.plist';
// iOS: declare the .slk type (com.spaceship.game.slk) so Files, Mail and the share sheet know it and open it in SpaceShip
if (existsSync(plist)) {
  let xml = readFileSync(plist, 'utf8');
  if (!xml.includes(KEY.uti)) {
    const entry = `\t<key>UTExportedTypeDeclarations</key>
\t<array>
\t\t<dict>
\t\t\t<key>UTTypeIdentifier</key>
\t\t\t<string>${KEY.uti}</string>
\t\t\t<key>UTTypeDescription</key>
\t\t\t<string>${KEY.name}</string>
\t\t\t<key>UTTypeConformsTo</key>
\t\t\t<array>
\t\t\t\t<string>public.data</string>
\t\t\t</array>
\t\t\t<key>UTTypeTagSpecification</key>
\t\t\t<dict>
\t\t\t\t<key>public.filename-extension</key>
\t\t\t\t<array>
\t\t\t\t\t<string>${KEY.ext}</string>
\t\t\t\t</array>
\t\t\t\t<key>public.mime-type</key>
\t\t\t\t<array>
\t\t\t\t\t<string>${KEY.mime}</string>
\t\t\t\t</array>
\t\t\t</dict>
\t\t</dict>
\t</array>
\t<key>CFBundleDocumentTypes</key>
\t<array>
\t\t<dict>
\t\t\t<key>CFBundleTypeName</key>
\t\t\t<string>${KEY.name}</string>
\t\t\t<key>CFBundleTypeRole</key>
\t\t\t<string>Viewer</string>
\t\t\t<key>LSHandlerRank</key>
\t\t\t<string>Owner</string>
\t\t\t<key>LSItemContentTypes</key>
\t\t\t<array>
\t\t\t\t<string>${KEY.uti}</string>
\t\t\t</array>
\t\t</dict>
\t</array>
\t<key>LSSupportsOpeningDocumentsInPlace</key>
\t<false/>
`;
    const end = xml.lastIndexOf('</dict>');
    xml = xml.slice(0, end) + entry + xml.slice(end);
    writeFileSync(plist, xml);
    console.log(`ios: .${KEY.ext} files registered`);
  }
}
if (existsSync(plist)) {
  let xml = readFileSync(plist, 'utf8');
  if (!xml.includes('CFBundleURLSchemes')) {
    const entry = `\t<key>CFBundleURLTypes</key>
\t<array>
\t\t<dict>
\t\t\t<key>CFBundleURLName</key>
\t\t\t<string>${SCHEME}</string>
\t\t\t<key>CFBundleURLSchemes</key>
\t\t\t<array>
\t\t\t\t<string>${SCHEME}</string>
\t\t\t</array>
\t\t</dict>
\t</array>
`;
    const end = xml.lastIndexOf('</dict>');
    if (end < 0) throw new Error('Info.plist: no closing </dict>');
    xml = xml.slice(0, end) + entry + xml.slice(end);
    writeFileSync(plist, xml);
    console.log('ios: URL scheme registered');
  }
}

// ProMotion iPhones (120 Hz): without this key iOS keeps every app at 60 fps; with it the game can run as fast as the screen
if (existsSync(plist)) {
  let xml = readFileSync(plist, 'utf8');
  if (!xml.includes('CADisableMinimumFrameDurationOnPhone')) {
    const end = xml.lastIndexOf('</dict>');
    if (end < 0) throw new Error('Info.plist: no closing </dict>');
    xml = xml.slice(0, end) + '\t<key>CADisableMinimumFrameDurationOnPhone</key>\n\t<true/>\n' + xml.slice(end);
    writeFileSync(plist, xml);
    console.log('ios: high frame rate (120 Hz) allowed');
  }
}

// Apple Passwords (iCloud Keychain) for the login key inside the iPhone app: the app must be linked to the
// website with an Associated Domain. Set IOS_ASSOCIATED_DOMAIN (e.g. spaceship-game.vercel.app) in the build to turn it on;
// the website then serves /.well-known/apple-app-site-association with your APPLE_TEAM_ID.
const domain = (process.env.IOS_ASSOCIATED_DOMAIN || 'spaceship-site.vercel.app').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
const ent = 'ios/App/App/App.entitlements', pbx = 'ios/App/App.xcodeproj/project.pbxproj';
if (domain && existsSync(pbx)) {
  writeFileSync(ent, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>com.apple.developer.associated-domains</key>
\t<array>
\t\t<string>webcredentials:${domain}</string>\n\t\t<string>applinks:${domain}</string>
\t</array>
</dict>
</plist>
`);
  let p = readFileSync(pbx, 'utf8');
  if (!p.includes('CODE_SIGN_ENTITLEMENTS')) {
    p = p.replace(/(INFOPLIST_FILE = App\/Info\.plist;)/g, '$1\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;');
    writeFileSync(pbx, p);
  }
  console.log('ios: Apple Passwords linked to ' + domain);
}

// App icon variants (Settings -> Look -> App icon): iOS alternate icon sets and Android activity-aliases
{
  const { nativeIcons } = await import('./app-icons.mjs');
  await nativeIcons();
}

// Android: the website is linked to the app (site serves /.well-known/assetlinks.json with this APK's signing key):
//  - App Links: https://<site>/gift?code=... opens the app directly
//  - asset_statements: Google Password Manager shares the SpaceShip login between the website and the app
{
  const host = domain;
  const strings = 'android/app/src/main/res/values/strings.xml';
  if (host && existsSync(manifest)) {
    let xml = readFileSync(manifest, 'utf8');
    if (!xml.includes(`android:host="${host}"`)) {
      xml = xml.replace('</activity>', `    <intent-filter android:autoVerify="true">
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" android:host="${host}" android:pathPrefix="/gift" />
                <data android:scheme="https" android:host="${host}" android:pathPrefix="/club" />
                <data android:scheme="https" android:host="${host}" android:pathPrefix="/open" />
                <data android:scheme="https" android:host="${host}" android:pathPrefix="/pair" />
            </intent-filter>
        </activity>`);
      xml = xml.replace(/<application([^>]*)>/, `<application$1>\n        <meta-data android:name="asset_statements" android:resource="@string/asset_statements" />`);
      writeFileSync(manifest, xml);
    }
    if (existsSync(strings)) {
      let sx = readFileSync(strings, 'utf8');
      if (!sx.includes('asset_statements')) {
        sx = sx.replace('</resources>', `    <string name="asset_statements" translatable="false">[{\\"include\\": \\"https://${host}/.well-known/assetlinks.json\\"}]</string>\n</resources>`);
        writeFileSync(strings, sx);
      }
    }
    console.log('android: linked to ' + host + ' (App Links + passwords)');
  }
}

// Android: release signing for a Play-ready AAB. The upload keystore and its passwords come from env vars
// (ANDROID_KEYSTORE_FILE, ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS, ANDROID_KEY_PASSWORD), set in CI from
// GitHub secrets. With no keystore, release builds stay unsigned and the debug APK (assembleDebug) is unaffected.
{
  const gradle = 'android/app/build.gradle';
  if (existsSync(gradle)) {
    let g = readFileSync(gradle, 'utf8');
    if (!g.includes('ANDROID_KEYSTORE_FILE')) {
      g += `
// --- SpaceShip: upload signing for the Play Store (keystore supplied by CI via env vars) ---
android {
    signingConfigs {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_FILE")
            if (ksPath != null && !ksPath.isEmpty() && file(ksPath).exists()) {
                storeFile file(ksPath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_FILE")
            if (ksPath != null && !ksPath.isEmpty() && file(ksPath).exists()) {
                signingConfig signingConfigs.release
            }
        }
    }
}
`;
      writeFileSync(gradle, g);
      console.log('android: release signing config added (keystore from env)');
    }
  }
}

// Android TV / Google TV (SpaceShip TV only): make it a leanback app so it shows on the TV home row and works with a remote.
if (SCHEME.endsWith('.tv') && existsSync(manifest)) {
  let xml = readFileSync(manifest, 'utf8');
  // a TV does not need a touchscreen, and leanback (the TV UI) is supported but not required (also installs on phones)
  if (!xml.includes('android.software.leanback')) {
    xml = xml.replace(/<manifest([^>]*)>/, `<manifest$1>
    <uses-feature android:name="android.software.leanback" android:required="false" />
    <uses-feature android:name="android.hardware.touchscreen" android:required="false" />
    <uses-feature android:name="android.hardware.gamepad" android:required="false" />`);
  }
  // show on the Android TV launcher: add LEANBACK_LAUNCHER next to the normal LAUNCHER category
  if (!xml.includes('LEANBACK_LAUNCHER')) {
    xml = xml.replace('<category android:name="android.intent.category.LAUNCHER" />',
      `<category android:name="android.intent.category.LAUNCHER" />
                <category android:name="android.intent.category.LEANBACK_LAUNCHER" />`);
  }
  // the banner tile the TV home screen shows (320x180, drawn by scripts/tv-banner.py)
  if (!/<application[^>]*android:banner/.test(xml)) {
    xml = xml.replace(/<application([^>]*)>/, `<application$1 android:banner="@drawable/banner">`);
  }
  writeFileSync(manifest, xml);
  console.log('android: SpaceShip TV (leanback launcher, banner, no touchscreen required)');
}
