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

// Apaga tudo em fotos/{espaco}/{user}/ (paginado, lotes de 100).
export async function apagarFotos(sb: SupabaseClient, espaco: string, user: string): Promise<void> {
  const prefixo = `${espaco}/${user}`;
  const balde = sb.storage.from("fotos");
  for (;;) {
    const { data, error } = await balde.list(prefixo, { limit: 1000 });
    if (error) throw error;
    const ficheiros = (data ?? []).filter((o) => o.id !== null).map((o) => `${prefixo}/${o.name}`);
    if (ficheiros.length === 0) return;
    for (let i = 0; i < ficheiros.length; i += 100) {
      const { error: e2 } = await balde.remove(ficheiros.slice(i, i + 100));
      if (e2) throw e2;
    }
  }
}

// Sai de um espaço: apaga as fotos e limpa a BD.
export async function sairDe(sb: SupabaseClient, espaco: string, user: string): Promise<void> {
  await apagarFotos(sb, espaco, user);
  const { error } = await sb.rpc("sair_do_espaco_bd", { p_user: user, p_espaco: espaco });
  if (error) throw error;
}
