# 🚀 SpaceShip

A space shooter: fly your ship, blast meteors and enemy ships, collect coins and diamonds, buy new ships and upgrades, and play together with friends in real time.

Website and downloads: the `site/` folder (see [Website](#website)). All builds: [Releases](https://github.com/itamarnintendo04-arch/SpaceShip/releases/latest).

## Download

| Device | File | How to install |
|---|---|---|
| iPhone / iPad | signed link on the website, or `SpaceShip-iOS-unsigned.ipa` | website button, or sideload the unsigned `.ipa` with Sideloadly / AltStore |
| Android | `SpaceShip.apk` | open it on the phone and allow "install unknown apps" |
| Windows | `SpaceShip-Setup-….exe` / `SpaceShip-Portable-….exe` | installer, or run without installing |
| macOS | `SpaceShip-…-mac.dmg` | first launch: right-click the app → Open |
| Linux | `SpaceShip-….AppImage` | `chmod +x` and run |

## What's in the game

### 4 worlds × 500 levels
Four regular worlds of 500 levels each. They open in order: a world opens when you finish level 500 of the one before it. Each world has its own meteors, enemy ships, background and music:
1. ☄️ **Asteroid Belt**: red scout ships
2. ❄️ **Frozen Nebula**: ice saucers, with an aurora in the background
3. 🌋 **Lava Galaxy**: spiked fire raiders, with flames and embers in the background
4. 🌀 **Void Core**: warships that fire three shots at once, with a black hole in the background

Enemy ships sway side to side and shoot back. Every 5th level is a boss (a mothership). Difficulty rises with the level and levels off, so level 500 is hard but beatable. Each level gives 1–3 stars.

### 20 secret worlds and diamonds
Secret worlds hide in world 1. Each one opens through a special task: a golden comet, beating a boss without getting hit, crystals, golden meteors, coins, a no-hit level, a speed run. There are **no hints**: players have to discover them. Secret worlds also have **steel meteors**: shots bounce off them, so you have to dodge them. Clearing a secret level for the first time gives **diamonds**.

### Shop
- **Coin ships** (24), from Falcon up to Vortex (20,000), Nightfall (26,000), Solaris (35,000) and Quasar (50,000).
- **Diamond ships** (13): Phoenix, Mirage (30), Ghost, Crystal, Ember (50), Superstar, Frostbite (70), Void (80), Aurora (100), Nebulon (120), Supernova (150), Singularity (180) and Celestial (250), the strongest. New ships can be added as rows in `shop_ships` with no app update (`supabase/shop_more.sql`).
- Every ship has its own weapon and animation: faster fire, more damage, its own shot style, and more side shots once you have the Side cannons upgrade. The pricier the ship, the stronger it is. Stats are shown in the shop.
- **Upgrades**: cannon, shields, magnet, lives, fire rate, power-up time, lucky coins (+10% per level) and **side cannons** (4 levels: 2,000 🪙 + 10 💎, 4,000 + 20, 8,000 + 35, 12,000 + 50; one more pair of side shots per level).
- **Firing**: every ship fires one shot straight ahead. Beating the **first boss** (level 5) unlocks the **double shot**, and after that the cannon upgrades add more shots ahead. Ships don't fire to the sides on their own. Each level of the *Side cannons* upgrade adds a pair of side shots (up to 8).
- **Diamond powers**: plasma cannon, double shield, super magnet, golden heart, second chance (revive once per game) and a helper drone that fires next to you.
- **Auras** (trail, orbit, storm) and many avatars.
- **Convert diamonds**: 1 diamond = 10 coins.
- **Secret ships are not in the shop.** Every ship you own, secret ones included, is chosen with **Choose** in the main menu (not in the shop). Your player icon is changed from your profile: tap it in the menu, then the ✏️ pencil.
- **YouTuber (coupon `YOUTUBE`).** Red and white with a simple play button on the body and wings; the code also gives 100 coins and 5 diamonds.
- **GG (coupon `GG`).** The Workshop ship from the promo video (phoenix, crown, lightning wings, GG). Everyone who redeems `YOUTUBE` also gets it as a gift waiting in *Codes & gifts* (trigger `youtube_gives_gg`). Coupon codes can be 2-32 characters.
- **Voyager (website ship).** A crystal comet with a cosmic trail. The SpaceShip website has a button that opens the app (`com.spaceship.game://gift?code=VOYAGER`) and gives it to the signed-in player; on the web game the same works with `?gift=VOYAGER`. Any coupon code can be used in such a link.
- **Secret ship: Cosmos.** It's not for sale. It's given to whoever owns the *whole* shop: every coin and diamond ship, every upgrade at max level, every icon and every diamond power.
- **Chaos (coupon-only).** A wild secret ship you can only get with a code (`CHAOS`): a spinning saw of lightning with a crackling aura that fires rainbow lightning bolts. It's the strongest ship.
- **Immortal (secret token).** Nothing can hurt it: a hexagon force field and golden light lances. You get it with a **secret token** (starts with `SST-`) typed in *Sign in with a login key*. The game remembers it, and the ship is added to the account that signs in next. Tokens live in the `secret_tokens` table, and each one gives a `ship` and/or a secret `world` (`w1` … `w20`). Add rows or untick `active`. They are never stored in this repository. SQL: `supabase/secret_tokens.sql`.
- **World ships.** Every world has its own secret ship, given for finishing that world (winning its level 500): **Meteorite** (Asteroid Belt, spinning rocks), **Glacier** (Frozen Nebula, snowflakes), **Inferno** (Lava Galaxy, magma), **Eclipse** (Void Core, black suns). It's the strongest ship, with a galaxy aura and rainbow star shots.

### Shop on the server
The whole shop comes from Supabase, so you can change it with no new build (the game reads it when it starts):
- **`shop_ships`**: every ship. You can set:
  - `price` (coins) or `gems` (diamonds)
  - `sort` (order in the shop)
  - `active`: untick to hide it from the shop. Players who own it keep it.
  - the look: `shape`, `body` / `accent` / `glow` colours, `aura`, `fx`
  - the weapon: `rate`, `dmg`, `side`, `style`, `pierce`
  - `secret` (not for sale: world ships, Cosmos, coupon ships), `world`, `coupon`

  **Add a row to make a new ship** from the existing parts. Give it a `name` like `{"en": "Zebra", "he": "זברה"}` and an optional `description`.
- **`shop_ships.design`** (design code): drawing layers on top of any ship, changed on the server with no app update. A JSON list; coordinates run from -50 to 50 across the ship (0,0 is its centre, y goes down). Each layer is one of `{"path": "<SVG path>"}`, `{"circle": [cx, cy, r]}`, `{"rect": [x, y, w, h, radius]}` or `{"text": "GG", "size": 14, "font": "bold"}`, with optional `fill`, `stroke`, `width`, `x`, `y`, `scale`, `rotate`, `alpha`. Up to 40 layers. It is only drawing: nothing in it runs code in the game. Example (the YouTuber play button): `[{"circle": [0, 15, 9], "fill": "#fff"}, {"path": "M -2.5 11 L 4.3 15 L -2.5 19 Z", "fill": "#dc2626"}]`.
- **`shop_items`**: upgrades (`costs` and optional `gems` per level), diamond powers and avatars (`costs[1]` coins or `gems[1]` diamonds), each with `active` and `sort`.
- **`shop_settings`**: `gem_rate`, the coins for 1 diamond when converting.

**Every purchase goes through the server** (`shop_buy`, `shop_convert`). It checks the price and the player's balance, refuses secret ships, already-owned items and maxed upgrades, and saves the result. Players in offline mode keep the shop built into the game. SQL: `supabase/shop.sql`.

### Workshop: build your own ship
In the main menu, **Workshop** lets a player design a ship: shape, three colors, an effect, an aura, the look of its shots and up to 10 stickers (with text and mirroring).
Building one costs **1,000 coins + 100 diamonds**, paid on the server; repainting or renaming it later is free.
- Prices and the limit per player: `shop_settings.custom_coins`, `custom_gems`, `custom_max` (Supabase).
- Ships are kept in `custom_ships` (`supabase/custom_ships.sql`). Their look is a small description checked against fixed lists on the server, never code.
- Built ships all hit as hard (rate 1.7, damage 3.2, 3 side shots). Friends see your ship in rooms and on your profile.

### More ways to use coins and diamonds
Prices are in `shop_settings` on the server (`supabase/coin_sinks.sql`) and reach the game through `shop_catalog().extras`.
- **Daily wheel** (main menu): one free spin a day (UTC), more spins for 5 diamonds. Prizes: 50-500 coins, 1-10 diamonds or a rare sticker. The server picks the prize (`wheel_spin`).
- **Ship stars** (Choose screen): up to 3 stars per ship, 2,000/5,000/10,000 coins + 10/25/50 diamonds. Each star adds 6% shot damage and a gold star circling the ship (`ship_star`).
- **Rare stickers** (Workshop): 8 special stickers (crown, planet, rocket, gem, UFO, moon, paw, anchor). A pack for 15 diamonds gives one you don't have yet (`sticker_pack`). The server keeps only rare stickers the player owns.
- **Club treasury** (club card): members donate coins. The club levels up at 5,000 / 20,000 / 60,000 / 150,000 / 400,000 coins, and every member gets +2% coins per level in every game (`club_donate`, `club_treasury`).
- **Revive**: when the ship falls in a solo game, continue right there with one heart for 50/100/200 coins or 2/4/8 diamonds (up to 3 times per game, 8 seconds to choose).
- **Boss arena** (main menu): 300 coins to enter a fight with a mothership three times stronger than usual. Winning gives 1,500 coins + 5 diamonds.

### Coupon codes and free gifts
- **Give a coupon to one player** (`coupon_grants`): add a row with the coupon `code` and the player's `handle` (with or without @). It works **even when the coupon is disabled or expired**: it shows in that player's *Codes & gifts* and only they can redeem it, once. Optional `note` and `expires_at` (a deadline for this grant). SQL: `supabase/coupon_grants.sql`.
Players open **Codes & gifts** from the main menu. There they can type a coupon code, or claim a free gift with one tap. A red dot on the button means a free gift is waiting.

Codes live in the Supabase table **`coupons`**. Add or edit a row in *Supabase → Table Editor → coupons* and it works in the game right away, with no new build:

| Column | Meaning |
|---|---|
| `code` | the code players type (3–32 letters, digits, `-` or `_`; not case sensitive) |
| `coins` / `gems` | coins and diamonds the code gives (up to 1,000,000,000 each) |
| `world` | a secret world the code opens (`w1` … `w20`) |
| `ship` | a ship the code gives (its id, e.g. `chaos`). Leave it empty for coins / diamonds only |
| `max_uses` | total number of players who can use it (empty = unlimited) |
| `starts_at` / `expires_at` | optional time window |
| `active` | untick to turn the code off |
| `is_gift` | tick to show it as a **free gift** with a *Claim* button, so nobody needs to type the code |
| `note` | text shown with a free gift |

Each player can use a code once. Who used what is kept in `coupon_redemptions`.

**Gift for every new world.** When a regular world opens (2, 3 or 4), the player gets a personal gift waiting in *Codes & gifts*. The end screen says so, and a red dot appears on the button. Players who reached a world before this update get it too. The rewards are the coupons `WORLD2` (2,000 🪙 + 20 💎), `WORLD3` (5,000 + 40) and `WORLD4` (10,000 + 75), marked `personal`. Edit them in the `coupons` table. A personal gift can't be typed or claimed by anyone it wasn't unlocked for. A `WELCOME` gift (500 coins + 10 diamonds) is always visible to everyone. The first time a player reaches the main menu, a **welcome gift window** offers it with one tap. It also stays under Codes & gifts until it's claimed. SQL: `supabase/coupons.sql`.

### Live events
Events run from the server. Add a row to the Supabase table **`game_events`** and every player sees it within a few minutes, with no new build. Every event is **scheduled**: `starts_at` and `ends_at` are both required. Up to 7 days before it starts, players see it as **Coming soon** with a countdown. At `starts_at` it goes live by itself and players get a notification. At `ends_at` it ends. The countdown is shown in the player's language.

**The New Year event is built into the game** (`localEvents()` in `app.js`, no server row): it follows each player's own clock, so it starts on **January 1 at midnight in every country on its own day** and lasts the whole of January (until February 1, local time): double coins in every game and +1 diamond for every won level. From December 24 it shows as *Coming soon*. It comes back every year by itself. **The New Year challenge** on the event card: destroy **2,027 enemies** (any mode, counted in the account as `data.nyKills[year]`) while the event is live, and win the event ship **Happy New Year** (`newyear` in `art.js`, not in the shop).

| Column | Meaning |
|---|---|
| `title`, `body` | banner text |
| `coins_mult` | coin multiplier while it runs (2 = double coins, max 10) |
| `gems_per_win` | extra diamonds for every level won |
| `starts_at` / `ends_at` | when it runs |
| `color` | banner color, e.g. `#f59e0b` |
| `active` | untick to stop it early |

When several events run at once, the highest multiplier applies and the diamonds add up. SQL: `supabase/events.sql`.

### App updates for big events
**Every new version:** when the app opens (and at most every 30 minutes on the menu) it compares its version with the newest one on the website (`/api/config`). If a newer one is out, a window offers *Update now* (straight to this device's file) or *Later* (asks again a day later, per version). Not in the web copy or the development version.

The app asks players to update **only when a big event needs a newer version**. Nothing else ever asks them to update.
- Set **`game_events.min_version`** on the event: a version (e.g. `1.1.26`), or **`latest`** for the newest build on GitHub. Players on an older app see a pop-up once, *"<event> is here! Update the app to join the event"*, and an **Update to join** button on the event banner. The banner and the pop-up both show the version they have and the version they need. They don't get that event's bonus until they update. Events without `min_version` never ask anyone to update.
- **`app_config`** (one row):
  - `site_url`: your download website. **Update now** picks the right file for the device from the site's `/api/config`. On iPhone that is the signed link from `IOS_DOWNLOAD_URL`. If it's empty, the latest GitHub release is used.
  - `update_message`: optional extra text in the update window.

Every build writes its version (`1.1.<build number>`, the same number as the GitHub release, e.g. `release-25` = `1.1.25`) into `www/js/version.js`. The web copy of the game is always the newest, so it is never asked to update. SQL: `supabase/app_updates.sql`.

### Friends, clubs and chat
- **Friends**: search by `@handle` or name and send a request. The other player has to accept it.
- **Clubs** (parties) of up to 10 players, with a name, description, logo (16 to choose from) and a code. Public clubs show up in search. Private clubs are joined with the code only.
- **One club per player.** A player's profile shows the club they are in; tap it to join (when the club lets you) or to open your own. *Invite to my club* on any player's profile (find them in search).
- **Who can join** (a switch at the bottom of the club settings): **Public** (default: in search, anyone joins, also from a member's profile), **Closed** (invite only: members invite players from search; not in search), **Open link** (anyone with the club link or code can always join; not in search). *Share link* sends `https://<site>/club?code=CODE`, which opens the app and joins (or `?club=CODE` on the web game). SQL: `supabase/clubs_access.sql`.
- **Ranks**:
  - 👑 **Leader**: can do everything. Appoints seniors, co-leaders or a new leader, sets blocked words and kicks members. Making someone leader shows a warning with CONFIRM / CANCEL, and the old leader becomes co-leader.
  - ⭐ **Co-leader**: changes the name, description and logo, demotes a senior to member, and can kick anyone except the leader.
  - 🔷 **Senior**: can change the club logo.
  - **Member**: the regular rank.
- **Party updates** (🔔 / 🔕 on each club, saved on the device): notifications for new chat messages and when a member calls the club to play (*Play together*). Joining from a call gives **250 coins + 3 diamonds, once a day** (server: `claim_call_bonus`, `supabase/party_call_bonus.sql`).
- **Notifications from the website (Web Push).** Settings → *Notifications* → *Turn on notifications on this device* opens the site's `/notify` page (**SpaceShip Alerts**) in the real browser with a link for **every account saved on the device** (one-time codes, 30 minutes). The page works **only from the game** - opened on its own it just says to turn it on from SpaceShip (and on Android Chrome tells whether the game is installed). The player ticks which accounts get notifications on this device (one or several) and taps *Save*; unticking an account stops its notifications here. One browser can hold several accounts (`push_subscriptions` key: endpoint + account; `push_token_state`, `push_unsubscribe`). **Every device turns its own notifications on**: the game sends its device id, Settings shows whether *this* device is on, and the test goes to this device only. From then on the **site** sends the notifications (friend pokes, friend requests, party chat, party calls), in each player's language, even when the game is closed; tapping one opens the game (`/open` → `com.spaceship.game://open?go=…`). Players in the game right now get them in-app instead. The site's `/api/push/*` is the Supabase edge function `push` (`supabase/functions/push`); its VAPID keys are created by the function itself and kept in `push_vapid` (service role only). Friend notifications off and muted parties are respected by the site too (`push_prefs`). iPhone: website notifications need the page added to the Home Screen first (iOS 16.4+); it installs as **SpaceShip Alerts** with its own bell icon (`site/alerts.webmanifest`, `site/img/alerts-*.png`). The page is in English with a language button at the top; the notifications themselves use the game's language. SQL: `supabase/web_push.sql`.
- **"Wake up! Let's play!"**: a button on a friend's profile that sends them a notification (once a minute at most). Players who don't want these turn off *Friend notifications* in Settings.
- **Club chat** in real time. Words the leader blocks show as `#` per letter, in old messages too.
- The member list always shows who is **online**, who is **in a room** and who is offline. Tapping a member lets you play together (even if you are not friends), ask to join their room, add them as a friend or open their **profile**.

### Rooms
Up to 10 players in a room, each with their own ship on the same screen. Everyone taps "Ready". When all are ready (at least 2), the game **starts by itself** after a 3-second "Everyone is ready! Starting…". Readiness resets for the next round. The host picks the level inside the game, from levels everyone has unlocked. After a win: "Next level". A secret world found in a room opens for everyone in it. Friends in a room show "Ask to join".

### Accounts on many devices
- Every player has a name and a unique `@handle`.
- Add an email to sign in on other devices: a **6-digit code** arrives by email. The email is a designed HTML message in the language the game is set to (all 14 languages; Hebrew and Arabic right-to-left).
- Sign in on another device: "I have an account" → **email** → 6-digit code.
- **Continue with Google** (for everyone since 1.1.95, `GOOGLE_ON = LAUNCH_ON` in `app.js`; Supabase Auth of this project, PKCE): the first time it creates a new player linked to the Google account (its address becomes the player's email); later it signs that player in on any device. Profile → *Link Google* attaches Google to an existing player. Server: `supabase/google_login.sql` (`profiles.google_id`, `google_login`, `google_register`, `google_link`). **Setup:** Supabase → Authentication → Providers → Google (client ID + secret from Google Cloud), and Authentication → URL Configuration → Redirect URLs: `https://spaceship-site.vercel.app/**` (and the web address if the game runs in a browser). The apps come back through the website: Google returns to `https://spaceship-site.vercel.app/oauth?code=…`, and that page (`site/oauth.html`) opens `com.spaceship.game://oauth?code=…` (`?app=dev` → `com.spaceship.game.dev://oauth`); the desktop window catches the page itself. CutVid sign-in was removed (the CutVid server is paused).
- Several accounts on one device, each with its own progress.
- **Login key in the device's passwords**: Settings → *Save login key to this device*.
  - **Android**: the phone's own *Save password?* sheet (Google Password Manager, through Android Credential Manager with the `@capgo/capacitor-autofill-save-password` plugin). Signing in: *Sign in with a login key* → *Use a saved key from this device*.
  - **iPhone**: Apple Passwords (iCloud Keychain) with `SecAddSharedWebCredential`, and the system password picker to sign in. Apple only allows this for an app linked to a website: set the repo variable **`IOS_ASSOCIATED_DOMAIN`** (the site's domain, e.g. `spaceship-game.vercel.app`) and the Vercel variable **`APPLE_TEAM_ID`**, and sign the app with an App ID that has the *Associated Domains* capability (a paid Apple Developer account). The site serves `/.well-known/apple-app-site-association`. Without it, the iPhone app offers the `.slk` file.
  - **Browser / desktop**: a real sign-in form that the browser's password manager saves, plus the Credential Management API where supported.
- **`.slk` login key files** (SpaceShip Login Key): *Save as a file instead* saves `SpaceShip-<handle>.slk`, a small text file with a header (`Format: SLK/1`, the account) and the `SSK1.` key. On phones it is written as a real file and opened in the share sheet (Save to Files, Drive, AirDrop). The app registers the `.slk` type (`com.spaceship.game.slk`, MIME `application/x-spaceship-login-key`), so tapping the file opens SpaceShip and signs in. *Choose key file* reads `.slk` (and old `.txt`) files. SpaceShip Dev (its own server and accounts) uses **`.sdlk`** files instead (SpaceShip Dev Login Key: `SpaceShip-Dev-<handle>.sdlk`, `Format: SDLK/1`, type `com.spaceship.game.dev.sdlk`, MIME `application/x-spaceship-dev-login-key`), so they open SpaceShip Dev and not the regular game. Anyone with the key can open the account, so keep it private.
  - **Apple Passwords inside the iPhone app** needs the app linked to your website (Associated Domains). On Vercel, set `APPLE_TEAM_ID` so the site serves `/.well-known/apple-app-site-association`. In GitHub, add the repository variable `IOS_ASSOCIATED_DOMAIN` (e.g. `spaceship-game.vercel.app`). Then sign the app with a profile that has the *Associated Domains* capability. In Safari and on Android, it works without this.
- **Signed in on many devices, playing on one.** A player can be signed in on several devices, but only one plays at a time: starting a game announces it to the account's other devices (realtime `playing` on the player's own channel), and a game running on another device stops with *Your game moved to another device (name)* and a *Play here* button.
- **Sign out** removes the account from the device: its saved login key and its local data. To come back you need the email or the key file.

### Devices and support
- **My devices** (Settings): every device a player signed in on, with a name they can change (✏️) and remove (🗑️); the default name is the phone's own name / model (`@capacitor/device`) or the browser and system. 🔔 marks devices with notifications on. Table `devices`.
- New support requests are **emailed to the owner** (`app_config.support_email`, through the same Gmail as the email codes; edge function `support-mail`).
- **Help & support** (Settings, and *Support* in the website footer) opens `https://<site>/support`: topic, @name, email for the answer, device name and message, in English with a language button. Requests land in `support_tickets`; **`support_view`** (Table Editor / SQL) shows each request with the player's account, email and **all their devices**, to help recover an account. Mark `status` answered / closed and write `notes`. SQL: `supabase/devices_support.sql`.

### Desktop extras
Two players on one computer (WASD + arrows, or two gamepads). Mouse, keyboard and gamepad control. Extra glow, trails and particles. F11 for full screen, P to pause.

### More
- **14 languages**, English by default: English, עברית, العربية, Español, Français, Deutsch, Русский, Português, Italiano, Türkçe, 中文, 日本語, 한국어, हिन्दी. Hebrew and Arabic are right-to-left. Texts are in `www/js/i18n.js`.
- **App design**: Settings → *App design* changes the colours of the whole interface (menus, buttons, windows, background): Galaxy, Ocean, Emerald, Sunset, Crimson and Midnight.
- **App icon**: Settings → *App icon* changes the icon of the app itself: Classic, Emerald, Ocean, Sunset, Aqua and Rose. It uses `@capacitor-community/app-icon` on iPhone and Android (iOS shows a short system notice), the window and Dock icon on desktop, and the browser tab icon on the web. The variants are made from `assets/icon-only.png` by `scripts/app-icons.mjs` and added to the native projects by `scripts/patch-native.mjs`.
- **Cutscenes** (`www/js/cutscene.js`, drawn live on a canvas, skippable): the **ItamaRos Games** studio logo when the app opens, the **opening** once, the first time a player enters the first level (remembered in the account; an innocent passer-by is blown by a bomb into a ship that wasn't ready, his head hits LAUNCH and the ship, always the player's current one, takes off), a **new ship** reveal (bought, from a coupon or token, or for finishing a world) and a **world change** told from the passer-by: a hyperspace jump into the new world's colours, his ship runs dry, he finds an abandoned ship drifting in space, jumps across, nearly misses, grabs the edge, climbs in, and the old wreck lights up and flies on. Settings: *Animations* on/off and *Watch the opening*.
- **Portrait and landscape** modes.
- **Loading screen** with a mini level you can play while the game connects.
- **Original music** generated live with Web Audio, with no audio files: loading, menus, and a track for each world. Volume is in Settings.
- **Notifications** for invites, friend requests, friends coming online and news to all players: broadcast event `news` on channel `ss-lobby` with `{"title": "...", "body": "..."}`.

## Builds

`.github/workflows/build.yml` runs on every push. To rebuild an older release in place instead of making a new number, put `[replace release-N]` in the commit message. Add `[delete release-M]` to also remove another release. The build waits for earlier runs, deletes those releases and publishes into `release-N`. Pushes that only change `site/` or `.md` files are skipped. It builds Android, Windows, Linux, macOS and iOS and publishes them as a GitHub Release (`release-N`, version `1.1.N`). You can also start it by hand: *Actions → Build SpaceShip apps → Run workflow*.

The iOS build is **unsigned**. For a signed iPhone download, sign it yourself and put the link in the website's `IOS_DOWNLOAD_URL` (below).

**Automatic signing.** Each release can also sign the iPhone app and make an install link. Add one GitHub repository **secret** (Settings → Secrets and variables → Actions). Never put them in the code: the repository is public.
- `IOS_CERT_ZIP`: the certificate zip, as base64. Inside: a `.p12`, a `.mobileprovision` and `password.txt` (only the `.p12` password). On Windows (PowerShell): `[Convert]::ToBase64String([IO.File]::ReadAllBytes("cert.zip")) | Set-Clipboard`. On a Mac: `base64 -i cert.zip | pbcopy`.
- `IOS_CERT_PASSWORD` (optional): the `.p12` password, only if the zip has no `password.txt`.

The build (`scripts/ios-sign.sh`) then adds `SpaceShip-iOS.ipa` (signed) and `SpaceShip-iOS.plist` (its manifest) to the release. The regular build no longer signs (only `sign-release.yml`, by hand); the website's iPhone button downloads the unsigned `.ipa`. Without the secrets, nothing changes. To sign a release that is already out (no rebuild, same version), push a commit with `[sign release-N]` in the message, or run **Sign the iPhone app of a release** in Actions (`sign-release.yml`). The `/dev` page can also turn the certificate zip into the secret's text on a phone (🔏 Automatic iPhone signing).

## Private development version (SpaceShip Dev)
For trying out updates before players get them. A commit whose message contains **`[dev]`** (or Actions → *Build SpaceShip Dev (private)* → *Run workflow*) builds **SpaceShip Dev** for **every device** - iPhone, Android, Windows, macOS, Linux (`.github/workflows/dev.yml`, `scripts/dev-mark.mjs`) - and **no public release**:
- its own app id `com.spaceship.game.dev`, name *SpaceShip Dev* and link scheme `com.spaceship.game.dev://` (Google sign-in comes back to it through the website's `/oauth?app=dev`: add `https://spaceship-site.vercel.app/**` to the SpaceShip Dev project's Supabase → Authentication → Redirect URLs), with an orange **DEV** ribbon on the icon (`scripts/dev-icon.py`), so it installs **next to** the regular game; same server and accounts;
- it goes to one **draft release** `dev-N` with every file (`SpaceShip-Dev-iOS-unsigned.ipa`, `SpaceShip-Dev.apk`, `SpaceShip-Dev-Setup-….exe`, `…-mac.dmg`, `…-linux.AppImage`). Drafts are visible only to the repository's owner and collaborators, not to the public, not on the website;
- `window.SS_DEV = true` there: features in testing check it and turn on only in the development version. Shipping a feature to everyone = removing its `SS_DEV` check.
- Since 1.1.95 everyone has the **loading screen with a picture** (the 9:16 poster, a random tip at the top in the player's language, the loading bar at the bottom) instead of the mini level.

**Launched in 1.1.95** (Google sign-in, daily quests, companion, weekly tournament, the picture loading screen): they hang on one switch at the top of `www/js/app.js`, `var LAUNCH_ON = true;` (on for everyone; until 1.1.94 it was `!!window.SS_DEV`, SpaceShip Dev only). The demo turns them off. New features in testing can use `window.SS_DEV` again.

## Daily quests (for everyone since 1.1.95, `QUESTS_ON = LAUNCH_ON` in `app.js`)
Menu → *🎯 Quests*: 3 quests a day (UTC), picked from a pool by the player's id and the date (destroy enemies, win levels, 3 stars, collect coins, beat bosses, win without a hit, play games, Endless score, win with a friend). After every round the game reports what happened (`quest_progress`; each report is capped on the server); a quest that just finished shows a message. Rewards (coins / diamonds) are paid on the server (`quest_claim`); collecting all 3 opens the daily chest (`quest_chest`: 5 diamonds × the streak of days in a row, up to 35). SQL: `supabase/quests.sql` (on both servers).

## Companion (for everyone since 1.1.95)
Shop → Upgrades → *Companion* (`buddy`, coins: 1,500 / 3,500 / 7,000 / 12,000 / 20,000; a `shop_items` row on both servers). A helper bot that flies beside the ship and shoots: level 1 every second shot, 2 every shot, 3 aims at the nearest enemy and hits harder, 4 a second bot on the other side, 5 golden super shots. The diamond-shop drone counts as a level 1 companion. It does not count for the Cosmos secret ship. The client shows it when `LAUNCH_ON` is on (`devOnly` in `UPGRADES`), so it is hidden only in the demo.

## Weekly tournament (for everyone since 1.1.95, `TOURNEY_ON = LAUNCH_ON`)
Menu → *🏆 Weekly tournament*: the best Endless score of the week (Monday-Sunday UTC) wins, every solo Endless game counts (`tourney_submit`, capped). The top 20 and your place are shown; prizes by place (1st 15,000 coins + 60 diamonds, 2nd 8,000 + 40, 3rd 5,000 + 25, 4-10 2,000 + 10, everyone who played 500 + 2) are collected the next week (`tourney_claim`). SQL: `supabase/tournament.sql` (on both servers).

## SpaceShip Dev server
SpaceShip Dev has **its own Supabase project**, `SpaceShip Dev` (`blbossglibbqqsbucqov`, eu-central-1): separate players, and every player there always has at least **1T coins and 1T diamonds** (trigger `ss_dev_rich` on `profiles`), so everything is free (prices are still shown), and in the dev app every world, level and secret world is open (`DEV_OPEN` in `www/js/app.js`). `scripts/dev-mark.mjs` points the dev build at it (`www/js/config.js`, `electron/main.js`). It was made as a copy of the main server's tables, functions, triggers and permissions plus the shop, ships, settings and coupons (no players). Testers, dev tokens and the newest dev build number live on the dev server; the website's `/dev` reaches it with the same key (`site/api/_dev.js`, `ON_DEV`). Coupons and one-time links on `/dev` stay on the main server. **iPhone:** website notifications work only from the page's Home Screen icon, which opens in storage of its own (not Safari's). So the notifications pages point their manifest at `/api/alerts-manifest?app=…&t=…&d=…` (`site/api/alerts-manifest.js`), whose `start_url` carries the game's links, and on iPhone Safari the address keeps them too; the links from the game last 24 hours (`push_link_token`).

**Notifications in SpaceShip Dev:** the `push` edge function also runs on the dev server (its own VAPID keys; it sees it is the dev server by `SUPABASE_URL` and links notifications to `/open?app=dev`, which opens `com.spaceship.game.dev://`). The dev app opens `https://<site>/dev-alerts` (`site/dev-alerts.html`, dev logo `img/dev-alerts-*.png`, manifest `dev-alerts.webmanifest`, its own service-worker scope `/dev-alerts`) and sends through `/api/push-dev/*` (Vercel rewrite to the dev server). Not on the dev server yet: Google sign-in (turn on the Google provider and add `https://spaceship-site.vercel.app/**` to Redirect URLs in that project). Schema changes made on the main server later need to be applied to the dev server too. Free Supabase projects pause after a week without use; restore it in the dashboard.

## SpaceShip Dev downloads on the website (/dev)
`https://spaceship-site.vercel.app/dev` lists every SpaceShip Dev build (the private draft releases `dev-N`) with its files, **only for a GitHub account that is an Admin of this repository** (checked with GitHub on every request; files are downloaded through the site because drafts are private). `site/dev.html`, `site/api/_dev.js`, `site/api/dev/[action].js` (one function for all of /dev: Vercel's free plan allows 12) and `site/api/_devroutes/*`.
**Setup (once):** GitHub → Settings → Developer settings → OAuth Apps → *New OAuth App*: Homepage `https://spaceship-site.vercel.app`, Authorization callback URL `https://spaceship-site.vercel.app/api/dev/callback`. Then in Vercel (project spaceship-site) → Settings → Environment Variables add `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` and redeploy. The sign-in cookie is encrypted with a key made from the client secret.

**Testers (dev token):** SpaceShip Dev shows the player's *dev token* in Settings (`dev_my_token`, *New token* replaces it). On `/dev` a tester pastes it instead of signing in with GitHub (`/api/dev/token`, a 30-day encrypted cookie). It works only for players an admin added under *🧪 Testers* on `/dev` (`dev_testers`), and it is checked again on every request, so removing a tester works at once. Testers only see and download the builds (no coupons, links or testers). Because the builds are private drafts, testers' downloads use an admin's GitHub sign-in that the site saves encrypted whenever an admin opens `/dev` (`dev_service`).

**Update window in SpaceShip Dev:** the dev app compares its `dev-N` with `app_config.dev_version` (from `app_info()`); the website writes the newest dev build there whenever an admin opens `/dev` (`dev_set_latest`, only goes up). The window says a new dev build is out and to ask Itamar for a link (the drafts are private); *Got it* waits a day. So after a new dev build, open `/dev` once.

**One-time links:** next to every file on `/dev` there is *🔗 One-time link*: it makes `https://<site>/get/<id>` (valid 3 days). The first person who presses *Download* on that page gets the file; after that the page shows an error. Opening the link (or a chat app's link preview) does not use it up - only the button does. A link can be **locked to a player** (*🔒 Only from the device of*): then only a phone of the model that player's account uses in the game (`devices.model`) can download; the page reads the phone's model in the browser (Chrome: `userAgentData`, others: the user agent). A wrong phone sees an error and does not use the link up. It checks the model, not the exact phone. A link can be *always the newest* (the default; it gives the same kind of file from the newest dev-N at download time) or *exactly the one I pick*. The admin's GitHub token is stored with the link encrypted with the website's key (`dev_links`, `site/get.html`, `site/api/_devroutes/links.js`, `site/api/_devroutes/once.js`).

**Two-step sign-in (authenticator app):** after GitHub, admins enter a 6-digit code from an authenticator app (Google Authenticator, 1Password...; TOTP, 30 s). The first time for a GitHub account the page shows a barcode (and the key as text) to add SpaceShip Dev to the app. The secret is kept on the main server (`dev_totp`, encrypted with the website's key); `site/api/_devroutes/mfa.js`. 5 wrong codes: sign in with GitHub again. New phone / lost the app: `delete from dev_totp where login = '<github login>';` and the next sign-in shows a new barcode. Testers (dev token) do not need it.

**Coupons tab (`/dev#coupons`, also `/dev/coupons`):** every coupon, and a coupon maker: code, coins and diamonds (`5K`, `2M`, `1B`, `1T`), a message, number of uses, any number of existing ships, a newly designed ship (shape, colors, aura, effect, shot, stickers; each player who redeems gets their own copy), the access (*anyone with the code* / *a gift for everyone* / *only players I choose* / *off*) and the players who get it in their Codes & gifts. After creating, only the access and the players can change. The Vercel function calls `dev_coupons`, `dev_coupon_create`, `dev_coupon_update` (`supabase/dev_coupons.sql`) with a key derived from `GITHUB_CLIENT_SECRET` (or `SS_DEV_KEY` if set); the database keeps only its sha256 in `dev_keys`. If the client secret changes: in SQL `delete from dev_keys where true; insert into dev_keys(hash) values ('pending');` then open `/api/dev/claim` once. Ships on the page are drawn with the game's own code: after changing ships run `node scripts/site-art.mjs` (copies `www/js/art.js` and the ship names to `site/js/`).

## Browser demo (`/demo`)
`https://spaceship-site.vercel.app/demo/` is the game itself running in the browser with `window.SS_DEMO = true`: no sign-up (an offline player), only the first 10 levels of world 1 and 5 ships (Falcon, Viper, Nova, Saucer, Twin); no Endless mode, shop, Workshop, wheel, arena, friends, clubs, coupons, quests or tournament. Every other feature is shown in the menu locked with a **FULL** tag (a tap opens a FULL VERSION window), there is no sign-in or extra account; everything else shows a lock and **FULL VERSION** with a link to the download section; finishing level 10 says the demo is over. The home page has a *🎮 Play the demo* button, and the download card of the visitor's own device has one under its download button. It is a copy of `www/` made by `node scripts/site-demo.mjs` (run it again after changing the game).

## Website

**Google (free):** the site has a search title and description, share cards (Open Graph, `img/og.jpg`), `VideoGame` structured data, `robots.txt` and `sitemap.xml`; helper pages (`/notify`, `/open`, `/gift`, `/club`) are kept out of search. To ask Google to index it: Google Search Console → *Add property* → *URL prefix* `https://spaceship-site.vercel.app/` → verify with the *HTML tag* (paste it in `site/index.html` where the comment says) → *Sitemaps* → `sitemap.xml`.

**App ↔ website link** (`spaceship-site.vercel.app`, the default; the repo variable `IOS_ASSOCIATED_DOMAIN` can change it):
- `app_config.site_url` points the app's *Update* button at the site.
- **Android**: `/.well-known/assetlinks.json` (package `com.spaceship.game` + the APK signing key from `android-debug.keystore`) verifies **App Links** (`https://<site>/gift?code=…` opens the app) and lets Google Password Manager share the login between the site and the app (`asset_statements`).
- **iPhone**: the app has the `webcredentials:` and `applinks:` Associated Domains, and the site serves `/.well-known/apple-app-site-association`. It turns on once the Vercel variable **`APPLE_TEAM_ID`** is set and the app is signed by that team with the *Associated Domains* capability.
- **`/gift?code=CODE`**: a shareable gift link. With the app installed it opens the app and redeems the code; otherwise the page offers to open or download SpaceShip.

`site/` is a static download page with a small Vercel function. It shows features, the worlds, screenshots and a download button for every device. It is in English by default, and a globe button switches between the same 14 languages as the game. It also detects the visitor's device and highlights that download.

- Android / Windows / macOS / Linux links, the version and file sizes come from the latest GitHub release automatically (`site/api/config.js`).
- **Bonus for joining** (revealed by downloading): the bonus section is hidden until the visitor taps a download button; then a window opens with the codes and the Voyager button, and the section stays on the page in that browser. The site lists every coupon with `site = true` (read with the public `site_coupons()` RPC). These codes are **not** in the game's free gifts list; players type them in *Codes & gifts*. Tick `site` on a row in `coupons` to show it on the site. The section also has the *Open the app & get the ship* button (code `VOYAGER`, works on phones with the game installed). SQL: `supabase/site_bonus.sql`.
- **iPhone**: set the Vercel environment variable **`IOS_DOWNLOAD_URL`**. The iPhone card always has a **Download IPA** button (the unsigned .ipa from the latest release, for Sideloadly / AltStore), and there is also an **IPA** quick button at the top of the page. When `IOS_DOWNLOAD_URL` is empty, the main iPhone button downloads the .ipa too. It can be a direct signed `.ipa`, an `itms-services://` link, TestFlight or the App Store. Optional: `IOS_NOTE`, a short line shown under the iPhone button. Redeploy after changing it. While it is empty, the button shows "Coming soon".

Deploy: Vercel → Add New → Project → import this repo → **Root Directory `site`**, Framework **Other** → Deploy.

## Server

Accounts, friends, clubs, chat, coupons and multiplayer run on Supabase. Tables have RLS on, and everything goes through `SECURITY DEFINER` functions checked with the player's id and secret:
- `supabase/schema.sql`: profiles, handles, friend codes, progress, leaderboard, email codes
- `supabase/party_ranks.sql`, `supabase/party_chat.sql`: clubs, ranks, logos, chat, blocked words
- `supabase/auth_users_sync.sql`: every player is also listed in **Authentication → Users** (same id; email only if they have one; display name `@handle · name`; no password), kept in sync automatically
- `supabase/shop.sql`: the shop (ships, upgrades, powers, avatars, prices) and server-side purchases
- `supabase/coupons.sql`: coupon codes and free gifts
- `supabase/events.sql`: live events
- `supabase/app_updates.sql`: update prompts for big events (`app_config`, `game_events.min_version`) and the `app_info()` call the game makes at start
- `supabase/functions/ss-email`: sends email codes over Gmail SMTP (secrets `GMAIL_USER`, `GMAIL_APP_PASSWORD`)
- Realtime (presence and broadcast): who is online, invites, rooms and chat
- Connection settings: `www/js/config.js`

## Run locally

```bash
npm install
npm run vendor
npm run serve      # http://localhost:8080
npm run desktop    # Electron
```

### Notifications: the special link
The game opens SpaceShip Alerts with a **special link**: `/n/<links>` (SpaceShip Dev: `/dev-alerts/<links>`), one permanent link per account and device (`push_link_token` returns the same one every time). It is in the address itself, so the iPhone Home Screen icon keeps it and works any time later. Older `?t=` links move to it on their own. The page has a **Copy my special link** button, to open it in Safari directly.
The page also signs in with the **login key file**: SpaceShip Alerts takes a `.slk`, SpaceShip Dev Alerts a `.sdlk` (a key of the other version is refused). The key only makes this device's special link for the account (`push_link_token`); it is not kept by the page.
It also signs in with **Continue with Google** (Supabase Auth of that server, back to the same page with `?g=1`; the Google account must already be linked in the game) and **email + 6-digit code** (the account's verified email, through the `ss-email` function). SpaceShip Dev has its own `ss-email` (English and Hebrew), which needs the `GMAIL_USER` and `GMAIL_APP_PASSWORD` secrets on the dev project too.

### Ships made on /dev
The **🚀 Ships** tab on `/dev` designs a ship (shape, colors, aura, effect, stickers, shot style, rate, damage, side shots, pierce) and saves it in the regular or the dev server's ship catalog (`shop_ships`, `dev_made`; `supabase/dev_ships.sql`), so every game gets it with the shop list. Where it goes: **in the shop** (coins or diamonds), **coupons only** (then pick it in the coupon maker), a **free gift** for everyone, or **with a code** (both make a coupon that gives it). A ship can be taken out later (players who have it keep it).

### Public beta
A commit with **`[beta]`** (or Actions → *Build SpaceShip Beta (public)*) builds every app as the next version's public beta (`beta.yml`): a GitHub **pre-release** `beta-95` named *SpaceShip 1.1.95 Beta N*, with everything still in testing turned on (`window.SS_BETA`, like SpaceShip Dev but on the regular server) and a small BETA tag in the corner. It is its own app, **SpaceShip Beta** (`com.spaceship.game.beta`, its own link scheme and BETA icon from `assets/beta`, set up by `scripts/beta-mark.mjs`; signed with the `IOS_BETA_CERT_ZIP` secret if it is set, else the regular certificate), so it installs next to the regular game with the same accounts. The regular release, the main download buttons and the update window are not touched; the website shows it in a **Beta** box under the downloads (iPhone: signed, one-tap install). Its version for the update check is `1.1.94.9NN`, so beta players are asked to update when the real 1.1.95 is out. `[beta release-96]` makes the beta of another version.

### Managers on /dev
A tester can also be a **manager** (`dev_testers.role`, set with ⭐ in the testers list on /dev, admins only). A manager signs in with their dev token and can do everything on /dev - builds, one-time links, coupons and ships (both servers) - except deciding who signs in (the testers list) and the iPhone signing. Managers work through the saved admin GitHub sign-in (`staff()` in `site/api/_dev.js`). Everything on /dev is logged (`dev_activity` on the dev server: sign-ins, opening /dev at most every 30 minutes, downloads, coupons, ships, one-time links); admins see the **📜 Activity** list and each tester's *last seen* under the testers list.

### Who may play SpaceShip Dev
A new player of the dev version waits on a *waiting for approval* screen until an admin approves them on `/dev` (🚪 *Who may play SpaceShip Dev*, under the testers), or is approved at once when they play from the same network (IP) as a tester with an approved dev token (seen in the last 30 days). Testers with a token are always in. The dev server checks it on every action (`ss_auth` → `dev_not_approved`; `supabase/dev_access.sql`). This is separate from being a tester. Signing in to SpaceShip Dev always needs the account's exact @name (with the login key, or asked after Google / email; the saved accounts of the device don't), and signing out first shows the login key to copy or save (the button unlocks after that).

### The admin sign-in on /dev
Signing in to `/dev` as an admin needs three things: GitHub (a repository admin), the authenticator app code and the **owner's dev token** (a tester with the `owner` role on the dev server, `dev_testers.role`). The last two go in one form; one answer for any wrong part, 5 wrong tries mean signing in with GitHub again. Older sign-ins are asked again (`v: 2` in the cookie). Managers and testers still sign in with their dev token only. The GitHub sign-in and the owner's dev account are one person on `/dev`: shown as `@handle · GitHub login` and logged as the dev account; the owner's dev token alone (without GitHub) gives what a manager can do.

### iPhone signer on the website
`/sign` signs the newest SpaceShip `.ipa` with the visitor's own certificate (`.p12` + password) and provisioning profile, **in the browser** (zsign built for WebAssembly, `site/sign/zsign-wasm.min.js`, MIT; JSZip in `site/sign/jszip.min.js`). The certificate, profile and password are never uploaded. The app id comes from the profile (exact, `prefix.*` → `prefix.spaceship`, or `*` keeps the game's own). The game file comes through `/api/ipa` (the newest release's unsigned `.ipa`; GitHub's own download address can't be read by other websites). The unsigned IPA is still offered on the page and on the home page. After signing, the page uploads the signed file and its manifest to a random folder in the Supabase storage bucket `signed-ipa` (public, 30 MB limit, uploads allowed only as `<32 hex>/SpaceShip.ipa` and `manifest.plist`) and shows a **📲 Install on iPhone** link (`itms-services://`); a pg_cron job (`signed-ipa-cleanup`, every 15 minutes) deletes files after about an hour. The signed file can also be downloaded. Optional **💾 Remember on this device**: the certificate, profile and password are kept in the browser's IndexedDB, encrypted with a non-extractable AES key that never leaves the browser; next time the page signs without picking files (*Forget* deletes them). They are never sent anywhere.
