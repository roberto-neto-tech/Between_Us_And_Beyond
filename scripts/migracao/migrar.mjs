// O trabalho da migração: lê a cópia de segurança, encontra o espaço dos dois na app nova,
// compara com o que já lá está e (só com `aplicar`) grava. O cliente Supabase vem de fora,
// para se poder testar com um falso (test/migracao/supabase-falso.mjs).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { converterDiario, converterMomentos, problemasDiario, problemasMomentos, problemasDocumentos } from "./converter.mjs";

export const MIGRADAS = ["diario", "momentos"];
const BUCKET = "photos";
const LOTE = 100;
const PAGINA = 1000;

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

/** Frase do resumo, ex.: "91 dias → 178 metades; 4 momentos; 14 imagens". */
export function fraseResumo({ dias, metades, momentos, imagens }) {
  return `${plural(dias, "dia", "dias")} → ${plural(metades, "metade", "metades")}; `
    + `${plural(momentos, "momento", "momentos")}; ${plural(imagens, "imagem", "imagens")}`;
}

function lerColecao(pastaDb, nome) {
  const pasta = join(pastaDb, nome);
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta)
    .filter((f) => f.endsWith(".json") && !f.startsWith("."))
    .sort()
    .map((f) => {
      let doc;
      try { doc = JSON.parse(readFileSync(join(pasta, f), "utf8")); }
      catch { throw new Error(`Não consegui ler ${join(pasta, f)}: não é JSON válido. Volta a exportar esse documento.`); }
      return { ...doc, id: f.slice(0, -".json".length) };
    });
}

/**
 * Lê `db/diario` e `db/momentos` de uma cópia de segurança (`<pasta>/db/<coleção>/<id>.json`,
 * `<pasta>/imagens/<id>.jpg`). O id de cada documento é o nome do ficheiro.
 * @param {string} pasta
 */
export function lerBackup(pasta) {
  const db = join(pasta, "db");
  if (!existsSync(join(db, "diario")))
    throw new Error(`Não encontrei ${join(db, "diario")}. Passa em --backup a pasta da cópia de segurança (a que tem "db" e "imagens").`);
  const outras = readdirSync(db)
    .filter((n) => !n.startsWith(".") && !MIGRADAS.includes(n) && statSync(join(db, n)).isDirectory())
    .sort();
  return { diario: lerColecao(db, "diario"), momentos: lerColecao(db, "momentos"), outras, imagens: join(pasta, "imagens") };
}

const falhou = (oQue, error) => new Error(`${oQue}: ${error.message ?? error}`);

/**
 * Encontra as duas contas pelo email e confirma que estão juntas no mesmo espaço ativo e aberto.
 * @returns {Promise<{ids: {roberto: string, marina: string}, espacoId: string}>}
 */
export async function encontrarEspaco(supabase, emails) {
  const quer = { roberto: emails.roberto.trim().toLowerCase(), marina: emails.marina.trim().toLowerCase() };
  if (quer.roberto === quer.marina)
    throw new Error("Os emails do Roberto e da Marina têm de ser diferentes (um por conta).");

  const ids = {};
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw falhou("Não consegui ler as contas (confirma SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY)", error);
    const users = data?.users ?? [];
    for (const u of users) {
      const email = (u.email ?? "").toLowerCase();
      for (const quem of ["roberto", "marina"]) if (email === quer[quem]) ids[quem] = u.id;
    }
    // só uma página vazia quer dizer "acabou": o servidor pode devolver menos do que se pede
    if (users.length === 0 || (ids.roberto && ids.marina)) break;
  }
  for (const quem of ["roberto", "marina"])
    if (!ids[quem])
      throw new Error(`Não encontrei nenhuma conta com o email ${quer[quem]}. Confirma o email com que entrou na app nova.`);

  const { data: membros, error } = await supabase.from("members").select("space_id,user_id,status")
    .in("user_id", [ids.roberto, ids.marina]).eq("status", "active");
  if (error) throw falhou("Não consegui ler os espaços", error);
  const de = (id) => membros.find((m) => m.user_id === id)?.space_id;
  const [eR, eM] = [de(ids.roberto), de(ids.marina)];
  if (!eR || !eM)
    throw new Error(`${!eR ? "O Roberto" : "A Marina"} ainda não tem um espaço ativo na app nova. `
      + "Um cria o espaço, o outro entra com o código, e depois corre-se isto outra vez.");
  if (eR !== eM)
    throw new Error("O Roberto e a Marina não estão no mesmo espaço. Um dos dois tem de entrar no espaço do outro com o código de convite.");

  const { data: espaco, error: erroEspaco } = await supabase.from("spaces").select("id,closed").eq("id", eR).maybeSingle();
  if (erroEspaco) throw falhou("Não consegui ler o espaço", erroEspaco);
  if (!espaco) throw new Error("O espaço dos dois já não existe. Criem um novo na app e corram isto outra vez.");
  if (espaco.closed) throw new Error("O espaço dos dois está fechado. Criem um novo na app e corram isto outra vez.");
  return { ids, espacoId: eR };
}

