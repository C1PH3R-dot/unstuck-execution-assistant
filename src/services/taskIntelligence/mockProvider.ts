import type {
  CreateTaskInput,
  DeliverableType,
  ExecutionStep,
  InternshipCvAnalysis,
  RescuePlan,
  RescueRequestInput,
  Responsibility,
  TaskAnalysis,
  TaskAttachment,
  TaskCategory,
  TaskPriority,
} from '../../types';
import type {
  GeneratedDeliverableDraft,
  TaskIntelligenceProvider,
} from './types';
import {
  classifyQualificationEvidence,
  findQualificationEvidence,
  findPartialQualificationEvidence,
  findAbsenceEvidence,
  findAspirationEvidence,
} from './evidence';
import {buildCvJdComparisonView} from './cvJdComparison';

const PROVIDER_NOTE = 'Simulated locally · Replaceable with Sarvam 105B';

function getMockRequirements(jobDescription: string): string[] {
  const bulletRequirements = jobDescription
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^(?:[-*•]|\d+[.)])\s+/.test(line))
    .map((line) => line.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim())
    .filter(Boolean);
  if (bulletRequirements.length > 0) {
    return [...new Set(bulletRequirements)];
  }

  const requirementsLine = jobDescription.match(
    /(?:^|\n)\s*(?:requirements?|qualifications?)\s*:\s*([^\n]+)/i
  );
  if (!requirementsLine?.[1]) return [];
  return [...new Set(requirementsLine[1].split(/[;,]|\s*,\s*(?=(?:and\s+)?(?:experience|proficiency|ability|knowledge|skills?|familiarity|understanding|degree|currently|must|required))/i).map((item) => item.trim().replace(/^(?:and|or)\s+/i, '')).filter(Boolean))];
}

function getMockDocumentTexts(attachments: TaskAttachment[]): {
  cvText: string;
  jobDescriptionText: string;
} {
  const MAX_ATTACHMENTS = 4;
  const MAX_COMBINED_CHARS = 12_000;
  const relevantAttachments = attachments
    .filter(
      (attachment) =>
        (attachment.documentRole === 'cv' ||
          attachment.documentRole === 'job_description') &&
        typeof attachment.extractedText === 'string' &&
        attachment.extractedText.trim().length > 0
    )
    .slice(0, MAX_ATTACHMENTS);
  const maxCharsPerAttachment = Math.floor(
    MAX_COMBINED_CHARS / Math.max(relevantAttachments.length, 1)
  );
  const cvDocuments: string[] = [];
  const jobDescriptionDocuments: string[] = [];

  for (const attachment of relevantAttachments) {
    const text = attachment.extractedText?.trim().slice(0, maxCharsPerAttachment);
    if (!text) continue;
    if (attachment.documentRole === 'cv') cvDocuments.push(text);
    else jobDescriptionDocuments.push(text);
  }
  return {
    cvText: cvDocuments.join('\n'),
    jobDescriptionText: jobDescriptionDocuments.join('\n'),
  };
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function formatIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function inferDeadline(
  rawInput: string,
  explicitDeadline?: string
): {date: string | null; note: string} {
  if (explicitDeadline) {
    return {
      date: explicitDeadline,
      note: 'Using the target deadline you selected.',
    };
  }

  const lower = rawInput.toLowerCase();
  const now = new Date();

  if (lower.includes('today') || lower.includes('tonight')) {
    return {
      date: formatIsoDate(now),
      note: 'Inferred from "today/tonight" mentioned in your input.',
    };
  }

  if (lower.includes('tomorrow')) {
    const next = new Date(now);
    next.setDate(now.getDate() + 1);
    return {
      date: formatIsoDate(next),
      note: 'Inferred from "tomorrow" mentioned in your input.',
    };
  }

  if (lower.includes('next week')) {
    const next = new Date(now);
    next.setDate(now.getDate() + 7);
    return {
      date: formatIsoDate(next),
      note: 'Estimated one week out based on "next week" in your input.',
    };
  }

  if (
    lower.includes('end of month') ||
    lower.includes('year-end') ||
    lower.includes('year end')
  ) {
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      date: formatIsoDate(end),
      note: 'Estimated end of the current month from your wording.',
    };
  }

  const weekdayMatch = lower.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/
  );
  if (weekdayMatch) {
    const weekdays = [
      'sunday',
      'monday',
      'tuesday',
      'wednesday',
      'thursday',
      'friday',
      'saturday',
    ];
    const targetDay = weekdays.indexOf(weekdayMatch[1]);
    const delta = (targetDay - now.getDay() + 7) % 7 || 7;
    const targetDate = new Date(now);
    targetDate.setDate(now.getDate() + delta);
    return {
      date: formatIsoDate(targetDate),
      note: `Mapped to the upcoming ${weekdayMatch[1].charAt(0).toUpperCase()}${weekdayMatch[1].slice(1)}.`,
    };
  }

  return {
    date: null,
    note: 'No deadline detected. Add a target date anytime to sharpen prioritization.',
  };
}

