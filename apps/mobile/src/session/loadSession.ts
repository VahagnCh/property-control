import { Platform } from 'react-native';
import { TokenStoreUnavailableError, secureTokenStore, type TokenStore } from '../auth/tokenStore';
import {
  isCurrentSessionCheck,
  markSessionHydrated,
  noteEmptyStore,
  setSessionSignedIn,
  setSessionUnavailable,
  beginSessionCheck,
} from './readSession';

/**
 * Reads the secure store once into the in-memory flag.
 * A read error never signs the user out and never means "show sign-in".
 * Web does not read the store: real sign-in is off there.
 * A late result is ignored once this generation is no longer current.
 */
export async function hydrateSession(
  store: TokenStore = secureTokenStore,
  os: string = Platform.OS,
  generation: number = beginSessionCheck(),
): Promise<void> {
  if (os === 'web') {
    if (isCurrentSessionCheck(generation)) {
      markSessionHydrated();
    }
    return;
  }
  try {
    const tokens = await store.read();
    if (!isCurrentSessionCheck(generation)) {
      return;
    }
    if (tokens) {
      setSessionSignedIn();
      return;
    }
    noteEmptyStore();
  } catch (error) {
    if (!isCurrentSessionCheck(generation)) {
      return;
    }
    if (error instanceof TokenStoreUnavailableError || error instanceof Error) {
      setSessionUnavailable();
    }
  } finally {
    if (isCurrentSessionCheck(generation)) {
      markSessionHydrated();
    }
  }
}
