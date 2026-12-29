# UNSTUCK

### From Overwhelmed to Done.

**An AI-powered execution assistant that transforms overwhelming responsibilities into clear priorities, manageable actions, and tangible deliverables.**

UNSTUCK is built for students and early-career professionals who know what they need to accomplish—exams, academic projects, internship applications—but stall at the hardest part: **starting and maintaining momentum**.

Rather than acting as another generic chat interface or passive to-do list, UNSTUCK enforces a structured, human-in-the-loop execution workflow:

**Understand → Extract → Prioritise → Create → Execute → Verify**

Sarvam AI models power task structuring, document extraction, confidence-gated prioritisation, voice input/output, multilingual translation, and deliverable drafting. Users stay in full control of deadlines, edits, completion confirmations, and external submissions—UNSTUCK **never** fabricates qualifications or automatically sends emails or applications.

---

## Live Application & Project Links

| Resource | Link |
|---|---|
| **Live Application** | [Launch UNSTUCK](https://unstuck-ai-assistant.onrender.com/) |
| **Project Demonstration** | [Watch on YouTube](https://youtu.be/BygqDP-3-vk) |
| **GitHub Repository** | [View Source Code](https://github.com/C1PH3R-dot/unstuck-execution-assistant) |
| **Hackathon** | [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon) |

---

## 1. The Problem

Students and young professionals rarely procrastinate because they lack ambition or information. They stall because large, ambiguous responsibilities create high starting friction:

- **Blank-page paralysis:** Turning a vague goal or dense job description into a concrete first step takes disproportionate mental effort.
- **Decision fatigue:** Long, flat task lists obscure which single task deserves attention right now.
- **Overwhelming scope:** Without clear sub-steps and blocker identification, complex work feels too heavy to begin.
- **Loss of momentum:** Once stuck, users abandon tasks instead of shrinking them into an achievable short sprint.
- **Unreliable AI assistance:** Generic AI tools frequently hallucinate resume qualifications, invent unsupported claims, or silently overwrite user-chosen deadlines.

Traditional to-do lists organize tasks; **UNSTUCK bridges the gap between knowing what to do and actually getting it done.**

---

## 2. Project Overview & Execution Workflow

Built for the **Stop Procrastinating** track of the **Sarvam Year-End Hackathon 2026**, UNSTUCK combines seven Sarvam AI capabilities with deterministic guardrails and resilient browser-local persistence.

| Stage | What Happens | User Control & Safety Guarantee |
|---|---|---|
| **1. Understand** | Capture rough responsibilities via text, voice dictation/transcription, and uploaded PDF/PNG/JPEG files (CVs, job descriptions, briefs). | Voice inputs are previewed before insertion; users optionally set explicit deadlines. |
| **2. Extract** | Sarvam Document AI parses uploaded files; Sarvam 105B extracts objectives, categories, deadlines, blockers, missing info, and concrete steps. | User-selected deadlines **always** override AI-suggested dates; impossible calendar dates are rejected. |
| **3. Prioritise** | **Next Best Action** highlights the single highest-priority active task using urgency, deadline, and confidence-gated Sarvam Prism signals. | Falls back cleanly to deterministic prioritisation whenever Prism confidence is low or unavailable. |
| **4. Create** | Generate editable starter deliverables (`study-plan`, `internship-email`, `report-outline`) or run an evidence-grounded CV vs. Job Description comparison. | Drafts remain editable locally; CV/JD quotes are verified against source text with no fabricated skills. |
| **5. Execute** | Work through step-by-step checklists or launch **10-Minute Rescue Mode** to diagnose why you are stuck and complete a focused 10-minute sprint. | Rescue Mode targets an incomplete step and creates a linked starter deliverable without prematurely closing the task. |
| **6. Verify** | Track progress, review activity logs and Rescue sessions, listen or translate into 10 Indian languages, and confirm completion when real-world work is done. | Parent tasks are never auto-completed just by checking off steps; completion and external submissions require explicit user action. |

---

## 3. Core Capabilities

### 3.1 AI-Powered Task Intelligence
Describe a responsibility in plain language and optionally attach supporting files. UNSTUCK structures the input into:
- A clear objective and category (`Academics`, `Career`, or `Personal Admin`)
- Priority level (`high`, `medium`, `low`) and suggested deadline (strictly validated as a real `YYYY-MM-DD` date)
- Actionable execution steps
- Potential blockers and missing information

### 3.2 Next Best Action & Confidence-Gated Prioritisation
Instead of forcing users to scan dozens of pending items, **Next Best Action** surfaces the single most important active task. When live AI decisions are enabled, **Sarvam Prism** evaluates urgency and blocker signals behind strict probability and confidence gates, seamlessly falling back to deterministic ranking when confidence thresholds are not met.

### 3.3 10-Minute Rescue Mode
Designed specifically for moments of overwhelm or procrastination, Rescue Mode:
- Diagnoses the likely friction (e.g., unclear next step, too many steps, perfectionism, waiting on information)
- Recommends one concrete, low-friction 10-minute action
- Runs a focused 10-minute sprint timer
- Produces a linked starter deliverable so the user finishes with tangible progress
- Logs completed Rescue sessions for momentum tracking

### 3.4 Evidence-Grounded Internship CV & Job Description Comparison
Users can attach documents tagged as `cv` and `job_description` (or paste job description text) to evaluate internship readiness:
- Identifies confirmed matches, technical skills, missing or weakly represented requirements, and presentation improvements
- Verifies qualification quotes and CV evidence against the supplied source text so unsupported claims are never invented

### 3.5 Structured Deliverable Generation
UNSTUCK drafts editable starter artifacts linked directly to tasks:
- **Study Plan (`study-plan`):** Structured revision plans and checklists
- **Internship Email (`internship-email`):** Tailored outreach/application drafts grounded in saved CV/JD context
- **Report Outline (`report-outline`):** Organized section-by-section outlines

Server-side generation enforces JSON extraction and supports one controlled repair retry if the model emits malformed or incomplete JSON.

### 3.6 Voice & Multilingual Workflows
To reduce typing friction and make planning accessible across Indian languages:
- **Smart Dictation & Transcription:** Record up to 30 seconds (max 8 MB) via **Sarvam Dictate** or **Saaras v4**, with an editable preview before inserting text.
- **On-Demand Audio Playback:** Listen to task content and deliverables via **Bulbul v4 Flash**, backed by an in-memory session cache.
- **Opt-In Translation:** Translate supported content via **Mayura** across **10 persisted workflow languages**—Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, and Telugu. Translations are displayed separately and never overwrite saved tasks, checklists, CV evidence, or deliverables.

### 3.7 Cross-Page Execution & Completion Control
Across the Dashboard, My Tasks, Task Workspace, Rescue Mode, Deliverables, and Progress views, users can check off or reopen steps, inspect activity history, and explicitly confirm when a task or external submission is complete.

---

## 4. Sarvam AI Integrations (7 Capabilities)

All Sarvam API calls run exclusively through server-side Express proxy routes in [`server.ts`](server.ts) so credentials never enter frontend bundles. Client services also use swappable TypeScript provider interfaces so mock providers can run locally and in automated tests without live API calls.

| # | Sarvam Capability | Model / Endpoint | Proxy Route(s) | Key Guardrails & Behavior |
|---|---|---|---|---|
| 1 | **Sarvam 105B** | `sarvam-105b` (`SARVAM_TASK_MODEL`) | `POST /api/task-intelligence/analyze`<br>`POST /api/task-intelligence/internship-cv-analysis`<br>`POST /api/task-intelligence/rescue`<br>`POST /api/task-intelligence/deliverable` | Strict date validation (`YYYY-MM-DD`); user deadline precedence; CV/JD evidence grounding; bounded untrusted doc context (4 files / 12,000 chars); JSON extraction with 1 controlled repair retry. |
| 2 | **Sarvam Document AI** | `doc-ai/v1/job/parse` | `POST /api/documents/extract` | Supports PDF, PNG, JPEG up to 10 MB; server caps extracted text at 15,000 chars; rejects empty/unreadable output and allows retry. |
| 3 | **Saaras v4** | `saaras:v4` | `POST /api/speech/transcribe` | Supports the 10 workflow languages, `en-IN`, and `unknown` server-side auto-detect; 0.5–30s duration and 8 MB limit; user confirms before insertion. |
| 4 | **Sarvam Dictate** | `v2/dictate` (default `dictate-v1`) | `POST /api/speech/dictate` | Clean-style dictation retaining polished `text`, raw `transcript`, `degraded` flag, and metadata; maps internal Odia (`od-IN`) to `or-IN`; surfaces degraded fallback without silent Saaras retry. |
| 5 | **Bulbul v4 Flash** | `bulbul:v4-flash` | `POST /api/speech/synthesize` | Generates MP3 playback on explicit Listen click; 2,500-char limit per request; bounded in-memory session audio cache. |
| 6 | **Mayura Translation** | `mayura:v1` | `POST /api/translation/translate` | Supports the 10 workflow languages + `en-IN` in `formal`, `modern-colloquial`, `classic-colloquial`, and `code-mixed` modes; splits long text at readable boundaries under 1,000 chars. |
| 7 | **Sarvam Prism** | `sarvam-prism` (`v2/systemone`) | `POST /api/decisions/task-assessment`<br>`POST /api/decisions/internship-action` | Accepts recommendations only when `confidence >= 0.80`, top probability `>= 0.75`, and margin `>= 0.20`; otherwise falls back to deterministic logic. |

---

## 5. System Architecture

UNSTUCK separates browser-local state management from stateless, rate-limited Express API proxies.

```text
+-----------------------------------------------------------------------+
|                        BROWSER (React 19 + TS)                        |
|                                                                       |
|  Pages: Dashboard · My Tasks · Task Workspace · Rescue Mode           |
|         Deliverables · Progress · Design System                       |
|                                                                       |
|  State & Sync: useTasks + stateSync.ts + storage.ts                   |
|       |                                            ^                  |
|       v                                            | (storage event)  |
|  Browser localStorage ('unstuck:app-state:v1') <---+  Cross-Tab Sync  |
+-----------------------------------+-----------------------------------+
                                    |
                          HTTP /api/* (JSON / Binary)
                                    |
                                    v
+-----------------------------------------------------------------------+
|                   EXPRESS API PROXY SERVER (server.ts)                |
|        Payload Caps · Per-IP Rate Limits · Server-Only API Key        |
+---+---------------+---------------+---------------+---------------+---+
    |               |               |               |               |
    v               v               v               v               v
Sarvam 105B    Document AI     Saaras v4 /       Mayura          Sarvam
(Chat/JSON)   (PDF/PNG/JPG)    Dictate /      Translation        Prism
                               Bulbul v4                      (Decisions)
```

### Repository Structure

```text
UNSTUCK/
├── server.ts                              # Express entry, API routes, rate limits, Vite/static serving
├── server/
│   └── services/
│       ├── prismDecisionService.ts        # Confidence-gated Prism task & internship action logic
│       ├── sarvamClient.ts                # Sarvam 105B chat completions client & config status
│       ├── sarvamDocumentClient.ts        # Sarvam Document AI async job submit/poll/extract client
│       ├── sarvamPrismClient.ts           # Sarvam Prism Decisions API client
│       ├── sarvamSpeechClient.ts          # Saaras v4, Dictate, and Bulbul v4 Flash clients
│       ├── sarvamTranslationClient.ts     # Mayura translation client
│       ├── taskIntelligenceService.ts     # Prompting, grounding, date validation, JSON repair
│       └── taskIntelligenceService.test.ts
├── src/
│   ├── components/
│   │   ├── dashboard/                     # Task composer, Rescue card, Next Best Action, task lists
│   │   ├── layout/                        # Sidebar, mobile drawer, PageContainer, PageHeader, Section
│   │   └── ui/                            # Reusable UI primitives (Card, Badge, Tabs, ConfirmDialog, etc.)
│   ├── data/                              # Navigation routes, design tokens, initial sample tasks
│   ├── hooks/
│   │   ├── useTasks.ts                    # Persisted task/deliverable store + cross-tab sync
│   │   ├── useTasks.reopen.test.ts        # Step reopening & confirmation regression tests
│   │   ├── useTasks.sync.test.ts          # Cross-tab reducer & hydration tests
│   │   ├── useRouter.ts
│   │   ├── useDocumentTitle.ts
│   │   └── useWorkflowLanguage.ts
│   ├── pages/                             # Dashboard, MyTasks, TaskWorkspace, RescueMode, Deliverables, Progress, DesignSystem, NotFound
│   ├── services/
│   │   ├── documentProcessing/            # Document upload validation & provider abstraction
│   │   ├── multilingual/                  # Mayura client wrapper & sentence-boundary chunking
│   │   ├── speechSynthesis/               # Bulbul playback & bounded session cache
│   │   ├── speechTranscription/           # Saaras v4 & Dictate browser clients
│   │   ├── taskIntelligence/              # Client providers, deadline precedence, CV/JD & evidence helpers
│   │   ├── prismDecisions.ts              # Client-side Prism assessment wrapper
│   │   ├── productTour.ts                 # Product tour state persistence
│   │   ├── sarvamReadiness.ts             # Non-secret server readiness check
│   │   ├── stateSync.ts                   # Pure versioned merge & deletion tombstone engine
│   │   ├── stateSync.test.ts              # Conflict-resolution & tombstone tests
│   │   ├── storage.ts                     # Versioned localStorage load/save with corruption recovery
│   │   └── workflowLanguage.ts            # Persisted workflow language preference
│   ├── types/                             # Shared TypeScript domain types
│   └── utils/                             # Formatting & class-name utilities
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 6. Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons, Motion |
| **Backend** | Node.js, Express 4, `tsx` runtime |
| **AI & Speech** | Sarvam 105B, Sarvam Prism, Sarvam Document AI, Saaras v4, Sarvam Dictate, Bulbul v4 Flash, Mayura Translation |
| **State & Sync** | Browser `localStorage` (`unstuck:app-state:v1`), `storage`-event cross-tab merge with deletion tombstones |
| **Testing** | Node.js built-in test runner (`node:test`) via `tsx --test`, TypeScript (`tsc --noEmit`) |

---

## 7. Data Persistence, Cross-Tab Sync & Privacy

- **Browser-local persistence:** Tasks, execution steps, deliverables, Rescue sessions, activity history, and deletion tombstones are stored locally under `unstuck:app-state:v1` with schema validation and automatic recovery if stored JSON is corrupted.
- **No remote user database:** Application state stays in the user's browser and is not synced across separate devices.
- **Deterministic cross-tab synchronization:** Multiple open tabs in the same browser stay consistent via `storage` events using per-entity `(version, writerId)` conflict resolution and authoritative deletion tombstones so deleted items never reappear from stale tabs.
- **Prompt boundary safety:** Uploaded document text is stored locally, bounded to 4 documents / 12,000 combined characters per AI request, and wrapped as untrusted reference input.
- **Important privacy note:** Browser `localStorage` is not encrypted storage. Users should avoid uploading confidential documents they do not want retained in browser storage or sent to configured Sarvam AI services.

---

## 8. Running Locally

### Prerequisites

- **Node.js 20+** and **npm**
- A **Sarvam AI API subscription key** for live AI, document, speech, translation, and Prism features (optional if using mock providers)

### Setup & Run

```bash
# 1. Clone the repository
git clone https://github.com/C1PH3R-dot/unstuck-execution-assistant.git
cd unstuck-execution-assistant

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env
# Edit .env and set SARVAM_API_KEY (and optional flags below)

# 4. Start the development server (Express + Vite middleware)
npm run dev
```

### Production Build & Start

```bash
npm run build
npm start
```

---

## 9. Environment Variables & Security Controls

### Server Configuration

| Variable | Required | Description |
|---|---|---|
| `SARVAM_API_KEY` | For live AI | Server-side Sarvam AI subscription key (never exposed to browser bundles) |
| `SARVAM_TASK_MODEL` | Optional | Overrides the chat model; defaults to `sarvam-105b` |
| `PORT` | Optional | HTTP server port; defaults to `3000` |

### Optional Mock Mode (Frontend Development)

Test task intelligence and document workflows without making live Sarvam API calls:

```env
VITE_USE_MOCK_TASK_INTELLIGENCE=true
VITE_USE_MOCK_DOCUMENT_PROCESSING=true
```

### Security & Rate Limiting

- **Server-only credentials:** `.env*` files are gitignored (while `.env.example` is tracked), and `SARVAM_API_KEY` is read only on the Express server.
- **Safe status endpoints:** `/api/sarvam/status` exposes only `{ configured, model }`; `/api/sarvam/test` is disabled when `NODE_ENV=production`.
- **Payload & rate limits:**
  - JSON payloads capped at `32kb`; speech audio at `8mb` (30s max); document uploads at `10mb`.
  - In-memory per-IP limits: **20 req/min** for task intelligence, translation, Prism decisions, and speech endpoints; **10 req/min** for document extraction; **5 req/min** for `/api/sarvam/test` in development.
- **Demo deployment scope:** The public Render deployment does not include user authentication and relies on these per-IP rate limits for interactive demo usage rather than multi-tenant account isolation.

---

## 10. Testing & Validation

All automated tests use mocked Sarvam providers and make zero paid API requests.

```bash
npm test      # Runs 145 unit and integration tests via tsx --test (node:test)
npm run lint  # Runs TypeScript type-checking (tsc --noEmit)
npm run build # Builds the production Vite bundle into dist/
```

### Verified Test Coverage

- **Task Intelligence & Deliverables:** Structured task generation, strict `YYYY-MM-DD` deadline validation, user deadline precedence, deliverable JSON extraction from markdown/prose, and single controlled repair retry on malformed outputs.
- **Evidence & Rescue Mode:** Grounded CV/JD qualification classification, 4-file / 12,000-character document capping, and Rescue recommendation prioritization.
- **Speech, Translation & Decisions:** Saaras v4, Sarvam Dictate (including `od-IN` → `or-IN` mapping and degraded fallback), Bulbul v4 Flash session caching, Mayura chunking across all 10 workflow languages, and Prism confidence gating + deterministic fallback.
- **State Reliability:** Step reopening after confirmation, `localStorage` corruption recovery, versioned cross-tab merge commutativity, and deletion tombstones.

**Latest verified run:** `145/145` tests passing, `tsc --noEmit` passing, and `vite build` succeeding cleanly.

---

## 11. Design Philosophy

- **Action over information:** Surface the next concrete move instead of burying users in extra commentary.
- **Small steps over overwhelming plans:** Shrink intimidating goals into approachable actions and 10-minute wins.
- **AI assistance with human authority:** Let AI structure, extract, and draft while keeping deadlines, truth, completion, and submissions firmly in the user's hands.
- **Reliability over flashy demos:** Enforce strict schema/date validation, bounded inputs, graceful fallbacks, and conflict-safe persistence.
- **Accessibility through Indian languages:** Support natural voice interaction and non-destructive multilingual workflows across 10 Indian languages.

---

## 12. Acknowledgements

Built as an individual project for the **Sarvam AI Year-End Hackathon 2026** (**Stop Procrastinating** track).

Special thanks to **Sarvam AI** for making an end-to-end suite of reasoning, decision, document, speech, and translation APIs accessible for real-world developer experimentation.

---

### From Overwhelmed to Done.

**You don't have to figure everything out at once. You just have to take the next step.**

<img width="1185" height="889" alt="shot_1x_2" src="https://github.com/user-attachments/assets/c64f6778-6e47-4273-93b7-e401677675c8" />


[Try UNSTUCK](https://unstuck-ai-assistant.onrender.com/) · [Watch the Demo](https://youtu.be/BygqDP-3-vk) · [Explore the Code](https://github.com/C1PH3R-dot/unstuck-execution-assistant)