function inferPriority(
  deadline: string | null,
  rawInput: string
): {priority: TaskPriority; rationale: string} {
  const lower = rawInput.toLowerCase();
  const hasUrgencyCue =
    lower.includes('overdue') ||
    lower.includes('urgent') ||
    lower.includes('asap') ||
    lower.includes('late') ||
    lower.includes('internship') ||
    lower.includes('final');

  if (deadline) {
    const target = new Date(`${deadline}T23:59:59`);
    const daysLeft = (target.getTime() - Date.now()) / (1000 * 60 * 60 * 24);
    if (daysLeft <= 2) {
      return {
        priority: 'high',
        rationale: 'Deadline is within 48 hours, leaving limited buffer for polish.',
      };
    }
    if (daysLeft <= 7) {
      return {
        priority: hasUrgencyCue ? 'high' : 'medium',
        rationale: hasUrgencyCue
          ? 'Time-sensitive cues combined with a near-term target date.'
          : 'Due within the next week; steady early progress prevents a last-minute rush.',
      };
    }
  }

  if (hasUrgencyCue) {
    return {
      priority: 'high',
      rationale: 'Early action protects against missed windows or external delays.',
    };
  }

  return {
    priority: 'medium',
    rationale: 'Manageable urgency with room to complete in one or two focused passes.',
  };
}

function extractTopicHint(rawInput: string): string {
  const cleaned = rawInput
    .replace(/\s+/g, ' ')
    .trim()
    .replace(
      /^i\s+(have to|need to|keep putting off|am putting off|should|must|gotta|want to)\s+/i,
      ''
    )
    .replace(/[.!?]+$/, '');
  if (!cleaned) {
    return 'this task';
  }
  return cleaned.length > 64 ? `${cleaned.slice(0, 61).trimEnd()}…` : cleaned;
}

function makeStep(
  title: string,
  priority: TaskPriority,
  estimatedMinutes: number
): ExecutionStep {
  return {
    id: createId('step'),
    title,
    completed: false,
    priority,
    estimatedMinutes,
  };
}

