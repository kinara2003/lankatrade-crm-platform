import { NextFunction, Request, Response } from 'express';

const PRESERVE_EXACT_KEYS = new Set(['password', 'currentPassword', 'newPassword']);

/**
 * Strips C0 control characters (preserving tabs/newlines) and neutralizes
 * HTML/script tags in plain-text string inputs before Zod validation.
 */
export function sanitizeString(value: string, key?: string): string {
  // Never mutate user passwords
  if (key && PRESERVE_EXACT_KEYS.has(key)) {
    return value.replace(/\0/g, '');
  }

  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<\/?[a-z][^>]*>/gi, '')
    .trim();
}

function sanitizeValue(value: unknown, key?: string): unknown {
  if (typeof value === 'string') {
    return sanitizeString(value, key);
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = sanitizeValue(v, k);
    }
    return out;
  }
  return value;
}

export function sanitizeInputs(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query) as Request['query'];
  }
  next();
}
