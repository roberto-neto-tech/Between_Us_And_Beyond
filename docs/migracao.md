# Migração futura para app própria (opcional)

Ainda **não** decidida. Esta nota serve para quando for.

## Porquê migrar

- Capas e títulos de música automáticos (um servidor pode pedir o oEmbed do YouTube/Spotify).
- Notificações (ex.: "a Marina revelou uma surpresa").
- Link próprio e instalação como PWA a sério (ícone, ecrã inicial, offline).

## Os dados não se perdem

1. A app atual continua a funcionar no mesmo link durante toda a migração.
2. Exportar tudo com `ArtifactData` (`list` de cada coleção com `out_dir`) e as imagens com
   `Artifact` → `read` com `path` = id do asset — exatamente como foi feito para `backup/`.
3. Importar para a base de dados nova (ex.: Supabase: tabelas por coleção, Storage para imagens,
   Auth com as duas contas, RLS para partilhado vs. privado).
4. Só depois de o Roberto e a Marina confirmarem tudo na app nova é que se troca.

As notas privadas (`data/users/<id>/privado/notas`) só podem ser exportadas por cada um na sua
própria sessão (são privadas da conta).

## Mapeamento sugerido (Supabase)

- Uma tabela por coleção (ver `modelo-de-dados.md`), `id text primary key`, `jsonb` só onde
  faz sentido (`rotas`, `fotos`).
- `perfis (user_id, eu)`, `notas_privadas (user_id, …)` com RLS `user_id = auth.uid()`.
- Storage bucket privado `imagens/` com os ficheiros de `backup/imagens/` (mesmo id).
- Edge Function `musica-info?url=` que devolve título, artista e capa via oEmbed.
