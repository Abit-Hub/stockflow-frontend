import type { StatementLine } from "@/lib/api/bank.api";

const DATES = /\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}\b/g;
const NUMBER = /\d{1,3}(?:,\d{3})+(?:\.\d{1,2})?|\d+(?:\.\d{1,2})?/g;

/**
 * Lines pasted from a bank statement or app: one credit per line, the amount somewhere in it and the
 * sender's name as the narration. Dates and long reference numbers are not amounts. Lines with no amount are skipped.
 */
export function parseStatement(text: string): StatementLine[] {
  const out: StatementLine[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(DATES, " ").trim();
    if (!line) continue;
    let amountText: string | undefined;
    for (const m of line.matchAll(NUMBER)) {
      const digits = m[0].replace(/[,.]/g, "");
      if (digits.length >= 8 && !m[0].includes(",")) continue; // an account or reference number
      if (Number(m[0].replace(/,/g, "")) > 0) {
        amountText = m[0];
        break;
      }
    }
    if (!amountText) continue;
    const amount = Number(amountText.replace(/,/g, ""));
    const narration = line.replace(amountText, " ").replace(/[₦|;]|\bNGN\b/gi, " ").replace(/\s+/g, " ").trim();
    out.push(narration ? { amount, narration: narration.slice(0, 300) } : { amount });
  }
  return out.slice(0, 500);
}
