export async function safeFetchJson<T>(
  input: RequestInfo | URL,
  init?: RequestInit
): Promise<T> {
  const endpoint = typeof input === 'string' ? input : input.toString();

  const attemptFetch = async (): Promise<{ res: Response; rawText: string }> => {
    const res = await fetch(input, init);
    const rawText = await res.text();
    return { res, rawText };
  };

  let { res, rawText } = await attemptFetch();

  // Retry once automatically if the dev server/proxy is waking up and returned a non-JSON 404/502/503
  if ([404, 502, 503].includes(res.status)) {
    let looksLikeJson = false;
    try {
      JSON.parse(rawText);
      looksLikeJson = true;
    } catch {
      looksLikeJson = false;
    }
    if (!looksLikeJson) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      ({ res, rawText } = await attemptFetch());
    }
  }

  const trimmed = rawText.trim();

  if (!trimmed) {
    if (!res.ok) {
      throw new Error(`API ${endpoint} failed (HTTP ${res.status}).`);
    }
    return {} as T;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    const isHtml = trimmed.toLowerCase().startsWith('<!doctype') || trimmed.startsWith('<');
    if (isHtml) {
      throw new Error(
        `API ${endpoint} returned HTML instead of JSON (HTTP ${res.status}). Reload the page or ensure the News in 5 server is running.`
      );
    }
    const snippet = trimmed.replace(/\s+/g, ' ').slice(0, 90);
    throw new Error(
      `API ${endpoint} returned HTTP ${res.status} (${snippet || 'non-JSON'}). Please reload and try again.`
    );
  }

  if (!res.ok) {
    const errMsg =
      parsed &&
      typeof parsed === 'object' &&
      'error' in parsed &&
      typeof (parsed as { error?: unknown }).error === 'string'
        ? (parsed as { error: string }).error
        : `Request to ${endpoint} failed (HTTP ${res.status}).`;
    throw new Error(errMsg);
  }

  return parsed as T;
}
