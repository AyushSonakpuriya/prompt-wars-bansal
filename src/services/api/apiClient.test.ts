import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiRequestError,
  createRestApiClient,
  registerAuthTokenProvider,
  registerUnauthorizedHandler,
} from './apiClient';

describe('createRestApiClient', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    registerAuthTokenProvider(() => 'jwt-token-123');
    registerUnauthorizedHandler(() => {});
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    registerAuthTokenProvider(() => null);
    registerUnauthorizedHandler(() => {});
    vi.restoreAllMocks();
  });

  it('builds filtered query strings and attaches Bearer token', async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [], total: 0, page: 1, pageSize: 10, dataSource: 'api' }),
    });
    globalThis.fetch = mockFetch as unknown as typeof fetch;

    const client = createRestApiClient('http://localhost:8000/');
    await client.getComplaints({
      departmentId: 'DEPT-WATER',
      search: 'पानी',
      repeatOnly: true,
      locality: '',
      page: 2,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('http://localhost:8000/complaints?');
    expect(url).toContain('departmentId=DEPT-WATER');
    expect(url).toContain('repeatOnly=true');
    expect(url).toContain('page=2');
    expect(url).not.toContain('locality=');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer jwt-token-123');
  });

  it('throws ApiRequestError with server detail and triggers unauthorized handler on 401', async () => {
    const onUnauthorized = vi.fn();
    registerUnauthorizedHandler(onUnauthorized);

    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ detail: 'Session expired' }),
    }) as unknown as typeof fetch;

    const client = createRestApiClient('http://localhost:8000');
    await expect(client.getClusters()).rejects.toMatchObject({
      name: 'ApiRequestError',
      message: 'Session expired',
      status: 401,
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('falls back to status message when error response is non-JSON', async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => {
        throw new SyntaxError('Unexpected token');
      },
    }) as unknown as typeof fetch;

    const client = createRestApiClient('http://localhost:8000');
    await expect(client.getSettings()).rejects.toBeInstanceOf(ApiRequestError);
  });
});

