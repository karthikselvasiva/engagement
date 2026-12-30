import type { IncomingMessage, ServerResponse } from 'node:http';

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse
) {
  try {
    const urlObj = new URL(req.url || '/', 'http://localhost');
    const id = urlObj.searchParams.get('id')?.trim();

    if (!id || !/^[a-zA-Z0-9_-]{10,}$/.test(id)) {
      res.statusCode = 400;
      res.end('Invalid file id');
      return;
    }

    const upstream = await fetch(
      `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w2000`
    );

    if (!upstream.ok) {
      res.statusCode = upstream.status;
      res.end('Unable to fetch image');
      return;
    }

    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await upstream.arrayBuffer();

    res.statusCode = 200;
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');
    res.end(Buffer.from(arrayBuffer));
  } catch {
    res.statusCode = 500;
    res.end('Image proxy error');
  }
}
