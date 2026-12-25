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

  for (const sentence of value.split(/(?<=[,.!?;])\s*|\n+/)) {
    let start = 0;
    for (const match of sentence.matchAll(contrastPattern)) {
      const contrast = match[0].toLowerCase();
      const contrastStart = match.index ?? 0;
      const afterContrast = sentence.slice(contrastStart + match[0].length);
      const nextWord = tokenize(afterContrast)[0];
      if (
        (contrast === 'and' &&
          !(nextWord && CLAUSE_START_TERMS.has(nextWord))) ||
        (contrast === 'yet' &&
          /\bnot\s*$/i.test(sentence.slice(start, contrastStart))) ||
        (contrast === 'but' &&
          /\bnot only\b/i.test(sentence.slice(0, contrastStart)) &&
          /^\s*also\b/i.test(afterContrast))
      ) {
        continue;
      }
      clauses.push(sentence.slice(start, contrastStart));
      start = contrastStart + match[0].length;
    }
    clauses.push(sentence.slice(start));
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

    if (clause.hasNegation && isQualificationRelated) {
      return 'contradicted';
    }
    if (clause.hasUncertainty && isQualificationRelated) {
      hasRelevantUncertainty = true;
    }

    if (
      coversQualification &&
      clause.hasPositiveAssertion &&
      !clause.hasNegation &&
      !clause.hasUncertainty
    ) {
      hasSupportedEvidence = true;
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
