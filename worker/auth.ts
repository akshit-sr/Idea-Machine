const COOKIE = "im_session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;
const enc = new TextEncoder();

async function sign(passcode: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(passcode), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  return btoa(String.fromCharCode(...mac)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Compares without leaking, through timing, how much of the value matched. */
export async function sameText(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([a, b].map(async (s) => new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(s)))));
  let diff = 0;
  for (let i = 0; i < x!.length; i++) diff |= x![i]! ^ y![i]!;
  return diff === 0;
}

/**
 * The cookie holds only an expiry date and its signature. It is signed with the
 * passcode, so changing the passcode signs everyone out.
 */
export async function makeSessionCookie(passcode: string, secure: boolean, now = Date.now()): Promise<string> {
  const expires = String(Math.floor(now / 1000) + THIRTY_DAYS);
  const value = `${expires}.${await sign(passcode, `session:${expires}`)}`;
  return `${COOKIE}=${value}; Path=/api; Max-Age=${THIRTY_DAYS}; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
}

export async function hasSession(cookieHeader: string | null, passcode: string, now = Date.now()): Promise<boolean> {
  const value = cookieHeader?.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`))?.[1];
  const [expires, signature] = value?.split(".") ?? [];
  if (!expires || !signature || !/^\d+$/.test(expires)) return false;
  if (Number(expires) * 1000 < now) return false;
  return sameText(signature, await sign(passcode, `session:${expires}`));
}
