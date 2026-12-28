const NON_EVIDENCE_TERMS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'demonstrated',
  'demonstrate',
  'excellent',
  'experience',
  'familiar',
  'for',
  'from',
  'good',
  'have',
  'in',
  'is',
  'knowledge',
  'of',
  'on',
  'or',
  'preferred',
  'proficient',
  'proficiency',
  'qualification',
  'qualifications',
  'required',
  'requirements',
  'skill',
  'skills',
  'strong',
  'the',
  'to',
  'with',
  'work',
  'working',
  'year',
  'years',
]);

const NEGATION_TERMS = new Set([
  'no',
  'not',
  'never',
  'without',
  'lack',
  'lacks',
  'lacked',
  'lacking',
  'fail',
  'failed',
  'neither',
  'nor',
  'cannot',
  "can't",
  "couldn't",
  "didn't",
  "doesn't",
  "don't",
  "hadn't",
  "hasn't",
  "haven't",
  "isn't",
  "aren't",
  "wasn't",
  "weren't",
  "won't",
  "wouldn't",
  "shouldn't",
  'unable',
]);

const UNCERTAINTY_TERMS = new Set([
  'aim',
  'aspire',
  'could',
  'dream',
  'expect',
  'hope',
  'intend',
  'learn',
  'likely',
  'may',
  'maybe',
  'might',
  'perhaps',
  'plan',
  'possibly',
  'potentially',
  'probably',
  'seek',
  'study',
  'train',
  'try',
  'uncertain',
  'unsure',
  'want',
  'wish',
  'will',
  'would',
]);

const UNCERTAINTY_PHRASE_TERMS = new Set([
  'certain',
  'clear',
  'confident',
  'confirm',
  'determine',
  'know',
  'recall',
  'recollect',
  'remember',
  'sure',
]);

const POSITIVE_ASSERTION_TERMS = new Set([
  'apply',
  'author',
  'build',
  'communicate',
  'complete',
  'conduct',
  'coordinate',
  'create',
  'deliver',
  'develop',
  'design',
  'direct',
  'experience',
  'expertise',
  'familiar',
  'implement',
  'knowledge',
  'lead',
  'manage',
  'mentor',
  'oversee',
  'perform',
  'present',
  'proficient',
  'proficiency',
  'research',
  'responsible',
  'skill',
  'skills',
  'skilled',
  'supervise',
  'teach',
  'use',
  'work',
  'write',
]);

// Explicit skill-level/experience descriptors used in CV competency lines.
// These are not action verbs; they mark that the CV directly states a level or
// level-like qualifier for the requirement.
const LEVEL_DESCRIPTOR_TERMS = new Set([
  'advanced',
  'basic',
  'beginner',
  'intermediate',
  'proficient',
  'expert',
  'familiar',
  'strong',
  'solid',
  'working',
  'foundational',
  'conceptual',
  'understand',
  'understanding',
  'hands-on',
  'hands',
  'practice',
  'workflow',
  'workflows',
  'debugging',
  'layout',
  'responsive',
]);

const ABSENCE_DESCRIPTOR_TERMS = new Set([
  'none',
  'no',
  'not',
  'never',
  'without',
  'lack',
  'lacks',
  'lacking',
  'lacked',
  'absent',
  'unfamiliar',
  'unfamiliarity',
  'untrained',
  'unevaluated',
  'unproven',
  'no-experience',
  'no-practical',
  'no-experience-yet',
]);

const UNCERTAIN_LOW_EVIDENCE_TERMS = new Set([
  'interest',
  'interested',
  'interested-in',
  'curious',
  'learning',
  'learning-to',
  'aim',
  'aspiring',
]);

