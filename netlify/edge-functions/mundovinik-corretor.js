// Corretor do Mundo Vinik: repassa o texto ao LanguageTool (API pública, gratuita) quando o navegador
// não consegue falar com ele direto. Só atende quem entrou com a senha.
import { getStore } from "@netlify/blobs";
const COOKIE = "mundo_chave";
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const sha256 = async (t) => hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)));
const json = (d, status = 200) => new Response(JSON.stringify(d), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export default async (req) => {
  if (req.method !== "POST") return json({ erro: "método não permitido" }, 405);
  const m = (req.headers.get("cookie") || "").match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([a-f0-9]{64})"));
  const acesso = await getStore({ name: "mundovinik", consistency: "strong" }).get("acesso", { type: "json" });
  if (!m || !acesso || (await sha256(m[1])) !== acesso.resumo) return json({ erro: "acesso restrito" }, 401);
  const corpo = await req.text();
  if (corpo.length > 60000) return json({ erro: "texto grande demais" }, 413);
  const r = await fetch("https://api.languagetool.org/v2/check", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded", "Accept": "application/json" }, body: corpo });
  return new Response(await r.text(), { status: r.status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
};

export const config = { path: "/mundovinik/api/corretor" };
