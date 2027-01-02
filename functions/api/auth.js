// Accounts on Cloudflare. The only admin is the one defined by the ADMIN_EMAIL and ADMIN_PASSWORD secrets.
const reply = (body, status = 200) => Response.json(body, { status });
const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(env.SESSION_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

async function hashPassword(env, password, salt) {
  const key = await crypto.subtle.importKey('raw', enc.encode(await sign(env, password)), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 50000 }, key, 256));
}

const adminEmail = (env) => String(env.ADMIN_EMAIL || '').trim().toLowerCase();
const adminUser = (env) => ({ id: 'admin', name: 'Admin', email: adminEmail(env), role: 'admin', status: 'active', createdAt: '2027-01-01T00:00:00.000Z' });
const publicUser = ({ hash, salt, ...user }) => user;

async function session(env, user) {
  const data = `${Date.now() + 86_400_000}.${encodeURIComponent(user.email).replaceAll('.', '%2E')}`;
  return reply({ token: `${data}.${await sign(env, data)}`, user: publicUser(user) });
}

/** Returns the signed-in user for a request, or null. */
export async function verifyUser(request, env) {
  if (!env.SESSION_SECRET) return null;
  const [expires, id, signature] = (request.headers.get('Authorization') || '').replace(/^Bearer /, '').split('.');
  if (!signature || !(Number(expires) > Date.now()) || signature !== (await sign(env, `${expires}.${id}`))) return null;
  const email = decodeURIComponent(id);
  if (email === adminEmail(env)) return adminUser(env);
  const user = await env.USERS.get(`user:${email}`, 'json');
  return user ? publicUser(user) : null;
}

export async function handleAuth(request, env, path) {
  if (path === '/api/health') {
    return reply({ ok: true, setupRequired: false, authConfigured: Boolean(env.SESSION_SECRET), aiConfigured: Boolean(env.GEMINI_API_KEY) });
  }
  if (!env.SESSION_SECRET) return reply({ error: 'SESSION_SECRET is not set in Cloudflare.' }, 503);
  if (path === '/api/auth/me') {
    const user = await verifyUser(request, env);
    return user ? reply({ user }) : reply({ error: 'Sign in again.' }, 401);
  }
  if (path === '/api/auth/logout') return reply({ ok: true });
  if (request.method !== 'POST') return reply({ error: 'Use POST' }, 405);

  const body = (await request.json().catch(() => null)) || {};
  const email = String(body.email || '').trim().toLowerCase().slice(0, 200);
  const password = String(body.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 8 || password.length > 128) {
    return reply({ error: 'Enter a valid email and a password of 8 to 128 characters.' }, 400);
  }

  if (path === '/api/auth/register') {
    const name = String(body.name || '').trim().slice(0, 80);
    if (name.length < 2) return reply({ error: 'Name must be at least 2 characters.' }, 400);
    if (email === adminEmail(env) || (await env.USERS.get(`user:${email}`))) return reply({ error: 'This email is already taken.' }, 409);
    const salt = crypto.randomUUID();
    const user = { id: salt, name, email, role: 'user', status: 'active', createdAt: new Date().toISOString(), salt, hash: await hashPassword(env, password, salt) };
    await env.USERS.put(`user:${email}`, JSON.stringify(user));
    return session(env, user);
  }

  if (path === '/api/auth/login') {
    // Slow down password guessing.
    const failKey = `fail:${request.headers.get('CF-Connecting-IP')}:${email}`;
    const fails = Number(await env.USERS.get(failKey)) || 0;
    if (fails >= 8) return reply({ error: 'Too many attempts. Try again in 10 minutes.' }, 429);
    let user = null;
    if (email === adminEmail(env)) {
      if (env.ADMIN_PASSWORD && (await sign(env, password)) === (await sign(env, env.ADMIN_PASSWORD))) user = adminUser(env);
    } else {
      const saved = await env.USERS.get(`user:${email}`, 'json');
      if (saved && saved.hash === (await hashPassword(env, password, saved.salt))) user = saved;
    }
    if (user) return session(env, user);
    await env.USERS.put(failKey, String(fails + 1), { expirationTtl: 600 });
    return reply({ error: 'Invalid email or password.' }, 401);
  }
  return reply({ error: 'Not available yet.' }, 404);
}
