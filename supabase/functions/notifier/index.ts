// BoromBoutik — fonction « notifier » : envoie des notifications sur les téléphones des commerçants (Web Push).
// Seul un admin de la plateforme (table plateforme_admins) peut l'appeler.
// Secrets à mettre dans Supabase (Edge Functions → Secrets) : VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

// Envoi de notifications Web Push (RFC 8291 « aes128gcm » + VAPID RFC 8292), uniquement avec WebCrypto.
const enc = new TextEncoder();
function b64uDec(s: string): Uint8Array {
  s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
  const bin = atob(s); const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64uEnc(b: Uint8Array): string {
  let s = ""; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function cat(...a: Uint8Array[]): Uint8Array {
  const n = a.reduce((s, x) => s + x.length, 0); const o = new Uint8Array(n); let i = 0;
  for (const x of a) { o.set(x, i); i += x.length; } return o;
}
async function hmac(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, data));
}
async function vapidJwt(endpoint: string, pub: string, priv: string, sujet: string): Promise<string> {
  const p = b64uDec(pub);
  const jwk = { kty: "EC", crv: "P-256", d: priv, x: b64uEnc(p.slice(1, 33)), y: b64uEnc(p.slice(33, 65)), ext: true };
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64uEnc(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64uEnc(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: sujet })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(head + "." + body)));
  return head + "." + body + "." + b64uEnc(sig);
}
async function chiffrer(p256dh: string, authB64: string, texte: string): Promise<Uint8Array> {
  const uaPub = b64uDec(p256dh), auth = b64uDec(authB64);
  const as = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", as.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, as.privateKey, 256));
  const prkKey = await hmac(auth, secret);
  const ikm = await hmac(prkKey, cat(enc.encode("WebPush: info\0"), uaPub, asPub, new Uint8Array([1])));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, cat(enc.encode("Content-Encoding: aes128gcm\0"), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, cat(enc.encode("Content-Encoding: nonce\0"), new Uint8Array([1])))).slice(0, 12);
  const k = await crypto.subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const clair = cat(enc.encode(texte), new Uint8Array([2]));
  const chiffre = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, k, clair));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, chiffre);
}
async function envoyerPush(sub: { endpoint: string; p256dh: string; auth: string }, texte: string,
  vapid: { pub: string; priv: string; sujet: string }, ttl = 86400): Promise<number> {
  const corps = await chiffrer(sub.p256dh, sub.auth, texte);
  const jwt = await vapidJwt(sub.endpoint, vapid.pub, vapid.priv, vapid.sujet);
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", "TTL": String(ttl), "Urgency": "normal", "Authorization": `vapid t=${jwt}, k=${vapid.pub}` },
    body: corps,
  });
  try { await r.arrayBuffer(); } catch (_) { /* */ }
  return r.status;
}


Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);
  try {
    const URL_SB = Deno.env.get("SUPABASE_URL")!;
    let pubKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    try { const keys = JSON.parse(Deno.env.get("SUPABASE_PUBLISHABLE_KEYS") ?? "{}"); pubKey = keys.default ?? Object.values(keys)[0] ?? pubKey; } catch (_) { /* clé anon */ }
    const auth = req.headers.get("Authorization") ?? "";
    const sbUser = createClient(URL_SB, pubKey as string, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await sbUser.auth.getUser();
    if (!user) return json({ error: "Non connecté" }, 401);
    const { data: admin } = await sbUser.rpc("est_admin_plateforme");
    if (!admin) return json({ error: "Réservé à l'admin BoromBoutik" }, 403);

    const VPUB = Deno.env.get("VAPID_PUBLIC_KEY") ?? "", VPRIV = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
    if (!VPUB || !VPRIV) return json({ error: "Clés VAPID manquantes dans les secrets Supabase" }, 500);

    const b = await req.json().catch(() => ({}));
    const titre = String(b.titre ?? "BoromBoutik").slice(0, 80);
    const message = String(b.message ?? "").slice(0, 300);
    const cible = String(b.cible ?? "moi");
    if (!message) return json({ error: "Message vide" }, 400);

    const sb = createClient(URL_SB, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
    let q = sb.from("push_abonnements").select("endpoint, p256dh, auth, commerce_id, user_id");
    if (cible === "moi") q = q.eq("user_id", user.id);
    else if (cible.startsWith("commerce:")) q = q.eq("commerce_id", cible.slice(9));
    const { data: subs, error } = await q;
    if (error) return json({ error: error.message }, 500);
    let liste = subs ?? [];
    if (cible === "vides") {
      const ids = [...new Set(liste.map((s) => s.commerce_id).filter(Boolean))];
      const pleins = new Set<string>();
      for (const id of ids) {
        const { count } = await sb.from("produits").select("id", { count: "exact", head: true }).eq("commerce_id", id);
        if ((count ?? 0) > 0) pleins.add(id as string);
      }
      liste = liste.filter((s) => s.commerce_id && !pleins.has(s.commerce_id));
    }

    const texte = JSON.stringify({ titre, message, url: String(b.url ?? "./") });
    const vapid = { pub: VPUB, priv: VPRIV, sujet: "mailto:boromboutik8@gmail.com" };
    let ok = 0, echec = 0, retires = 0;
    for (const s of liste) {
      try {
        const st = await envoyerPush(s, texte, vapid);
        if (st >= 200 && st < 300) ok++;
        else if (st === 404 || st === 410) { retires++; await sb.from("push_abonnements").delete().eq("endpoint", s.endpoint); }
        else echec++;
      } catch (_) { echec++; }
    }
    return json({ ok, echec, retires, total: liste.length });
  } catch (e) {
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
