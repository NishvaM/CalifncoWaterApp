import { Platform, StatusBar } from "react-native";

export const COLORS = {
  forest: "#173F35",
  forestDeep: "#0F2B24",
  forestHover: "#1F4F43",
  sage: "#47745B",
  sageSoft: "#E7F0EA",
  mint: "#7FD1A0",
  cream: "#F4F1E8",
  creamSoft: "#FAF8F3",
  surface: "#FFFFFF",
  surfaceAlt: "#F8FAF8",
  ink: "#1B2A23",
  muted: "#64756D",
  line: "#E2E7E2",
  lineStrong: "#CCD5CD",
  headerMuted: "#C8D8CA",

  amber: "#A36808",
  amberBg: "#FDF2DC",
  blue: "#235899",
  blueBg: "#E5EFFA",
  green: "#226B42",
  greenBg: "#E3F2E8",
  red: "#A33D35",
  redBg: "#FAE7E5",
  redBorder: "#ECC1BD",
  disabled: "#D8DDD8",
  disabledText: "#727D76",
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 26,
};

export const RADIUS = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
};

export const HEADER_TOP =
  Platform.OS === "android" ? (StatusBar.currentHeight || 24) + 12 : 52;

export const SHADOW = Platform.select({
  ios: {
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {},
});

export const SHADOW_LG = Platform.select({
  ios: {
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
  },
  android: {
    elevation: 6,
  },
  default: {},
});

export const formatINR = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

export const getStatusTheme = (status) => {
  switch ((status || "pending").toLowerCase()) {
    case "delivered":
    case "completed":
    case "approved":
    case "paid":
      return { color: COLORS.green, bg: COLORS.greenBg };
    case "confirmed":
    case "in progress":
      return { color: COLORS.blue, bg: COLORS.blueBg };
    case "cancelled":
    case "rejected":
    case "failed":
      return { color: COLORS.red, bg: COLORS.redBg };
    default:
      return { color: COLORS.amber, bg: COLORS.amberBg };
  }
};