async function lerTudo(consulta, oQue) {
  const linhas = [];
  for (;;) {
    const { data, error } = await consulta().range(linhas.length, linhas.length + PAGINA - 1);
    if (error) throw falhou(`Não consegui ler ${oQue} da app nova`, error);
    if (!data.length) return linhas; // o servidor pode limitar as linhas por pedido: só uma página vazia é o fim
    linhas.push(...data);
  }
}

const ehJpeg = (bytes) => bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
/** O limite do bucket `photos` (`file_size_limit`): 5 MB. */
export const MAX_BYTES_FOTO = 5 * 1024 * 1024;
/** Tamanho em MB com uma casa, arredondado para cima (5 MB e 1 byte aparece como 5,1). */
const megas = (n) => (Math.ceil((n / (1024 * 1024)) * 10) / 10).toFixed(1).replace(".", ",");
const CAMPOS_MOMENTO = ["author_id", "title", "day", "category", "location", "body", "photos", "extra"];

/**
 * Migra o diário e os momentos de `backup` para o espaço do Roberto e da Marina.
 * Sem `aplicar` é um ensaio: lê e compara, não escreve. Pode correr as vezes que for preciso:
 * o que já lá está igual não é tocado; o que foi mudado na app nova só é reposto com `substituir`.
 * Momentos: na app nova apagar é a sério (a linha desaparece). Por isso, quando o espaço já tem
 * momentos migrados, um momento antigo que lá não esteja conta como "em falta" (apagado na app
 * nova, ou falhou numa corrida anterior) e só volta a ser criado com `substituir`.
 *
 * @param {object} o
 * @param {object} o.supabase   cliente com a chave de serviço (ou o falso dos testes)
 * @param {string} o.backup     pasta da cópia de segurança
 * @param {{roberto: string, marina: string}} o.emails
 * @param {boolean} [o.aplicar]
 * @param {boolean} [o.substituir]
 * @param {(linha: string) => void} [o.log]
 */