function buildAcademicAnalysis(
  rawInput: string,
  deadlineInfo: {date: string | null; note: string},
  priorityInfo: {priority: TaskPriority; rationale: string}
): Omit<TaskAnalysis, 'analyzedAt' | 'providerLabel'> {
  const lower = rawInput.toLowerCase();

  if (
    lower.includes('exam') ||
    lower.includes('study') ||
    lower.includes('quiz') ||
    lower.includes('midterm') ||
    lower.includes('revision') ||
    lower.includes('final')
  ) {
    return {
      objective:
        'Convert broad revision into focused active-recall practice targeting the highest-weight concepts first.',
      category: 'Academics',
      possibleDeadline: deadlineInfo.date,
      deadlineNote: deadlineInfo.note,
      keyRequirements: [
        'Verified syllabus scope covering testable chapters and problem types',
        'Active recall drills completed without peeking at solutions first',
        'Short error log capturing recurring concept gaps',
      ],
      missingInformation: [
        'Exam format (multiple choice, essays, derivations, or lab practical)',
        'Topic weighting and allowed reference sheets or calculators',
        'Remaining study hours available before exam day',
      ],
      potentialBlockers: [
        'Re-reading familiar notes passively instead of testing recall',
        'Over-building a schedule instead of starting the hardest topic',
        'Low clarity on which chapters carry the most grade weight',
      ],
      suggestedPriority: priorityInfo.priority,
      priorityRationale: priorityInfo.rationale,
      actionableSteps: [
        makeStep('List every testable topic and rate confidence (low, medium, high)', 'high', 5),
        makeStep('Pick the 2 highest-weight topics currently marked low confidence', 'high', 4),
        makeStep('Attempt 3 practice problems closed-book before checking solutions', 'high', 15),
        makeStep('Record one concise correction note for each missed question', 'medium', 8),
        makeStep('Schedule one 10-minute recall review the day before the exam', 'low', 4),
      ],
      recommendedNextAction:
        'Write the syllabus topics on one page and circle the single hardest concept to test first.',
      deliverableLabel: 'Study plan & revision checklist',
      suggestedDeliverableType: 'study-plan',
    };
  }

  if (
    lower.includes('essay') ||
    lower.includes('paper') ||
    lower.includes('literature') ||
    lower.includes('thesis') ||
    lower.includes('report') ||
    lower.includes('project')
  ) {
    return {
      objective:
        'Produce a structured, rubric-aligned academic draft outline ready to expand into a polished submission.',
      category: 'Academics',
      possibleDeadline: deadlineInfo.date,
      deadlineNote: deadlineInfo.note,
      keyRequirements: [
        'Central thesis or research question tied directly to the prompt',
        'Logical section sequence supported by verifiable sources or data',
        'Consistent citation style (APA, MLA, or IEEE) verified before upload',
        'Word count and formatting requirements confirmed',
      ],
      missingInformation: [
        'Target word count and required citation standard',
        'Minimum number of mandatory or peer-reviewed sources',
        'Whether an outline checkpoint or final draft is due first',
      ],
      potentialBlockers: [
        'Trying to polish sentences before the section structure exists',
        'Continuing to collect sources out of fear you have not read enough',
        'Uncertainty over which core claim anchors the strongest evidence',
      ],
      suggestedPriority: priorityInfo.priority,
      priorityRationale: priorityInfo.rationale,
      actionableSteps: [
        makeStep('Verify grading rubric, word limit, and citation format', 'high', 4),
        makeStep('Draft a 4-heading skeleton outline with a working thesis line', 'high', 8),
        makeStep('Attach one supporting source or finding under each heading', 'medium', 10),
        makeStep('Write the first rough section without line-editing', 'medium', 12),
        makeStep('Complete a citation and formatting pass before submission', 'low', 8),
      ],
      recommendedNextAction:
        'Open a blank draft, paste the prompt at the top, and type 4 rough section headings.',
      deliverableLabel: 'Report outline & project checklist',
      suggestedDeliverableType: 'report-outline',
    };
  }

  return {
    objective:
      'Break down coursework requirements into a concrete submission outline and verifiable completion checklist.',
    category: 'Academics',
    possibleDeadline: deadlineInfo.date,
    deadlineNote: deadlineInfo.note,
    keyRequirements: [
      'Direct alignment with assignment instructions and grading rubric',
      'Clean document structure ready for submission portal upload',
      'Buffer time to verify attachments and formatting',
    ],
    missingInformation: [
      'Exact submission portal and late-penalty policy',
      'Point breakdown across each required section',
      'Whether group work or instructor feedback is expected first',
    ],
    potentialBlockers: [
      'Vague scope making the first 10 minutes feel heavier than it is',
      'Switching constantly between lecture slides, notes, and readings',
    ],
    suggestedPriority: priorityInfo.priority,
    priorityRationale: priorityInfo.rationale,
    actionableSteps: [
      makeStep('List every required component needed for full credit', 'high', 4),
      makeStep('Gather required readings and notes in a single working folder', 'high', 5),
      makeStep('Complete a rough first draft of the highest-weight section', 'medium', 12),
      makeStep('Run a quick final checklist before uploading', 'low', 5),
    ],
    recommendedNextAction:
      'Write down the three exact outputs needed to satisfy the assignment prompt.',
    deliverableLabel: 'Report outline & project checklist',
    suggestedDeliverableType: 'report-outline',
  };
}

