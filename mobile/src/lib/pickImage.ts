import * as ImagePicker from 'expo-image-picker';

export type PickedImage = { uri: string; mime: string };

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];

/**
 * Returns the asset's MIME type if the backend accepts it. Anything else (for example HEIC from the
 * camera) is rejected here rather than relabelled, because the backend checks the bytes against the
 * declared type and would refuse the upload anyway.
 */
function checkedMime(mimeType: string | null | undefined): string {
  const mime = (mimeType ?? '').toLowerCase();
  if (ALLOWED.includes(mime)) return mime;
  throw new Error('That photo format is not supported. Take the photo as JPEG, or choose a JPEG, PNG or WebP image.');
}

/** Lets the user choose a photo from the library. Returns null if they cancel or deny permission. */
export async function pickFromLibrary(): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Photo access is off. Allow it in Settings to choose a photo.');

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: false,
    quality: 0.9,
    // iPhones store photos as HEIC by default; the backend accepts only JPEG/PNG/WebP.
    // "compatible" asks iOS to hand back a JPEG.
    preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mime: checkedMime(asset.mimeType) };
}

/** Takes a new photo with the camera. Returns null if the user cancels. */
export async function pickFromCamera(): Promise<PickedImage | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('Camera access is off. Allow it in Settings to take a photo.');

  const result = await ImagePicker.launchCameraAsync({ allowsEditing: false, quality: 0.9 });
  if (result.canceled || result.assets.length === 0) return null;
  const asset = result.assets[0];
  return { uri: asset.uri, mime: checkedMime(asset.mimeType) };
}
