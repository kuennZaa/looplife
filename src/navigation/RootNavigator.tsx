import React from "react";
import { NavigationContainer, DefaultTheme, DarkTheme, getPathFromState as defaultGetPathFromState, getStateFromPath as defaultGetStateFromPath } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ActivityIndicator, View, Text, Platform } from "react-native";
import { useTranslation } from "react-i18next";
import * as Linking from "expo-linking";
import { useTheme } from "../theme/ThemeContext";
import { useAuth } from "../state/AuthContext";
import { LoginScreen } from "../screens/LoginScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { ForgotPasswordScreen } from "../screens/ForgotPasswordScreen";
import { RecoveryKeyScreen } from "../screens/RecoveryKeyScreen";
import { MoneyScreen } from "../screens/MoneyScreen";
import { WorkoutScreen } from "../screens/WorkoutScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { AddTransactionScreen } from "../screens/AddTransactionScreen";
import { CategoriesScreen } from "../screens/CategoriesScreen";
import { ProgramEditorScreen } from "../screens/ProgramEditorScreen";
import { ChangePasswordScreen } from "../screens/ChangePasswordScreen";
import { DeleteAccountScreen } from "../screens/DeleteAccountScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function TabIcon({ label, focused, color }: { label: string; focused: boolean; color: string }) {
  const glyph = label === "money" ? "฿" : label === "workout" ? "◷" : "⚙";
  return (
    <View style={{ alignItems: "center", justifyContent: "center", minWidth: 48 }}>
      <Text style={{ fontSize: 20, color, fontWeight: focused ? "700" : "400" }}>{glyph}</Text>
    </View>
  );
}

function MainTabs() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: colors.surface },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: colors.tabBar, borderTopColor: colors.border, height: Platform.OS === "web" ? 64 : 84, paddingBottom: Platform.OS === "web" ? 10 : 24, paddingTop: 8 },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
        tabBarIcon: ({ focused, color }) => <TabIcon label={route.name.toLowerCase()} focused={focused} color={color} />,
      })}
    >
      <Tab.Screen name="Money" component={MoneyScreen} options={{ title: t("nav.money"), tabBarLabel: t("nav.money") }} />
      <Tab.Screen name="Workout" component={WorkoutScreen} options={{ title: t("nav.workout"), tabBarLabel: t("nav.workout") }} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: t("nav.settings"), tabBarLabel: t("nav.settings") }} />
    </Tab.Navigator>
  );
}

function AuthStack() {
  const { colors } = useTheme();
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Register" component={RegisterScreen} options={{ title: "" }} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} options={{ title: "" }} />
      <Stack.Screen name="RecoveryKey" component={RecoveryKeyScreen} options={{ title: "", headerBackVisible: false, gestureEnabled: false }} />
    </Stack.Navigator>
  );
}

function AppStack() {
  const { colors } = useTheme();
  const { t } = useTranslation();
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.surface }, headerTintColor: colors.text, headerShadowVisible: false, contentStyle: { backgroundColor: colors.bg } }}>
      <Stack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="AddTransaction" component={AddTransactionScreen} options={{ title: t("money.addEntry") }} />
      <Stack.Screen name="Categories" component={CategoriesScreen} options={{ title: t("money.categories") }} />
      <Stack.Screen name="ProgramEditor" component={ProgramEditorScreen} options={{ title: t("workout.createProgram") }} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} options={{ title: t("settings.changePassword") }} />
      <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} options={{ title: t("settings.deleteAccount") }} />
    </Stack.Navigator>
  );
}

const BASE_PATH = "/looplife/app";
const linking: any = {
  prefixes: [Linking.createURL("/"), "https://kuennzaa.github.io/looplife/app", "http://localhost:4173/looplife/app"],
  config: {
    screens: {
      Login: "login",
      Register: "register",
      ForgotPassword: "forgot-password",
      RecoveryKey: "recovery-key",
      MainTabs: {
        path: "",
        screens: {
          Money: "money",
          Workout: "workout",
          Settings: "settings",
        },
      },
      AddTransaction: "add-transaction",
      Categories: "categories",
      ProgramEditor: "program-editor",
      ChangePassword: "change-password",
      DeleteAccount: "delete-account",
    },
  },
  getStateFromPath(path: string, options: any) {
    let p = path;
    if (p.startsWith(BASE_PATH)) p = p.slice(BASE_PATH.length) || "/";
    if (p === "") p = "/";
    if (!p.startsWith("/")) p = "/" + p;
    return defaultGetStateFromPath(p, options);
  },
  getPathFromState(state: any, options: any) {
    const path = defaultGetPathFromState(state, options) ?? "/";
    const normalized = path.startsWith("/") ? path : "/" + path;
    return BASE_PATH + (normalized === "/" ? "" : normalized);
  },
};

export function RootNavigator() {
  const { user, loading, pendingRegistration } = useAuth();
  const { colors, name, ready } = useTheme();

  const navTheme = name === "dark" ? {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
  } : {
    ...DefaultTheme,
    colors: { ...DefaultTheme.colors, background: colors.bg, card: colors.surface, text: colors.text, border: colors.border, primary: colors.accent },
  };

  if (loading || !ready) {
    return <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" }}><ActivityIndicator color={colors.accent} /></View>;
  }

  return (
    <NavigationContainer theme={navTheme} linking={linking}>
      {user && !pendingRegistration ? <AppStack /> : <AuthStack />}
    </NavigationContainer>
  );
}
