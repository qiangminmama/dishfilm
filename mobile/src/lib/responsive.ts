import { useWindowDimensions } from 'react-native';

/**
 * Shared device buckets. The UI is designed phone-first, but the same screens
 * run on iPad, iPhone SE and landscape windows. Keep the thresholds here so a
 * single layout decision behaves the same on every screen.
 */
export function useResponsive() {
  const { width, height } = useWindowDimensions();
  const isLandscape = width > height;
  const isTablet = width >= 700;
  const isCompact = width < 380;
  const short = height < 700;

  return {
    width,
    height,
    isLandscape,
    isTablet,
    isCompact,
    short,
    /** Content column used by cards and forms. */
    contentWidth: Math.min(width - 48, 760),
    /** Larger tap targets on iPad, tighter on small phones. */
    gutter: isTablet ? 32 : isCompact ? 16 : 24,
  } as const;
}