function buildCareerAnalysis(
  rawInput: string,
  deadlineInfo: {date: string | null; note: string},
  priorityInfo: {priority: TaskPriority; rationale: string}
): Omit<TaskAnalysis, 'analyzedAt' | 'providerLabel'> {
  const lower = rawInput.toLowerCase();

  if (
    lower.includes('intern') ||
    lower.includes('application') ||
    lower.includes('apply') ||
    lower.includes('resume') ||
    lower.includes('cv') ||
    lower.includes('cover letter') ||
    lower.includes('email') ||
    lower.includes('outreach')
  ) {
    return {
      objective:
        'Prepare a crisp, role-specific application email and tailored supporting details so you can submit confidently without over-editing.',
      category: 'Career',
      possibleDeadline: deadlineInfo.date,
      deadlineNote: deadlineInfo.note,
      keyRequirements: [
        'Role title, team focus, and specific reason for applying matched to the posting',
        'Two concrete skills or project outcomes demonstrating readiness',
        'Verified resume PDF filename, portfolio/GitHub links, and contact details',
        'Direct, polite closing proposing a next step',
      ],
      missingInformation: [
        'Exact company name, role title, and recipient name or hiring email',
        'Target start window / internship duration and location preference',
        'Link to the portfolio project or coursework sample you want highlighted',
      ],
      potentialBlockers: [
        'Rewriting the opening sentence repeatedly out of fear of sounding awkward',
        'Perfectionism holding up submission past rolling review deadlines',
        'Not deciding which 1–2 achievements best prove fit for this specific role',
      ],
      suggestedPriority: priorityInfo.priority,
      priorityRationale: priorityInfo.rationale,
      actionableSteps: [
        makeStep('Extract the top 3 skills or tools emphasized in the posting', 'high', 4),
        makeStep('Select 1 relevant project with a concrete outcome to highlight', 'high', 5),
        makeStep('Draft a short, direct application email tailored to the role', 'high', 8),
        makeStep('Confirm resume PDF, portfolio links, and subject line accuracy', 'medium', 4),
        makeStep('Send the email externally and log the application date', 'low', 3),
      ],
      recommendedNextAction:
        'Generate the application email draft, fill in the company name and 1 standout project, and review it once.',
      deliverableLabel: 'Internship application email draft',
      suggestedDeliverableType: 'internship-email',
    };
  }

  if (
    lower.includes('interview') ||
    lower.includes('prep') ||
    lower.includes('behavioral') ||
    lower.includes('technical')
  ) {
    return {
      objective:
        'Organize concise, evidence-backed stories and sharp questions to walk into the interview calm and prepared.',
      category: 'Career',
      possibleDeadline: deadlineInfo.date,
      deadlineNote: deadlineInfo.note,
      keyRequirements: [
        'Three structured project examples covering problem, action, and result',
        'Concise self-introduction kept under 90 seconds',
        'Three targeted questions about team priorities and success metrics',
      ],
      missingInformation: [
        'Interview format (screen, behavioral panel, case, or live technical)',
        'Names and roles of the interviewers',
        'Confirmed call link and duration',
      ],
      potentialBlockers: [
        'Trying to memorize rigid scripts instead of clear talking points',
        'Spending too long on setup context before describing outcomes',
      ],
      suggestedPriority: priorityInfo.priority,
      priorityRationale: priorityInfo.rationale,
      actionableSteps: [
        makeStep('List the 4 likeliest themes from the role description', 'high', 5),
        makeStep('Draft bullet outlines for 3 measurable project stories', 'high', 10),
        makeStep('Rehearse your 60-second introduction aloud once', 'medium', 5),
        makeStep('Write 3 thoughtful questions for the interviewer', 'low', 4),
      ],
      recommendedNextAction:
        'Draft bullet points for one strong project covering challenge, your specific action, and outcome.',
      deliverableLabel: 'Report outline & project checklist',
      suggestedDeliverableType: 'report-outline',
    };
  }

  return {
    objective:
      'Turn an open-ended career responsibility into a crisp draft deliverable ready to review or share externally.',
    category: 'Career',
    possibleDeadline: deadlineInfo.date,
    deadlineNote: deadlineInfo.note,
    keyRequirements: [
      'Concrete written artifact demonstrating progress toward the goal',
      'Clear next milestone or feedback checkpoint',
      'Scope matched realistically to available time this week',
    ],
    missingInformation: [
      'Target recipient, mentor, or hiring team reviewing the output',
      'Whether a brief update email or full document is expected',
      'Any supporting portfolio links or metrics required',
    ],
    potentialBlockers: [
      'High self-imposed polish standards delaying a rough first version',
      'Missing external accountability causing the item to keep slipping',
    ],
    suggestedPriority: priorityInfo.priority,
    priorityRationale: priorityInfo.rationale,
    actionableSteps: [
      makeStep('Define what a "good enough to share" v1 looks like', 'high', 4),
      makeStep('Gather supporting links, metrics, or references in one place', 'high', 6),
      makeStep('Draft the core message or outline without polishing', 'medium', 10),
      makeStep('Review once for clarity and complete the external handoff', 'low', 4),
    ],
    recommendedNextAction:
      'Draft a rough 3-bullet skeleton of the finished output without polishing wording yet.',
    deliverableLabel: 'Internship application email draft',
    suggestedDeliverableType: 'internship-email',
  };
}

