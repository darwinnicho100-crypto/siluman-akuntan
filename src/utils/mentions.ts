function escapeRegex(str: string): string {
  return str.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function cleanPlayerName(name: string): string {
  return name.replace(' (Bot)', '').trim();
}

export function isMentioningPlayer(
  text: string,
  seat: number,
  name: string,
  allPlayerNames?: string[]
): boolean {
  if (!text) return false;

  // Match exact #seat not followed by another digit (so #1 doesn't match #10)
  const seatRe = new RegExp(`#${seat}(?!\\d)`);
  if (seatRe.test(text)) return true;

  const cleaned = cleanPlayerName(name);
  if (!cleaned) return false;

  const fullRe = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'i');
  if (fullRe.test(text)) return true;

  const firstWord = cleaned.split(/\s+/)[0] ?? '';
  if (firstWord.length >= 3) {
    // M12: only match first name if it is unique in the match
    if (allPlayerNames && allPlayerNames.length > 0) {
      const lowerFirst = firstWord.toLowerCase();
      const sameFirstCount = allPlayerNames.filter((n) => {
        const fw = (cleanPlayerName(n).split(/\s+/)[0] ?? '').toLowerCase();
        return fw === lowerFirst;
      }).length;
      if (sameFirstCount > 1) return false;
    }
    const firstRe = new RegExp(`\\b${escapeRegex(firstWord)}\\b`, 'i');
    if (firstRe.test(text)) return true;
  }

  return false;
}
