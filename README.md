# UNSTUCK — From Overwhelmed to Done.

UNSTUCK is a minimalist execution assistant prototype that turns unfinished responsibilities into clear plans, manageable 10-minute starting actions, and editable work deliverables.

## Current Scope (Local Prototype)

All task intelligence, rescue planning, document attachment handling, and deliverable drafting run **locally in the browser using modular mock providers**. No external AI APIs are called, no emails are sent automatically, and no documents are parsed for text in this version.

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
│   ├── taskIntelligence/         # Planned Sarvam 105B integration boundary
│   ├── documentProcessing/       # Planned Sarvam Vision / Document AI integration boundary
│   └── speechTranscription/      # Planned Saaras v4 integration boundary
├── types/              # Shared TypeScript interfaces and enums
└── utils/              # Class-name helper and date/text formatters
```

## Planned Sarvam Integration Points

Each capability sits behind a swappable TypeScript provider interface so mock implementations can be replaced with server-side proxy calls without rewriting UI components:

1. **Task Analysis, Rescue Mode & Deliverables (`src/services/taskIntelligence/`)**
   - Planned model: **Sarvam 105B**
   - Interface: `TaskIntelligenceProvider` (`analyzeTask`, `generateRescuePlan`, `generateDeliverable`)
   - Swap via `setTaskIntelligenceProvider(...)`

2. **Document Processing (`src/services/documentProcessing/`)**
   - Planned service: **Sarvam Vision / Document AI**
   - Interface: `DocumentProcessingProvider` (`validateFile`, `uploadDocument`)
   - Currently validates PDF/PNG/JPG files (max 10 MB), shows upload progress, and stores metadata only without claiming text extraction.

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
```

## Environment & Security Notes

- Never commit `.env` files or API keys. `.gitignore` excludes `.env*` while keeping `.env.example`.
- Future Sarvam API keys must be stored server-side and accessed through proxy API routes, never embedded in browser bundles.
