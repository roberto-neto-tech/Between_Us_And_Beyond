import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { sairDe, type ClienteSaida } from "./sair.ts";

type Opcoes = { erroBd?: unknown; erroListar?: unknown; erroRemover?: unknown; ficheiros?: string[] };

/** Cliente falso que regista a ordem das chamadas. */
function falso(o: Opcoes = {}) {
  const chamadas: string[] = [];
  let restantes = (o.ficheiros ?? ["a.jpg", "b.jpg"]).map((name) => ({ id: "x", name }));
  const sb: ClienteSaida = {
    rpc: (nome, args) => {
      chamadas.push(`rpc:${nome}:${args.p_espaco}:${args.p_user}`);
      return Promise.resolve({ error: o.erroBd ?? null });
    },
    storage: {
      from: (balde) => ({
        list: (prefixo) => {
          chamadas.push(`list:${balde}:${prefixo}`);
          return Promise.resolve(o.erroListar ? { data: null, error: o.erroListar } : { data: restantes, error: null });
        },
        remove: (caminhos) => {
          chamadas.push(`remove:${caminhos.join(",")}`);
          if (o.erroRemover) return Promise.resolve({ error: o.erroRemover });
          restantes = [];
          return Promise.resolve({ error: null });
        },
      }),
    },
  };
  return { sb, chamadas };
}

const calado = { error: () => {} };

Deno.test("sairDe: primeiro a base de dados, depois as fotos", async () => {
  const { sb, chamadas } = falso();
  await sairDe(sb, "e1", "u1", calado);
  assertEquals(chamadas, ["rpc:sair_do_espaco_bd:e1:u1", "list:fotos:e1/u1", "remove:e1/u1/a.jpg,e1/u1/b.jpg", "list:fotos:e1/u1"]);
});

Deno.test("sairDe: se a base de dados falhar, falha e não toca nas fotos", async () => {
  const { sb, chamadas } = falso({ erroBd: new Error("sem_espaco") });
  await assertRejects(() => sairDe(sb, "e1", "u1", calado), Error, "sem_espaco");
  assertEquals(chamadas, ["rpc:sair_do_espaco_bd:e1:u1"]);
});

Deno.test("sairDe: se apagar as fotos falhar, regista e conta como saída feita", async () => {
  for (const o of [{ erroListar: new Error("storage") }, { erroRemover: new Error("storage") }]) {
    const { sb } = falso(o);
    const registos: unknown[][] = [];
    await sairDe(sb, "e1", "u1", { error: (...a) => registos.push(a) });
    assertEquals(registos.length, 1);
  }
});
