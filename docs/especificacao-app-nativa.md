# Especificação — app nativa (próxima fase)

Cópia das instruções do projeto "APP Nosso Caminho Juntos" no claude.ai (21/11/2026).
É o rumo para uma app própria (iOS, Android e Web). A app atual em `src/app.html` continua a ser
a app em uso até a nova estar pronta e os dados migrados (ver `migracao.md`).

---

# Project Specification: Couple's Memory, Travel & Dynamics App

## 1. Vision & Core Purpose
A private, intimate universal application (iOS, Android, and Web) designed exclusively for a couple (2 linked users) to chronicle their love story, organize and relive trips together, deepen their emotional connection through interactive Q&A dynamics, and plan their shared future.
The tone and UX must feel warm, private, romantic, nostalgic yet forward-looking—functioning as a living digital time capsule and relationship companion.

## 2. Tech Stack & Architecture Rules
- **Framework:** React Native with Expo (SDK 52+), TypeScript, and Expo Router (universal support for iOS, Android, and Web).
- **Styling:** NativeWind (Tailwind CSS for React Native) with clean, responsive layouts adaptable to both mobile screens and desktop browsers (max-width centered container on desktop web).
- **Backend & Database:** Supabase (PostgreSQL) using `@supabase/supabase-js`.
- **Media & Attachments:** Supabase Storage (`couple-media` private bucket) scoped by `couple_id`. Always compress/resize images on the client before upload using `expo-image-manipulator` (max width 1600px, JPEG 0.8 quality). Support attachments (PDF tickets, bookings) inside trips.
- **Security:** Supabase Row Level Security (RLS) is enforced on all tables and storage buckets so only the two linked `partner_a_id` and `partner_b_id` users can access their `CoupleSpace`.
- **Realtime:** Use Supabase Realtime subscriptions for instant updates on Q&A reveals, love notes, and active trip check-ins.

## 3. Core User Roles & Pairing Flow
- **Exclusive Pairing:** A `couple_space` consists of exactly **two linked user accounts** (`partner_a_id` & `partner_b_id`).
- **Onboarding Flow:**
  1. User signs up / logs in.
  2. If user has no `couple_id`, show Pairing Screen: "Create a New Couple Space" (generates a unique 6-character `invite_code`) OR "Enter Partner's Invite Code" (links `partner_b_id` to the existing space).
  3. Once linked, both partners enter the main app.

## 4. Core Functional Modules

### Module A: Timeline & Memory Vault ("História")
- **Chronological Feed:** Filterable by year, tags, or trips.
- **Memory Entries:** Rich posts with title, event date, location (name + optional lat/lng), story text, multiple photos/videos, and mood tags (`Anniversary`, `Firsts`, `Funny`, `Deep`, `Everyday`).
- **Dual Perspectives:** Both partners can write their own separate reflection on the same memory (`partner_a_note` vs `partner_b_note`).
- **Nostalgia Widget:** "On This Day" banner highlighting memories from previous years.

### Module B: Couple Dynamics & Deep Connection ("Nós")
- **Question Decks:** Categorized prompts (`Fun`, `Romantic`, `Deep`, `Spicy`, `Future`, `Travel`).
- **Blind-Answer Mechanic (Critical Rule):**
  - When Partner A answers a prompt, their answer is saved in the DB, but the UI **must mask/blur** Partner A's text from Partner B until Partner B submits their own answer.
  - Once both `partner_a_answer` and `partner_b_answer` are non-null, `revealed_at` is set and both answers unlock simultaneously for discussion/reactions.
- **Custom Prompts:** Either partner can create custom questions for the couple.
- **Love Notes:** Quick spontaneous messages or "Thinking of you" pings on the home header.

### Module C: Shared Travel Companion ("Viagens")
- **Lifecycle Statuses:** `planning` -> `active` -> `completed`.
- **Pre-Trip (Planning):** Shared itinerary builder (day-by-day activities), packing/booking checklists, and attachment storage (flight tickets, hotel PDFs).
- **During Trip (Active Mode):**
  - Quick daily check-ins with photo + location pin.
  - **Travel Dynamics:** Contextual Q&A prompts specifically linked to the active `trip_id` (e.g., *"What was your favorite moment today?"*).
- **Post-Trip (Completed):** Displays a compiled "Trip Story" view combining itinerary, photo gallery, attachments, and the Q&A answers recorded during that trip.

### Module D: Future & Bucket List ("Futuro")
- **Couple Bucket List:** Shared goals (`Travel`, `Milestones`, `Dates`, `Home`) that can be checked off and converted directly into a `Memory` upon completion.
- **Time Capsules:** Messages/letters locked until a future `unlock_date`.
- **Countdowns:** Top widgets counting down to the next `planning` trip or relationship anniversary.

## 5. UI/UX & Navigation Structure
- **Navigation:** Bottom tab bar (mobile) / Left sidebar (desktop web) with 4 main tabs:
  1. `História` (Timeline & Memories)
  2. `Viagens` (Trips & Live Companion)
  3. `Nós` (Q&A Dynamics & Love Notes)
  4. `Futuro` (Bucket List, Countdowns & Time Capsules)
