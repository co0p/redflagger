const FENCED_JSON = /```(?:json)?\s*([\s\S]*?)```/i;

/** Extracts a JSON object from raw model output (tolerates code fences and chatter). */
export function extractJsonObject(raw: string): unknown {
  let text = raw.trim();
  const fenced = FENCED_JSON.exec(text);
  if (fenced) text = fenced[1].trim();

  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end < start) {
    throw new Error('No JSON object found in model output');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text.slice(start, end + 1));
  } catch (error) {
    throw new Error(
      `Invalid JSON in model output: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new Error('Model output JSON is not an object');
  }
  return parsed;
}
