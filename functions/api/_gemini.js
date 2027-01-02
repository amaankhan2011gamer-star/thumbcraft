export const STYLES = ['Gaming', 'Football', 'Technology', 'Education', 'Vlogs', 'Entertainment'];
export const RATIOS = ['16:9', '1:1', '9:16'];

export const reply = (body, status = 200) => Response.json(body, { status });

/** Reads and checks the request. The key stays on the server. */
export async function readRequest({ request, env }) {
  if (!env.GEMINI_API_KEY) return { fail: reply({ error: 'GEMINI_API_KEY is not set in Cloudflare.' }, 503) };
  const origin = request.headers.get('Origin');
  if (origin && origin !== new URL(request.url).origin) return { fail: reply({ error: 'Origin not allowed.' }, 403) };
  // Only signed-in users may spend the AI allowance: ask the account server who this is.
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return { fail: reply({ error: 'Sign in first.' }, 401) };
  const accounts = env.BACKEND_URL || 'https://thumbcraft-s17f.onrender.com';
  const me = await fetch(`${accounts}/api/auth/me`, { headers: { Authorization: auth } }).catch(() => null);
  if (!me || me.status >= 500) return { fail: reply({ error: 'The sign-in server is not responding. Try again in a minute.' }, 503) };
  if (!me.ok) return { fail: reply({ error: 'Your session ended. Sign in again.' }, 401) };
  const body = await request.json().catch(() => null);
  const prompt = String(body?.prompt || '').trim().slice(0, 2000);
  if (prompt.length < 3) return { fail: reply({ error: 'Describe your video first.' }, 400) };

  const parts = [];
  const ref = body.referenceImageBase64;
  if (ref) {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,(.+)$/.exec(String(ref));
    if (!match || match[2].length > 8_500_000) return { fail: reply({ error: 'Use a PNG, JPEG or WebP under 6 MB.' }, 400) };
    parts.push({ inlineData: { mimeType: match[1], data: match[2] } });
  }
  return {
    prompt,
    parts,
    style: STYLES.includes(body.style) ? body.style : 'Gaming',
    ratio: RATIOS.includes(body.aspectRatio) ? body.aspectRatio : '16:9',
  };
}

export async function gemini(env, model, parts, generationConfig) {
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts }], generationConfig }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.message || `Gemini error ${res.status}`);
  return data?.candidates?.[0]?.content?.parts || [];
}
