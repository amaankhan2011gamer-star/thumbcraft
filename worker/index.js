import { onRequestPost as concepts } from '../functions/api/concepts.js';
import { onRequestPost as image } from '../functions/api/image.js';

import { handleAuth } from '../functions/api/auth.js';

const routes = { '/api/concepts': concepts, '/api/image': image };

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === '/api/health' || path.startsWith('/api/auth/')) return handleAuth(request, env, path);
    const handler = routes[path];
    if (!handler) return new Response('Not found', { status: 404 });
    if (request.method !== 'POST') return new Response('Use POST', { status: 405 });
    return handler({ request, env });
  },
};
