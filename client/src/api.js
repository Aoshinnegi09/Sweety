export class RequestError extends Error {
  constructor(status, error) {
    super(error?.message || 'The request could not be completed.');
    this.status = status;
    this.code = error?.code;
    this.field = error?.field;
  }
}

export async function request(path, { method = 'GET', body, signal } = {}) {
  let response;
  try {
    response = await fetch('/api' + path, {
      method,
      credentials: 'same-origin',
      signal,
      ...(body !== undefined
        ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
        : {})
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new RequestError(0, {
      message: 'Unable to connect. Check your connection and try again.'
    });
  }
  if (response.status === 204) return null;
  let data;
  try {
    data = await response.json();
  } catch {
    throw new RequestError(response.status, {
      message: 'Unexpected server response. Please try again.'
    });
  }
  if (!response.ok) throw new RequestError(response.status, data.error);
  return data;
}
