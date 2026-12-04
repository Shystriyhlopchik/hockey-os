/** Format digit input while preserving invalid text for validation instead of silently changing it. */
export function formatMatchTimeInput(value: string): string {
  if (!value || !/^[\d:]+$/.test(value)) return value;
  const parts = value.split(':');
  if (parts.length === 2 && parts[0] && parts[1].length <= 2) return value;
  if (parts.length > 2) return value;
  const digits = parts.join('');
  return digits.length > 2
    ? String(Number(digits.slice(0, -2))).padStart(2, '0') + ':' + digits.slice(-2)
    : digits;
}

export function completeMatchTime(value: string): string {
  const formatted = formatMatchTimeInput(value.trim());
  if (/^\d{1,2}$/.test(formatted)) return '00:' + formatted.padStart(2, '0');
  const parts = /^(\d{1,4}):(\d{0,2})$/.exec(formatted);
  return parts ? parts[1].padStart(2, '0') + ':' + parts[2].padStart(2, '0') : formatted;
}

export function validMatchTime(value: string): boolean {
  return value === '' || /^\d{1,4}:[0-5]\d$/.test(value);
}
