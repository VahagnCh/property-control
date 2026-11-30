import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import type { ApiClient } from '../api/client';
import { ApiClientError } from '../api/errors';
import type { PropertyWriteBody } from '../api/contract';
import { COPY, copyText, type CopyKey } from '../copy/userFacing';
import { buildPropertyWrite, type PropertyDraft } from './buildPropertyWrite';
import { isTextLimitError } from './limitedText';
import { ChoiceRow, fieldTooLong, FormNotice, LabeledInput, PrimaryButton } from './fields';
import { isHeldWrite, sameWriteBody } from './heldWrite';
import { FIELD_LIMITS } from './fieldLimits';
import { OCCUPANCY_OPTIONS, PROPERTY_TYPE_OPTIONS, optionLabel } from './labels';

const INITIAL: PropertyDraft = {
  name: '',
  propertyType: 'house',
  occupancyStatus: 'owned',
  addressLine: '',
  city: '',
  state: '',
};

/**
 * Add-property form. A 409 idempotency_in_progress keeps every field and the
 * original body. Reintentar sends that same body. There is no failure toast.
 */
export function PropertyFormScreen({
  client,
  onCreated,
  onCancel,
}: {
  client: ApiClient;
  onCreated: (propertyId: string) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<PropertyDraft>(INITIAL);
  const [notice, setNotice] = useState<CopyKey | null>(null);
  const [limit, setLimit] = useState<{ field: 'name' | 'addressLine' | 'city' | 'state'; max: number } | null>(
    null,
  );
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const pendingBody = useRef<PropertyWriteBody | null>(null);
  const builtNow = buildPropertyWrite(draft);
  const held =
    notice === 'common.connecting.failed' &&
    !!pendingBody.current &&
    builtNow.ok &&
    sameWriteBody(pendingBody.current, builtNow.body);

  useEffect(() => {
    if (!busy) {
      setSlow(false);
      return undefined;
    }
    const id = setTimeout(() => setSlow(true), 8_000);
    return () => clearTimeout(id);
  }, [busy]);

  function patch(partial: Partial<PropertyDraft>) {
    setDraft((current) => ({ ...current, ...partial }));
  }

  async function submit(mode: 'send' | 'retry') {
    if (busy) {
      return;
    }
    const built = buildPropertyWrite(draft);
    if (!built.ok) {
      if (
        isTextLimitError(built) &&
        (built.field === 'name' || built.field === 'addressLine' || built.field === 'city' || built.field === 'state')
      ) {
        setNotice(null);
        setLimit({ field: built.field, max: built.max });
        return;
      }
      setLimit(null);
      setNotice(built.key);
      return;
    }
    setLimit(null);
    const reuse = mode === 'retry' && pendingBody.current && sameWriteBody(pendingBody.current, built.body);
    const body = reuse && pendingBody.current ? pendingBody.current : built.body;
    pendingBody.current = body;
    setBusy(true);
    setNotice(null);
    try {
      const created = await client.createProperty(body);
      pendingBody.current = null;
      onCreated(created.id);
    } catch (error) {
      if (isHeldWrite(error)) {
        setNotice('common.connecting.failed');
        return;
      }
      if (
        error instanceof ApiClientError &&
        (error.code === 'conflict' || error.code === 'idempotency_key_reused')
      ) {
        pendingBody.current = null;
        setNotice('err.generic');
        return;
      }
      const key = error instanceof ApiClientError ? error.copyKey : 'err.generic';
      setNotice(key);
    } finally {
      setBusy(false);
    }
  }

  const actionLabel = busy ? COPY['common.connecting'] : held ? COPY['common.retry'] : COPY['property.add.cta'];

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.title}>
        {COPY['property.add.title']}
      </Text>
      <FormNotice copyKey={notice} />
      <LabeledInput
        label={COPY['property.name.label']}
        testID="property-name-input"
        value={draft.name}
        maxLength={FIELD_LIMITS.propertyName}
        error={limit?.field === 'name' ? fieldTooLong(limit.max) : null}
        onChangeText={(name) => patch({ name })}
      />
      <ChoiceRow
        label={COPY['property.type.label']}
        options={PROPERTY_TYPE_OPTIONS.map((option) => ({ value: option.value, label: optionLabel(PROPERTY_TYPE_OPTIONS, option.value) }))}
        selected={draft.propertyType}
        onSelect={(propertyType) => patch({ propertyType })}
      />
      <LabeledInput
        label={COPY['property.address.label']}
        testID="property-address-input"
        value={draft.addressLine}
        maxLength={FIELD_LIMITS.addressLine}
        error={limit?.field === 'addressLine' ? fieldTooLong(limit.max) : null}
        onChangeText={(addressLine) => patch({ addressLine })}
      />
      <LabeledInput
        label={COPY['property.city.label']}
        testID="property-city-input"
        value={draft.city}
        maxLength={FIELD_LIMITS.city}
        error={limit?.field === 'city' ? fieldTooLong(limit.max) : null}
        onChangeText={(city) => patch({ city })}
      />
      <LabeledInput
        label={COPY['property.state.label']}
        testID="property-state-input"
        value={draft.state}
        maxLength={FIELD_LIMITS.state}
        error={limit?.field === 'state' ? fieldTooLong(limit.max) : null}
        onChangeText={(state) => patch({ state })}
      />
      <ChoiceRow
        label={COPY['property.occupancy.label']}
        options={OCCUPANCY_OPTIONS.map((option) => ({ value: option.value, label: optionLabel(OCCUPANCY_OPTIONS, option.value) }))}
        selected={draft.occupancyStatus}
        onSelect={(occupancyStatus) => patch({ occupancyStatus })}
      />
      <PrimaryButton
        label={actionLabel}
        disabled={busy}
        testID="property-save"
        onPress={() => {
          void submit(held ? 'retry' : 'send');
        }}
      />
      {slow ? <Text>{COPY['common.connecting.slow']}</Text> : null}
      <PrimaryButton label={copyText('property.back')} onPress={onCancel} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 16,
    padding: 24,
  },
  title: {
    color: '#14221E',
    fontSize: 28,
    fontWeight: '700',
  },
});
