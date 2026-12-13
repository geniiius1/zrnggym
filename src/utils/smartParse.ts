/**
 * Converts Eastern Arabic/Kurdish (٠-٩) and Persian (۰-۹) digits to ASCII 0-9.
 */
function normalizeNumerals(input: string): string {
  return input
    .replace(/[٠-٩]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

/**
 * Smart parser that extracts numbered customer answers (1..25) from pasted
 * WhatsApp, Instagram, or Telegram chat replies (ASCII or Kurdish/Arabic numerals).
 * Supports patterns like:
 *   "1. Lose 8kg" / "1) Lose 8kg" / "Q1: Lose 8kg" / "1- Lose 8kg" / "١. دابەزاندنی کێش"
 */
export function parseNumberedAnswers(rawText: string): Record<number, string> {
  const result: Record<number, string> = {};
  if (!rawText.trim()) return result;

  const lines = rawText.split(/\r?\n/);
  let currentQ: number | null = null;

  const lineStartRegex = /^(?:[qپ]\s*)?([0-9٠-٩۰-۹]{1,2})\s*(?:[.)\-:،۔]|\s+-\s+)\s*(.*)$/i;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const match = trimmed.match(lineStartRegex);
    if (match) {
      const qNum = Number.parseInt(normalizeNumerals(match[1]), 10);
      if (qNum >= 1 && qNum <= 25) {
        currentQ = qNum;
        const firstPart = match[2].trim();
        result[qNum] = result[qNum] ? `${result[qNum]}\n${firstPart}` : firstPart;
        continue;
      }
    }

    if (currentQ !== null) {
      result[currentQ] = result[currentQ] ? `${result[currentQ]}\n${trimmed}` : trimmed;
    }
  }

  return result;
}

