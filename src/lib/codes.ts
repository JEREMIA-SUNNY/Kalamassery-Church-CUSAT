import bcrypt from "bcryptjs";

export const MIN_CODE_LENGTH = 6;

export function normaliseCode(code: string): string {
  return code.trim();
}

export async function hashCode(code: string): Promise<string> {
  return bcrypt.hash(normaliseCode(code), 12);
}

export async function checkCode(code: string, hash: string): Promise<boolean> {
  if (!code || !hash) return false;
  return bcrypt.compare(normaliseCode(code), hash);
}

export function validateNewCode(code: unknown): string | null {
  if (typeof code !== "string" || normaliseCode(code).length < MIN_CODE_LENGTH)
    return `Codes must be at least ${MIN_CODE_LENGTH} characters.`;
  if (normaliseCode(code).length > 128) return "That code is too long.";
  return null;
}