const TERM_NORMALIZATIONS = new Map<string, string>([
  ['led', 'lead'],
  ['aspired', 'aspire'],
  ['aspiring', 'aspire'],
  ['dreamed', 'dream'],
  ['dreaming', 'dream'],
  ['leading', 'lead'],
  ['leads', 'lead'],
  ['managed', 'manage'],
  ['managing', 'manage'],
  ['manages', 'manage'],
  ['coordinated', 'coordinate'],
  ['coordinating', 'coordinate'],
  ['coordinates', 'coordinate'],
  ['supervised', 'supervise'],
  ['supervising', 'supervise'],
  ['oversaw', 'oversee'],
  ['directed', 'direct'],
  ['applied', 'apply'],
  ['used', 'use'],
  ['using', 'use'],
  ['built', 'build'],
  ['created', 'create'],
  ['developed', 'develop'],
  ['designed', 'design'],
  ['implemented', 'implement'],
  ['wrote', 'write'],
  ['written', 'write'],
  ['drafted', 'draft'],
  ['authored', 'author'],
  ['presented', 'present'],
  ['communicated', 'communicate'],
  ['analyzed', 'analyze'],
  ['analysed', 'analyze'],
  ['researched', 'research'],
  ['conducted', 'conduct'],
  ['completed', 'complete'],
  ['delivered', 'deliver'],
  ['performed', 'perform'],
  ['worked', 'work'],
  ['experienced', 'experience'],
  ['learned', 'learn'],
  ['learning', 'learn'],
  ['learnt', 'learn'],
  ['studied', 'study'],
  ['studying', 'study'],
  ['trained', 'train'],
  ['training', 'train'],
  ['tried', 'try'],
  ['trying', 'try'],
  ['communication', 'communicate'],
  ['communicating', 'communicate'],
]);

const TERM_EQUIVALENTS = new Map<string, ReadonlySet<string>>([
  [
    'lead',
    new Set([
      'lead',
      'manage',
      'coordinate',
      'supervise',
      'oversee',
      'direct',
    ]),
  ],
  [
    'collaboration',
    new Set(['collaboration', 'collaborative', 'collaborations', 'collaborate', 'collaborate']),
  ],
  [
    'debug',
    new Set(['debug', 'debugs', 'debugging']),
  ],
]);

const ANAPHORIC_TERMS = new Set([
  'it',
  'such',
  'that',
  'these',
  'them',
  'those',
  'this',
]);

const CLAUSE_START_TERMS = new Set([
  'am',
  'are',
  'be',
  'can',
  'could',
  'did',
  'do',
  'does',
  'had',
  'has',
  'have',
  'he',
  'i',
  'is',
  'she',
  'they',
  'was',
  'were',
  'we',
  'will',
  'would',
  'you',
  ...POSITIVE_ASSERTION_TERMS,
]);

export type QualificationEvidenceClassification =
  | 'supported'
  | 'missing'
  | 'unclear'
  | 'contradicted';

interface EvidenceClause {
  text: string;
  terms: Set<string>;
  hasNegation: boolean;
  hasEllipticalNegation: boolean;
  hasAnaphoricReference: boolean;
  hasUncertainty: boolean;
  hasPositiveAssertion: boolean;
  // Direct, explicit skill-level/experience statements such as "HTML5/CSS3:
  // Intermediate" — not an action verb, but a direct claim about the requirement.
  hasLevelStatement: boolean;
  // An explicit statement that the requirement is not evidenced in the CV
  // (e.g. "TypeScript: No practical experience").
  hasAbsenceStatement: boolean;
  // A non-demonstrated interest/aspiration (e.g. "interested in collaborative development").
  hasAspiration: boolean;
}

function normalizeEvidenceTerm(term: string): string {
  const explicitNormalization = TERM_NORMALIZATIONS.get(term);
  if (explicitNormalization) return explicitNormalization;
  if (
    NON_EVIDENCE_TERMS.has(term) ||
    NEGATION_TERMS.has(term) ||
    UNCERTAINTY_TERMS.has(term) ||
    POSITIVE_ASSERTION_TERMS.has(term) ||
    ANAPHORIC_TERMS.has(term)
  ) {
    return term;
  }
  if (term.endsWith('ies') && term.length > 4) {
    return `${term.slice(0, -3)}y`;
  }
  if (term.endsWith('s') && term.length > 3) {
    return term.slice(0, -1);
  }
  return term;
}

