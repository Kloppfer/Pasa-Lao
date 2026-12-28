// Finds Lao passages inside German or Japanese text so that they get their own language and font.
export interface TextPart {
  text: string;
  lao: boolean;
}

const LAO = /[\u0E80-\u0EFF\u25CC]+(?:\s+[\u0E80-\u0EFF\u25CC]+)*/g;

export function splitLao(text: string): TextPart[] {
  const parts: TextPart[] = [];
  let end = 0;
  for (const match of text.matchAll(LAO)) {
    if (match.index > end) parts.push({ text: text.slice(end, match.index), lao: false });
    parts.push({ text: match[0], lao: true });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ text: text.slice(end), lao: false });
  return parts;
}
