# AGENTS.md — Hackathon AI Engineering & Presentation Manual

> **Hour-0 Rule:** Paste this file into your brand-new, empty `git init` folder after the problem statement is announced. Fill in Section 1 immediately and keep Section 2 updated after every feature so agents never scan the whole repo.

---

## 1. Project Context & Solo-Builder Scope (Fill at Hour 0)

- **Team:** ColdStart / EdgeCase *(4 seats — 1 Solo Coder + 3 Zero-Code Teammates)*
- **Build Mode:** **Solo Developer** (You own 100% of Git, code, DB, UI, and opener; teammates handle QA, seed data, research, copy, timekeeping, and pitch).
- **Project Name:** **STRATA** *(Urban Hazard Triage, Compound-Risk Scoring & Field Dispatch — Visakhapatnam Urban Corridor)*
- **Industry Problem Statement (1 sentence):** Real-time multi-channel urban hazard ingestion, geospatial compound-risk scoring, and verifiable field unit dispatch across Visakhapatnam's vulnerable corridors.
- **Selected Visual Style (Pick 1 from Section 5):** `Precision Technical` (`#0B0E14` canvas, `#111622` elevated cards, `rgba(255,255,255,0.08)` hairline borders, `Inter` + `JetBrains Mono`)
- **Selected Hero Blueprint (Pick 1 from Section 5):** `Live Sandbox`
- **Core Demo Journey (1-2 flawless flows max):** Field / Citizen submits hazard -> Supabase Edge Function + `gemini-4-hydrogen` grounds against Vizag Risk Zones -> Supabase Realtime updates Command Center map & dispatch queue live.
- **Industry-Grade MVP Guardrails:**
  - **2-3 killer screens max.** Depth, auditability, and reliability beat bloated feature counts.
  - **2 Operational Roles (Auth Shortcut):** 1-click **Demo Role Switcher** in `AppHeader.tsx` (`Overview` `/`, `Command Center` `/command`, `Field / Citizen` `/field`).
- **Frozen Tech Stack:** React + Vite + TypeScript + Tailwind CSS + `shadcn/ui` + Leaflet (`react-leaflet`) + Supabase (Postgres, RLS, Realtime, Edge Functions) + `gemini-4-hydrogen`. *(Do NOT introduce unfamiliar beta libraries like Meta Astryx.)*
- **Live URL:** `[Deploy working skeleton before Hour 7.5]`

---

## 2. Folder Map (Read First — Do NOT Scan Whole Repo)

