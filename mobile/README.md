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

Plain HTTP to a LAN address needs an ATS exception for iOS release builds. This is not set yet; add it before shipping.

## Checks

```
npx tsc --noEmit
npx expo-doctor
npx expo export --platform ios --output-dir out-ios
```

## Notes

- The session token is kept in the iOS Keychain through `expo-secure-store`. The first launch creates an anonymous account.
- Photos are sent as JPEG, PNG or WebP. The picker asks iOS for a JPEG-compatible copy of library photos, since HEIC is rejected by the backend.
- Nutrition and fridge shelf-life numbers are estimates, not food-safety advice.
- `expo-image-picker` and `expo-secure-store` are native modules. Expo Go includes them, but a production build needs an EAS development build: `npx eas-cli@latest build --profile development --platform ios`.
- Not done yet: subscriptions (the backend returns 501 for receipt verification), iOS icon and splash assets, EAS build profile and store submission.
