import { useEffect, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppShell } from './src/navigation/AppShell';
import { liveAppClient } from './src/navigation/liveClient';
import type { MembershipRole } from './src/payments/voidPayment';
import { loadMembershipRole } from './src/session/membershipRole';
import { useHasSession } from './src/session/useHasSession';

export default function App() {
  const signedIn = useHasSession();
  const [role, setRole] = useState<MembershipRole | null>(null);

  useEffect(() => {
    if (!signedIn) {
      setRole(null);
      return undefined;
    }
    const client = liveAppClient();
    if (!client) {
      return undefined;
    }
    let alive = true;
    void loadMembershipRole(client).then((next) => {
      if (alive) {
        setRole(next);
      }
    });
    return () => {
      alive = false;
    };
  }, [signedIn]);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AppShell role={role} />
    </SafeAreaProvider>
  );
}