function tokenize(value: string): string[] {
  const normalized = value.toLowerCase().replace(/[’‘]/g, "'");
  return [...normalized.matchAll(/[a-z0-9]+(?:'[a-z]+)?/g)].map(
    ([term]) => normalizeEvidenceTerm(term)
  );
}

function hasEllipticalNegation(tokens: string[]): boolean {
  return tokens.some(
    (term, index) =>
      NEGATION_TERMS.has(term) &&
      tokens.slice(index + 1).every(
        (remaining) =>
          NON_EVIDENCE_TERMS.has(remaining) ||
          ANAPHORIC_TERMS.has(remaining) ||
          remaining === 'either'
      )
  );
}

function getEvidenceTerms(value: string): string[] {
  return tokenize(value).filter(
    (term) =>
      term.length > 1 &&
      !NON_EVIDENCE_TERMS.has(term) &&
      !NEGATION_TERMS.has(term) &&
      !UNCERTAINTY_TERMS.has(term) &&
      !ANAPHORIC_TERMS.has(term)
  );
}

function splitEvidenceClauses(value: string): string[] {
  const clauses: string[] = [];
  const contrastPattern =
    /\brather than\b|\b(?:but|however|although|though|instead|yet|and)\b/gi;

  // Split only outside parenthesised groups so a comma inside one does not
  // split a requirement-level statement such as "HTML5/CSS3: Intermediate (layout,
  // responsive design basics)" into a dangling clause.
  const protectedSentences: string[] = [];
  let depth = 0;
  let sentenceStart = 0;
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index];
    if (char === '(') depth += 1;
    if (char === ')') depth = Math.max(0, depth - 1);
    if (depth === 0 && /[,.!?;]/.test(char) && /[\s]/.test(value[index + 1] ?? '')) {
      protectedSentences.push(value.slice(sentenceStart, index + 1));
      sentenceStart = index + 1;
    }
    if (depth === 0 && char === '\n') {
      protectedSentences.push(value.slice(sentenceStart, index + 1));
      sentenceStart = index + 1;
    }
  }
  if (sentenceStart < value.length) {
    protectedSentences.push(value.slice(sentenceStart));
  }

  for (const rawSentence of protectedSentences.map((raw) => raw.trim()).filter(Boolean)) {
    let start = 0;
    for (const match of rawSentence.matchAll(contrastPattern)) {
      const contrast = match[0].toLowerCase();
      const contrastStart = match.index ?? 0;
      const afterContrast = rawSentence.slice(contrastStart + match[0].length);
      const nextWord = tokenize(afterContrast)[0];
      if (
        (contrast === 'and' &&
          !(nextWord && CLAUSE_START_TERMS.has(nextWord))) ||
        (contrast === 'yet' &&
          /\bnot\s*$/i.test(rawSentence.slice(start, contrastStart))) ||
        (contrast === 'but' &&
          /\bnot only\b/i.test(rawSentence.slice(0, contrastStart)) &&
          /^\s*also\b/i.test(afterContrast))
      ) {
        continue;
      }
      clauses.push(rawSentence.slice(start, contrastStart));
      start = contrastStart + match[0].length;
    }
    clauses.push(rawSentence.slice(start));
  }

  return clauses.map((clause) => clause.trim()).filter(Boolean);
}

function coversRequiredTerms(
  requiredTerms: string[],
  evidenceTerms: Set<string>
): boolean {
  return requiredTerms.every((term) => {
    const equivalents = TERM_EQUIVALENTS.get(term);
    return equivalents
      ? [...equivalents].some((equivalent) => evidenceTerms.has(equivalent))
      : evidenceTerms.has(term);
  });
}

function hasNegation(tokens: string[]): boolean {
  return tokens.some(
    (term, index) => {
      if (!NEGATION_TERMS.has(term)) return false;
      return !tokens
        .slice(index + 1, index + 5)
        .some((following) => UNCERTAINTY_PHRASE_TERMS.has(following));
    }
  );
}

function hasUncertainty(tokens: string[]): boolean {
  return (
    tokens.some((term) => UNCERTAINTY_TERMS.has(term)) ||
    tokens.some(
      (term, index) =>
        NEGATION_TERMS.has(term) &&
        tokens
          .slice(index + 1, index + 5)
          .some((following) => UNCERTAINTY_PHRASE_TERMS.has(following))
    )
  );
}

