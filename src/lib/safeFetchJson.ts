export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(input, init);
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`Request failed (HTTP ${res.status}).`);
    }
    return {} as T;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    if (trimmed.toLowerCase().startsWith('<!doctype') || trimmed.startsWith('<')) {
      throw new Error(
        `Received an unexpected HTML response from ${typeof input === 'string' ? input : 'the server'} (HTTP ${res.status}). Please reload the page and try again.`
      );
    }
    throw new Error(`Invalid response format from server (HTTP ${res.status}).`);
  }

  if (!res.ok) {
    const errMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Request failed (HTTP ${res.status}).`;
    throw new Error(errMsg);
  }

  return parsed as T;
}
