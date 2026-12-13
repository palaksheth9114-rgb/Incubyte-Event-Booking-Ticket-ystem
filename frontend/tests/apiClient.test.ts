import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  AUTH_STORAGE_KEY,
  apiRequest,
  getStoredToken,
} from '../src/api/client';

describe('API Client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('sends JSON request, attaches Bearer token from storage, and unwraps data', async () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ token: 'jwt_token_123', user: { id: '1' } })
    );

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ success: true, data: { events: [] } }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await apiRequest<{ events: unknown[] }>('/events');

    expect(result).toEqual({ events: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/events$/);
    expect(init.headers.Authorization).toBe('Bearer jwt_token_123');
  });

  it('throws ApiError with statusCode and details when server returns an error', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        success: false,
        message: 'Validation failed',
        details: [{ field: 'email' }],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(
      apiRequest('/auth/login', {
        method: 'POST',
        body: { email: 'bad', password: '' },
      })
    ).rejects.toMatchObject({
      name: 'ApiError',
      message: 'Validation failed',
      statusCode: 400,
      details: [{ field: 'email' }],
    });
  });

  it('returns null from getStoredToken when localStorage is empty or malformed', () => {
    expect(getStoredToken()).toBeNull();

    localStorage.setItem(AUTH_STORAGE_KEY, 'not-valid-json');
    expect(getStoredToken()).toBeNull();
    expect(ApiError).toBeDefined();
  });
});
