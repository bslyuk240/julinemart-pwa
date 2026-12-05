import { NextResponse } from 'next/server';
import { getSupabaseServerClient } from '@/lib/supabase-server';

// The reward product's photo for a treasure hunt, served from our origin so
// the hunt page and JLO can attach it to a share (the CJ CDN sends no CORS
// headers) and link previews can use it. Only the URL stored for this hunt's
// own prize product is fetched: this is not a general image proxy.
const IMAGE_HOSTS = /^(?:[a-z0-9-]+\.supabase\.co|(?:oss-)?cf\.cjdropshipping\.com)$/;

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(slug)) return new NextResponse(null, { status: 404 });

  const supabase = getSupabaseServerClient();
  const { data: campaign } = await supabase
    .from('campaigns')
    .select('prize_product_id')
    .eq('slug', slug)
    .eq('campaign_kind', 'treasure_hunt')
    .maybeSingle<{ prize_product_id: string | null }>();
  if (!campaign?.prize_product_id) return new NextResponse(null, { status: 404 });

  const { data: image } = await supabase
    .from('product_images')
    .select('src')
    .eq('product_id', campaign.prize_product_id)
    .order('is_thumbnail', { ascending: false })
    .order('position', { ascending: true })
    .limit(1)
    .maybeSingle<{ src: string }>();

  let src: URL;
  try {
    src = new URL(image?.src ?? '');
  } catch {
    return new NextResponse(null, { status: 404 });
  }
  if (src.protocol !== 'https:' || !IMAGE_HOSTS.test(src.hostname)) return new NextResponse(null, { status: 404 });

  const upstream = await fetch(src, { next: { revalidate: 3600 } }).catch(() => null);
  const type = upstream?.headers.get('content-type') ?? '';
  if (!upstream?.ok || !type.startsWith('image/')) return new NextResponse(null, { status: 502 });

  return new NextResponse(upstream.body, {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=600, s-maxage=3600',
      'Access-Control-Allow-Origin': '*',
    },
  });
}
