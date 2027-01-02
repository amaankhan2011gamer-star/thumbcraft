// Firebase Authentication through its REST API, so no extra package is needed.
// This web key only identifies the project; it is meant to be public.
const API_KEY = 'AIzaSyAzLAXUqfa0oT09lk2oGEEDofBadv900DE';

const MESSAGES: Record<string, string> = {
  EMAIL_EXISTS: 'This email is already registered. Sign in instead.',
  INVALID_LOGIN_CREDENTIALS: 'Invalid email or password.',
  OPERATION_NOT_ALLOWED: 'Turn on Email/Password sign-in in the Firebase console.',
  TOO_MANY_ATTEMPTS_TRY_LATER: 'Too many attempts. Try again later.',
  USER_DISABLED: 'This account is disabled.',
};

async function call(action: string, body: object): Promise<{ idToken: string }> {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:${action}?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    const code = String(data?.error?.message || '').split(' ')[0];
    throw new Error(MESSAGES[code] || data?.error?.message || 'Sign-in failed.');
  }
  return data;
}

export async function firebaseSignIn(email: string, password: string): Promise<string> {
  return (await call('signInWithPassword', { email, password, returnSecureToken: true })).idToken;
}

export async function firebaseRegister(name: string, email: string, password: string): Promise<string> {
  const { idToken } = await call('signUp', { email, password, returnSecureToken: true });
  await call('update', { idToken, displayName: name });
  return idToken;
}
