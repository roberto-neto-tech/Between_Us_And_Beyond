#!/usr/bin/env node
// Migra o diário e os momentos da app antiga (cópia de segurança) para a app nativa (Supabase).
// Só trata dos argumentos e da ligação; o trabalho está em scripts/migracao/migrar.mjs.
import { parseArgs } from "node:util";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { migrar } from "./migracao/migrar.mjs";

const AJUDA = `Migrar para a app nativa — diário e momentos do Roberto e da Marina

Uso:
  node scripts/migrar-para-supabase.mjs --backup <pasta> --roberto <email> --marina <email> [--aplicar] [--substituir]

Opções:
  --backup <pasta>    A cópia de segurança (a pasta que tem "db" e "imagens"), ex.: backup
  --roberto <email>   Email com que o Roberto entrou na app nova
  --marina <email>    Email com que a Marina entrou na app nova
  --aplicar           Grava. Sem isto é só um ensaio: mostra o resumo e não escreve nada
  --substituir        Com --aplicar: repõe também o que foi mudado ou apagado na app nova e cria
                      os momentos em falta lá (apagados na app nova, ou que falharam antes)
  --help              Mostra esta ajuda

Ambiente (do projeto Supabase da app nova; nunca os guardes no repositório):
  SUPABASE_URL                 ex.: https://abcdefgh.supabase.co
  SUPABASE_SERVICE_ROLE_KEY    a chave "service_role" (Project Settings → API)

Antes: os dois já entraram na app nova e estão no mesmo espaço.
Pode correr várias vezes: o que já entrou não se duplica, e o que foi mudado ou apagado na app
nova fica como está (só --substituir o repõe; num momento, isso tira as fotos juntas na app nova).
As fotos vão como estão na cópia, mesmo as que têm mais de 1600 px de largura.
Migra o diário (com as metades já reveladas) e os momentos com as suas fotos.
Cartas, notas, caminhos, álbuns, músicas, mochila, objetivos e perguntas ficam na cópia de segurança.
Mais em scripts/README.md.`;

function sair(mensagem) {
  console.error(`✗ ${mensagem}`);
  process.exit(1);
}

async function carregarSupabase() {
  try { return await import("@supabase/supabase-js"); } catch {}
  try {
    // a app nativa já o tem instalado: serve o de mobile/node_modules
    const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
    const caminho = createRequire(join(raiz, "mobile", "package.json")).resolve("@supabase/supabase-js");
    return await import(pathToFileURL(caminho).href);
  } catch {}
  sair('Não encontrei o pacote "@supabase/supabase-js" (nem na raiz, nem em mobile/node_modules). '
    + 'Corre "cd mobile && npm install" e tenta outra vez.');
}

let args;
try {
  args = parseArgs({
    options: {
      backup: { type: "string" }, roberto: { type: "string" }, marina: { type: "string" },
      aplicar: { type: "boolean", default: false }, substituir: { type: "boolean", default: false },
      help: { type: "boolean", short: "h", default: false },
    },
  }).values;
} catch (e) {
  sair(`Não percebi os argumentos (${e.message}). Vê a ajuda com --help.`);
}

if (args.help) { console.log(AJUDA); process.exit(0); }

const emFalta = ["backup", "roberto", "marina"].filter((a) => !args[a]?.trim());
if (emFalta.length) sair(`Falta ${emFalta.map((a) => `--${a}`).join(", ")}. Vê a ajuda com --help.`);
for (const quem of ["roberto", "marina"])
  if (!/^\S+@\S+\.\S+$/.test(args[quem].trim())) sair(`--${quem} tem de ser um email (recebi "${args[quem]}").`);
if (args.substituir && !args.aplicar) console.log("Nota: --substituir só faz efeito com --aplicar; isto é um ensaio.");

const url = process.env.SUPABASE_URL?.trim();
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
const semAmbiente = [!url && "SUPABASE_URL", !chave && "SUPABASE_SERVICE_ROLE_KEY"].filter(Boolean);
if (semAmbiente.length)
  sair(`Falta ${semAmbiente.join(" e ")} no ambiente. Define-as com os valores do projeto Supabase da app nova `
    + "(Project Settings → API) e corre outra vez. Exemplo:\n"
    + "  SUPABASE_URL=https://….supabase.co SUPABASE_SERVICE_ROLE_KEY=… node scripts/migrar-para-supabase.mjs …");
if (!/^https?:\/\//.test(url)) sair("SUPABASE_URL tem de começar por https:// (ex.: https://abcdefgh.supabase.co).");

const { createClient } = await carregarSupabase();
const supabase = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });

console.log(args.aplicar ? "A migrar (a gravar)…" : "Ensaio da migração (não escreve nada)…");
try {
  const r = await migrar({
    supabase, backup: args.backup,
    emails: { roberto: args.roberto, marina: args.marina },
    aplicar: args.aplicar, substituir: args.substituir,
    log: (linha) => console.log(linha),
  });
  if (r.erros.length || r.problemas.length) process.exit(1);
  console.log(r.aplicado ? "✓ Migração feita." : "✓ Ensaio feito.");
} catch (e) {
  sair(e.message);
}
