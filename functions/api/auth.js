// Firebase handles accounts. The server checks each Firebase ID token with Google.
const API_KEY = 'AIzaSyAzLAXUqfa0oT09lk2oGEEDofBadv900DE';
const reply = (body, status = 200) => Response.json(body, { status });

/** Returns the signed-in user for a request, or null. */
export async function verifyUser(request, env) {
  const idToken = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!idToken) return null;
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });
  const account = res.ok ? (await res.json()).users?.[0] : null;
  if (!account || account.disabled) return null;
  return {
    id: account.localId,
    name: account.displayName || account.email?.split('@')[0] || 'Creator',
    email: account.email || '',
    // Admin is a Firebase custom claim that only the project owner can set.
    role: JSON.parse(account.customAttributes || '{}').admin === true ? 'admin' : 'user',
    status: 'active',
    createdAt: new Date(Number(account.createdAt)).toISOString(),
  };
}

export async function handleAuth(request, env, path) {
  if (path === '/api/health') {
    return reply({ ok: true, setupRequired: false, authConfigured: true, aiConfigured: Boolean(env.GEMINI_API_KEY) });
  }
  if (path === '/api/auth/logout') return reply({ ok: true });
  if (path === '/api/auth/me') {
    const user = await verifyUser(request, env);
    return user ? reply({ user }) : reply({ error: 'Sign in again.' }, 401);
  }
  return reply({ error: 'Not found' }, 404);
}
