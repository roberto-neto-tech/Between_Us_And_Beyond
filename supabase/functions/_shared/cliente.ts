import { createClient, type SupabaseClient, type User } from "jsr:@supabase/supabase-js@2";

export function clienteServico(): SupabaseClient {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function json(corpo: unknown, status = 200): Response {
  return new Response(JSON.stringify(corpo), { status, headers: { "content-type": "application/json" } });
}

export function token(req: Request): string | null {
  const m = /^Bearer\s+(.+)$/i.exec(req.headers.get("authorization") ?? "");
  return m ? m[1] : null;
}

// Valida o JWT do utilizador; devolve null se inválido.
export async function utilizador(sb: SupabaseClient, req: Request): Promise<User | null> {
  const t = token(req);
  if (!t) return null;
  const { data, error } = await sb.auth.getUser(t);
  return error || !data.user ? null : data.user;
}

export { apagarFotos, sairDe } from "./sair.ts";