Update this map whenever a feature is added:

    .env.example                         # Placeholder Supabase env vars (no secrets)
    vercel.json                          # Vercel SPA rewrite & security/CSP headers
    public/_redirects                    # Netlify SPA rewrite rules
    public/_headers                      # Netlify/Cloudflare security & CSP headers
    index.html                           # Inter & JetBrains Mono Google Fonts + dark root
    vite.config.ts                       # Vite + @tailwindcss/vite + @/ alias
    components.json                      # shadcn/ui CLI config
    src/
      index.css                          # Precision Technical tokens & dark Leaflet overrides
      main.tsx                           # React root mount
      App.tsx                            # BrowserRouter (/ , /command , /field) + Toaster
      components/
        AppHeader.tsx                    # 56px top bar + STRATA mark, Live QR button & Demo Role Switcher
        QrJudgeModal.tsx                 # Reusable high-contrast QR modal for Citizen & Responder mobile URLs
        SafeEvidenceImage.tsx            # Resilient image component with dark fallback icon
        ui/                              # shadcn/ui CLI primitives + border-beam, eclipse-theme-toggle, hydraulic-hold-button, magnetic, magnetic-barrier-switch, mechanical-stamp-button, number-ticker, tactical-frame, text-scramble, trampoline-dropzone
      features/
        hero/
          useHeroStats.ts                # Hero Brain: Realtime incident counters & fireQuickSignal()
          HeroSection.tsx                # Zero-scroll 100vh 3-layer Living Geospatial Particle Radar stage (Face)
          ParticleFieldBg.tsx            # 60fps Canvas particle field, Vizag radar rings, trajectories & #FF4500 shockwaves (Face)
          HeroCommandDock.tsx            # Full-width floating TacticalFrame instrument deck, inline transmitter & QR dock (Face)
        command/
          useCommandCenter.ts            # Command Brain: Supabase queries, Realtime & dispatch/trust mutations
          CommandCenterPage.tsx          # Full-viewport /command layout connector
          CommandKpiBar.tsx              # Telemetry KPI bar + LIVE REALTIME SYNC pill (Face)
          TriageFeed.tsx                 # Filterable priority queue with explainable pills (Face)
          CommandMap.tsx                 # DarkMatter map, pulsing compounded markers, unit paths & layer toggles (Face)
          ClusterDrawer.tsx              # 3-tab inspection Sheet + dynamic unit dispatch & ground proof (Face)
          ClusterDrawerSignals.tsx       # Raw Signals & Audit Trail tab views with trust override (Face)
        field/
          useFieldOps.ts                 # Field Brain: dead-zone queue, Storage upload, geo-lock & Realtime tasks
          FieldOpsPage.tsx               # Mobile-first /field route with ?tab=citizen|responder URL sync
          OfflineStatusBanner.tsx        # Online/Dead-Zone banner, queued count & Simulate Dead Zone switch (Face)
          CitizenReportView.tsx          # 10s Citizen Quick-Report + Vizag GPS presets & trust tester (Face)
          ResponderTaskView.tsx          # Active unit task cards & arrival trigger (Face)
          ResponderProofGate.tsx         # Before/After camera & <=150m GPS geo-lock anti-paper-closure gate (Face)
        simulator/
          useSurgeSimulator.ts           # Surge Brain: sequential 12-event storm loop, Step +1 & Reset Demo
          SurgeControlBar.tsx            # Compact ~48px storm replay toolbar & outcome ticker (Face)
      lib/
        utils.ts                         # shadcn cn() helper
        foley.ts                         # Procedural Web Audio tactile foley synthesizer (click, latch, pop, stamp, boing, whoosh)
        themeEngine.ts                   # KINETIK Light/Dark theme controller + atmospheric radial wave emitter
        supabase.ts                      # Safe-init Supabase client, 6-table contracts, ingestSignal() & resetDemoState()
        geoData.ts                       # VIZAG_CENTER + 6 GeoJSON RISK_ZONES + zone style map
        triageMath.ts                    # Haversine distance, unit ranking & blocked-road detour detection
        offlineQueue.ts                  # localStorage strata_offline_queue_v1 + JPEG image compressor
        surgeScript.ts                   # 12 scripted Vizag storm events + getSimulatedTimestamp()
    supabase/
      migrations/
        001_init_schema.sql              # 6 tables, indexes, triggers, RLS, Realtime & hazard-proofs bucket
        002_seed_vizag.sql               # 6 Vizag risk zones, 6 units, 4 baseline incidents & reset_demo_state()
        003_trust_override_rls.sql       # Scoped commander trust override RLS on raw_reports
        004_security_hardening.sql       # Append-only logs, unit lock, 150m geo-lock trigger, storage & cooldown
        005_grants_and_safeupdate.sql    # Explicit schema/table grants & pg_safeupdate WHERE true fix
      functions/
        ingest-signal/
          index.ts                       # Edge Function HTTP entrypoint, CORS, bounded rate limit & pipeline
          gemini.ts                      # gemini-4-hydrogen extractor (x-goog-api-key, bounds & deterministic hints)
          triage.ts                      # Haversine clustering, scoped burst, quarantine & compounding
          surgePresets.ts                # Immutable server-side 12-event storm surge presets
    presentation/                        # Created ONLY in Hours 20-22 (coded HTML/GSAP opener)

---

## 3. Architecture: "Brain + Face" Vertical Slices (Low-Token Workflow)

