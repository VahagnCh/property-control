import type { CopyKey } from '../copy/userFacing';
import { validateTextInput } from '../forms/textInput';

export type TextLimitField = 'name' | 'addressLine' | 'city' | 'state' | 'title' | 'providerName';

export type TextLimitError = {
  ok: false;
  key: 'form.text.tooLong';
  field: TextLimitField;
  max: number;
};

export function isTextLimitError(result: { ok: false; key: CopyKey } | TextLimitError): result is TextLimitError {
  return result.key === 'form.text.tooLong' && 'field' in result && 'max' in result;
}

type LimitedText = { ok: true; value: string } | { ok: false; key: CopyKey } | TextLimitError | null;

/**
 * Trimmed length against the server cap. Over-long text uses form.text.tooLong
 * and never form.title.tooLong. An empty optional field is omitted.
 */
export function limitedSingleLine(
  value: string,
  max: number,
  field: TextLimitField,
  required: boolean,
): LimitedText {
  const trimmed = value.trim();
  if (!trimmed) {
    return required ? { ok: false, key: 'form.text.required' } : null;
  }
  if (trimmed.length > max) {
    return { ok: false, key: 'form.text.tooLong', field, max };
  }
  const checked = validateTextInput(trimmed, 'title');
  if (!checked.ok) {
    return { ok: false, key: checked.key };
  }
  return { ok: true, value: checked.value };
}
