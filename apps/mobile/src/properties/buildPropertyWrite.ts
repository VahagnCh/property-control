import type { OccupancyStatus, PropertyType, PropertyWriteBody } from '../api/contract';
import type { CopyKey } from '../copy/userFacing';
import { DEFAULT_PROPERTY_TIMEZONE } from '../dates/propertyCalendar';
import { FIELD_LIMITS } from './fieldLimits';
import { limitedSingleLine, type TextLimitError } from './limitedText';

export type PropertyDraft = {
  name: string;
  propertyType: PropertyType;
  occupancyStatus: OccupancyStatus | null;
  addressLine: string;
  city: string;
  state: string;
};

export type PropertyWriteResult =
  | { ok: true; body: PropertyWriteBody }
  | { ok: false; key: CopyKey }
  | TextLimitError;

export function buildPropertyWrite(draft: PropertyDraft): PropertyWriteResult {
  const name = limitedSingleLine(draft.name, FIELD_LIMITS.propertyName, 'name', true);
  if (!name || !name.ok) {
    return name ?? { ok: false, key: 'form.text.required' };
  }
  const body: PropertyWriteBody = {
    name: name.value,
    propertyType: draft.propertyType,
    country: 'MX',
    timezone: DEFAULT_PROPERTY_TIMEZONE,
  };
  if (draft.occupancyStatus) {
    body.occupancyStatus = draft.occupancyStatus;
  }
  const addressLine = limitedSingleLine(draft.addressLine, FIELD_LIMITS.addressLine, 'addressLine', false);
  if (addressLine && !addressLine.ok) {
    return addressLine;
  }
  const city = limitedSingleLine(draft.city, FIELD_LIMITS.city, 'city', false);
  if (city && !city.ok) {
    return city;
  }
  const state = limitedSingleLine(draft.state, FIELD_LIMITS.state, 'state', false);
  if (state && !state.ok) {
    return state;
  }
  if (addressLine?.ok) {
    body.addressLine = addressLine.value;
  }
  if (city?.ok) {
    body.city = city.value;
  }
  if (state?.ok) {
    body.state = state.value;
  }
  return { ok: true, body };
}
