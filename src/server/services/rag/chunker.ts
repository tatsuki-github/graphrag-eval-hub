import { estimateTokenCount } from '../llm/cost';

export interface TextChunk {
  index: number;
  text: string;
  tokenCount: number;
}

export function chunkMarkdown(contentMd: string, maxChars = 600): TextChunk[] {
  const sections = contentMd
    .split(/\n{2,}/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: TextChunk[] = [];
  let buffer = '';

  for (const section of sections) {
    if (buffer.length + section.length + 2 <= maxChars) {
      buffer = buffer ? `${buffer}\n\n${section}` : section;
    } else {
      if (buffer) {
        chunks.push({
          index: chunks.length,
          text: buffer,
          tokenCount: estimateTokenCount(buffer),
        });
      }
      if (section.length <= maxChars) {
        buffer = section;
      } else {
        for (let i = 0; i < section.length; i += maxChars) {
          const slice = section.slice(i, i + maxChars);
          chunks.push({
            index: chunks.length,
            text: slice,
            tokenCount: estimateTokenCount(slice),
          });
        }
        buffer = '';
      }
    }
  }

  if (buffer) {
    chunks.push({
      index: chunks.length,
      text: buffer,
      tokenCount: estimateTokenCount(buffer),
    });
  }

  return chunks;
}