function buildPersonalAdminAnalysis(
  rawInput: string,
  deadlineInfo: {date: string | null; note: string},
  priorityInfo: {priority: TaskPriority; rationale: string}
): Omit<TaskAnalysis, 'analyzedAt' | 'providerLabel'> {
  const lower = rawInput.toLowerCase();

  if (
    lower.includes('tax') ||
    lower.includes('bill') ||
    lower.includes('receipt') ||
    lower.includes('invoice') ||
    lower.includes('bank') ||
    lower.includes('budget')
  ) {
    return {
      objective:
        'Organize financial documents into a clear folder and checklist so filings or payments can close cleanly.',
      category: 'Personal Admin',
      possibleDeadline: deadlineInfo.date,
      deadlineNote: deadlineInfo.note,
      keyRequirements: [
        'Complete statements, receipts, or invoices for the target period',
        'Documented confirmation numbers or payment due dates',
        'Simple folder hierarchy for future retrieval',
      ],
      missingInformation: [
        'Statement cutoff period and required submission portal',
        'Account login or verification method needed',
        'Any disputed or missing receipts requiring follow-up',
      ],
      potentialBlockers: [
        'Mild dread of encountering unexpected totals or missing paperwork',
        'Files scattered across email, Downloads, and physical mail',
      ],
      suggestedPriority: priorityInfo.priority,
      priorityRationale: priorityInfo.rationale,
      actionableSteps: [
        makeStep('Create one holding folder and collect pending statements or PDFs', 'high', 5),
        makeStep('Sort items into clear buckets (recurring, deductible, review)', 'high', 10),
        makeStep('Flag any missing receipt in a short follow-up note', 'medium', 5),
        makeStep('Log final confirmation and archive cleanly', 'low', 5),
      ],
      recommendedNextAction:
        'Open Downloads and move just the 5 most recent PDF receipts into one named folder.',
      deliverableLabel: 'Report outline & project checklist',
      suggestedDeliverableType: 'report-outline',
    };
  }

  return {
    objective:
      'Close out a lingering administrative obligation cleanly with a saved confirmation or calendar hold.',
    category: 'Personal Admin',
    possibleDeadline: deadlineInfo.date,
    deadlineNote: deadlineInfo.note,
    keyRequirements: [
      'Required portal URL, reference ID, or provider contact details ready',
      'Two backup time windows checked if scheduling is involved',
      'Saved confirmation receipt or reminder once finished',
    ],
    missingInformation: [
      'Exact account login, policy number, or reference code',
      'Official submission link or phone number',
      'Upcoming renewal date or fee deadline',
    ],
    potentialBlockers: [
      'Small setup hurdles (password resets, hunting for reference IDs)',
      'Low immediate pressure causing a 10-minute task to linger for weeks',
    ],
    suggestedPriority: priorityInfo.priority,
    priorityRationale: priorityInfo.rationale,
    actionableSteps: [
      makeStep('Locate the required link, login, or phone number', 'high', 3),
      makeStep('Gather IDs, dates, or reference PDFs before starting the form', 'high', 4),
      makeStep('Complete the core booking, form, or renewal in one pass', 'high', 6),
      makeStep('Save the confirmation number and add a calendar reminder', 'low', 2),
    ],
    recommendedNextAction:
      'Open the required portal link and confirm you can sign in—nothing else yet.',
    deliverableLabel: 'Report outline & project checklist',
    suggestedDeliverableType: 'report-outline',
  };
}

function detectBlocker(
  struggle: string,
  frictionHint: string | undefined,
  category: TaskCategory
): {likelyBlocker: string; explanation: string} {
  const combined = `${struggle} ${frictionHint ?? ''}`.toLowerCase();

  if (
    combined.includes('perfect') ||
    combined.includes('good enough') ||
    combined.includes('mess up') ||
    combined.includes('judge')
  ) {
    return {
      likelyBlocker: 'Perfectionism raising the starting bar',
      explanation:
        'When a first draft is expected to look finished, even opening the file feels high-stakes. Lowering the bar to an intentionally rough starter artifact takes away that pressure immediately.',
    };
  }

  if (
    combined.includes('big') ||
    combined.includes('overwhelm') ||
    combined.includes('where to start') ||
    combined.includes('too much') ||
    combined.includes('unclear')
  ) {
    return {
      likelyBlocker: 'Oversized, undefined scope',
      explanation:
        'This task is still sitting in your head as one large block instead of a single physical step. It is completely normal to pause when the first move feels blurry—shrinking it to 10 minutes makes starting obvious.',
    };
  }

  if (
    combined.includes('wait') ||
    combined.includes('info') ||
    combined.includes('missing') ||
    combined.includes("don't know")
  ) {
    return {
      likelyBlocker: 'Hidden information gap',
      explanation:
        'Part of the stall comes from missing details you cannot guess yet. Instead of waiting passively, using 10 minutes to list the open gaps and build a placeholder draft keeps momentum alive.',
    };
  }

  if (
    combined.includes('tired') ||
    combined.includes('energy') ||
    combined.includes('focus') ||
    combined.includes('drain')
  ) {
    return {
      likelyBlocker: 'Task load exceeding current energy',
      explanation:
        'Your current bandwidth does not fit a long deep-work block, and forcing one usually creates more resistance. A bounded 10-minute setup task respects your energy while still delivering visible progress.',
    };
  }

  if (
    combined.includes('avoid') ||
    combined.includes('dread') ||
    combined.includes('awkward') ||
    combined.includes('anxious') ||
    combined.includes('reject')
  ) {
    return {
      likelyBlocker: 'Emotional friction before the first move',
      explanation:
        'Avoidance is rarely about laziness—it usually cushions against mild discomfort like uncertainty or tedious effort. Finishing one small, low-risk draft breaks the spell without forcing everything at once.',
    };
  }

  if (category === 'Academics') {
    return {
      likelyBlocker: 'Blank-page structure friction',
      explanation:
        'Academic tasks often stall right before an outline exists. Filling in rough headings takes far less effort than writing full paragraphs from scratch.',
    };
  }

  if (category === 'Career') {
    return {
      likelyBlocker: 'Draft hesitation on a high-stakes task',
      explanation:
        'Applications and professional messages carry subtle pressure to get the wording right on try one. Separating drafting from editing lets you move forward calmly.',
    };
  }

  return {
    likelyBlocker: 'Setup friction on a low-joy obligation',
    explanation:
      'Administrative tasks rarely feel urgent until they pile up, and small hurdles like logins or forms make them easy to postpone. Clearing just the setup step usually halves the resistance.',
  };
}

