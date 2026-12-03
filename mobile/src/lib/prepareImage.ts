import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** Photos from modern iPhones are 3-5k px / several MB. 1600 px is plenty for the vision model. */
const MAX_EDGE = 1600;

export type PreparedImage = { uri: string; mime: string };

/**
 * Downscales before upload so recognition/fridge calls stay well under the server timeout
 * and use fewer vision tokens. Falls back to the original file if manipulation fails.
 */
export async function prepareForUpload(uri: string, fallbackMime: string): Promise<PreparedImage> {
  try {
    const context = ImageManipulator.manipulate(uri, { maxWidth: MAX_EDGE, maxHeight: MAX_EDGE });
    const rendered = await context.renderAsync();
    const result = await rendered.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
    return { uri: result.uri, mime: 'image/jpeg' };
  } catch {
    return { uri, mime: fallbackMime };
  }
}
