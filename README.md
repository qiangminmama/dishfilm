# DishFilm — interactive mobile concept

English-first cooking app prototype based on the approved ivory, orange and editorial food-photography direction.

## Run

Requires Node.js 18+. No npm dependencies.

```sh
npm start
```

Open http://127.0.0.1:4173. On a desktop the app appears inside a phone presentation; at 480px and below it fills the viewport.

## Implemented

- Home and sample recipe entry; camera/file selection with validation and local resizing.
- Editable sample dish and ingredients, servings (1–12), US/metric sample quantities.
- Kitchen/host choices, voice preference and a cancellable demo preparation flow.
- Animated storyboard player, recipe view and text download.
- Local saved-preview library, reopen/remove and clear confirmation.
- Profile and explicit subscription/data boundaries.
- Keyboard controls, labels, reduced motion, responsive layout.

## Boundaries

This is a browser UI prototype, not an iOS/Android build. No Seedance, vision model, backend, authentication, payments, actual generated video or voiceover is connected. The sample recipe is illustrative and is not inferred from uploads. Selection affects preview metadata; it does not synthesize new imagery. Modern/warm kitchen cards share one reference photo with different display treatments. Host photographs are illustrative and are not production character assets.

Uploaded photos remain in browser memory unless saved to the library, which uses localStorage. There are no analytics. Google Fonts is optional and has local font fallbacks. The local server only serves the UI asset extensions, binds to loopback and is intended for local review, not production hosting.

## Assets

Bundled photographs downloaded from images.unsplash.com for this design prototype:

- Chicken: photo-1532550907401-a500c9a57435
- Kitchen: photo-1556912172-45b7abe8b7e1
- Pasta: photo-1473093226795-af9932fe5856
- Salmon: photo-1467003909585-2f8a72700288
- Chef: photo-1577219491135-ce391730fb2c

Production use should include an asset/license review and approved character/reference assets.

## Next integration

Move the approved screens into the chosen native client stack, implement recipe/version APIs and an asynchronous Seedance job backend, then add server-verified subscription entitlements. Keep API keys and all billing decisions server-side.
