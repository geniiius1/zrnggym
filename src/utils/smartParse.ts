/**
 * Smart parser that extracts numbered customer answers (1..25) from pasted
 * WhatsApp, Instagram, or Telegram chat replies.
 * Supports patterns like:
 *   "1. Lose 8kg" / "1) Lose 8kg" / "Q1: Lose 8kg" / "1- Lose 8kg"
 */
export function parseNumberedAnswers(rawText: string): Record<number, string> {
  const result: Record<number, string> = {};
  if (!rawText.trim()) return result;

  const lines = rawText.split(/\r?\n/);
  let currentQ: number | null = null;

  const lineStartRegex = /^(?:q\s*)?(\d{1,2})\s*(?:[.)\-:]|\s+-\s+)\s*(.*)$/i;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const match = trimmed.match(lineStartRegex);
    if (match) {
      const qNum = Number.parseInt(match[1], 10);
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

