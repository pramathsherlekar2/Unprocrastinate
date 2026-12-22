/**
 * Closed-app notifications (Web Push) for Unprocrastinate, on the free tier.
 *
 * How it works:
 *  1. Each phone/browser that turns on "notifications when the app is closed"
 *     saves its push address in Firestore: pushDevices/{id}.
 *  2. While the app is open, it writes the user's upcoming reminders for the
 *     next 7 days into pushQueue/{id} (title, body, sendAtMs).
 *  3. A free external scheduler (cron-job.org) calls GET /api/push/tick every
 *     few minutes. This server signs in as a dedicated "push bot" Firebase
 *     account (allowed by firestore.rules to read/delete only these two
 *     collections), sends what is due through Web Push, and deletes it.
 *
 * No Firebase Blaze plan, Cloud Functions, service-account keys or extra npm
 * packages needed: Web Push encryption (RFC 8291) and VAPID (RFC 8292) are
 * done with Node's built-in crypto below.
 * Secrets live in AI Studio environment variables, never in code:
 *   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:you@example.com),
 *   PUSH_BOT_EMAIL, PUSH_BOT_PASSWORD, PUSH_CRON_KEY
 */
import crypto from 'node:crypto';
import type { Express, Request, Response } from 'express';

interface PushConfig {
  apiKey?: string;
  projectId?: string;
  firestoreDatabaseId?: string;
}

interface QueueItem {
  name: string; // full document resource name
  uid: string;
  title: string;
  body: string;
  tag: string;
  url: string;
  sendAtMs: number;
}

interface Device {
  name: string;
  uid: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

type FsValue = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
};

const STALE_AFTER_MS = 3 * 60 * 60 * 1000; // don't deliver reminders more than 3 h late
const MAX_PER_TICK = 300;

// Not a secret: the same address is written in firestore.rules (isPushBot).
const DEFAULT_PUSH_BOT_EMAIL = 'pushbot.u98z0i@unprocrastinate-bot.app';

function env(name: string): string {
  const value = (process.env[name] ?? '').trim();
  if (!value && name === 'PUSH_BOT_EMAIL') return DEFAULT_PUSH_BOT_EMAIL;
  return value;
}

function pushConfigured(): boolean {
  return Boolean(
    env('VAPID_PUBLIC_KEY') && env('VAPID_PRIVATE_KEY') && env('PUSH_BOT_EMAIL') && env('PUSH_BOT_PASSWORD') && env('PUSH_CRON_KEY')
  );
}

function str(fields: Record<string, FsValue> | undefined, key: string): string {
  return String(fields?.[key]?.stringValue ?? '');
}

function num(fields: Record<string, FsValue> | undefined, key: string): number {
  const v = fields?.[key];
  if (!v) return 0;
  if (v.integerValue !== undefined) return Number(v.integerValue);
  if (v.doubleValue !== undefined) return Number(v.doubleValue);
  return 0;
}

function safeEqual(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb) && a.length === b.length;
}

/* ---------------- Web Push crypto (RFC 8291 + RFC 8292), no dependencies ---------------- */

function b64urlToBuf(s: string): Buffer {
  return Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function bufToB64url(b: Buffer): string {
  return b.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function hmac(key: Buffer, data: Buffer): Buffer {
  return crypto.createHmac('sha256', key).update(data).digest();
}

/** aes128gcm-encrypts a payload for one browser subscription. */
export function encryptPushPayload(
  uaPublicB64: string,
  authSecretB64: string,
  plaintext: Buffer,
  fixed?: { asPrivateJwkD?: string; salt?: Buffer }
): Buffer {
  const uaPublic = b64urlToBuf(uaPublicB64);
  const authSecret = b64urlToBuf(authSecretB64);
  const ecdh = crypto.createECDH('prime256v1');
  if (fixed?.asPrivateJwkD) ecdh.setPrivateKey(b64urlToBuf(fixed.asPrivateJwkD));
  else ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey();
  const ecdhSecret = ecdh.computeSecret(uaPublic);
  const salt = fixed?.salt ?? crypto.randomBytes(16);

  const prkKey = hmac(authSecret, ecdhSecret);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPublic, asPublic, Buffer.from([1])]);
  const ikm = hmac(prkKey, keyInfo);
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);

  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const body = Buffer.concat([cipher.update(Buffer.concat([plaintext, Buffer.from([2])])), cipher.final(), cipher.getAuthTag()]);

  const header = Buffer.alloc(16 + 4 + 1);
  salt.copy(header, 0);
  header.writeUInt32BE(4096, 16);
  header.writeUInt8(asPublic.length, 20);
  return Buffer.concat([header, asPublic, body]);
}

