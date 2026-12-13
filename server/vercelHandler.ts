import type { IncomingMessage, ServerResponse } from 'node:http';
import app, { ensureAppReady } from './index';

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    await ensureAppReady();
    return app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        error: 'Server initialization failed',
        detail: err instanceof Error ? err.message : String(err),
      })
    );
  }
}