function getClauseInfo(text: string): EvidenceClause {
  const tokens = tokenize(text);
  const hasLevelStatement = tokens.some((term) => LEVEL_DESCRIPTOR_TERMS.has(term));
  const hasAspiration = tokens.some((term) => UNCERTAIN_LOW_EVIDENCE_TERMS.has(term));
  const hasAbsenceStatement = tokens.some((term) => ABSENCE_DESCRIPTOR_TERMS.has(term));
  return {
    text,
    terms: new Set(getEvidenceTerms(text)),
    hasNegation: hasNegation(tokens),
    hasEllipticalNegation: hasEllipticalNegation(tokens),
    hasAnaphoricReference: tokens.some((term) =>
      ANAPHORIC_TERMS.has(term)
    ),
    hasUncertainty: hasUncertainty(tokens),
    hasPositiveAssertion: tokens.some((term) =>
      POSITIVE_ASSERTION_TERMS.has(term)
    ),
    hasLevelStatement,
    hasAbsenceStatement,
    hasAspiration,
  };
}

export function classifyQualificationEvidence(
  qualification: string,
  evidence: string
): QualificationEvidenceClassification {
  const requiredTerms = getEvidenceTerms(qualification);
  if (requiredTerms.length === 0) return 'unclear';

  const clauses = splitEvidenceClauses(evidence).map(getClauseInfo);
  if (clauses.length === 0) return 'missing';

  let hasPartialEvidence = false;
  let hasSupportedEvidence = false;
  let hasRelevantUncertainty = false;

  for (let index = 0; index < clauses.length; index += 1) {
    const clause = clauses[index];
    const coversQualification = coversRequiredTerms(
      requiredTerms,
      clause.terms
    );
    const overlapsQualification = requiredTerms.some((term) =>
      clause.terms.has(term)
    );
    if (
      overlapsQualification ||
      (clause.hasEllipticalNegation &&
        (clause.terms.size === 0 || clause.hasAnaphoricReference))
    ) {
      hasPartialEvidence = true;
    }

    const neighbors = [clauses[index - 1], clauses[index + 1]].filter(
      (neighbor): neighbor is EvidenceClause => neighbor !== undefined
    );
    const refersToNearbyEvidence =
      clause.hasAnaphoricReference &&
      neighbors.some((neighbor) => {
        const combinedTerms = new Set([...clause.terms, ...neighbor.terms]);
        return coversRequiredTerms(requiredTerms, combinedTerms);
      });
    const isQualificationRelated =
      coversQualification ||
      refersToNearbyEvidence ||
      (clause.hasEllipticalNegation &&
        neighbors.some((neighbor) =>
          coversRequiredTerms(requiredTerms, neighbor.terms)
        ));

    // An aspiration statement ("interested in ... not proven") is not
    // demonstrated experience. Route it to partial/unclear regardless of any
    // negation inside the clause.
    if (
      coversQualification &&
      clause.hasAspiration &&
      !clause.hasPositiveAssertion &&
      !clause.hasLevelStatement
    ) {
      hasRelevantUncertainty = true;
      continue;
    }

    if (clause.hasNegation && isQualificationRelated) {
      return 'contradicted';
    }
    if (clause.hasUncertainty && isQualificationRelated) {
      hasRelevantUncertainty = true;
    }

    if (
      coversQualification &&
      (clause.hasPositiveAssertion || clause.hasLevelStatement) &&
      !clause.hasNegation &&
      !clause.hasUncertainty &&
      !clause.hasAbsenceStatement &&
      !clause.hasAspiration
    ) {
      hasSupportedEvidence = true;
    }
    // A clause that explicitly states the requirement is absent or not yet
    // demonstrated (e.g. "TypeScript: No practical experience") is not
    // supporting evidence and must never be promoted to a match.
    if (
      coversQualification &&
      clause.hasAbsenceStatement
    ) {
      return 'contradicted';
    }
    // A clause that states interest/aspiration without demonstrated experience
    // is not demonstrated experience. Keep it partial — never promote it.
    if (
      coversQualification &&
      clause.hasAspiration &&
      !clause.hasPositiveAssertion &&
      !clause.hasLevelStatement
    ) {
      hasRelevantUncertainty = true;
    }
  }

  if (hasRelevantUncertainty) return 'unclear';
  if (hasSupportedEvidence) return 'supported';
  if (hasPartialEvidence) return 'unclear';
  return 'missing';
}