export async function migrar({ supabase, backup, emails, aplicar = false, substituir = false, log = console.log }) {
  const copia = lerBackup(backup);
  const { ids, espacoId } = await encontrarEspaco(supabase, emails);
  log("Contas encontradas e juntas no mesmo espaço.");

  // 1. Converter e verificar tudo antes de escrever o que quer que seja.
  const linhasDiario = converterDiario(copia.diario.map((d) => ({ ...d, date: d.date ?? d.id })), ids, espacoId);
  const itens = converterMomentos(copia.momentos, ids, espacoId);
  const problemas = [...problemasDocumentos(copia.diario, copia.momentos), ...problemasDiario(linhasDiario), ...problemasMomentos(itens)];
  for (const d of copia.diario)
    if (d.date !== undefined && d.date !== d.id) problemas.push(`Diário: o ficheiro ${d.id}.json tem lá dentro outra data (${d.date}).`);

  const bytes = new Map(); // id da imagem -> Buffer
  for (const { linha, imagens } of itens) {
    for (const id of imagens) {
      const ficheiro = join(copia.imagens, `${id}.jpg`);
      if (!existsSync(ficheiro)) { problemas.push(`Momento "${linha.legacy_id}": falta a imagem ${id}.jpg em ${copia.imagens}.`); continue; }
      const conteudo = readFileSync(ficheiro);
      if (!ehJpeg(conteudo)) { problemas.push(`Momento "${linha.legacy_id}": a imagem ${id}.jpg não é um JPEG.`); continue; }
      if (conteudo.length > MAX_BYTES_FOTO) {
        problemas.push(`Momento "${linha.legacy_id}": a imagem ${id}.jpg tem ${megas(conteudo.length)} MB e o limite é 5 MB. Reduz a foto e corre outra vez.`);
        continue;
      }
      bytes.set(id, conteudo);
    }
  }

  const resumo = {
    dias: copia.diario.length,
    metades: linhasDiario.length,
    momentos: itens.length,
    imagens: new Set(itens.flatMap((i) => i.imagens)).size,
  };
  log(`Na cópia de segurança: ${fraseResumo(resumo)}.`);
  if (copia.outras.length)
    log(`Não migrado nesta versão (fica na cópia de segurança): ${copia.outras.join(", ")}.`);

  // 2. Comparar com o que já está na app nova.
  const haDiario = await lerTudo(
    () => supabase.from("diary_entries").select("author_id,day,body,deleted").eq("space_id", espacoId).order("day").order("author_id"),
    "o diário");
  const haMomentos = await lerTudo(
    () => supabase.from("moments").select(`legacy_id,${CAMPOS_MOMENTO.join(",")}`).eq("space_id", espacoId)
      .not("legacy_id", "is", null).order("legacy_id"),
    "os momentos");

  const porChave = new Map(haDiario.map((l) => [`${l.author_id}/${l.day}`, l]));
  const diario = { novos: [], iguais: [], diferentes: [] };
  for (const l of linhasDiario) {
    const ha = porChave.get(`${l.author_id}/${l.day}`);
    if (!ha) diario.novos.push(l);
    else if (!ha.deleted && ha.body === l.body) diario.iguais.push(l);
    else diario.diferentes.push(l);
  }
  const porLegado = new Map(haMomentos.map((m) => [m.legacy_id, m]));
  const momentos = { novos: [], iguais: [], diferentes: [], emFalta: [] };
  const jaHouveMigracao = haMomentos.length > 0;
  for (const item of itens) {
    const ha = porLegado.get(item.linha.legacy_id);
    if (!ha) (jaHouveMigracao ? momentos.emFalta : momentos.novos).push(item);
    else if (CAMPOS_MOMENTO.every((c) => isDeepStrictEqual(ha[c], item.linha[c]))) momentos.iguais.push(item);
    else momentos.diferentes.push(item);
  }

  const conta = (g) => Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.length]));
  log(`Diário: ${diario.novos.length} por entrar, ${diario.iguais.length} já lá estão iguais, ${diario.diferentes.length} diferentes na app nova.`);
  log(`Momentos: ${momentos.novos.length} por entrar, ${momentos.iguais.length} já lá estão iguais, ${momentos.diferentes.length} diferentes na app nova, ${momentos.emFalta.length} em falta na app nova.`);
  const nomeDe = (autorId) => (autorId === ids.marina ? "Marina" : "Roberto");
  if (diario.diferentes.length || momentos.diferentes.length) {
    log(substituir
      ? "Com --substituir, o que está diferente na app nova volta a ficar como na cópia de segurança:"
      : "O que foi mudado (ou apagado) na app nova fica como está. Para repor o da cópia de segurança, junta --substituir:");
    for (const l of diario.diferentes) log(`  · diário de ${l.day} (${nomeDe(l.author_id)})`);
    for (const { linha } of momentos.diferentes) {
      const fotosNovas = porLegado.get(linha.legacy_id).photos?.filter((f) => !linha.photos.includes(f)).length ?? 0;
      log(`  · momento "${linha.legacy_id}"` + (fotosNovas
        ? ` (+${plural(fotosNovas, "foto", "fotos")} na app nova: com --substituir ${fotosNovas === 1 ? "deixa" : "deixam"} de aparecer no momento)` : ""));
    }
  }
  if (momentos.emFalta.length) {
    log(substituir
      ? "Com --substituir, os momentos em falta na app nova (apagados lá, ou que falharam antes) voltam a ser criados:"
      : "Momentos em falta na app nova (apagados lá, ou que falharam numa corrida anterior). Ficam de fora; para os criar outra vez, junta --substituir:");
    for (const { linha } of momentos.emFalta) log(`  · momento "${linha.legacy_id}"`);
  }

  const resultado = {
    resumo, problemas, aplicado: false, naoMigradas: copia.outras,
    diario: conta(diario), momentos: conta(momentos),
    gravado: { metades: 0, momentos: 0, imagens: 0 }, erros: [],
  };

  if (problemas.length) {
    const texto = `Há ${plural(problemas.length, "problema", "problemas")} na cópia de segurança. Nada foi escrito. Corrige e corre outra vez:\n`
      + problemas.map((p) => `  · ${p}`).join("\n");
    if (aplicar) throw new Error(texto);
    log(texto);
    return resultado;
  }
  if (!aplicar) {
    log("Isto foi só um ensaio: nada foi escrito. Para gravar, junta --aplicar.");
    return resultado;
  }

  // 3. Diário, em lotes. Um lote que falhe não impede os outros.
  // O que é novo entra com "se já existir, não mexe" (alguém pode ter escrito entretanto);
  // só o caminho do --substituir escreve por cima.
  const gravarDiario = async (linhas, extra, ignoreDuplicates) => {
    for (let i = 0; i < linhas.length; i += LOTE) {
      const lote = linhas.slice(i, i + LOTE);
      const { error } = await supabase.from("diary_entries")
        .upsert(lote.map((l) => ({ ...l, ...extra })), { onConflict: "space_id,author_id,day", ignoreDuplicates });
      if (error) {
        resultado.erros.push(`Diário, dias ${lote[0].day} a ${lote.at(-1).day} (${lote.length} metades): ${error.message}`);
        continue;
      }
      resultado.gravado.metades += lote.length;
      log(`Diário: ${resultado.gravado.metades} metades gravadas…`);
    }
  };
  await gravarDiario(diario.novos, {}, true);
  if (substituir) await gravarDiario(diario.diferentes, { deleted: false, updated_at: new Date().toISOString() }, false);

  // 4. Momentos, um a um: primeiro as fotos, só depois a linha (nunca um momento sem as suas fotos).
  const soSeNaoExistir = new Set(momentos.novos);
  const porGravar = [...momentos.novos, ...(substituir ? [...momentos.emFalta, ...momentos.diferentes] : [])];
  const enviadas = new Set();
  let n = 0;
  for (const item of porGravar) {
    const { linha, imagens } = item;
    n++;
    try {
      for (const [i, id] of imagens.entries()) {
        const caminho = linha.photos[i];
        if (enviadas.has(caminho)) continue;
        const { error } = await supabase.storage.from(BUCKET)
          .upload(caminho, bytes.get(id), { upsert: true, contentType: "image/jpeg" });
        if (error) throw falhou(`a imagem ${id}.jpg não foi enviada`, error);
        enviadas.add(caminho);
        resultado.gravado.imagens++;
      }
      const { error } = await supabase.from("moments").upsert([linha], { onConflict: "space_id,legacy_id", ignoreDuplicates: soSeNaoExistir.has(item) });
      if (error) throw falhou("as fotos foram enviadas mas o momento não ficou gravado", error);
      resultado.gravado.momentos++;
      log(`Momento ${n}/${porGravar.length} ("${linha.legacy_id}"): ${plural(imagens.length, "foto", "fotos")}, gravado.`);
    } catch (e) {
      resultado.erros.push(`Momento "${linha.legacy_id}": ${e.message}`);
      log(`Momento ${n}/${porGravar.length} ("${linha.legacy_id}"): falhou, sigo para o próximo.`);
    }
  }

  resultado.aplicado = true;
  const g = resultado.gravado;
  log(`Gravado: ${plural(g.metades, "metade", "metades")} do diário, ${plural(g.momentos, "momento", "momentos")}, ${plural(g.imagens, "imagem", "imagens")}.`);
  if (resultado.erros.length) {
    log(`${plural(resultado.erros.length, "coisa falhou", "coisas falharam")}:`);
    for (const e of resultado.erros) log(`  · ${e}`);
    log("Corre outra vez com os mesmos argumentos: o que já entrou não se duplica. "
      + "Um momento que falhou aparece depois como \"em falta\": para o criar, junta --substituir.");
  }
  return resultado;
}
