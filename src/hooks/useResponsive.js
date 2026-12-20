import { useWindowDimensions } from "react-native";

export const REEL_MAX_WIDTH = 520;

export default function useResponsive() {
  const { width, height } = useWindowDimensions();

  const colW = Math.min(width, REEL_MAX_WIDTH);
  const isSmall = colW < 360;
  const isLarge = colW >= 480;
  const isTablet = width >= 768;

  const scale = Math.max(0.85, Math.min(1.15, colW / 390));
  const sc = (n) => Math.round(n * scale);

  return { width, height, colW, isSmall, isLarge, isTablet, scale, sc };
}