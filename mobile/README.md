# DishFilm mobile (iOS and Android)

Expo SDK 58 + Expo Router + TypeScript. It talks to the Spring Boot backend in `../backend`.

## Screens

| Route | What it does |
| --- | --- |
| `/` | Home: usage counts, links to the features below |
| `/analyse` | Take or choose a photo of a dish, then identify it |
| `/recognition/[id]` | Review the dish, edit name and ingredients, pick servings, units and video style, then start a preview |
| `/preview/[id]` | Polls progress, shows the storyboard, save / cancel / delete |
| `/library` | Saved previews |
| `/fridge` | Items in the fridge with days in fridge and days left; dish ideas; mark used |
| `/fridge/scan` | Photo of the fridge, then review and edit detected items before saving |
| `/paywall` | DishFilm Pro products, price/period disclosure, purchase, restore and manage subscription |
| `/settings` | Plan, recovery code, restore account on another device, legal links, delete account |

## Run it

1. Start the backend on your PC (see `../DEPLOY.md`). Port 8787.
2. Create `mobile/.env.local` with the address the phone uses to reach the PC:

   ```
   EXPO_PUBLIC_API_URL=http://192.168.1.20:8787
   ```

   Use your PC's LAN IP. The phone cannot reach `localhost` or `127.0.0.1`. The iOS simulator can use `http://localhost:8787`.
3. Install and start:

   ```
   npm install
   npx expo start
   ```

   Scan the QR code with the Expo Go app, or use a development build (see below).

`app.json` sets `NSAllowsLocalNetworking` so a development build can reach a LAN server over HTTP.
Production traffic should use HTTPS; the app does not disable ATS globally.

## Checks

```
npx tsc --noEmit
npx expo-doctor
npx expo export --platform ios --output-dir out-ios
```

## Subscriptions

`/paywall` uses `expo-iap` (StoreKit 2) and sends each purchase's signed transaction to
`POST /v1/billing/verify`. The backend verifies Apple's certificate chain and records the plan.

- Product IDs default to `com.dishfilm.pro.monthly` and `com.dishfilm.pro.yearly`. Override them with
  `EXPO_PUBLIC_PRO_PRODUCT_IDS` if App Store Connect uses different IDs.
- The purchase passes `appAccountToken`, so the server can check that the purchase belongs to the
  signed-in account.
- Restore purchases is available on the paywall. `Manage subscription` opens the App Store
  subscription screen.
- Subscriptions are sold in the iOS app only. Android shows an explanatory notice.
- `expo-iap` is a native module, so Expo Go cannot test purchases. Use a development build or EAS.

## Accounts and recovery

- The session token is kept in the iOS Keychain through `expo-secure-store`. The first launch creates
  an anonymous account.
- `/settings` creates a one-time recovery code. Entering it on another device signs in to the same
  account and returns a new code. Only a hash is stored on the server.
- `/settings` can delete the account. Deletion removes the account data and image files; the App Store
  subscription keeps running until cancelled in the App Store.
- Privacy policy and terms live in `../legal/`. Point `EXPO_PUBLIC_PRIVACY_URL` and
  `EXPO_PUBLIC_TERMS_URL` at the hosted copies before submitting.

## Notes

- Photos are sent as JPEG, PNG or WebP. The picker asks iOS for a JPEG-compatible copy of library photos, since HEIC is rejected by the backend.
- Nutrition and fridge shelf-life numbers are estimates, not food-safety advice.
- `expo-image-picker`, `expo-secure-store`, `expo-iap` and `expo-splash-screen` are native modules. A production build needs an EAS development build or a release build.
- Build and submit with `eas.json`:
  ```bash
  npx eas-cli@latest build --profile production --platform ios
  npx eas-cli@latest submit --platform ios
  ```