export function isQualificationEvidenceRelevant(
  qualification: string,
  evidence: string
): boolean {
  return classifyQualificationEvidence(qualification, evidence) === 'supported';
}

export function hasPartialQualificationEvidence(
  qualification: string,
  cvText: string
): boolean {
  return classifyQualificationEvidence(qualification, cvText) !== 'missing';
}

export function findQualificationEvidence(
  qualification: string,
  cvText: string
): string | undefined {
  return splitEvidenceClauses(cvText).find(
    (clause) =>
      classifyQualificationEvidence(qualification, clause) === 'supported'
  );
}

// Explicit limit/qualifier phrases that reduce a level statement to a partial
// match rather than a full match (e.g. "limited hands-on practice").
// Excludes level descriptors like "basic", "beginner" or "intermediate" —
// those are direct, level-stated evidence and must not degrade to partial.
const PARTIAL_LIMIT_TERMS = new Set([
  'limited',
  'minimal',
  'conceptual',
  'some',
  'few',
  'little',
  'unproven',
  'unproven-experience',
  'not-yet',
  'not-yet-experienced',
  'not-yet-experienced-in',
  'limited-hands-on',
  'limited-practice',
  'partial',
  'restricted',
  'superficial',
  'theoretical',
]);

function hasPartialLimit(clause: EvidenceClause): boolean {
  return [...clause.terms].some((term) => PARTIAL_LIMIT_TERMS.has(term));
}

function findLineContaining(qualification: string, cvText: string): string | undefined {
  const lines = cvText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  return lines.find((line) => coversRequiredTerms(getEvidenceTerms(qualification), new Set(getEvidenceTerms(line))));
}

/**
 * Returns the first line that describes a requirement with explicit partial
 * evidence (a level/descriptor statement with limit or qualifier terms, e.g.
 * "REST APIs: Conceptual understanding, limited hands-on practice"). Never
 * returns a clause that states absence or aspiration.
 */
export function findPartialQualificationEvidence(
  qualification: string,
  cvText: string
): string | undefined {
  const line = findLineContaining(qualification, cvText);
  if (!line) return undefined;
  const info = getClauseInfo(line);
  if (info.hasAbsenceStatement || info.hasAspiration) return undefined;
  const isLevelOrAssertion = info.hasPositiveAssertion || info.hasLevelStatement;
  if (!isLevelOrAssertion) return undefined;
  if (info.hasNegation) return undefined;
  return hasPartialLimit(info) ? line : undefined;
}

/**
 * Returns the first line stating that a requirement is absent or not yet
 * demonstrated (e.g. "TypeScript: No practical experience").
 */
export function findAbsenceEvidence(
  qualification: string,
  cvText: string
): string | undefined {
  const line = findLineContaining(qualification, cvText);
  if (!line) return undefined;
  const info = getClauseInfo(line);
  if (!info.hasAbsenceStatement) return undefined;
  // An interest/aspiration statement is not an absence claim — route it to
  // findAspirationEvidence instead.
  if (info.hasAspiration && !info.hasLevelStatement) return undefined;
  return line;
}

/**
 * Returns the first line stating interest/aspiration without demonstrated
 * experience (e.g. "Collaboration: Interested in collaborative development...").
 */
export function findAspirationEvidence(
  qualification: string,
  cvText: string
): string | undefined {
  const line = findLineContaining(qualification, cvText);
  if (!line) return undefined;
  const info = getClauseInfo(line);
  if (!info.hasAspiration) return undefined;
  // A level statement proves demonstrated experience — not an aspiration.
  // Aspiration is signalled by the interest/aspiration term itself; generic
  // verbs in the clause (e.g. "experience") must not disqualify it.
  if (info.hasLevelStatement) return undefined;
  // An "interested in... not yet proven" statement is an aspiration, not an
  // absence claim. Allow a negation that refers to demonstrated experience.
  if (info.hasAbsenceStatement && !/\b(not|never|no|without)\s*(proven|demonstrated|experienced|shown)/.test(line.toLowerCase())) {
    return undefined;
  }
  return line;
}
