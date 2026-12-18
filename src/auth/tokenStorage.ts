import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * expo-secure-store has no web implementation, so the web build keeps tokens in
 * AsyncStorage (localStorage). Phones keep using the Keychain / Keystore.
 */
const useSecure = Platform.OS !== 'web';

export function getItem(key: string): Promise<string | null> {
  return useSecure ? SecureStore.getItemAsync(key) : AsyncStorage.getItem(key);
}

export function setItem(key: string, value: string): Promise<void> {
  return useSecure ? SecureStore.setItemAsync(key, value) : AsyncStorage.setItem(key, value);
}

export function deleteItem(key: string): Promise<void> {
  return useSecure ? SecureStore.deleteItemAsync(key) : AsyncStorage.removeItem(key);
}