let vapidKeyObject: crypto.KeyObject | null = null;
function vapidPrivateKey(): crypto.KeyObject {
  if (vapidKeyObject) return vapidKeyObject;
  const pub = b64urlToBuf(env('VAPID_PUBLIC_KEY'));
  vapidKeyObject = crypto.createPrivateKey({
    format: 'jwk',
    key: {
      kty: 'EC',
      crv: 'P-256',
      d: env('VAPID_PRIVATE_KEY'),
      x: bufToB64url(pub.subarray(1, 33)),
      y: bufToB64url(pub.subarray(33, 65)),
    },
  });
  return vapidKeyObject;
}

function vapidAuthHeader(endpoint: string): string {
  const aud = new URL(endpoint).origin;
  const header = bufToB64url(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = bufToB64url(
    Buffer.from(
      JSON.stringify({
        aud,
        exp: Math.floor(Date.now() / 1000) + 12 * 60 * 60,
        sub: env('VAPID_SUBJECT') || 'mailto:hello@unprocrastinate.app',
      })
    )
  );
  const unsigned = `${header}.${claims}`;
  const sig = crypto.sign('sha256', Buffer.from(unsigned), { key: vapidPrivateKey(), dsaEncoding: 'ieee-p1363' });
  return `vapid t=${unsigned}.${bufToB64url(sig)}, k=${env('VAPID_PUBLIC_KEY')}`;
}

/** Sends one encrypted push message. Returns the push service's HTTP status. */
async function sendWebPush(dev: { endpoint: string; p256dh: string; auth: string }, payload: string): Promise<number> {
  const body = encryptPushPayload(dev.p256dh, dev.auth, Buffer.from(payload, 'utf8'));
  const res = await fetch(dev.endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Encoding': 'aes128gcm',
      TTL: String(60 * 60),
      Urgency: 'high',
      Authorization: vapidAuthHeader(dev.endpoint),
    },
    body,
  });
  return res.status;
}

