function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isMentioningPlayer(text: string, seat: number, name: string): boolean {
  if (!text) return false;

  // Match exact #seat not followed by another digit (so #1 doesn't match #10)
  const seatRe = new RegExp(`#${seat}(?!\\d)`);
  if (seatRe.test(text)) return true;

  const cleaned = name.replace(' (Bot)', '').trim();
  if (!cleaned) return false;

  const fullRe = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'i');
  if (fullRe.test(text)) return true;

  const firstWord = cleaned.split(/\s+/)[0] ?? '';
  if (firstWord.length >= 3) {
    const firstRe = new RegExp(`\\b${escapeRegex(firstWord)}\\b`, 'i');
    if (firstRe.test(text)) return true;
  }

  return false;
}
