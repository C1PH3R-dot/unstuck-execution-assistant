# UNSTUCK — From Overwhelmed to Done.

UNSTUCK is a minimalist execution assistant prototype that turns unfinished responsibilities into clear plans, manageable 10-minute starting actions, and editable work deliverables.

## Current Scope (Local Prototype)

Tasks and deliverables are persisted locally in the browser. Task analysis, Rescue Mode, deliverable drafting, and document text extraction use the existing server-side Sarvam providers by default; mock providers can be enabled for local development. No emails are sent automatically.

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
│   └── speechTranscription/      # Planned Saaras v4 integration boundary
├── types/              # Shared TypeScript interfaces and enums
└── utils/              # Class-name helper and date/text formatters
```

## Sarvam Integration Points

Each capability sits behind a swappable TypeScript provider interface so mock implementations can be replaced with server-side proxy calls without rewriting UI components:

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
   - Planned model: **Saaras v4**
   - Interface: `SpeechTranscriptionProvider` (`transcribeAudio`, `isAvailable`)
   - Clearly marked as coming soon in the task composer UI.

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
- Attachment extraction accepts files up to 10 MB; task-intelligence requests retain the existing four-document and 12,000-character limits. Document text is treated as untrusted input.
- Tests mock the Sarvam completion client and do not call paid APIs.