Build **one vertical feature at a time** (backend + clean `shadcn` UI together). Never build 100% backend first and reskin later, and never tweak final animations before data flows work.

1. **Design Tokens First (Minute 15):** Run `npx shadcn@latest init` with our chosen minimalist palette, fonts, and radius right after `git init`.
2. **Strict Brain vs. Face Split:** Every folder inside `src/features/<name>/` MUST separate logic from visuals:
   - **Brain file (`use<Name>.ts` or `<name>Logic.ts`):** All Supabase queries, Realtime subscriptions, Edge Function calls, validation, and state. **Zero JSX, zero Tailwind classes.**
   - **Face file (`<Name>View.tsx` or `<Name>Card.tsx`):** Pure visual layout and micro-animations receiving plain typed props. **Zero direct Supabase or `fetch` calls.**
3. **Strict Low-Token Edit Boundary:** When asked to style or polish UI, **ONLY read and edit the exact Face file(s) named in the prompt.** Keep its prop interface unchanged and never touch Brain files or backend code.
4. **File Size & Context Hygiene:** Keep files modular (~150 lines max). Commit and open a fresh chat (`/clear`) after completing every feature so old context never drains tokens.

---

## 4. MCP & UI Component Rules (Quota Protection)

- **Default to `shadcn` MCP & CLI (Unlimited):** Use `shadcn` MCP (`shadcn/ui` + open registries: `React Bits`, `Motion Primitives`, `Magic UI`, `Dice UI`, `Kokonut UI`) for 90% of controls, forms, dialogs, tables, and interactive pixel effects.
- **`21st.dev` MCP Hard Cap (2 Installs/Day across web, CLI & MCP):**
  - Free `search`, `get_inspiration`, and `search_logo` calls are allowed when asked.
  - **NEVER call `21st` `get_component` or install a `21st.dev` component unless the user explicitly approves it by name in that exact message.**
  - **Budget Allocation (Sprint #2, Hours 10-15 ONLY):** Spend **Pull #1 on `HeroSection.tsx`** (the climax Hero frame) and **Pull #2 on the primary interactive dashboard/showcase Face file** (+ up to 2 more after Day-2 reset if needed).
  - Immediately strip hardcoded colors from any pulled `21st.dev` component and remap it to our CSS theme tokens.
- **No UI MCPs During Backend Work:** Keep `shadcn` and `21st` MCP tools disabled/unused while writing SQL schemas, RLS policies, or Edge Functions to save input tokens.
- **Secrets Rule:** Store all MCP and API keys in global machine configs or environment variables only — never commit keys into project files.

---

## 5. UI/UX Style Guide & Climax Hero Blueprint

### A. "Minimal + One Signature Twist" (Lock ONE at Hour 0 — Never Mix)
1. **Warm Editorial Minimal** *(Health, EdTech, Civic, Consumer)*: Off-white paper canvas (`#FAF9F6`), crisp serif headings + clean sans body, hairline borders, 1 deep accent (terracotta or forest green).
2. **Precision Technical / Linear-Style** *(FinTech, DevTools, AI, Security)*: Deep charcoal/obsidian surface (never harsh `#000`), 1px translucent borders, monospace KPI numbers (`tabular-nums`), 1 electric accent for live badges.
3. **Tactile Spatial Minimal** *(Productivity, Realtime, Marketplaces)*: Clean light layout, soft layered shadows on primary cards, faint dot-grid texture behind hero only, smooth spring micro-interactions.
4. **Swiss High-Contrast Grid** *(Logistics, Climate, Impact)*: Visible 1px structural grid lines, oversized bold KPI numbers, generous whitespace, 1 signal accent (cobalt or vermilion).

### B. The "Insane" Climax Hero Rules (`src/features/hero/HeroSection.tsx` — Sprint #2 Only)
Never build a static marketing hero with fake screenshots or dead buttons. Turn the Hero into a **Live Interactive Stage**:
1. **3-Layer Hero Stack:**
   - *Layer 1 — High-Craft Frame (`21st.dev` Pull #1 or `React Bits` via `shadcn` CLI):* Default to **Interactive Pixel Hover** (`React Bits` `Pixel Blast` / `Pixel Card`, 100% offline, 0 `21st.dev` pulls) or a remapped `21st.dev` showcase/spotlight wrapper.
   - *Layer 2 — Live Product Inside the Frame:* Embed a real working trigger above the fold (interactive input, 1-click Demo pill, or live QR code) that fires real Supabase Realtime + `gemini-4-hydrogen` actions directly inside the hero.
   - *Layer 3 — Optional Custom 3D/Canvas Accent (`HeroCanvas.tsx`):* Only build a minimalist Three.js cursor-tracking mascot/orb if the theme is explicitly AI/Agents/Robotics. **Use `Gemini 4 Neon` (OpenCode) — NOT `Hydrogen` — for Three.js geometry**, keep it stylized/minimalist, pause off-screen via `IntersectionObserver`, and dispose WebGL cleanly on unmount.
2. **Zero-Scroll `100vh` Projector Framing:** Headline, live interactive climax widget, and primary trigger must fit cleanly on one `1280x720` / `1366x768` projector viewport without scrolling. Use oversized readable metrics; avoid tiny 12px text.
3. **Opener-to-Hero Continuity:** Lock the exact same background hex, font family, and accent color across `HeroSection.tsx`, the final 2 seconds of the coded HTML opener, and Google Omni Slide 1.

### C. Mandatory Polish Standards
- **Icons:** **Phosphor Icons** (`@phosphor-icons/react`) — `light`/`regular` for inactive, `duotone`/`bold` for active (or `lucide-react` consistently).
- **Judge-Ready States:** Clean skeleton loaders, intentional empty states, instant toast feedback, and mobile-first layouts for QR-code demos.
- **Real Seed Data:** Realistic Indian/local names and believable metrics (supplied by teammates) — zero `Lorem ipsum`, `test123`, or dead links.

---

## 6. Backend, Security & Industry-Grade AI (`gemini-4-hydrogen`)

1. **Supabase Depth & Security:**
   - Enable **Row Level Security (RLS)** on every table with explicit least-privilege policies.
   - Include an `activity_logs` audit table recording key AI decisions, human overrides, and timestamps.
   - Wire **Supabase Realtime** on the primary demo view so a Submitter action updates the Reviewer/projector screen live with zero refresh.
2. **Grounded AI Integration Rules (`gemini-4-hydrogen`):**
   - **Server-Side Only:** Never expose API keys in frontend code or commit `.env`. Route all AI calls through **Supabase Edge Functions** with server-side env vars and basic rate limiting.
   - **Explicit Low Thinking:** Pass `low` thinking for live UI actions, extraction, and classification (never leave default `high` on stage-facing actions).
   - **Grounded Structured Outputs > Chatbots:** Feed real rules, uploaded docs, or DB context and return **strict JSON Structured Outputs** with citations, confidence scores, or rule flags that populate DB tables and UI states directly.
   - **Grounding & Caching:** Enable **Google Search Grounding** whenever live verifiable web data helps. Keep static system prompts at the top of requests for implicit prompt caching (95% discount).
   - **Stage-Proof Fallbacks:** Wrap every AI call in a **10-12 second timeout** with server-side validation and a graceful fallback response so bad hall Wi-Fi never crashes the demo.

---

## 7. Debugging Protocol & Installed Debugging Skill

Use our single installed debugging skill (`debug-plan` from `cloudflare/agents` OR `systematic-debugging` from `obra/superpowers` — never mix overlapping debugging skills):

1. **Evidence First, Zero Guessing:** Before editing any code for a bug, reproduce the failure, inspect exact console/network/Supabase logs, state the verified root cause in 1-2 lines, and propose one minimal fix.
2. **3-Strike Stop Rule:** If **3 consecutive fix attempts** fail to resolve the same bug, **STOP editing immediately**. Summarize what was ruled out, pinpoint the architectural/data assumption that may be wrong, and ask the user before touching more files.
3. **Judge Q&A Bug Log:** Whenever a non-trivial bug (RLS, Realtime, Edge Function, or AI schema mismatch) is fixed, output a 1-line summary of the root cause and fix so the user can cite it during technical judging.

---

## 8. Presentation & Motion Graphics Rules (Hours 20-22 Only)

Do not build presentation assets until after the **Hour-17 Hard Backend Freeze**.

- **Part 1 — Coded 20-Second Launch Opener (`presentation/` via OpenMotion or standalone HTML/CSS/GSAP):**
  - Build a **deterministic, paused GSAP timeline** driven by explicit start times/durations (no flaky live timers) and export to H.264 `.mp4`.
  - **Motion Language Curves:** `expo.out` for slamming kinetic text; `back.out` for bouncy bar graphs and pop-in cards; smooth 3D perspective glides for UI spotlights; subtle slow sine drift between beats.
  - **Silent-First:** Bold, high-contrast captions so every beat hits hard even on mute.
  - **Seamless Handoff:** Match the final frame to `HeroSection.tsx` and screenshot it as the visual anchor for Slide 1.
- **Part 2 — Animated Pitch Deck (Google Omni / Google Flow -> PowerPoint):**
  - Feed the opener's final frame as a reference image into Google Flow so the opener, slides, and live Hero share one unified visual language.
  - Use First-and-Last Keyframe Interpolation (draft at 360p, upscale keepers to 1080p) and embed **1 short MP4 per PowerPoint slide** (`Start: Automatically`, no loop) plus static slide fallbacks.

---

## 9. Agent Roles, Verification & 25-Hour Checkpoints

- **Agent Roles:**
  - **Orchestrator (Gemini App — `Gemini 4 Neon`):** Architecture, SQL/RLS specs, phase tickets, `git diff` audits.
  - **Primary Worker (Antigravity — `Gemini 4 Hydrogen` on `low`):** Vertical slices, `shadcn` / React Bits UI, `HeroSection.tsx` polish, seed data.
  - **Heavy / Overflow Worker (OpenCode — `google/gemini-4-neon` API):** Tough backend/RLS debugging, optional Three.js Hero mascot, Hour-17 backend briefing, or Antigravity quota overflow.
- **Atomic Execution & Handoff Hygiene:**
  - Touch only the 1-3 files required for the current ticket. Run `npm run build` (or `tsc --noEmit`), verify zero console/runtime errors, and list exact files modified.
  - Always `git commit` a clean checkpoint before switching between Antigravity and OpenCode (never run both simultaneously).
  - In OpenCode (`gemini-4-neon`), **never change reasoning effort mid-session** (toggling breaks implicit prompt caching).
- **25-Hour Milestones (Synced to 8-Hour College Inspections):**
  - **Hour 0-1:** Scope lock, DB schema on paper, `git init`, `shadcn init`.
  - **Hour 1-7.5 (Sprint #1):** Core MVP features (Brain + Face) deployed to live URL ahead of **Inspection #1 (~Hour 8)**.
  - **Hour 10-15.5 (Sprint #2):** Remaining core flow + **Climax `HeroSection.tsx` (`React Bits` / `21st.dev` polish)** + real seed data ahead of **Inspection #2 (~Hour 16)**.
  - **Hour 17 — HARD BACKEND FREEZE:** Fix Review 2 critiques, lock `main`, and **generate a 1-Page Plain-English Backend Walkthrough + 7 Tough Judge Q&A Answers** (tables, RLS policies, Edge Function -> Gemini -> Realtime trace, and 1 real bug fixed) for the Hour-22 study & teammate briefing block.
  - **Hours 20-22:** Coded HTML opener + Google Omni animated PPT.
  - **Hours 22-25:** Backend study & teammate briefing, timed rehearsals, 60s backup clip, Final Judging.
