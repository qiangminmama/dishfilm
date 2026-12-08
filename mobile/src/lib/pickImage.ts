import * as ImagePicker from 'expo-image-picker';

export type PickedImage = { uri: string; mime: string };

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const HEIC = ['image/heic', 'image/heif'];

/**
 * Guards against launching two pickers at once. iOS ignores (or hangs) a second
 * presentation while one is still on screen, which made the camera look broken
 * after it had been used once.
 */
let launchInFlight = false;

function extensionOf(uri: string): string {
  const clean = uri.split('?')[0].split('#')[0];
  const dot = clean.lastIndexOf('.');
  return dot === -1 ? '' : clean.slice(dot + 1).toLowerCase();
}

/**
 * The backend sniffs the bytes against the declared Content-Type, so the MIME
 * type has to match the file. The picker sometimes leaves `mimeType` empty, so
 * fall back to the file extension before giving up.
 */
function mimeFor(asset: ImagePicker.ImagePickerAsset): string {
  const declared = (asset.mimeType ?? '').toLowerCase();
  if (ALLOWED.includes(declared)) return declared;

  const ext = extensionOf(asset.uri);
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'png') return 'image/png';
  if (ext === 'webp') return 'image/webp';

  if (HEIC.includes(declared) || ext === 'heic' || ext === 'heif') {
    throw new Error(
      'This photo is stored as HEIC, which DishFilm cannot upload. In Settings > Camera > Formats choose "Most Compatible", then take the photo again.',
    );
  }

  // iOS camera output is JPEG even when the picker does not report a MIME type.
  return 'image/jpeg';
}

function toPicked(result: ImagePicker.ImagePickerResult): PickedImage | null {
  if (result.canceled || !result.assets || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mime: mimeFor(asset) };
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** iOS reports these when the previous picker is still being dismissed. */
function isPresentationRace(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /view controller|present|already|dismiss|in progress/i.test(message);
}

async function launch(
  run: () => Promise<ImagePicker.ImagePickerResult>,
  label: 'camera' | 'photo library',
): Promise<PickedImage | null> {
  if (launchInFlight) return null;
  launchInFlight = true;
  try {
    try {
      return toPicked(await run());
    } catch (e) {
      // Give the previous presentation one more try after it finishes animating.
      if (!isPresentationRace(e)) throw e;
      await delay(700);
      try {
        return toPicked(await run());
      } catch {
        throw new Error(`The ${label} could not open. Close any other picker and try again.`);
      }
    }
  } finally {
    launchInFlight = false;
  }
}

/**
 * Lets the user choose a photo from the library. Returns null if they cancel.
 *
 * No permission prompt is needed: iOS shows the photo library through PHPicker,
 * which runs out of process and only exposes the photos the user picks.
 */
export function pickFromLibrary(): Promise<PickedImage | null> {
  return launch(
    () =>
      ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
        // iPhones store photos as HEIC by default; the backend accepts only JPEG/PNG/WebP.
        // "Compatible" asks iOS to hand back a JPEG.
        preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
      }),
    'photo library',
  );
}

/** Takes a new photo with the camera. Returns null if the user cancels. */
export async function pickFromCamera(): Promise<PickedImage | null> {
  const current = await ImagePicker.getCameraPermissionsAsync();
  let granted = current.granted;
  let canAskAgain = current.canAskAgain;

  if (!granted && canAskAgain) {
    const asked = await ImagePicker.requestCameraPermissionsAsync();
    granted = asked.granted;
    canAskAgain = asked.canAskAgain;
    // Let the permission alert finish dismissing before presenting the camera.
    if (granted) await delay(400);
  }

  if (!granted) {
    throw new Error(
      canAskAgain
        ? 'Camera access is needed to take a photo. Allow it when iOS asks, then try again.'
        : 'Camera access is off for DishFilm. Open Settings > DishFilm and turn on Camera, then try again.',
    );
  }

  return launch(
    () =>
      ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.9,
      }),
    'camera',
  );
}
