export class ApiError extends Error {
  status: number;
  messageAr?: string;

  constructor(message: string, status: number, messageAr?: string) {
    super(message);
    this.status = status;
    this.messageAr = messageAr;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers ?? {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'same-origin',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = { error: text };
    }
  }

  if (!res.ok) {
    const errMsg = typeof data.error === 'string' ? data.error : `Request failed (${res.status})`;
    const errAr = typeof data.message_ar === 'string' ? data.message_ar : undefined;
    throw new ApiError(errMsg, res.status, errAr);
  }

  return data as T;
}
