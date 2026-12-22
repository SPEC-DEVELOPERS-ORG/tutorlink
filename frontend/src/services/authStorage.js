import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_TOKEN_KEY = 'tutorlink_access_token';
let memoryToken = null;
let sessionGeneration = 0;

export const authStorage = {
  getSessionGeneration() {
    return sessionGeneration;
  },
  isSessionGeneration(generation) {
    return sessionGeneration === generation;
  },
  async getAccessToken() {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' && window.sessionStorage
          ? window.sessionStorage.getItem(ACCESS_TOKEN_KEY)
          : memoryToken;
      } catch {
        return memoryToken;
      }
    }
    try {
      return await SecureStore.getItemAsync(ACCESS_TOKEN_KEY);
    } catch {
      return memoryToken;
    }
  },

  async setAccessToken(token) {
    memoryToken = token;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.setItem(ACCESS_TOKEN_KEY, token);
        }
      } catch {
        // Fallback already in memory
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(ACCESS_TOKEN_KEY, token);
    } catch {
      // Fallback already in memory
    }
  },

  async clearAccessToken() {
    sessionGeneration += 1;
    memoryToken = null;
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined' && window.sessionStorage) {
          window.sessionStorage.removeItem(ACCESS_TOKEN_KEY);
        }
        return true;
      } catch {
        return false;
      }
    }
    try {
      await SecureStore.deleteItemAsync(ACCESS_TOKEN_KEY);
      return true;
    } catch {
      return false;
    }
  },
};
