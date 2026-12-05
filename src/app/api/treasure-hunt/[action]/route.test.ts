import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

let POST: typeof import('./route').POST;
let GET: typeof import('./route').GET;

beforeAll(async () => {
  process.env.JLO_API_BASE_URL = 'https://jlo.example';
  ({ POST, GET } = await import('./route'));
});
afterEach(() => vi.unstubAllGlobals());

const ctx = (action: string) => ({ params: Promise.resolve({ action }) });
const post = (headers: Record<string, string> = {}) =>
  new Request('https://pwa.example/api/treasure-hunt/x', { method: 'POST', headers, body: '{"campaign_id":"c"}' });

describe('treasure-hunt proxy', () => {
  it('rejects unknown actions and missing sign-in without calling JLO', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect((await POST(post({ authorization: 'Bearer t' }), ctx('finalize'))).status).toBe(404);
    expect((await POST(post(), ctx('join'))).status).toBe(401);
    expect((await GET(new Request('https://pwa.example/x?slug=a'), ctx('join'))).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('forwards the bearer token and body to the matching function', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"success":true,"progress":{}}', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    const res = await POST(post({ authorization: 'Bearer t' }), ctx('submit-answer'));
    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://jlo.example/.netlify/functions/treasure-hunt-submit-answer');
    expect(init.headers.Authorization).toBe('Bearer t');
    expect(init.body).toBe('{"campaign_id":"c"}');
  });

  it('passes upstream errors through with their status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{"success":false,"error":"email_unverified"}', { status: 403 })));
    const res = await POST(post({ authorization: 'Bearer t' }), ctx('join'));
    expect(res.status).toBe(403);
    expect((await res.json()).error).toBe('email_unverified');
  });
});
