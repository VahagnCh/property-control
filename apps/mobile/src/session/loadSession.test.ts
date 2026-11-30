import { TokenStoreUnavailableError, type TokenStore } from '../auth/tokenStore';
import { hydrateSession } from './loadSession';
import {
  abandonSessionCheck,
  readSession,
  readSessionSnapshot,
  resetSessionState,
  sessionCheckGeneration,
  setSessionSignedIn,
} from './readSession';

function store(read: TokenStore['read'], clear = jest.fn(async () => undefined)): TokenStore {
  return {
    read,
    async save() {
      return undefined;
    },
    clear,
  };
}

describe('hydrateSession', () => {
  beforeEach(() => {
    resetSessionState();
  });

  it('does not sign the user out when SecureStore cannot be read', async () => {
    setSessionSignedIn();
    const clear = jest.fn(async () => undefined);
    await hydrateSession(
      store(async () => {
        throw new TokenStoreUnavailableError();
      }, clear),
      'ios',
    );
    expect(readSession()).toBe(true);
    expect(readSessionSnapshot()).toEqual({
      signedIn: true,
      expired: false,
      unavailable: true,
      hydrated: true,
      hydrateTimedOut: false,
    });
    expect(clear).not.toHaveBeenCalled();
  });

  it('treats an empty store as signed out and does not mark it unavailable', async () => {
    await hydrateSession(store(async () => null), 'ios');
    expect(readSessionSnapshot()).toEqual({
      signedIn: false,
      expired: false,
      unavailable: false,
      hydrated: true,
      hydrateTimedOut: false,
    });
  });

  it('keeps a signed-in session when a timed-out read later returns empty', async () => {
    let release: (value: null) => void = () => undefined;
    const pending = hydrateSession(
      store(
        () =>
          new Promise<null>((resolve) => {
            release = resolve;
          }),
      ),
      'ios',
    );
    abandonSessionCheck(sessionCheckGeneration());
    setSessionSignedIn();
    release(null);
    await pending;
    expect(readSessionSnapshot()).toEqual({
      signedIn: true,
      expired: false,
      unavailable: false,
      hydrated: true,
      hydrateTimedOut: false,
    });
  });

  it('lets the newer check win when an older read finishes last', async () => {
    let releaseOlder: (value: { accessToken: string; refreshToken: string } | null) => void = () => undefined;
    let releaseNewer: (value: { accessToken: string; refreshToken: string } | null) => void = () => undefined;
    const older = hydrateSession(
      store(
        () =>
          new Promise((resolve) => {
            releaseOlder = resolve;
          }),
      ),
      'ios',
    );
    const newer = hydrateSession(
      store(
        () =>
          new Promise((resolve) => {
            releaseNewer = resolve;
          }),
      ),
      'ios',
    );
    releaseNewer(null);
    releaseOlder({ accessToken: 'access', refreshToken: 'refresh' });
    await Promise.all([older, newer]);
    expect(readSession()).toBe(false);

    resetSessionState();
    let releaseOldEmpty: (value: null) => void = () => undefined;
    let releaseNewTokens: (value: { accessToken: string; refreshToken: string }) => void = () => undefined;
    const first = hydrateSession(
      store(
        () =>
          new Promise<null>((resolve) => {
            releaseOldEmpty = resolve;
          }),
      ),
      'ios',
    );
    const second = hydrateSession(
      store(
        () =>
          new Promise((resolve) => {
            releaseNewTokens = resolve;
          }),
      ),
      'ios',
    );
    releaseNewTokens({ accessToken: 'access', refreshToken: 'refresh' });
    await second;
    releaseOldEmpty(null);
    await first;
    expect(readSession()).toBe(true);
    expect(readSessionSnapshot().unavailable).toBe(false);
  });

  it('does not read the store on web', async () => {
    const read = jest.fn(async () => ({ accessToken: 'a', refreshToken: 'b' }));
    await hydrateSession(store(read), 'web');
    expect(read).not.toHaveBeenCalled();
    expect(readSession()).toBe(false);
  });
});
