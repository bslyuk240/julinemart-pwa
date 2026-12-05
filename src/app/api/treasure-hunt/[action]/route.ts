import { NextResponse } from 'next/server';

/**
 * Same-origin proxy to JLO's treasure-hunt-* Netlify functions. JLO verifies
 * the customer's JWT and runs every game rule; this only forwards the
 * Authorization header and the body. The customer id is never taken from the
 * browser.
 */
const JLO_BASE = (process.env.JLO_API_BASE_URL || process.env.NEXT_PUBLIC_JLO_CATALOG_URL || '').replace(/\/$/, '');

const AUTHED_ACTIONS = new Set(['join', 'progress', 'submit-answer']);

async function forward(url: string, init: RequestInit) {
  try {
    const res = await fetch(url, { ...init, cache: 'no-store' });
    const data = await res.json().catch(() => ({ success: false, error: 'bad_response' }));
    return NextResponse.json(data, { status: res.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json(
      { success: false, error: 'unreachable', message: 'Could not reach the server. Please try again.' },
      { status: 502 }
    );
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (!AUTHED_ACTIONS.has(action)) {
    return NextResponse.json({ success: false, error: 'not_found' }, { status: 404 });
  }
  const authorization = request.headers.get('authorization');
  if (!authorization) {
    return NextResponse.json(
      { success: false, error: 'unauthenticated', message: 'Please sign in to take part.' },
      { status: 401 }
    );
  }
  if (!JLO_BASE) {
    return NextResponse.json({ success: false, error: 'not_configured' }, { status: 503 });
  }
  const body = await request.text();
  return forward(`${JLO_BASE}/.netlify/functions/treasure-hunt-${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: authorization },
    body,
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  if (action !== 'public-status') {
    return NextResponse.json({ success: false, error: 'not_found' }, { status: 404 });
  }
  if (!JLO_BASE) {
    return NextResponse.json({ success: false, error: 'not_configured' }, { status: 503 });
  }
  const slug = new URL(request.url).searchParams.get('slug') || '';
  return forward(`${JLO_BASE}/.netlify/functions/treasure-hunt-public-status?slug=${encodeURIComponent(slug)}`, {
    method: 'GET',
  });
}
