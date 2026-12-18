# Scripts

## `importar_particularidades.py`

Importa particularidades novas do Excel para o Diário sem estragar o que foi escrito na app.

1. Numa sessão do Claude Code no claude.ai, exportar a coleção atual:
   ArtifactData → `list`, `collection: "diario"`, `query: {"limit": 1000}`,
   `out_dir: "importacao/export"`.
2. Correr:
   ```bash
   pip install openpyxl msoffcrypto-tool
   XLSX_PASSWORD='…' python3 scripts/importar_particularidades.py Caminho_Santiago_Plan_2026.xlsx importacao/export importacao
   ```
3. Rever `importacao/conflitos.txt` (dias em que a app e o Excel têm textos diferentes — não são
   tocados).
4. Enviar `importacao/lote_N.json` com ArtifactData → `batch` (`writes` = conteúdo do lote).

Ou simplesmente pedir ao Claude: `/importar-particularidades` com o Excel anexado.

`importacao/` e os `.xlsx` estão no `.gitignore`.

## Migrar para a app nativa

`migrar-para-supabase.mjs` leva o **diário** e os **momentos** (com as fotos) da cópia de segurança
da app antiga para o espaço do Roberto e da Marina na app nova (Supabase). A app antiga não é
tocada: o programa só lê a pasta da cópia de segurança.

### Antes

1. O Roberto e a Marina já entraram na app nova e estão **no mesmo espaço** (um criou, o outro
   entrou com o código).
2. Cópia de segurança atualizada: `/backup` numa sessão do Claude Code no claude.ai. A última
   corrida faz-se depois de um dia sem escrever na app antiga.
3. `cd mobile && npm install`, para haver o pacote `@supabase/supabase-js` (o programa usa o de
   `mobile/node_modules`; a raiz não ganha dependências).
4. Variáveis de ambiente do projeto Supabase da app nova (Project Settings → API). A chave
   `service_role` dá acesso a tudo: só no terminal, nunca num ficheiro do repositório.

   ```bash
   export SUPABASE_URL='https://….supabase.co'
   export SUPABASE_SERVICE_ROLE_KEY='…'
   ```

### Ensaio (por defeito, não escreve nada)

```bash
node scripts/migrar-para-supabase.mjs --backup backup --roberto <email> --marina <email>
```

Mostra o resumo (ex.: `91 dias → 178 metades; 4 momentos; 14 imagens`), o que está por entrar, o
que já lá está igual, o que está diferente na app nova e os momentos em falta lá. Se houver problemas na cópia (imagem em
falta, texto acima do limite…), diz quais e para aí.

### Gravar

```bash
node scripts/migrar-para-supabase.mjs --backup backup --roberto <email> --marina <email> --aplicar
```

- Diário: uma linha por metade escrita, com o dia tal como estava (`AAAA-MM-DD`) e
  `always_visible` — os dois já viam essas metades, também nos dias em que só um escreveu.
- Momentos: primeiro sobem as fotos para o bucket `photos`
  (`{space_id}/{author_id}/{id}.jpg`), só depois se grava o momento. País, companhia e mapa ficam
  guardados em `extra`. Momento sem autor conhecido fica do Roberto.
- As fotos vão **como estão na cópia**, sem redimensionar — também as que têm mais de 1600 px de
  largura (a app nova limita a 1600 px só as fotos que ela própria envia). Aceite para a v1.
- **Pode correr várias vezes sem duplicar.** O que já lá está igual não é tocado, e o que é novo
  entra com "se já existir, não mexe".
- **Diário mudado ou apagado na app nova:** fica como está e aparece numa lista (dia e nome, nunca
  o texto). Só com `--aplicar --substituir` volta a ficar como na cópia de segurança.
- **Momento mudado na app nova:** fica como está e aparece na lista. Com `--aplicar --substituir`
  volta inteiro ao que está na cópia, incluindo a lista de fotos: as fotos juntas na app nova
  deixam de aparecer no momento (a lista diz quantas: `+N fotos na app nova`) e os ficheiros delas
  ficam no armazenamento sem estarem ligados a nada.
- **Momento em falta na app nova:** na app nova, apagar um momento apaga-o de vez. Na primeira
  corrida (quando o espaço ainda não tem nenhum momento migrado) entram todos. A partir daí, um
  momento da cópia que não esteja na app nova conta como "em falta" — foi apagado lá, ou falhou
  numa corrida anterior — e **não** é criado outra vez; aparece numa lista (só o id). Para o criar,
  `--aplicar --substituir` (que também repõe tudo o resto que estiver diferente).
- Se algo falhar a meio, diz o quê. Diário: basta correr outra vez com os mesmos argumentos.
  Momento que falhou: se outros momentos já entraram, passa a "em falta" e precisa de `--substituir`.

### O que não é migrado nesta versão

Cartas, notas (e grupos), caminhos e os seus dias, álbuns de fotos, músicas, mochila, objetivos,
perguntas e a configuração do início (`cartas`, `notas`, `notasGrupos`, `caminhos`, `caminho`,
`fotos`, `musicas`, `mochila`, `objetivos`, `perguntas`, `config`), e as notas privadas de cada
conta. Ficam na cópia de segurança até essas secções existirem na app nova; a app antiga continua
acessível no claude.ai. As imagens que só pertencem a essas secções também não são enviadas.

### Verificar depois

1. Correr outra vez **sem** `--aplicar`: tem de dizer `0 por entrar` no diário e nos momentos.
2. Na app nova, cada um no seu telemóvel: o Diário mostra os dias antigos com as duas metades à
   vista (também os dias com uma só); os Momentos abrem com as fotos.
3. No Supabase (SQL Editor), os números batem com o resumo:

   ```sql
   select count(*) from diary_entries where always_visible and not deleted;   -- metades
   select count(*), sum(cardinality(photos)) from moments where legacy_id is not null;
   ```

Testes (com dados fictícios e um cliente Supabase falso): `npm run test:migracao`.
