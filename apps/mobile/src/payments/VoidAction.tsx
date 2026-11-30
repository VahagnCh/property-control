import { Pressable, Text, View } from 'react-native';
import { COPY } from '../copy/userFacing';
import {
  mapVoidResponse,
  PaymentSnapshot,
  showAnular,
  MembershipRole,
} from './voidPayment';

export function VoidAction({
  role,
  status = 'recorded',
  onPress,
}: {
  role: MembershipRole | null;
  status?: PaymentSnapshot['status'];
  onPress?: () => void;
}) {
  if (status === 'voided' || !showAnular(role)) {
    return null;
  }
  return (
    <Pressable
      testID={`anular-${role ?? 'none'}`}
      accessibilityRole="button"
      accessibilityLabel={COPY['pay.void.cta']}
      onPress={onPress}
    >
      <Text>{COPY['pay.void.cta']}</Text>
    </Pressable>
  );
}

export function VoidErrorText({
  status,
  payment,
  code,
}: {
  status: number;
  payment: PaymentSnapshot;
  code?: string;
}) {
  const result = mapVoidResponse(payment, status, code);
  if (!result.message) {
    return null;
  }
  return (
    <View>
      <Text testID={result.refresh ? 'void-needs-refresh' : undefined}>{result.message}</Text>
      {result.cta ? <Text>{result.cta}</Text> : null}
    </View>
  );
}