export function buildDeliverableContent(
  task: Responsibility,
  type: DeliverableType
): GeneratedDeliverableDraft {
  const deadlineLine = task.deadline
    ? `Target deadline: ${task.deadline}`
    : 'Target deadline: Not set yet';

  if (type === 'internship-email') {
    const reqNote =
      task.analysis?.keyRequirements[0] ??
      'Relevant coursework and project outcomes aligned to the team';
    return {
      title: `Application Email — ${task.title}`,
      type,
      providerLabel: PROVIDER_NOTE,
      content: [
        `Subject: Application for [Role Title] Internship — [Your Full Name]`,
        '',
        `Dear [Hiring Manager Name / Team Name],`,
        '',
        `I am writing to apply for the [Role Title] internship at [Company Name]. After reviewing the role focus—particularly ${reqNote.toLowerCase()}—I am excited about the chance to contribute while learning alongside your team.`,
        '',
        `Background tied to this task (${task.title}):`,
        `- Relevant work: [1 sentence describing a project, tool, or coursework result with a concrete outcome]`,
        `- Practical strength: [1 sentence connecting your approach to the team's priorities]`,
        `- Availability: [Start date] through [End date] ([Location / Remote preference])`,
        '',
        `I have attached my resume and included a link to my work below:`,
        `- Portfolio / GitHub / LinkedIn: [Insert link]`,
        '',
        `Thank you for your time and consideration. I would welcome the opportunity to discuss how my background could support [Company Name] this season.`,
        '',
        `Best regards,`,
        `[Your Full Name]`,
        `[Email Address] · [Phone Number]`,
        '',
        `---`,
        `Draft reminder: Review placeholders, attach your PDF resume, and send this email manually from your email client. UNSTUCK does not send emails automatically.`,
      ].join('\n'),
    };
  }

  if (type === 'study-plan') {
    const stepsList =
      task.steps.length > 0
        ? task.steps
            .map(
              (s) =>
                `[${s.completed ? 'x' : ' '}] ${s.title} (${s.estimatedMinutes} min · ${s.priority} priority)`
            )
            .join('\n')
        : `[ ] List all syllabus topics and mark low-confidence areas\n[ ] Attempt 3 practice questions closed-book\n[ ] Log mistakes and write concise corrections`;

    const missingList =
      task.analysis?.missingInformation
        ?.map((item) => `- [ ] Confirm: ${item}`)
        .join('\n') ?? '- [ ] Confirm exam format and topic weighting';

    return {
      title: `Study Plan & Revision Checklist — ${task.title}`,
      type,
      providerLabel: PROVIDER_NOTE,
      content: [
        `# Study Plan: ${task.title}`,
        `${deadlineLine} · Category: ${task.category}`,
        '',
        `## Context`,
        task.description,
        '',
        `## Objective`,
        task.analysis?.objective ??
          'Move from passive review to targeted active recall on weak areas.',
        '',
        `## Prioritised Revision Checklist`,
        stepsList,
        '',
        `## Suggested 3-Block Session Split`,
        `1. Block 1 (10 min): Map syllabus scope and isolate the 2 weakest high-weight topics.`,
        `2. Block 2 (25 min): Active recall drill — attempt questions closed-book first.`,
        `3. Block 3 (10 min): Write a compact error-log note for every mistake made.`,
        '',
        `## Details to Verify`,
        missingList,
        '',
        `---`,
        `Draft note: Editable locally inside UNSTUCK. Copy or export when ready.`,
      ].join('\n'),
    };
  }

  const reqs =
    task.analysis?.keyRequirements.map((r) => `- [ ] ${r}`).join('\n') ??
    '- [ ] Confirm assignment or project scope requirements';
  const checklist =
    task.steps.length > 0
      ? task.steps
          .map(
            (s) =>
              `- [${s.completed ? 'x' : ' '}] ${s.title} (${s.estimatedMinutes} min)`
          )
          .join('\n')
      : '- [ ] Build working outline\n- [ ] Draft core content\n- [ ] Review and verify before submission';

  return {
    title: `Report Outline & Checklist — ${task.title}`,
    type,
    providerLabel: PROVIDER_NOTE,
    content: [
      `# Outline & Project Checklist: ${task.title}`,
      `${deadlineLine} · Category: ${task.category}`,
      '',
      `## Core Objective`,
      task.analysis?.objective ?? task.description,
      '',
      `## Suggested Document Outline`,
      `1. Executive Summary / Opening Claim`,
      `   - State the main question or purpose in 2–3 direct sentences.`,
      `2. Background & Key Context`,
      `   - Summarize relevant sources, constraints, or prior findings.`,
      `3. Main Analysis / Core Deliverable`,
      `   - Present structured evidence, milestones, or supporting arguments.`,
      `4. Next Steps & Conclusion`,
      `   - Tie findings directly back to the objective and close open items.`,
      '',
      `## Key Requirements to Verify`,
      reqs,
      '',
      `## Action Checklist`,
      checklist,
      '',
      `---`,
      `Draft note: UNSTUCK saves this outline as a draft only. Submit your final document manually when complete.`,
    ].join('\n'),
  };
}

