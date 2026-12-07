// Corre os *.test.sql num Postgres local descartável (sem Docker).
import { spawnSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, chmodSync, chownSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const aqui = dirname(fileURLToPath(import.meta.url));
const migracoes = join(aqui, "..", "migrations");
const filtro = process.argv[2] || "";
const root = process.getuid && process.getuid() === 0;

function bindir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const r = spawnSync("pg_config", ["--bindir"], { encoding: "utf8" });
  if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  for (const d of ["/usr/lib/postgresql/16/bin", "/opt/homebrew/opt/postgresql@16/bin", "/usr/local/opt/postgresql@16/bin"])
    if (existsSync(join(d, "initdb"))) return d;
  console.error("Não encontrei o PostgreSQL. Instala o postgresql@16 ou define PG_BIN.");
  process.exit(2);
}
const bin = bindir();
const pre = root ? ["runuser", "-u", "postgres", "--"] : [];
const cmd = (nome, args) => [...pre, join(bin, nome), ...args];
function run(nome, args, opts = {}) {
  const [c, ...a] = cmd(nome, args);
  return spawnSync(c, a, { encoding: "utf8", ...opts });
}

const tmp = mkdtempSync(join(tmpdir(), "bu-pg-"));
if (root) { const u = spawnSync("id", ["-u", "postgres"], { encoding: "utf8" }).stdout.trim(); const g = spawnSync("id", ["-g", "postgres"], { encoding: "utf8" }).stdout.trim(); chownSync(tmp, +u, +g); }
chmodSync(tmp, 0o755);
const dados = join(tmp, "dados");
const sock = join(tmp, "sock");
let servidor;

function desligar() {
  if (servidor) run("pg_ctl", ["-D", dados, "-m", "immediate", "-w", "stop"]);
  try { rmSync(tmp, { recursive: true, force: true }); } catch {}
}
process.on("SIGINT", () => { desligar(); process.exit(130); });
process.on("SIGTERM", () => { desligar(); process.exit(143); });

async function main() {
  const mk = run("initdb", ["-D", dados, "-U", "postgres", "--auth=trust", "--locale=C", "-E", "UTF8", "--no-sync"]);
  if (mk.status !== 0) throw new Error("initdb falhou: " + mk.stderr);
  spawnSync("mkdir", ["-p", sock]);
  if (root) spawnSync("chown", ["postgres:", sock]);
  const [c, ...a] = cmd("postgres", ["-D", dados, "-k", sock, "-c", "listen_addresses=", "-c", "fsync=off", "-c", "log_min_messages=fatal"]);
  servidor = spawn(c, a, { stdio: ["ignore", "ignore", "pipe"] });
  let logErr = "";
  servidor.stderr.on("data", (d) => (logErr += d));
  let pronto = false;
  for (let i = 0; i < 100 && !pronto; i++) {
    pronto = run("pg_isready", ["-h", sock]).status === 0;
    if (!pronto) await new Promise((r) => setTimeout(r, 100));
  }
  if (!pronto) throw new Error("O Postgres não arrancou: " + logErr);

  const sql = (db, ficheiro) =>
    run("psql", ["-h", sock, "-U", "postgres", "-d", db, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-f", ficheiro]);
  const migs = existsSync(migracoes) ? readdirSync(migracoes).filter((f) => f.endsWith(".sql")).sort() : [];
  const testes = readdirSync(aqui).filter((f) => f.endsWith(".test.sql") && f.includes(filtro)).sort();
  if (!testes.length) { console.error("Nenhum teste encontrado."); return 1; }
  const helpers = join(aqui, "helpers.sql");

  let falhas = 0;
  for (const [i, t] of testes.entries()) {
    const db = "t" + i;
    const passos = [
      ...(run("createdb", ["-h", sock, "-U", "postgres", db]).status === 0 ? [] : [null]),
      join(aqui, "shim.sql"),
      ...migs.map((m) => join(migracoes, m)),
      ...(existsSync(helpers) ? [helpers] : []),
      join(aqui, t),
    ];
    let erro = null;
    for (const p of passos) {
      if (p === null) { erro = "não consegui criar a base de dados"; break; }
      const r = sql(db, p);
      if (r.status !== 0) { erro = `${p}\n${r.stderr}`; break; }
    }
    if (erro) { falhas++; console.log(`FALHOU ${t}\n${erro.trim()}`); } else console.log(`ok ${t}`);
  }
  return falhas ? 1 : 0;
}

let codigo = 1;
try { codigo = await main(); } catch (e) { console.error(e.message); } finally { desligar(); }
process.exit(codigo);