export function registerPushRoutes(app: Express, cfg: PushConfig): void {
  const projectId = cfg.projectId ?? '';
  const databaseId = cfg.firestoreDatabaseId || '(default)';
  const docsBase = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/${databaseId}/documents`;


  let botToken: { idToken: string; expiresAt: number } | null = null;
  const getBotToken = async (): Promise<string> => {
    if (botToken && botToken.expiresAt > Date.now() + 60_000) return botToken.idToken;
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(cfg.apiKey ?? '')}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: env('PUSH_BOT_EMAIL'), password: env('PUSH_BOT_PASSWORD'), returnSecureToken: true }),
      }
    );
    const data = (await res.json()) as { idToken?: string; expiresIn?: string; error?: { message?: string } };
    if (!res.ok || !data.idToken) throw new Error(`push bot sign-in failed: ${data.error?.message ?? res.status}`);
    botToken = { idToken: data.idToken, expiresAt: Date.now() + Number(data.expiresIn ?? 3600) * 1000 };
    return data.idToken;
  };

  const runQuery = async (token: string, structuredQuery: unknown) => {
    const res = await fetch(`${docsBase}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ structuredQuery }),
    });
    const rows = (await res.json()) as Array<{ document?: { name: string; fields?: Record<string, FsValue> } }> | { error?: { message?: string } };
    if (!res.ok || !Array.isArray(rows)) {
      throw new Error(`firestore query failed: ${(rows as { error?: { message?: string } }).error?.message ?? res.status}`);
    }
    return rows.filter((r) => r.document).map((r) => r.document!);
  };

  const deleteDocByName = async (token: string, name: string) => {
    await fetch(`https://firestore.googleapis.com/v1/${name}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => undefined);
  };

  // Public key for the browser to subscribe with (safe to share).
  app.get('/api/push/config', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    // Names only (never values), so setup problems are easy to spot.
    const missing = ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY', 'PUSH_BOT_EMAIL', 'PUSH_BOT_PASSWORD', 'PUSH_CRON_KEY'].filter(
      (n) => !env(n)
    );
    res.json({
      enabled: pushConfigured(),
      publicKey: pushConfigured() ? env('VAPID_PUBLIC_KEY') : null,
      ...(missing.length ? { missing } : {}),
    });
  });

  let ticking = false;
  // Called by the external scheduler: /api/push/tick?key=PUSH_CRON_KEY
  app.get('/api/push/tick', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!pushConfigured()) {
      res.status(503).json({ ok: false, error: 'push not configured' });
      return;
    }
    const key = String(req.query.key ?? req.header('x-push-key') ?? '');
    if (!key || !safeEqual(key, env('PUSH_CRON_KEY'))) {
      res.status(403).json({ ok: false });
      return;
    }
    if (ticking) {
      res.json({ ok: true, skipped: 'busy' });
      return;
    }
    ticking = true;
    const now = Date.now();
    let sent = 0;
    let dropped = 0;
    let goneDevices = 0;
    try {
      const token = await getBotToken();

      const dueDocs = await runQuery(token, {
        from: [{ collectionId: 'pushQueue' }],
        where: { fieldFilter: { field: { fieldPath: 'sendAtMs' }, op: 'LESS_THAN_OR_EQUAL', value: { integerValue: String(now) } } },
        orderBy: [{ field: { fieldPath: 'sendAtMs' }, direction: 'ASCENDING' }],
        limit: MAX_PER_TICK,
      });
      const items: QueueItem[] = dueDocs.map((d) => ({
        name: d.name,
        uid: str(d.fields, 'uid'),
        title: str(d.fields, 'title'),
        body: str(d.fields, 'body'),
        tag: str(d.fields, 'tag'),
        url: str(d.fields, 'url') || '/',
        sendAtMs: num(d.fields, 'sendAtMs'),
      }));

      const uids = [...new Set(items.map((i) => i.uid).filter(Boolean))];
      const devicesByUid = new Map<string, Device[]>();
      for (let i = 0; i < uids.length; i += 30) {
        const chunk = uids.slice(i, i + 30);
        const devDocs = await runQuery(token, {
          from: [{ collectionId: 'pushDevices' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'uid' },
              op: 'IN',
              value: { arrayValue: { values: chunk.map((u) => ({ stringValue: u })) } },
            },
          },
          limit: 300,
        });
        for (const d of devDocs) {
          const dev: Device = {
            name: d.name,
            uid: str(d.fields, 'uid'),
            endpoint: str(d.fields, 'endpoint'),
            p256dh: str(d.fields, 'p256dh'),
            auth: str(d.fields, 'auth'),
          };
          if (!dev.endpoint.startsWith('https://')) continue;
          devicesByUid.set(dev.uid, [...(devicesByUid.get(dev.uid) ?? []), dev]);
        }
      }

      const deadDevices = new Set<string>();
      for (const item of items) {
        if (now - item.sendAtMs <= STALE_AFTER_MS) {
          const payload = JSON.stringify({
            title: item.title.slice(0, 120),
            body: item.body.slice(0, 240),
            tag: item.tag.slice(0, 120),
            url: item.url.startsWith('/') ? item.url.slice(0, 200) : '/',
          });
          for (const dev of devicesByUid.get(item.uid) ?? []) {
            if (deadDevices.has(dev.name)) continue;
            try {
              const status = await sendWebPush(dev, payload);
              if (status === 404 || status === 410) deadDevices.add(dev.name);
              else if (status >= 200 && status < 300) sent++;
            } catch {
              // network hiccup with the push service: the reminder is skipped, not retried
            }
          }
        } else {
          dropped++;
        }
        await deleteDocByName(token, item.name);
      }
      for (const name of deadDevices) {
        await deleteDocByName(token, name);
        goneDevices++;
      }
      res.json({ ok: true, due: items.length, sent, dropped, goneDevices });
    } catch (err) {
      console.error('push tick error', err instanceof Error ? err.message : err);
      res.status(500).json({ ok: false, error: 'tick failed — check server logs' });
    } finally {
      ticking = false;
    }
  });
}
