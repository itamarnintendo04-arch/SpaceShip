# Over-the-air (OTA) updates

The native SpaceShip apps (Android / iPhone) update their **web layer** from the server, so most
changes reach players **without a new store release**. This is done with the open-source
[`@capgo/capacitor-updater`](https://github.com/Cap-go/capacitor-updater) in **auto-update** mode,
pointed at our own endpoint — no Capgo cloud account, and Capgo's stats are disabled (`statsUrl: ""`),
so no player data leaves the app.

## How it flows

```
 GitHub release ──► SpaceShip-www-<version>.zip (CI: web-bundle job)
                         ▲                                   │
                         │ reads latest release              │ downloads zip
 app on phone ──POST──► /api/ota (Vercel) ──{version,url}──► capacitor-updater
                                                             └─ applies on next launch
```

1. **CI** (`.github/workflows/build.yml`, `web-bundle` job) zips `www/` at the build's version into
   `SpaceShip-www-<version>.zip` and attaches it to the GitHub release.
2. On launch/resume the plugin POSTs to **`/api/ota`** (`site/api/ota.js`). The endpoint reads the latest
   GitHub release and, if its `SpaceShip-www-*.zip` is **newer** than the bundle the app is running,
   returns `{ version, url }`.
3. The plugin downloads the zip in the background and swaps the web bundle **on the next app start**
   (`directUpdate: false`). `notifyAppReady()` (in `www/js/app.js`) confirms the boot so the plugin does
   **not** roll back.

Only HTML/JS/CSS is swapped — the native shell, its permissions and native plugins never change, which keeps
this within the App Store / Google Play rules. If a new build also changes **native** code (a new Capacitor
plugin, permissions, icons), ship it as a normal store release; the OTA bundle for that version then matches
the native shell.

## What stays the same

- **Web / PWA (`/play`)** already self-updates through its network-first service worker — OTA is only for the
  native apps.
- **Desktop (Electron)** is not Capacitor, so it is unaffected (update via a normal release).
- The in-app "a newer version is available" prompt still exists for changes that *do* need a store update.

## Config

`capacitor.config.json`:

```json
"CapacitorUpdater": {
  "autoUpdate": true,
  "updateUrl": "https://spaceship-site.vercel.app/api/ota",
  "statsUrl": "",
  "channelUrl": "",
  "directUpdate": false,
  "resetWhenUpdate": true,
  "autoDeletePrevious": true
}
```

`resetWhenUpdate: true` means installing a new **store** version resets to that version's built-in bundle, so
OTA never holds an app back on an older web layer than its native shell.

## Testing it

1. Merge this, let CI publish a release — its apps now have OTA and a `SpaceShip-www-*.zip` asset.
2. Push any web-only change and let CI cut the next release.
3. Open the already-installed app, background it and reopen: it now runs the newer web bundle, no reinstall.

## Optional hardening (later)

OTA bundles download over HTTPS from GitHub. To also verify a signature, generate a Capgo key pair, set the
public key in `capacitor.config.json`, sign each zip in CI and return its `checksum`/`session_key` from
`/api/ota`. Not required for it to work.
