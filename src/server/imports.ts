import 'server-only';
import { withJsonBody } from './http';

function isSafeExternalUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('172.16.') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function extractReadableTextFromHtml(html: string): { title: string; text: string } {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const rawTitle = titleMatch ? titleMatch[1].replace(/\s+/g, ' ').trim() : 'Imported Web Article';
  const title = decodeHtmlEntities(rawTitle);

  let cleaned = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

  const articleMatch = cleaned.match(/<article[^>]*>([\s\S]*?)<\/article>/i) || cleaned.match(/<main[^>]*>([\s\S]*?)<\/main>/i);
  if (articleMatch && articleMatch[1].length > 300) {
    cleaned = articleMatch[1];
  }

  const paragraphMatches = [...cleaned.matchAll(/<(p|h1|h2|h3|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi)];
  const blocks: string[] = [];
  for (const match of paragraphMatches) {
    const inner = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    if (inner.length > 20) {
      blocks.push(inner);
    }
  }

  const text =
    blocks.length >= 2
      ? blocks.join('\n\n')
      : decodeHtmlEntities(cleaned.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

  return { title, text: text.slice(0, 45000) };
}

function extractYouTubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      return parsed.pathname.slice(1).split('/')[0] || null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/shorts/')) {
        return parsed.pathname.split('/')[2] || null;
      }
      return parsed.searchParams.get('v');
    }
    return null;
  } catch {
    return null;
  }
}

export async function handleUrlImport(request: Request): Promise<Response> {
  return withJsonBody<{ url?: string }>(request, async (body) => {
    try {
      const { url } = body;
      if (!url) {
        return Response.json({ error: 'Please provide a valid article URL.' }, { status: 400 });
      }

      const safeUrl = isSafeExternalUrl(url.trim());
      if (!safeUrl) {
        return Response.json({ error: 'Unsupported or restricted URL.' }, { status: 400 });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let response: Response;
      try {
        response = await fetch(safeUrl.toString(), {
          signal: controller.signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; LekturaReader/1.0)',
            Accept: 'text/html,application/xhtml+xml,text/plain',
          },
        });
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        return Response.json({ error: `Could not fetch article (HTTP ${response.status}).` }, { status: 422 });
      }

      const contentType = response.headers.get('content-type') || '';
      const rawBody = await response.text();

      if (contentType.includes('text/plain')) {
        return Response.json({
          title: safeUrl.hostname + safeUrl.pathname.slice(0, 40),
          text: rawBody.slice(0, 45000),
        });
      }

      const { title, text } = extractReadableTextFromHtml(rawBody);
      if (!text || text.length < 40) {
        return Response.json({ error: 'No readable article body was found at that URL.' }, { status: 422 });
      }

      return Response.json({ title, text });
    } catch (error) {
      console.error('URL import error:', error);
      const message = error instanceof Error ? error.message : 'Failed to import URL';
      return Response.json({ error: message }, { status: 500 });
    }
  });
}

export async function handleYouTubeImport(request: Request): Promise<Response> {
  return withJsonBody<{ url?: string }>(request, async (body) => {
    try {
      const { url } = body;
      if (!url) {
        return Response.json({ error: 'Please provide a YouTube video URL.' }, { status: 400 });
      }

      const videoId = extractYouTubeId(url.trim());
      if (!videoId) {
        return Response.json({ error: 'Could not find a valid YouTube video ID in that URL.' }, { status: 400 });
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let pageResponse: Response;
      try {
        pageResponse = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        });
      } finally {
        clearTimeout(timer);
      }

      const html = await pageResponse.text();
      const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
      const title = titleMatch
        ? decodeHtmlEntities(titleMatch[1].replace(/\s*-\s*YouTube\s*$/i, '').trim())
        : `YouTube Video (${videoId})`;

      let transcriptText = '';
      const captionMatch = html.match(/"captionTracks":(\[[\s\S]*?\])/);
      if (captionMatch) {
        try {
          const tracks = JSON.parse(captionMatch[1]) as Array<{ baseUrl: string; languageCode?: string }>;
          if (tracks.length > 0 && tracks[0].baseUrl) {
            const captionResponse = await fetch(tracks[0].baseUrl);
            const captionXml = await captionResponse.text();
            const textSegments = [...captionXml.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map((match) =>
              decodeHtmlEntities(match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
            );
            transcriptText = textSegments.filter(Boolean).join(' ');
          }
        } catch {
          // Caption extraction optional; surface informative error below if empty
        }
      }

      if (!transcriptText) {
        return Response.json(
          {
            videoId,
            title,
            error: 'No public captions track found for this video. Paste the transcript text below to pair it with the embedded video.',
          },
          { status: 422 }
        );
      }

      return Response.json({ videoId, title, text: transcriptText.slice(0, 45000) });
    } catch (error) {
      console.error('YouTube import error:', error);
      return Response.json({ error: error instanceof Error ? error.message : 'YouTube import failed' }, { status: 500 });
    }
  });
}