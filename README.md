# UNSTUCK

### From Overwhelmed to Done.

UNSTUCK is a deployed AI-powered execution assistant that helps students and young professionals turn overwhelming responsibilities into clear priorities, manageable actions, and tangible deliverables.

It follows an execution-focused workflow:
**Understand → Extract → Prioritise → Create → Execute → Verify.**

AI models handle structuring, drafting, document extraction, speech processing, and translation; users stay in control of deadlines, edits, task completion confirmations, and any external submissions. No emails or applications are sent automatically.

---

## Live Demo and Project Links

- **Live Application:** [https://unstuck-ai-assistant.onrender.com/](https://unstuck-ai-assistant.onrender.com/)
- **Demo Video:** [https://youtu.be/BygqDP-3-vk](https://youtu.be/BygqDP-3-vk)
- **GitHub Repository:** [https://github.com/C1PH3R-dot/unstuck-execution-assistant](https://github.com/C1PH3R-dot/unstuck-execution-assistant)
- **Hackathon:** [Sarvam Year-End Hackathon](https://www.sarvam.ai/year-end-hackathon)

---

## Project Overview

Built for the **Stop Procrastinating** track of the Sarvam Year-End Hackathon, UNSTUCK bridges the gap between knowing you have an important responsibility and actually starting it. Instead of acting as a generic chat box or passive to-do list, UNSTUCK converts unstructured descriptions and uploaded documents into concrete steps, surfaces the single highest-priority next action, offers a focused 10-minute Rescue Mode when you feel blocked, and generates editable starter deliverables you can refine and finish.

---

## The Problem

Students and early-career professionals rarely stall because they lack information—they stall because large, ambiguous tasks (internship applications, exam revision, project reports) create high starting friction:

- **Blank-page paralysis:** Turning a vague goal or dense job description into a first concrete step takes effort.
- **Decision fatigue:** Long task lists obscure what deserves attention right now.
- **Momentum loss:** Once stuck, users abandon complex tasks rather than shrinking them to a 10-minute win.
- **Unverified AI output:** Generic AI tools often invent qualifications or silently overwrite user-chosen dates.

---

## How UNSTUCK Works

1. **Understand:** Enter a rough task description (by typing or voice input) and optionally choose a deadline and upload supporting PDF/PNG/JPEG files (such as a CV or job description).
2. **Extract:** Sarvam Document AI extracts text from uploaded files, and Sarvam 105B structures the task into an objective, category, missing-information list, blockers, and actionable steps. User-selected deadlines always take precedence over AI-suggested dates.
3. **Prioritise:** **Next Best Action** highlights the single most urgent active task. When enabled, **Sarvam Prism** provides confidence-gated urgency, blocker, and internship action recommendations with deterministic prioritisation as fallback.
4. **Create:** Generate editable starter deliverables (`internship-email`, `study-plan`, or `report-outline`) linked to the task, or compare a CV against a job description to see grounded matches, gaps, and improvement suggestions.
5. **Execute:** Check off execution steps, or launch **10-Minute Rescue Mode** to identify the likely blocker and complete a focused 10-minute starter sprint that produces a linked deliverable.
6. **Verify:** Track progress across tasks and Rescue sessions, optionally listen to or translate content in supported Indian languages, and explicitly confirm task completion when the real-world work is finished.

---

## Key Features

| Feature | What It Does | User Control |
|---|---|---|
| **Task Creation & AI Analysis** | Structures rough tasks into clear objectives, blockers, and step-by-step plans | User deadlines always override AI-suggested dates |
| **Next Best Action & Prioritisation** | Surfaces the highest-priority active task using priority, deadline, and Prism signals | Deterministic fallback when Prism confidence is low |
| **10-Minute Rescue Mode** | Breaks paralysis with a targeted 10-minute action and starter deliverable | Links to a chosen incomplete step without auto-completing the task |
| **Internship CV / JD Comparison** | Compares `cv` and `job_description` attachments against role requirements | Quotes are checked against source text; gaps are never fabricated |
| **Voice & Multilingual Workflows** | Supports dictation, audio transcription, text-to-speech, and opt-in translation | Audio/text requires review before insertion; translations never overwrite originals |
| **Deliverable Generation & Editing** | Drafts editable emails, study plans, and report outlines linked to each task | Drafts stay local; users mark external submission manually |
| **Progress & Completion Tracking** | Tracks step completion, activity log, and Rescue sessions across pages | Parent tasks require explicit confirmation to mark completed and can be reopened |

---

## Sarvam AI Integrations

All Sarvam capabilities run through server-side Express proxy routes so API credentials never enter browser bundles. Swappable TypeScript provider interfaces allow local mock providers during development and testing.

1. **Task Analysis, Internship CV Comparison, Rescue Mode & Deliverables (`src/services/taskIntelligence/`)**
   - **Model:** **Sarvam 105B** (`sarvam-105b`), called through `/api/task-intelligence/*` routes.
   - **Interface:** `TaskIntelligenceProvider` (`analyzeTask`, `analyzeInternshipCv`, `generateRescuePlan`, `generateDeliverable`), swappable via `setTaskIntelligenceProvider(...)`.
   - **Grounding & resilience:** Internship comparisons require attachments tagged `cv` and `job_description`; qualification quotes and CV evidence are verified against the source text. Deliverable generation requests JSON output and performs a single controlled repair retry on malformed responses.

2. **Document Processing (`src/services/documentProcessing/`)**
   - **Service:** **Sarvam Document AI** via `POST /api/documents/extract`.
   - **Interface:** `DocumentProcessingProvider` (`validateFile`, `uploadDocument`).
   - Extracts PDF, PNG, and JPEG files (up to 10 MB) on the server and retains extracted text for task intelligence (capped at 4 documents and 12,000 combined characters, wrapped as untrusted reference input).

3. **Speech Transcription (`src/services/speechTranscription/`)**
   - **Model:** **Saaras v4** via `POST /api/speech/transcribe`.
   - **Interface:** `SpeechTranscriptionProvider` (`transcribeAudio`, `isAvailable`).
   - Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, and Telugu use explicit REST `language_code` values; `unknown` is reserved for documented server-side auto-detection. Browser recordings are limited to 30 seconds and 8 MB. Results are previewed and inserted into editable task or Rescue Mode text only after user confirmation.

4. **Smart Dictation (`src/services/speechTranscription/`, `POST /api/speech/dictate`)**
   - **Service:** **Sarvam Dictate**, proxied to `POST https://api.sarvam.ai/v2/dictate` (default `dictate-v1` alias, no dated snapshot pinned).
   - Retains both `text` (finished text) and `transcript` (raw speech), plus `degraded`, language, and model metadata.
   - Supports the 10 persisted workflow languages (`hi-IN`, `bn-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `mr-IN`, `or-IN`, `pa-IN`, `ta-IN`, `te-IN`). The shared browser preference stores Odia as `od-IN`; only the Dictate proxy maps it to `or-IN` without altering Saaras, Mayura, or Bulbul.
   - Recordings are capped at 30 seconds and 8 MB in the app (stricter than Dictate's 10,000,000-byte limit). Degraded responses are surfaced as raw fallback only and never silently retried with Saaras. No task, CV, or application details are sent as Dictate context or vocabulary; duration comes from the browser recording measurement.

5. **Speech Synthesis (`src/services/speechSynthesis/`)**
   - **Model:** **Bulbul v4 Flash** via `POST /api/speech/synthesize`.
   - Uses the persisted workflow language (`od-IN` for Odia) and a supported v4 speaker persona.
   - Speech is generated only when the user clicks Listen, capped at 2,500 characters per request, and reused from a bounded in-memory session cache with native audio controls.

6. **Mayura Translation (`src/services/multilingual/`)**
   - **Model:** **mayura:v1** via `POST /api/translation/translate`.
   - Supports the 10 workflow languages (`od-IN` for Odia) with formal, conversational, and code-mixed modes, splitting requests at readable boundaries to stay within 1,000 characters.
   - Translation is opt-in and displayed separately—it never replaces saved task text, checklist items, CV evidence, or deliverables.

7. **Prism Decisions (`src/services/prismDecisions.ts`, `server/services/prismDecisionService.ts`)**
   - **Model:** **sarvam-prism** via `POST /api/decisions/task-assessment` and `POST /api/decisions/internship-action`.
   - Recommendations require confidence ≥ 0.80, top probability ≥ 0.75, and probability margin ≥ 0.20; lower-confidence or unavailable responses fall back to deterministic prioritisation. Prism does not generate facts or submit applications.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide icons, Motion
- **Backend:** Node.js, Express 4, `tsx` runtime
- **AI & Voice Services:** Sarvam 105B, Sarvam Document AI, Saaras v4, Sarvam Dictate, Bulbul v4 Flash, Mayura Translation, Sarvam Prism
- **Testing:** Node.js built-in test runner (`node:test`) via `tsx --test`

---

## Architecture

```text
server.ts                           # Express server, API proxies, rate limits, static serving in production
server/
└── services/
    ├── prismDecisionService.ts     # Confidence-gated Prism task & internship action decisions
    ├── sarvamClient.ts             # Sarvam 105B chat completions client
    ├── sarvamDocumentClient.ts     # Sarvam Document AI upload/extraction client
    ├── sarvamPrismClient.ts        # Token Factory Decisions API client
    ├── sarvamSpeechClient.ts       # Saaras v4, Dictate, and Bulbul v4 Flash clients
    ├── sarvamTranslationClient.ts  # Mayura translation client
    ├── taskIntelligenceService.ts  # Prompting, grounding, deadline validation, JSON extraction & repair
    └── taskIntelligenceService.test.ts

src/
├── components/
│   ├── dashboard/                  # Task composer, Rescue Mode card, Next Best Action, task lists
│   ├── layout/                     # Desktop sidebar, mobile drawer, PageContainer, PageHeader, Section
│   └── ui/                         # Button, Card, Badge, Input/Textarea/Select, Tabs, ConfirmDialog, etc.
├── data/                           # Route definitions, design tokens, initial sample tasks & deliverables
├── hooks/                          # useTasks (persisted store + cross-tab sync), useRouter, useDocumentTitle
├── pages/                          # Dashboard, MyTasks, TaskWorkspace, RescueMode, Deliverables, Progress, DesignSystem, NotFound
├── services/
│   ├── documentProcessing/         # Document extraction provider & validation
│   ├── multilingual/               # Mayura translation & safe chunking
│   ├── speechSynthesis/            # Bulbul v4 Flash playback & session cache
│   ├── speechTranscription/        # Saaras v4 & Dictate providers
│   ├── taskIntelligence/           # Provider abstraction, deadline precedence, CV/JD comparison
│   ├── prismDecisions.ts           # Client-side Prism assessment helper
│   ├── productTour.ts              # Tour persistence state
│   ├── sarvamReadiness.ts          # Non-secret server readiness check
│   ├── stateSync.ts                # Pure versioned cross-tab merge & tombstone helpers
│   ├── storage.ts                  # Versioned localStorage load/save with corruption recovery
│   └── workflowLanguage.ts         # Persisted workflow language preference
├── types/                          # Shared TypeScript interfaces and enums
└── utils/                          # Class-name helper and date/text formatters
```

---

## Data Persistence and Privacy

- **Browser-local storage:** Tasks, action steps, deliverables, Rescue sessions, activity history, and deletion tombstones are stored in browser `localStorage` under `unstuck:app-state:v1` with automatic corruption recovery.
- **Not cloud-synchronized:** Application state stays in the user's browser and is not synced to a remote database or across separate devices.
- **Same-browser cross-tab sync:** Open tabs in the same browser synchronize via `storage` events using per-entity `(version, writerId)` ordering and authoritative deletion tombstones.
- **Untrusted document handling:** Uploaded CV and job-description text is stored locally in the browser, bounded on AI requests (up to 4 files / 12,000 characters), and wrapped as untrusted reference data in prompts.
- **User-controlled actions:** Deleting tasks or marking them completed requires explicit confirmation dialogs, and external submissions are tracked only when manually marked by the user.

---

## Running Locally

Prerequisites: Node.js (v20+ recommended) and npm.

```bash
npm install
npm run dev
```

For production build and start:

```bash
npm run build
npm start
```

Local mock providers can be enabled in the frontend without calling live Sarvam APIs by setting:

```bash
VITE_USE_MOCK_TASK_INTELLIGENCE=true
VITE_USE_MOCK_DOCUMENT_PROCESSING=true
```

---

## Environment Variables and Security

- Copy `.env.example` to `.env` for local development. Never commit `.env` files or API keys (`.gitignore` excludes `.env*` while keeping `.env.example`).
- **`SARVAM_API_KEY`**: Server-side Sarvam API subscription key (required for live AI, document, speech, translation, and Prism endpoints).
- **`SARVAM_TASK_MODEL`** *(optional)*: Defaults to `sarvam-105b`.
- **Proxy & rate-limit protections:**
  - Sarvam keys are read only on the server and never bundled into client assets.
  - `/api/sarvam/test` is disabled in production (`NODE_ENV=production`).
  - `/api/sarvam/status` exposes only `{ configured, model }` without credentials or endpoint URLs.
  - Server routes enforce payload limits and in-memory per-IP rate limits (20 requests/min for AI, translation, decision, and speech endpoints; 10 requests/min for document extraction). Because there is no user authentication on the demo proxy, endpoints are intended for interactive demo usage within these rate limits.

---

## Testing

All tests mock Sarvam providers and do not make paid API calls:

```bash
npm test      # Runs 145 tests across server intelligence, deadlines, reopening, and cross-tab sync
npm run lint  # TypeScript type-checking (tsc --noEmit)
npm run build # Vite production bundle
```
