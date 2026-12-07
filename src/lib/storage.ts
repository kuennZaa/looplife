import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
import AsyncStorage from "@react-native-async-storage/async-storage";

const ACCESS = "looplife_access";
const REFRESH = "looplife_refresh";
const PERSIST = "looplife_persist";

async function setItem(key: string, value: string, secure: boolean) {
  if (secure && Platform.OS !== "web") {
    await SecureStore.setItemAsync(key, value);
  } else {
    await AsyncStorage.setItem(key, value);
  }
}
async function getItem(key: string, secure: boolean): Promise<string | null> {
  if (secure && Platform.OS !== "web") {
    return SecureStore.getItemAsync(key);
  }
  return AsyncStorage.getItem(key);
}
async function deleteItem(key: string, secure: boolean) {
  if (secure && Platform.OS !== "web") {
    await SecureStore.deleteItemAsync(key);
  } else {
    await AsyncStorage.removeItem(key);
  }
}

export type StoredTokens = { accessToken: string; refreshToken: string };

let memoryTokens: StoredTokens | null = null;
let persistMode: boolean | null = null;

export async function saveTokens(tokens: StoredTokens, persist: boolean) {
  persistMode = persist;
  if (persist) {
    memoryTokens = null;
    await setItem(ACCESS, tokens.accessToken, true);
    await setItem(REFRESH, tokens.refreshToken, true);
    await AsyncStorage.setItem(PERSIST, "1");
  } else {
    memoryTokens = tokens;
    await clearStoredTokens(false);
  }
}

export async function loadTokens(): Promise<StoredTokens | null> {
  if (memoryTokens) return memoryTokens;
  const flag = await AsyncStorage.getItem(PERSIST);
  if (flag !== "1") return null;
  const accessToken = await getItem(ACCESS, true);
  const refreshToken = await getItem(REFRESH, true);
  if (accessToken && refreshToken) return { accessToken, refreshToken };
  // web fallback
  const a = await AsyncStorage.getItem(ACCESS);
  const r = await AsyncStorage.getItem(REFRESH);
  if (a && r) return { accessToken: a, refreshToken: r };
  return null;
}

export async function getPersistMode(): Promise<boolean> {
  if (persistMode !== null) return persistMode;
  const flag = await AsyncStorage.getItem(PERSIST);
  return flag === "1";
}

export async function clearStoredTokens(clearFlag = true) {
  memoryTokens = null;
  if (clearFlag) {
    persistMode = false;
    await AsyncStorage.removeItem(PERSIST);
  }
  await deleteItem(ACCESS, true);
  await deleteItem(REFRESH, true);
  await AsyncStorage.removeItem(ACCESS);
  await AsyncStorage.removeItem(REFRESH);
}
