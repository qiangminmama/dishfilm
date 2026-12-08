# Prototype verification — 2026-12-01

Verified using the running local server and the in-app browser.

Passed:
- JavaScript syntax: `npm run check`.
- Open a sample recipe from the home screen.
- Change servings from 2 to 3 and switch to metric: displayed sample quantities become 600 g chicken, 180 g lemon, 45 ml oil and 9 g garlic.
- Edit dish name, save the dialog, and continue to style selection.
- Choose Modern studio, Virtual chef and English (UK).
- Run demo preparation and verify the selected metadata on the result page.
- Save a storyboard to the library, reload, and reopen the persisted entry.
- Start the storyboard player and verify caption, pause control and progress UI.
- Inspect the result screen at 390 × 844; controls and bottom navigation remain visible without horizontal overflow.
- Import the bundled chicken JPG through the file chooser. The uploaded image appears on the recipe page alongside the explicit sample-recipe notice.
- Browser error log was empty at the check point.

Not verified or not implemented:
- Physical-device camera permissions, native iOS/Android builds, device accessibility tools.
- Real recognition, Seedance output, voiceover, account services, purchases and subscription lifecycle.
- All unsupported-image and storage-quota edge cases.

The preview is a local browser prototype. No production or store release is implied.

## MiniMax video pipeline �?2026-12-02

Real cloud assets generated for the 5-minute taco tutorial:

- `test-taco/storyboard-taco.json` — 7 shots, 0–300s, bilingual, Doubao-Seed-2.1-lite.
- `test-taco/minimax-plan.json` — 23 segments of 4–15s, the input of MiniMax-H3.
- `test-taco/keyframes/zh/*.png` — 23 keyframes, Doubao-Seedream 4.0 (Chinese chef).
- `test-taco/keyframes/en/*.png` — 23 keyframes, Doubao-Seedream 4.0 (American chef).
- `test-taco/narration-zh-full.mp3` — 4:58.57, Doubao-Seed-Audio-1.5, plus SRT.
- `test-taco/narration-en-full.mp3` — 4:58.99, Doubao-Seed-Audio-1.5, plus SRT.

Not yet generated:

- MiniMax-H3 video clips. The account has no balance; the China platform bills
  per output second and has no free video quota. `minimax_video.py --estimate`
  lists the cost (¥156 for both languages at 768P on MiniMax-H3-Lite).
- The final mp4, which is `minimax_video.py --submit` followed by `--concat`.

## Liquid Glass Studio UI, sample film and demo Pro — 2026-12-02

- Rebuilt the design system in `mobile/src/lib/theme.ts`: warm cinema black, ember accent, iOS system-material presets, hairline highlights and a shared motion/shadow scale.
- Rebuilt `mobile/src/components/ui.tsx` around a reusable `GlassLayer` (real `expo-blur` system material + sheen + hairline edge). Screen, TopBar, Card, Button, Chip, Segmented, Field and Sheet all use it.
- Bottom navigation is now a floating glass capsule with an active ember pill, not a full-width bar.
- Home is a commercial storefront: large film hero, “watch a sample film”, trust strip, Pro value card and recent films.
- Added `mobile/src/components/FilmPlayer.tsx` and `mobile/src/app/sample.tsx`. Real generated taco films are bundled as `mobile/assets/sample-film-zh.mp4` (30.56s) and `sample-film-en.mp4` (31.00s), labelled **Sample film**.
- `preview/[id]` now plays the remote video when a provider returned one, and otherwise plays the bundled sample film instead of a dead storyboard placeholder.
- Paywall and native paywall rebuilt with plan cards, benefits, trust signals, restore and App Store legal copy.
- Sideload fallback: `billingApi.devGrant(30)` calls `/v1/billing/dev-grant`. Server `BILLING_DEV_GRANT=true` and the container was recreated with `docker compose up -d api`.
- Verified end-to-end against `https://scoil3.com/dishfilm-api`: anonymous session → status `free` → `POST /v1/billing/dev-grant {days:30}` returns `204` → status becomes `pro` until `2027-01-01`.
- `npx tsc --noEmit` and `npx expo lint` both pass with no errors.
- `npx expo export --platform ios` bundles successfully and includes both sample films (45 assets).
- App version `1.1.1`, iOS `buildNumber` `11`, Android `versionCode` `11`; root `backgroundColor` `#070606` so there is no white flash behind transitions.
- iOS unsigned IPA builds triggered from `ios-build`: run `46861228310` (`b91b785`) and run `46863612844` (`049824f`).

### Polish pass — warm palette, paused film, layout overflow

- The screen wash is now warm cinema black (`#191411 → #0D0A08 → #070606`) with ember/gold ambient glows instead of the old blue-violet wash. Frosted tints, hairlines and the sheen gradient follow the same warm palette.
- Ambient glows sit inside an `overflow: hidden` layer, so decorative light can no longer widen the layout.
- `FilmPlayer` treats `readyToPlay` as loaded, not only the first rendered frame. Autoplay can be blocked (web, iOS Low Power Mode); before this the “Loading film…” overlay covered the play button forever.
- Verified the web build in the in-app browser at a 912 px viewport: no horizontal overflow (`scrollWidth === clientWidth`), 7 live `backdrop-filter` glass layers, warm screen background, and all screens render without console errors — Home, sample film (video 1080×1920, 30.56 s, `readyState 4`), paywall, library empty state, profile.
- Verified the sideload unlock path in that same build: tapping **Unlock Pro for 30 days** posts `/v1/billing/dev-grant`, returns 204 and the paywall flips to “Your studio is unlocked”.

### Locally packaged IPA (available now, independent of CI queue)

CI on the free macOS runners sat in the queue for a long time, so a production
bundle was also packaged by hand from the same source tree:

- `npx expo export:embed --platform ios --dev false --entry-file node_modules/expo-router/entry.js --bundle-output <out>/main.jsbundle --assets-dest <out>/assets --bytecode --reset-cache`
  with `EXPO_PUBLIC_API_URL=https://scoil3.com/dishfilm-api` (44 assets, including both sample films).
- The Hermes bytecode bundle and `assets/assets/*` were merged into the previously
  CI-built unsigned IPA, which already links every native module the new JS uses
  (`ExpoBlur`, `ExpoVideo`, `OpenIAP`/`ExpoIap`, `ExpoSecureStore`,
  `ExpoImagePicker`, `ExpoLocalization`).
- `Info.plist` and `EXConstants.bundle/app.config` were updated to `1.1.1` / build `11`,
  so the Profile screen and `Constants.expoConfig` report the new version.
- Output: `build-out/DishFilm-1.1.1-unsigned.ipa` (30.3 MB, 270 entries, `unzip -t` clean),
  copied to `DishFilm-unsigned.ipa` for sideloading. Verified inside the IPA: both sample
  films, 19 icon fonts, production API URL inlined, no `192.168.1.8` LAN URL,
  bundle identifier `com.dishfilm.app`.

Security note: `BILLING_DEV_GRANT=true` is only for sideload/demo testing. Set it back to `false` and recreate the API container before a public App Store release.