- **Visual Identity:** Warm editorial scrapbook aesthetic—soft cream/off-white backgrounds (`#FAF8F5`), warm terracotta/rose accents (`#D96B52`), deep charcoal text (`#1E1E1E`), rounded photo cards, and serif headings paired with clean sans-serif body text.

## 6. Coding Standards for Claude Code
- Organize code cleanly under `/src`:
  - `/src/app` (Expo Router screens & layouts)
  - `/src/components` (Reusable UI cards, blind-answer blur card, media uploader)
  - `/src/lib/supabase.ts` (Typed Supabase client & storage helpers)
  - `/src/hooks` (Auth, CoupleSpace context, Realtime listeners)
  - `/src/types/database.ts` (TypeScript interfaces matching the PostgreSQL schema)
- Always handle loading, empty states (with warm romantic copy), and offline/network error fallbacks gracefully.

---

## Design nativo e APIs da plataforma

Acrescentado a 16/12/2026 para a app de `mobile/`. A identidade visual (temas, Plus Jakarta Sans,
letra manuscrita Caveat, fotos) mantém-se nos **conteúdos**. Os **controlos de sistema**
(separadores, barras, folhas, menus) usam os componentes nativos de cada plataforma.

### Versões-alvo

- **Expo:** o SDK estável mais recente (58 nesta data), sempre com a Nova Arquitetura.
- **iOS:** compilar com o Xcode e o SDK mais recentes. O Liquid Glass aparece sozinho no iOS 26+
  nos componentes nativos; nas versões anteriores ficam os materiais clássicos. Por ser uma app
  pública, o mínimo continua o do Expo (não se sobe para iOS 26). **Não** pôr
  `UIDesignRequiresCompatibility` no Info.plist, porque desligaria o Liquid Glass.
- **Android:** Material 3, ecrã de ponta a ponta, Material Symbols.

### Separadores

- iOS e Android: `NativeTabs` de `expo-router/native-tabs` em `app/(tabs)/_layout.tsx`, com
  `minimizeBehavior="onScrollDown"` (a barra de vidro encolhe ao descer), ícones
  `NativeTabs.Trigger.Icon sf="…" md="…"` (SF Symbols / Material Symbols) e `tintColor` do tema.
  No Android a barra usa as cores do tema (`backgroundColor`, `indicatorColor`, `iconColor`).
- Web: a barra das maquetas (`BarraTabs`) em `app/(tabs)/_layout.web.tsx`, para os screenshots
  das lojas e o `npm run visual` continuarem iguais.
- Os avisos ligados aos separadores estão em `src/estado/useAvisosSeparadores.ts` (comum aos dois).

### Cantos: concentricidade e curva contínua

1. **Concentricidade (regra da Apple, aplicada às duas plataformas).** Um elemento encostado à
   borda de um contentor, a `folga` pt dela, tem `raio = raio do contentor − folga`. Usar
   `d.concentrico(exterior, folga)` de `src/design.ts` (mínimo `raio.minimo` = 4) em vez de
   escrever o raio interior à mão.
2. **Curva contínua.** Todos os cantos dos tokens levam `borderCurve: 'continuous'` (a curva
   "squircle" do iOS; sem efeito no Android e na web).
3. Se um dia uma superfície for desenhada em SwiftUI (`@expo/ui/swift-ui`), usar
   `ConcentricRectangle` (iOS 26+) e `containerShape(...)` em vez do cálculo.

### Vidro (Liquid Glass) e resto das exigências da Apple

- Vidro só na camada de navegação e controlos, nunca por baixo do conteúdo (fotos, texto do
  diário). Hoje vem dos componentes nativos (separadores). Para controlos flutuantes próprios:
  `GlassView` de `expo-glass-effect`, com `isLiquidGlassAvailable()` e o "Reduzir transparência"
  (`AccessibilityInfo`) a decidir entre vidro e superfície opaca com as cores do tema.
- Ecrãs com scroll: o `ScrollView` tem de ser o primeiro filho do ecrã (sem `View` à volta),
  senão o iOS não o encontra para minimizar a barra nem para os títulos grandes.
- SF Symbols nos ícones de sistema, áreas de toque de 44×44 pt, modo escuro e alto contraste.

Referências: Native tabs (`docs.expo.dev/router/advanced/native-tabs`), `expo-glass-effect`
(`docs.expo.dev/versions/latest/sdk/glass-effect`), Apple `ConcentricRectangle`
(`developer.apple.com/documentation/swiftui/concentricrectangle`).

---

## Notas para quando se começar

- A app atual vive em `src/app.html`. A nova vai precisar de `src/app/`, `src/components/`, etc.
  Antes de criar a estrutura Expo, mover a app atual para `legacy/app.html` (e atualizar
  `test/`, `CLAUDE.md` e `.claude/commands/publicar.md`), para as duas não se misturarem.
- Mapear os dados atuais (`docs/modelo-de-dados.md`) para o esquema novo: diário → memórias com
  duas perspetivas; perguntas → decks com respostas cegas; caminhos/dias → viagens/itinerário;
  objetivos → bucket list; cartas → cápsulas/love notes; mochila → checklists da viagem.
- A importação usa a cópia de segurança em `backup/` (JSON + imagens com o mesmo id).
