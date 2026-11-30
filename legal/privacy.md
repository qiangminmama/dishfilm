# DishFilm Privacy Policy

Last updated: 1 December 2026

DishFilm turns food photos into short recipe videos. This policy explains what the app stores, why,
and how you can delete it. The same policy applies to the iOS and Android apps and to the DishFilm
API.

## What we collect

- **Account data.** On first launch the app creates an anonymous account and stores a random session
  token in the device keychain. We do not ask for a name, email address or phone number. If you create
  a recovery code, we store only a hash of it.
- **Photos you choose.** A dish or fridge photo is uploaded only when you start an analysis, preview
  or fridge scan. The image is stored on our server so the job can be processed and so you can see
  the result later.
- **Generated content.** Recognised ingredients, recipe steps, storyboards, reference images, video
  previews and fridge items are stored with your account.
- **Usage counters.** We count previews, photo analyses and fridge scans per calendar month to apply
  the free and Pro limits.
- **Purchase status.** If you subscribe, we store the App Store transaction ID, product ID, purchase
  environment and expiry date. We never receive your card number or Apple ID password.

## How we use it

We use this data to provide the features you request, enforce monthly limits, verify subscriptions,
keep the service secure and fix errors. We do not sell personal data and we do not use your photos
for advertising.

## Service providers

- **Apple** processes in-app purchases and sends us signed transaction data. Apple's privacy policy
  applies to the App Store.
- **Volcano Ark (ByteDance)** may process a photo, recipe or prompt when the deployment has AI
  providers enabled. The operator of your DishFilm server configures this. With the default demo
  providers, no photo leaves the server.
- **Hosting provider.** The operator of the DishFilm server stores the database and image files.

## Retention and deletion

Account data is kept until you delete your account. In the app, open **Account → Delete account**.
Deletion removes the account, sessions, photos, generated content, fridge items, usage counters and
subscription records from the live database and removes stored image files. Server backups may keep
copies for a limited period before they are overwritten.

You can also request deletion through the support link below. Deleting the app does not delete the
account; use the in-app deletion flow.

## Security

Session tokens are random 256-bit values and only their SHA-256 hash is stored on the server.
Recovery codes are single-use and stored only as hashes. Traffic to the production API should use
HTTPS.

## Children

DishFilm is not directed at children under 13. Do not create an account if you are under 13.

## Changes

We may update this policy when the app changes. The date at the top shows the current version.

## Contact

Questions or deletion requests: <https://github.com/qiangminmama/dishfilm/issues>
