# Kartoffel Spank Ass on Steam: checklist

Everything marked **(you)** needs your own Steam account, identity, payment or bank details. Nobody else can do those steps for you.

## 1. Account and apps (you)
1. Sign up at https://partner.steamgames.com: identity check, tax form, bank account.
2. Pay the Steam Direct fee (100 USD per game; refunded once the game earns 1,000 USD).
3. Create the app. Steamworks gives you an **App ID** and a **Depot ID** (usually App ID + 1).
4. Create the **demo** from the game's Steamworks page ("Create Demo"). It gets its own App ID and Depot ID. A demo costs no extra fee.
5. Put both App IDs into `package.json`:
   ```json
   "steam": { "appId": 1234560, "demoAppId": 1234570 }
   ```
   With an App ID set, the game connects to Steam for achievements, Steam Cloud and the store overlay. If the game is started outside Steam, it restarts itself through Steam.
6. For each app, under **App Admin > Installation > General**, add a launch option:
   - Full game: `Kartoffel Spank Ass.exe`, Windows 64-bit
   - Demo: `Kartoffel Spank Ass Demo.exe`, Windows 64-bit

## 2. Steam features to switch on in Steamworks (you)
- **Achievements** (App Admin > Stats & Achievements): add the 34 entries from `steam/achievements.csv`. Use the `api_name` column exactly (for example `ACH_FIRST`). Icons are in `steam/images/achievements` (unlocked and `_locked` versions, 256×256).
- **Steam Cloud** (App Admin > Steam Cloud): enable it with a quota of 1 MB and 5 files. The game saves one file, `save.json`.
- **Remote Play Together** (App Admin > Remote Play): enable it. Versus and the duel then work online with a friend through Steam, with no extra code.
- **Supported languages**: English, German, Spanish, French, Portuguese (Brazil): interface and subtitles.
- **Controller support**: choose "Partial controller support". Menus and solo play work with a gamepad; versus player 1 still uses the mouse, and the leaderboard name entry needs a keyboard.
- **Steam leaderboards** are **not** connected: the Steam library the game uses (steamworks.js 0.4.0) has no leaderboard functions. The in-game leaderboards still work locally.

## 3. Build and upload
```powershell
npm install
npm run build
npm run build:demo
```
This creates `dist\win-unpacked` (full game) and `dist-demo\win-unpacked` (demo).

Download the **Steamworks SDK** from Steamworks (Downloads) and unzip it to `steam\sdk`. Upload the full game:
```powershell
.\steam\upload.ps1 -AppId <app id> -DepotId <depot id> -SteamUser <your steam login>
```
Upload the demo with its own IDs:
```powershell
.\steam\upload.ps1 -Demo -AppId <demo app id> -DepotId <demo depot id> -SteamUser <your steam login>
```

steamcmd asks for your password and Steam Guard code **(you)**. Then set the build live in **SteamPipe > Builds** **(you)**.

## 4. Store page (you, using the prepared material)
- Texts: `steam/store-page.md`. Translate the store text for Spanish, French and Portuguese too.
- Images in `steam/images`:

| Steamworks slot | File |
|---|---|
| Header capsule (920×430) | capsule_header_920x430.png |
| Small capsule (462×174) | capsule_small_462x174.png |
| Main capsule (1232×706) | capsule_main_1232x706.png |
| Vertical capsule (748×896) | capsule_vertical_748x896.png |
| Library capsule (600×900) | library_capsule_600x900.png |
| Library hero (3840×1240) | library_hero_3840x1240.png |
| Library logo (1280×720, transparent) | library_logo_1280x720.png |
| Screenshots (1920×1080) | screenshot_01 … screenshot_07 |

- **Trailer**: `steam/video/trailer.mp4` (44 s, 1080p60, H.264/AAC).
- Fill in the **content survey** honestly: cartoon slapstick, crude humor, no nudity, no blood.
- The store page must be public as "Coming Soon" for at least **2 weeks** before release.

## 5. Marketing
- **Steam Next Fest**: register under Steamworks > Marketing & Visibility for the next festival. You need a public store page and the demo. Next Fest is the biggest free source of wishlists for small games.
- **Press kit**: `steam/presskit/index.html`. Fill in the yellow placeholders (name, contact, dates, links), then upload the whole `steam` folder to a website (GitHub Pages or itch.io work), or zip it for press emails.
- **Social clips**: `steam/video/clips` has MP4 and GIF versions of the combos, finisher, boss fight, tornado, Grandma gag and versus scenes.
- The demo's menu and end screen link to the full game's store page. This needs the full game's `appId` in `package.json` before you build the demo.

## 6. Price and launch (suggestion)
- Price: 2.99 € / 2.99 USD.
- Launch discount: 15–20% for the first week (Steam allows a launch discount up to 40%).
- Release on a Tuesday to Thursday, at least 2 weeks after the "Coming Soon" page went public, ideally after Next Fest.

## 7. Before release
- **Name**: "Ass" in the title can limit where Steam and ad networks show the game. Decide before the store page goes public.
- **Translations**: a native speaker should check `tools/i18n/es.json`, `fr.json` and `pt.json` (rebuild with `npm run i18n`).
- **Play-testing**: let a few people play the demo, especially on laptops and a Steam Deck: the 3D graphics were only measured on a Radeon RX 9070.
- **Error log**: players' crash reports are in `%APPDATA%\Kartoffel Spank Ass\logs\kartoffel.log`.

## Tools
| Command | What it does |
|---|---|
| `npm start` | play the desktop version |
| `npm run shots` | re-render store images, logo, achievement icons and the app icon |
| `npm run trailer` | re-record the trailer (then convert with ffmpeg, see below) |
| `npm run i18n` | rebuild the translations after editing `tools/i18n/*.json` |
| `python tools/devserver.py 8124` | local web server for testing in a browser |

Converting a new trailer recording (the filter puts the end card's music under the silent intro):
```powershell
ffmpeg -framerate 60 -i steam\video\trailer_raw.h264 -i steam\video\trailer_raw.webm -filter_complex "[1:a]asplit[a][b];[b]atrim=38.7:43.9,asetpts=PTS-STARTPTS,afade=t=in:d=0.8,afade=t=out:st=4.6:d=0.6,adelay=1000:all=1[m];[a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=11[out]" -map 0:v -map "[out]" -vf format=yuv420p -c:v libx264 -preset fast -crf 25 -c:a aac -b:a 192k -ar 48000 -shortest -movflags +faststart steam\video\trailer.mp4
```
Set `KSA_STEAM_APP_ID=480` (Valve's public test app) to try the Steam features before you have your own App ID.
