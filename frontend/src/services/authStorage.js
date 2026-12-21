import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'tutorlink_access_token';
const REFRESH_TOKEN_KEY = 'tutorlink_refresh_token';
const USER_KEY = 'tutorlink_user';
const MUST_CHANGE_KEY = 'tutorlink_must_change_password';
let memoryAccessToken = null;
let memoryRefreshToken = null;
let memoryUser = null;
let memoryMustChangePassword = false;
let accessTokenInitialized = false;
let refreshTokenInitialized = false;
let userInitialized = false;
let mustChangeInitialized = false;

function writeSessionStorage(key, value) {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.sessionStorage
  ) {
    window.sessionStorage.setItem(key, value);
  }
}

function readSessionStorage(key) {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.sessionStorage
  ) {
    return window.sessionStorage.getItem(key);
  }
  return null;
}

function removeSessionStorage(key) {
  if (
    Platform.OS === 'web' &&
    typeof window !== 'undefined' &&
    window.sessionStorage
  ) {
    window.sessionStorage.removeItem(key);
  }
}

export const authStorage = {
  async getAccessToken() {
    if (accessTokenInitialized) return memoryAccessToken;
    if (Platform.OS === 'web') {
      try {
        memoryAccessToken = readSessionStorage(ACCESS_TOKEN_KEY);
      } catch {
        memoryAccessToken = null;
      }
    } else {
      try {
        memoryAccessToken = await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
      } catch {
        memoryAccessToken = null;
      }
    }
    accessTokenInitialized = true;
    return memoryAccessToken;
  },

  async getRefreshToken() {
    if (refreshTokenInitialized) return memoryRefreshToken;
    if (Platform.OS === 'web') {
      try {
        memoryRefreshToken = readSessionStorage(REFRESH_TOKEN_KEY);
      } catch {
        memoryRefreshToken = null;
      }
    } else {
      try {
        memoryRefreshToken = await SecureStore.getItemAsync(REFRESH_TOKEN_KEY);
      } catch {
        memoryRefreshToken = null;
      }
    }
    refreshTokenInitialized = true;
    return memoryRefreshToken;
  },

  async setAccessToken(token) {
    memoryAccessToken = token;
    accessTokenInitialized = true;
    if (Platform.OS === 'web') {
      try {
        if (token) writeSessionStorage(ACCESS_TOKEN_KEY, token);
        else removeSessionStorage(ACCESS_TOKEN_KEY);
      } catch {
        return false;
      }
      return true;
    }
    try {
      if (token) await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
      else await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
      return true;
    } catch {
      return false;
    }
  },

  async setRefreshToken(token) {
    memoryRefreshToken = token;
    refreshTokenInitialized = true;
    if (Platform.OS === 'web') {
      try {
        if (token) writeSessionStorage(REFRESH_TOKEN_KEY, token);
        else removeSessionStorage(REFRESH_TOKEN_KEY);
        return true;
      } catch {
        return false;
      }
    }
    try {
      if (token) await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
      else await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      return true;
    } catch {
      return false;
    }
  },

  async getStoredUser() {
    if (userInitialized) return memoryUser;
    const raw = Platform.OS === 'web' ? readSessionStorage(USER_KEY) : null;
    if (raw) {
      try {
        memoryUser = JSON.parse(raw);
      } catch {
        memoryUser = null;
      }
    } else if (Platform.OS !== 'web') {
      try {
        const stored = await SecureStore.getItemAsync(USER_KEY);
        memoryUser = stored ? JSON.parse(stored) : null;
      } catch {
        memoryUser = null;
      }
    }
    userInitialized = true;
    return memoryUser;
  },

  async setStoredUser(user) {
    memoryUser = user;
    userInitialized = true;
    if (Platform.OS === 'web') {
      try {
        if (user) writeSessionStorage(USER_KEY, JSON.stringify(user));
        else removeSessionStorage(USER_KEY);
      } catch {
        return false;
      }
      return true;
    }
    try {
      if (user) await SecureStore.setItemAsync(USER_KEY, JSON.stringify(user));
      else await SecureStore.deleteItemAsync(USER_KEY);
      return true;
    } catch {
      return false;
    }
  },

  async getMustChangePassword() {
    if (mustChangeInitialized) return memoryMustChangePassword;
    const raw = Platform.OS === 'web'
      ? readSessionStorage(MUST_CHANGE_KEY)
      : await SecureStore.getItemAsync(MUST_CHANGE_KEY).catch(() => null);
    memoryMustChangePassword = raw === 'true';
    mustChangeInitialized = true;
    return memoryMustChangePassword;
  },

  async setMustChangePassword(value) {
    memoryMustChangePassword = Boolean(value);
    mustChangeInitialized = true;
    const raw = memoryMustChangePassword ? 'true' : 'false';
    if (Platform.OS === 'web') {
      try {
        writeSessionStorage(MUST_CHANGE_KEY, raw);
        return true;
      } catch {
        return false;
      }
    }
    try {
      await SecureStore.setItemAsync(MUST_CHANGE_KEY, raw);
      return true;
    } catch {
      return false;
    }
  },

  async clearAccessToken() {
    return this.clearSession();
  },

  async clearSession() {
    memoryAccessToken = null;
    memoryRefreshToken = null;
    memoryUser = null;
    memoryMustChangePassword = false;
    accessTokenInitialized = true;
    refreshTokenInitialized = true;
    userInitialized = true;
    mustChangeInitialized = true;

    const results = await Promise.all([
      this.setAccessToken(null),
      this.setRefreshToken(null),
      this.setStoredUser(null),
      this.setMustChangePassword(false),
    ]);
    return results.every(Boolean);
  },
};
