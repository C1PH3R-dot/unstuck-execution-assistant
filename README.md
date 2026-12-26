# UNSTUCK — From Overwhelmed to Done.

UNSTUCK is a minimalist execution assistant prototype that turns unfinished responsibilities into clear plans, manageable 10-minute starting actions, and editable work deliverables.

## Current Scope (Local Prototype)

Tasks and deliverables are persisted locally in the browser. Task analysis, Rescue Mode, deliverable drafting, and document text extraction use the existing server-side Sarvam providers by default. Local mock providers can be selected with `VITE_USE_MOCK_TASK_INTELLIGENCE=true` and `VITE_USE_MOCK_DOCUMENT_PROCESSING=true`. No emails are sent automatically.

Mayura translations are requested explicitly and shown separately from saved source text. Prism provides confidence-gated urgency, blocker, and internship action recommendations; existing deterministic task analysis remains the fallback.

All application data (tasks, action steps, deliverables, Rescue Mode records, and activity history) is persisted in `localStorage` under a versioned key (`unstuck:app-state:v1`) with automatic recovery if saved data is missing or corrupted.

## Architecture

```text
src/
├── components/
│   ├── dashboard/      # Task composer, Rescue Mode card, Next Best Action, task lists
│   ├── layout/         # Desktop sidebar, mobile drawer, PageContainer, PageHeader, Section
│   └── ui/             # Reusable Button, Card, Badge, Input/Textarea/Select, Tabs, Breadcrumb, ConfirmDialog, BrandMark
├── data/               # Route definitions, design token catalogs, initial sample tasks & deliverables
├── hooks/              # useTasks (persisted store), useRouter (History API), useDocumentTitle
├── pages/              # Dashboard, MyTasks, TaskWorkspace, RescueMode, Deliverables, Progress, DesignSystem, NotFound
├── services/
│   ├── storage.ts                # Versioned localStorage load/save with corruption recovery
│   ├── taskIntelligence/         # Sarvam 105B provider and task analysis workflows
│   ├── documentProcessing/       # Sarvam document extraction provider
│   ├── speechTranscription/      # Saaras v4 voice transcription
│   ├── speechSynthesis/          # Bulbul v4 Flash optional playback
│   ├── multilingual/             # Mayura translation and safe chunking
│   └── prismDecisions.ts         # Prism decisions with deterministic fallback
├── types/              # Shared TypeScript interfaces and enums
└── utils/              # Class-name helper and date/text formatters
```

## Sarvam Integration Points

Task and document capabilities use swappable TypeScript provider interfaces. Optional speech, translation, and decision features use same-origin server routes, keeping credentials out of browser code:

1. **Task Analysis, Internship CV Comparison, Rescue Mode & Deliverables (`src/services/taskIntelligence/`)**
   - Model: **Sarvam 105B**, called through server-side API routes
   - Interface: `TaskIntelligenceProvider` (`analyzeTask`, `analyzeInternshipCv`, `generateRescuePlan`, `generateDeliverable`)
   - Swap via `setTaskIntelligenceProvider(...)`
   - Internship comparisons require attachments tagged `cv` and `job_description`; qualification quotes and CV evidence are checked against the source text.

2. **Document Processing (`src/services/documentProcessing/`)**
   - Service: **Sarvam Document AI**
   - Interface: `DocumentProcessingProvider` (`validateFile`, `uploadDocument`)
   - Extracts PDF/PNG/JPG files (max 10 MB) through the server-side provider and retains extracted text for task intelligence.