export const mockTaskIntelligenceProvider: TaskIntelligenceProvider = {
  id: 'mock-sarvam-105b-pending',
  displayName: 'Local mock analysis (not a Sarvam response)',

  async analyzeTask(input: CreateTaskInput): Promise<TaskAnalysis> {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 750);
    });

    const deadlineInfo = inferDeadline(input.rawInput, input.deadline);
    const priorityInfo = inferPriority(deadlineInfo.date, input.rawInput);

    let result: Omit<TaskAnalysis, 'analyzedAt' | 'providerLabel'>;
    if (input.category === 'Academics') {
      result = buildAcademicAnalysis(input.rawInput, deadlineInfo, priorityInfo);
    } else if (input.category === 'Career') {
      result = buildCareerAnalysis(input.rawInput, deadlineInfo, priorityInfo);
    } else {
      result = buildPersonalAdminAnalysis(input.rawInput, deadlineInfo, priorityInfo);
    }

    return {
      ...result,
      analyzedAt: new Date().toISOString(),
      providerLabel: PROVIDER_NOTE,
    };
  },

  async analyzeInternshipCv(
    attachments: TaskAttachment[]
  ): Promise<InternshipCvAnalysis> {
    const {cvText, jobDescriptionText} = getMockDocumentTexts(attachments);
    if (!cvText || !jobDescriptionText) {
      throw new Error(
        'Attach extracted CV and job-description documents with their roles selected.'
      );
    }

    const qualifications = getMockRequirements(jobDescriptionText);
    if (qualifications.length === 0) {
      throw new Error(
        'No explicit requirements were found in a requirements or qualifications section.'
      );
    }
    if (qualifications.length > 30) {
      throw new Error('The mock comparison supports at most 30 requirements.');
    }

    const requiredQualifications = qualifications.map((qualification) => ({
      qualification,
      jobDescriptionEvidence: qualification,
    }));
    const matchedQualifications: InternshipCvAnalysis['matchedQualifications'] = [];
    const missingQualifications: string[] = [];
    const unclearQualifications: InternshipCvAnalysis['unclearQualifications'] = [];
    const partialQualifications: InternshipCvAnalysis['partialQualifications'] = [];
    const cvImprovementSuggestions: InternshipCvAnalysis['cvImprovementSuggestions'] = [];

    for (const {qualification} of requiredQualifications) {
      const absenceEvidence = findAbsenceEvidence(qualification, cvText);
      if (absenceEvidence) {
        unclearQualifications.push({
          qualification,
          reason: 'The CV explicitly states this is not demonstrated experience. Do not claim it.',
        });
        cvImprovementSuggestions.push({
          qualification,
          suggestion: 'Do not claim this requirement; the CV explicitly states it is not demonstrated.',
        });
        continue;
      }

      const aspirationEvidence = findAspirationEvidence(qualification, cvText);
      if (aspirationEvidence) {
        partialQualifications.push({
          qualification,
          cvEvidence: aspirationEvidence,
          reason: 'The CV states an interest in this, but no demonstrated experience. Interest is not evidence of experience.',
        });
        cvImprovementSuggestions.push({
          qualification,
          suggestion: 'Only claim this after you have demonstrated experience; interest alone is not evidence.',
        });
        continue;
      }

      const classification = classifyQualificationEvidence(
        qualification,
        cvText
      );
      const cvEvidence = findQualificationEvidence(qualification, cvText);
      const partialEvidence = findPartialQualificationEvidence(qualification, cvText);
      if (classification === 'supported' && cvEvidence) {
        // A clause whose terms carry limit/qualifier phrases (e.g. "limited
        // hands-on practice") is partial even when it classifies as supported.
        if (partialEvidence) {
          partialQualifications.push({
            qualification,
            cvEvidence: partialEvidence,
            reason: 'The CV shows only limited or qualified evidence for this requirement.',
          });
          cvImprovementSuggestions.push({
            qualification,
            suggestion: 'Clarify what you have demonstrated for this requirement.',
          });
        } else {
          matchedQualifications.push({qualification, cvEvidence});
        }
      } else if (classification === 'contradicted') {
        unclearQualifications.push({
          qualification,
          reason: 'The CV contains evidence that contradicts this qualification.',
        });
        cvImprovementSuggestions.push({
          qualification,
          suggestion: 'Do not claim this requirement; the CV contains contradictory evidence.',
        });
      } else if (classification !== 'missing') {
        const partialEvidence = findPartialQualificationEvidence(qualification, cvText);
        if (partialEvidence) {
          partialQualifications.push({
            qualification,
            cvEvidence: partialEvidence,
            reason: 'The CV shows only partial or qualified evidence for this requirement.',
          });
          cvImprovementSuggestions.push({
            qualification,
            suggestion: 'Strengthen the evidence with specific, truthful details only if accurate.',
          });
        } else {
          unclearQualifications.push({
            qualification,
            reason: 'The CV contains partial or ambiguous evidence that needs clarification.',
          });
          cvImprovementSuggestions.push({
            qualification,
            suggestion: 'If you have more detail, clarify it with a specific, truthful example.',
          });
        }
      } else {
        missingQualifications.push(qualification);
        cvImprovementSuggestions.push({
          qualification,
          suggestion: 'If accurate, add a specific, truthful example related to this requirement.',
        });
      }
    }

    const comparison = {
      requiredQualifications,
      matchedQualifications,
      missingQualifications,
      unclearQualifications,
      partialQualifications,
      cvImprovementSuggestions,
      analyzedAt: new Date().toISOString(),
      providerLabel: 'Local deterministic mock',
    };
    return {...comparison, ...buildCvJdComparisonView(comparison)};
  },

  async generateRescuePlan(input: RescueRequestInput): Promise<RescuePlan> {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 700);
    });

    const category: TaskCategory = input.task?.category ?? 'Career';
    const {likelyBlocker, explanation} = detectBlocker(
      input.struggle,
      input.frictionHint,
      category
    );

    const lower = `${input.struggle} ${input.task?.title ?? ''}`.toLowerCase();
    const isEmail =
      lower.includes('intern') ||
      lower.includes('email') ||
      lower.includes('apply') ||
      lower.includes('application') ||
      lower.includes('follow');
    const isStudy =
      lower.includes('exam') ||
      lower.includes('study') ||
      lower.includes('quiz') ||
      lower.includes('revision');

    const deliverableType: DeliverableType = isEmail
      ? 'internship-email'
      : isStudy
        ? 'study-plan'
        : 'report-outline';

    const virtualTask: Responsibility = input.task ?? {
      id: 'rescue-temp',
      title: extractTopicHint(input.struggle),
      description: input.struggle.trim(),
      category,
      priority: 'medium',
      estimatedMinutes: 10,
      progress: 0,
      nextStep: 'Fill in the starter artifact below.',
      deliverableLabel:
        deliverableType === 'internship-email'
          ? 'Application email draft'
          : deliverableType === 'study-plan'
            ? 'Revision checklist'
            : 'Working outline',
      attachments: [],
      status: 'in_progress' as Responsibility['status'],
      steps: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    const generated = buildDeliverableContent(virtualTask, deliverableType);

    const tenMinuteAction =
      deliverableType === 'internship-email'
        ? 'Fill in the bracketed placeholders in the starter email draft below—do not send it yet.'
        : deliverableType === 'study-plan'
          ? 'Mark your 2 weakest topics in the checklist below and draft one practice prompt to test.'
          : 'Complete the 4 heading bullets in the outline below using raw fragments only.';

    const actionSteps =
      deliverableType === 'internship-email'
        ? [
            'Replace [Company Name] and [Role Title] with your target details.',
            'Write one rough sentence describing a relevant project or coursework outcome.',
            'Save the draft so the blank page is cleared and review later.',
          ]
        : deliverableType === 'study-plan'
          ? [
              'List the 3 syllabus areas with the highest exam weight.',
              'Flag the single topic you feel least confident about.',
              'Commit to testing 3 practice questions closed-book next.',
            ]
          : [
              'Paste the core prompt or goal directly under Core Objective.',
              'Add 1–2 short bullet fragments under each outline heading.',
              'Mark any missing detail or citation to check after this sprint.',
            ];

    const situationSummary = input.task
      ? `Task: "${input.task.title}" (${input.task.category}) — currently at ${input.task.progress}% progress. Friction noted: "${input.struggle.trim()}".`
      : `Immediate focus: "${input.struggle.trim()}". The goal for the next 10 minutes is one concrete starter artifact—not finishing the entire responsibility.`;

    return {
      id: createId('rescue'),
      taskId: input.task?.id,
      struggleSummary: input.struggle.trim(),
      situationSummary,
      likelyBlocker,
      blockerExplanation: explanation,
      tenMinuteAction,
      actionSteps,
      deliverable: {
        title: generated.title,
        type: deliverableType,
        content: generated.content,
      },
      estimatedMinutes: 10,
      createdAt: new Date().toISOString(),
      providerLabel: PROVIDER_NOTE,
    };
  },

  async generateDeliverable(
    task: Responsibility,
    type: DeliverableType
  ): Promise<GeneratedDeliverableDraft> {
    await new Promise<void>((resolve) => {
      window.setTimeout(resolve, 550);
    });
    return buildDeliverableContent(task, type);
  },
};
