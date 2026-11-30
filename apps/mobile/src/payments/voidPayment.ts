import { copyText } from '../copy/userFacing';

export type MembershipRole = 'owner' | 'member' | 'viewer';

export type PaymentSnapshot = {
  id: string;
  status: 'recorded' | 'voided';
  amountCentavos: number;
  voidedAt: string | null;
  voidReason: string | null;
};

export const VOID_FORBIDDEN_MESSAGE = copyText('pay.void.forbidden');

export const VOID_NOT_FOUND_MESSAGE = copyText('err.notFound');

/** AC-PAY-21. Catalog key pay.void.alreadyVoided. */
export const VOID_ALREADY_VOIDED_MESSAGE = copyText('pay.void.alreadyVoided');

export type VoidPaymentRequest = {
  method: 'POST';
  path: string;
  body: { voidReason: string };
};

/** Viewers and non-members do not see Anular. Owners and members do. */
export function showAnular(role: MembershipRole | null): boolean {
  return role === 'owner' || role === 'member';
}

/**
 * A viewer who voids gets 403. A non-member gets 404.
 * Owners and members are allowed, so there is no denial status.
 */
export function voidDenialStatus(role: MembershipRole | null): 403 | 404 | null {
  if (role === 'owner' || role === 'member') {
    return null;
  }
  if (role === 'viewer') {
    return 403;
  }
  return 404;
}

export type VoidMapResult = {
  payment: PaymentSnapshot;
  message: string | null;
  /** True when the client should reload the payment, as on a second void. */
  refresh: boolean;
  cta: string | null;
};

export function mapVoidResponse(
  payment: PaymentSnapshot,
  httpStatus: number,
  code?: string,
): VoidMapResult {
  if (httpStatus === 403) {
    return { payment, message: copyText('pay.void.forbidden'), refresh: false, cta: null };
  }
  if (httpStatus === 404) {
    return { payment, message: copyText('err.notFound'), refresh: false, cta: null };
  }
  if (httpStatus === 409 && code === 'already_voided') {
    return { payment, message: copyText('pay.void.alreadyVoided'), refresh: true, cta: null };
  }
  if (httpStatus === 409 && code === 'payment_voided') {
    return {
      payment,
      message: copyText('pay.void.noEdit'),
      refresh: false,
      cta: copyText('pay.void.noEdit.cta'),
    };
  }
  return { payment, message: null, refresh: false, cta: null };
}

/**
 * POST /v1/properties/:propertyId/payments/:paymentId/void
 * Body is only `{ voidReason }`.
 */
export function buildVoidPaymentRequest(
  propertyId: string,
  paymentId: string,
  reason: string,
): VoidPaymentRequest | { ok: false } {
  const validated = validateVoidReason(reason);
  if (!validated.ok) {
    return { ok: false };
  }
  return {
    method: 'POST',
    path: `/v1/properties/${encodeURIComponent(propertyId)}/payments/${encodeURIComponent(paymentId)}/void`,
    body: { voidReason: validated.reason },
  };
}

/** Trimmed length 1–500. Blank does not enable the confirm action. */
export function validateVoidReason(reason: string): { ok: true; reason: string } | { ok: false } {
  const trimmed = reason.trim();
  if (trimmed.length < 1 || trimmed.length > 500) {
    return { ok: false };
  }
  return { ok: true, reason: trimmed };
}