3. **Speech Transcription (`src/services/speechTranscription/`)**
   - Model: **Saaras v4** through `POST /api/speech/transcribe`
   - Interface: `SpeechTranscriptionProvider` (`transcribeAudio`, `isAvailable`)
   - Standard transcription preserves the recognized transcript. Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, and Telugu use explicit REST `language_code` values; `unknown` is reserved for documented server-side auto-detection. Browser recordings are limited to 30 seconds and 8 MB. The result is previewed and inserted into editable task or Rescue Mode text only after the user chooses it.
   - **Smart dictation (Sarvam Dictate)** is a separate option through `POST /api/speech/dictate`, proxied to `POST https://api.sarvam.ai/v2/dictate`. It sends multipart `file`, `language_code`, and clean style fields using the server-side API key. The response retains both `text` (finished text) and `transcript` (raw speech), plus `degraded`, language, and model. No dated model is pinned; the documented `dictate-v1` default alias can move to a newer snapshot.
   - Dictate documents 23 language codes. In this workflow the ten persisted languages are supported: Hindi `hi-IN`, Bengali `bn-IN`, Gujarati `gu-IN`, Kannada `kn-IN`, Malayalam `ml-IN`, Marathi `mr-IN`, Odia `or-IN`, Punjabi `pa-IN`, Tamil `ta-IN`, and Telugu `te-IN`. The shared preference stores Odia as `od-IN`; only the Dictate proxy maps it to its documented `or-IN` code. This mapping does not change Saaras, Mayura, or Bulbul.
   - Recordings are capped at 30 seconds and 8 MB in this app (stricter than Dictate's documented 10,000,000-byte clip limit). A degraded response is always shown as raw fallback, never polished; users may choose that raw text or retry. The app does not automatically retry with Saaras. Dictate calls are made only after the user chooses Smart dictation and records a clip; the result must be reviewed and explicitly inserted.
   - The app sends no task, CV, or application details as Dictate context or vocabulary. The server validates MIME type, payload size, reported duration, and the selected language; duration comes from the browser recording measurement and is not independently decoded from the audio file.

4. **Speech Synthesis (`src/services/speechSynthesis/`)**
   - Model: **Bulbul v4 Flash** through `POST /api/speech/synthesize`
   - Listen uses the persisted workflow language and an explicitly supported v4 persona. These ten languages use `od-IN` for Odia.
   - Speech is generated only after the user chooses Listen. Completed clips are reused from a bounded in-memory session cache.
   - Text is limited to 2,500 characters per request; playback uses native audio controls.

5. **Mayura Translation (`src/services/multilingual/`)**
   - Model: **mayura:v1**, proxied by `POST /api/translation/translate`.
   - Supports Hindi, Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi, Tamil, and Telugu, plus existing formal, conversational, and code-mixed modes. Requests are split at readable boundaries to stay within 1,000 characters.
   - Translation is opt-in and never replaces saved task text, checklist content, CV evidence, or deliverables.
   - The selected workflow language is stored in browser local storage and shared by transcription, translation, and speech playback. Saaras REST, Mayura, and Bulbul REST use `od-IN` for Odia; Dictate uses the distinct documented `or-IN` code through a server-side mapping.

6. **Prism Decisions (`src/services/prismDecisions.ts`)**
   - Model: **sarvam-prism**, through Token Factory Decisions API `POST /v2/systemone` on the server.
   - App proxies: `POST /api/decisions/task-assessment` and `POST /api/decisions/internship-action`.
   - Recommendations require confidence ≥0.80, top probability ≥0.75, and a probability margin ≥0.20. Lower-confidence or unavailable results use deterministic prioritisation. Prism does not generate facts or submit applications.

## Running Locally

```bash
npm install
npm run dev
```

Build and type-check:

```bash
npm run lint
npm run build
npm test
```

## Environment & Security Notes

- Never commit `.env` files or API keys. `.gitignore` excludes `.env*` while keeping `.env.example`.
- Sarvam API keys must be stored server-side and accessed through proxy API routes, never embedded in browser bundles.
- The existing server-side `SARVAM_API_KEY` is used; no additional environment variable is required.
- Attachment extraction accepts files up to 10 MB; task-intelligence requests retain the existing four-document and 12,000-character limits. Document text is treated as untrusted input.
- Tests mock Sarvam providers and do not call paid APIs.
