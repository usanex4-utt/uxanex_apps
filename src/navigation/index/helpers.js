import { Platform } from "react-native";
import { DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createMaterialTopTabNavigator } from "@react-navigation/material-top-tabs";
import LoginScreen from "../../screens/auth/LoginScreen";
import RegisterScreen from "../../screens/auth/RegisterScreen";
import ProfileSetupScreen from "../../screens/auth/ProfileSetupScreen";
import ForgotPasswordScreen from "../../screens/auth/ForgotPasswordScreen";

// =====================================================
// 🔧 GLOBAL FLAGS
// =====================================================
export const USE_NATIVE_DRIVER = Platform.OS !== "web";

export const SPLASH_DURATION = 0;

// No artificial splash delay
// =====================================================
// NAVIGATORS
// =====================================================
export const MainStack = createNativeStackNavigator();

export const AuthStackNavigator = createNativeStackNavigator();

export const Tab = createMaterialTopTabNavigator();

// =====================================================
// THEME
// =====================================================
export const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: "#05070b",
    card: "#070a0f",
    border: "#121923",
    primary: "#247cff",
  },
};

// =====================================================
// LINKING
// =====================================================
export const linking = {
  prefixes: ["https://uxanexapps.vercel.app"],
  config: {
    screens: {
      Tabs: {
        screens: {
          Home: "home",
        },
      },
      Chat: "chat/:user_id",
      Nexa: "ai_spirit",
    },
  },
};

// =====================================================
// TAB ICONS
// =====================================================
export const ICONS = {
  Home: ["home", "home-outline"],
  Reels: ["play-circle", "play-circle-outline"],
  Search: ["search", "search-outline"],
  Posts: ["grid", "grid-outline"],
  Profile: ["person", "person-outline"],
};

// =====================================================
// AUTH NAVIGATION
// =====================================================
export function AuthNavigation() {
  return (
    <AuthStackNavigator.Navigator
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#05070b" },
        animation: "slide_from_right",
      }}
    >
      <AuthStackNavigator.Screen name="Login" component={LoginScreen} />
      <AuthStackNavigator.Screen name="Register" component={RegisterScreen} />
      <AuthStackNavigator.Screen name="ProfileSetup" component={ProfileSetupScreen} />
      <AuthStackNavigator.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
    </AuthStackNavigator.Navigator>
  );
}
