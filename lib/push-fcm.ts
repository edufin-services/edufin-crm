// Firebase Cloud Messaging (HTTP v1), signed with jose so firebase-admin isn't needed.
import { importPKCS8, SignJWT } from "jose";

export type ServiceAccount = { project_id: string; client_email: string; private_key: string };

// Accepts the key file's JSON as it is, or base64 of it (easier to paste into a one-line env var).
export function parseServiceAccount(raw: string | undefined): ServiceAccount | null {
  if (!raw?.trim()) return null;
  const text = raw.trim().startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
  const a = JSON.parse(text);
  return a.project_id && a.client_email && a.private_key ? a : null;
}

let cached: { email: string; token: string; expires: number } | undefined;

async function accessToken(account: ServiceAccount, fetchFn: typeof fetch) {
  if (cached && cached.email === account.client_email && cached.expires > Date.now()) return cached.token;
  const url = "https://oauth2.googleapis.com/token";
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/firebase.messaging" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(account.client_email).setAudience(url).setIssuedAt().setExpirationTime("1h")
    .sign(await importPKCS8(account.private_key, "RS256"));
  const res = await fetchFn(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`Google sign-in failed (${res.status})`);
  const { access_token, expires_in } = await res.json();
  cached = { email: account.client_email, token: access_token, expires: Date.now() + (expires_in - 60) * 1000 };
  return access_token as string;
}

/** Sends one message per phone. Returns the tokens Firebase says no longer exist. */
export async function sendNewLead(
  account: ServiceAccount,
  tokens: string[],
  lead: { id: string; name: string; channel?: string },
  fetchFn: typeof fetch = fetch,
): Promise<string[]> {
  if (!tokens.length) return [];
  const auth = await accessToken(account, fetchFn);
  const dead: string[] = [];
  await Promise.all(tokens.map(async (token) => {
    try {
      const res = await fetchFn(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: "POST",
        headers: { Authorization: `Bearer ${auth}`, "Content-Type": "application/json" },
        // Data-only: the app's notification library builds the alert and keeps leadId for the tap.
        body: JSON.stringify({ message: { token, android: { priority: "HIGH" }, data: {
          title: "New lead",
          message: lead.channel ? `${lead.name} · ${lead.channel}` : lead.name,
          channelId: "leads",
          body: JSON.stringify({ leadId: lead.id }),
        } } }),
        signal: AbortSignal.timeout(10000),
      });
      if (res.status === 404) dead.push(token);
      else if (!res.ok) console.error("[push] send failed:", res.status, (await res.text()).slice(0, 300));
    } catch (err) {
      console.error("[push] send failed:", err);
    }
  }));
  return dead;
}
