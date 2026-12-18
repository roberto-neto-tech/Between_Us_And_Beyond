import { assertEquals, assertRejects } from "jsr:@std/assert@1";
import { limparFotosOrfas, limparFotosOrfasComErro, limparTudo, type ClienteLimpeza } from "./limpeza.ts";

/** Cliente falso: `orfas` é o que ainda está no bucket; remover tira de lá (a não ser que `preso`). */
function falso(orfas: string[], o: { erroRpc?: unknown; erroRemover?: unknown; preso?: boolean; recusados?: string[] } = {}) {
  const lotes: string[][] = [];
  let pedidos = 0;
  const sb: ClienteLimpeza = {
    rpc: (nome, args) => {
      pedidos++;
      if (nome !== "orphan_photos") throw new Error(nome);
      return Promise.resolve(o.erroRpc ? { data: null, error: o.erroRpc } : { data: orfas.slice(0, args.p_limit), error: null });
    },
    storage: {
      from: (balde) => ({
        remove: (caminhos) => {
          if (balde !== "photos") throw new Error(balde);
          lotes.push(caminhos);
          if (o.erroRemover) return Promise.resolve({ error: o.erroRemover });
          // o Storage recusa o lote inteiro se lá estiver um ficheiro recusado
          if (o.recusados && caminhos.some((c) => o.recusados!.includes(c))) return Promise.resolve({ error: new Error("recusado") });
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

Deno.test("limpar: um ficheiro que o Storage recusa sempre não segura os outros", async () => {
  const todos = nomes(250);
  const f = falso(todos, { recusados: [todos[3]] });
  const r = await limparFotosOrfasComErro(f.sb);
  assertEquals(r.apagadas, 249);
  assertEquals((r.erro as Error).message, "recusado");
  // o recusado foi tentado no lote e sozinho, e não volta a ser pedido nas voltas seguintes
  assertEquals(f.lotes.filter((l) => l.includes(todos[3])).length, 2);
  assertEquals(f.pedidos(), 2);
  await assertRejects(() => limparFotosOrfas(falso(nomes(5), { recusados: [nomes(5)[0]] }).sb), Error, "recusado");
});

Deno.test("limpar: erro ao listar a meio devolve o que já apagou e o erro, sem lançar", async () => {
  assertEquals(await limparFotosOrfasComErro(falso(nomes(3), { erroRpc: "bd" }).sb), { apagadas: 0, erro: "bd" });
});

/** Cliente falso para a limpeza completa: regista a ordem das chamadas. */
function falsoTudo(orfas: string[], o: { erroRemover?: unknown; erroBd?: unknown; resposta?: unknown } = {}) {
  const ordem: string[] = [];
  const sb = {
    rpc: (nome: string, args?: { p_limit: number }) => {
      ordem.push(nome);
      if (nome === "orphan_photos") return Promise.resolve({ data: orfas.slice(0, args?.p_limit ?? 0), error: null });
      if (nome === "daily_cleanup") return Promise.resolve(o.erroBd ? { data: null, error: o.erroBd } : { data: o.resposta ?? { spaces: 2, notifications: 5 }, error: null });
      throw new Error(nome);
    },
    storage: {
      from: () => ({
        remove: (caminhos: string[]) => {
          ordem.push("remove");
          if (o.erroRemover) return Promise.resolve({ error: o.erroRemover });
          orfas = orfas.filter((n) => !caminhos.includes(n));
          return Promise.resolve({ error: null });
        },
      }),
    },
  };
  return { sb, ordem };
}

Deno.test("limpar tudo: primeiro as fotos, só depois a base de dados", async () => {
  const f = falsoTudo(["e/u/a.jpg"]);
  assertEquals(await limparTudo(f.sb), { apagadas: 1, espacos: 2, avisos: 5, erroFotos: null });
  assertEquals(f.ordem, ["orphan_photos", "remove", "orphan_photos", "daily_cleanup"]);
});

Deno.test("limpar tudo: se as fotos falham, a base de dados é limpa na mesma e o erro vem à parte", async () => {
  const erro = new Error("storage");
  const f = falsoTudo(["e/u/a.jpg"], { erroRemover: erro });
  assertEquals(await limparTudo(f.sb), { apagadas: 0, espacos: 2, avisos: 5, erroFotos: erro });
  assertEquals(f.ordem.at(-1), "daily_cleanup");
  assertEquals(f.ordem.filter((o) => o === "daily_cleanup").length, 1);
});

Deno.test("limpar tudo: erro da base de dados lança; resposta estranha conta como zero", async () => {
  await assertRejects(() => limparTudo(falsoTudo([], { erroBd: new Error("bd") }).sb));
  assertEquals(await limparTudo(falsoTudo([], { resposta: "ok" }).sb), { apagadas: 0, espacos: 0, avisos: 0, erroFotos: null });
});
