import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { limparFotosOrfas, type ClienteLimpeza } from "./limpeza.ts";

/** Cliente falso: `orfas` é o que ainda está no bucket; remover tira de lá (a não ser que `preso`). */
function falso(orfas: string[], o: { erroRpc?: unknown; erroRemover?: unknown; preso?: boolean } = {}) {
  const lotes: string[][] = [];
  let pedidos = 0;
  const sb: ClienteLimpeza = {
    rpc: (nome, args) => {
      pedidos++;
      if (nome !== "fotos_orfas") throw new Error(nome);
      return Promise.resolve(o.erroRpc ? { data: null, error: o.erroRpc } : { data: orfas.slice(0, args.p_limite), error: null });
    },
    storage: {
      from: (balde) => ({
        remove: (caminhos) => {
          if (balde !== "fotos") throw new Error(balde);
          lotes.push(caminhos);
          if (o.erroRemover) return Promise.resolve({ error: o.erroRemover });
          if (!o.preso) orfas = orfas.filter((n) => !caminhos.includes(n));
          return Promise.resolve({ error: null });
        },
      }),
    },
  };
  return { sb, lotes, pedidos: () => pedidos };
}

const nomes = (n: number) => Array.from({ length: n }, (_, i) => `e/u/${String(i).padStart(4, "0")}.jpg`);

Deno.test("limpar: sem órfãs não apaga nada (pode correr todos os dias)", async () => {
  const f = falso([]);
  assertEquals(await limparFotosOrfas(f.sb), 0);
  assertEquals(f.lotes, []);
});

Deno.test("limpar: apaga tudo em lotes de 100 e volta a perguntar até não haver mais", async () => {
  const f = falso(nomes(1250));
  assertEquals(await limparFotosOrfas(f.sb), 1250);
  assertEquals(f.lotes.length, 13);
  assertEquals(f.lotes.every((l) => l.length <= 100), true);
  assertEquals(new Set(f.lotes.flat()).size, 1250);
  assertEquals(f.pedidos(), 3);
});

Deno.test("limpar: se listar ou apagar falhar, falha (a corrida seguinte recomeça)", async () => {
  await assertRejects(() => limparFotosOrfas(falso(nomes(3), { erroRpc: new Error("bd") }).sb), Error, "bd");
  await assertRejects(() => limparFotosOrfas(falso(nomes(3), { erroRemover: new Error("storage") }).sb), Error, "storage");
});

Deno.test("limpar: se os ficheiros não saírem da lista, pára ao fim de 20 voltas", async () => {
  const f = falso(nomes(5), { preso: true });
  await limparFotosOrfas(f.sb);
  assertEquals(f.pedidos(), 20);
});
