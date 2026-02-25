const TAG_REGEX = /<[^>]*>?/gm;
const CONTROL_CHAR_REGEX = /[\u0000-\u001F\u007F]/g;

export function sanitizeText(value: string, maxLength = 300): string {
  return value
    .replace(TAG_REGEX, "")
    .replace(CONTROL_CHAR_REGEX, "")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeTag(value: string): string {
  return sanitizeText(value, 30)
    .toLowerCase()
    .replace(/[^a-z0-9\-_ ]/g, "")
    .replace(/\s+/g, "-");
}
