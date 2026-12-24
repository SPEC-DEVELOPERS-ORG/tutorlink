import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const REFRESH_TOKEN_KEY = 'tutorlink_refresh_token';
const PENDING_LOGOUT_KEY = 'tutorlink_pending_logout';
let memoryAccessToken = null;
let accessTokenInitialized = false;
let memoryRefreshToken = null;
let refreshTokenInitialized = false;
let memoryPendingLogoutToken = null;
let pendingLogoutInitialized = false;
let sessionGeneration = 0;

export const authStorage = {
  getSessionGeneration() { return sessionGeneration; },
  isSessionGeneration(generation) { return sessionGeneration === generation; },
  async getAccessToken() {
    if (accessTokenInitialized) return memoryAccessToken;
    accessTokenInitialized = true;
    if (Platform.OS === 'web') {
      try { globalThis.sessionStorage?.removeItem('tutorlink_access_token'); } catch { /* memory only */ }
    } else {
      try { await SecureStore.deleteItemAsync('tutorlink_access_token'); } catch { /* memory only */ }
    }
    return memoryAccessToken;
  },
  async setAccessToken(token) {
    memoryAccessToken = token || null;
    accessTokenInitialized = true;
  },
  async getRefreshToken() {
    if (refreshTokenInitialized) return memoryRefreshToken;
    if (Platform.OS === 'web') {
      try { globalThis.sessionStorage?.removeItem(REFRESH_TOKEN_KEY); } catch { /* memory only */ }
      refreshTokenInitialized = true;
      return memoryRefreshToken;
    }
    try { return await SecureStore.getItemAsync(REFRESH_TOKEN_KEY); } catch { return memoryRefreshToken; }
  },
  async getPendingLogoutToken() {
    if (pendingLogoutInitialized) return memoryPendingLogoutToken;
    if (Platform.OS === 'web') {
      pendingLogoutInitialized = true;
      return memoryPendingLogoutToken;
    }
    try {
      memoryPendingLogoutToken = await SecureStore.getItemAsync(PENDING_LOGOUT_KEY);
      pendingLogoutInitialized = true;
      return memoryPendingLogoutToken;
    } catch { return memoryPendingLogoutToken; }
  },
  async setPendingLogoutToken(token) {
    memoryPendingLogoutToken = token || null;
    pendingLogoutInitialized = true;
    if (Platform.OS === 'web') return true;
    try {
      if (token) await SecureStore.setItemAsync(PENDING_LOGOUT_KEY, token);
      else await SecureStore.deleteItemAsync(PENDING_LOGOUT_KEY);
      return true;
    } catch { return false; }
  },
  async setRefreshToken(token) {
    memoryRefreshToken = token || null;
    refreshTokenInitialized = true;
    if (Platform.OS === 'web') {
      try { globalThis.sessionStorage?.removeItem(REFRESH_TOKEN_KEY); } catch { /* memory only */ }
    } else {
      try {
        if (token) await SecureStore.setItemAsync(REFRESH_TOKEN_KEY, token);
        else await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY);
      } catch { return false; }
    }
    return true;
  },
  async clearAccessToken() {
    sessionGeneration += 1;
    memoryAccessToken = null;
    accessTokenInitialized = true;
    let cleared = true;
    if (Platform.OS !== 'web') {
      try { await SecureStore.deleteItemAsync('tutorlink_access_token'); } catch { cleared = false; }
    }
    return cleared;
  },
  async clearRefreshToken() {
    memoryRefreshToken = null;
    refreshTokenInitialized = true;
    if (Platform.OS === 'web') {
      try { globalThis.sessionStorage?.removeItem(REFRESH_TOKEN_KEY); } catch { /* memory only */ }
      return true;
    }
    try { await SecureStore.deleteItemAsync(REFRESH_TOKEN_KEY); return true; } catch { return false; }
  },
  async clearSession() {
    const accessCleared = await this.clearAccessToken();
    const refreshCleared = await this.clearRefreshToken();
    return accessCleared && refreshCleared;
  },
};
