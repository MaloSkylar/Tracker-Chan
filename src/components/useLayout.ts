import { useWindowDimensions } from 'react-native';

/** Desktop layout kicks in at 1024px wide. Phones and narrow browser windows get the app layout. */
export const DESKTOP_MIN_WIDTH = 1024;

export function useLayout() {
  const { width } = useWindowDimensions();
  return { isDesktop: width >= DESKTOP_MIN_WIDTH, width };
}
