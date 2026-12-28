import type {
  CvJdRequirementComparison,
  CvJdSuitabilityAssessment,
  InternshipCvAnalysis,
  PrioritizedCvRecommendation,
} from '../../types';

export interface CvJdComparisonView {
  requirementComparisons: CvJdRequirementComparison[];
  suitabilityAssessment: CvJdSuitabilityAssessment;
  prioritizedRecommendations: PrioritizedCvRecommendation[];
}

/** Builds a display-safe, evidence-labelled view from the saved comparison. */
export function buildCvJdComparisonView(analysis: InternshipCvAnalysis): CvJdComparisonView {
  const matched = new Map(analysis.matchedQualifications.map((item) => [key(item.qualification), item]));
  const partial = new Map((analysis.partialQualifications ?? []).map((item) => [key(item.qualification), item]));
  const missing = new Set(analysis.missingQualifications.map(key));
  const unclear = new Map(analysis.unclearQualifications.map((item) => [key(item.qualification), item]));
  const requirementComparisons = analysis.requiredQualifications.map((requirement): CvJdRequirementComparison => {
    const id = key(requirement.qualification);
    const match = matched.get(id);
    if (match) return {qualification: requirement.qualification, jobDescriptionEvidence: requirement.jobDescriptionEvidence, status: 'matched', cvEvidence: match.cvEvidence, explanation: 'Direct supporting evidence appears in the supplied CV.'};
    const partialMatch = partial.get(id);
    if (partialMatch) return {qualification: requirement.qualification, jobDescriptionEvidence: requirement.jobDescriptionEvidence, status: 'partial', cvEvidence: partialMatch.cvEvidence, explanation: partialMatch.reason};
    if (missing.has(id)) return {qualification: requirement.qualification, jobDescriptionEvidence: requirement.jobDescriptionEvidence, status: 'missing', explanation: 'No supporting evidence was found in the supplied CV. This does not establish that you lack the skill or experience.'};
    const unclearMatch = unclear.get(id);
    return {qualification: requirement.qualification, jobDescriptionEvidence: requirement.jobDescriptionEvidence, status: 'unable_to_verify', explanation: unclearMatch?.reason ?? 'The supplied CV does not provide enough clear information to verify this requirement.'};
  });

  const suggestionByKey = new Map(analysis.cvImprovementSuggestions.map((item) => [key(item.qualification), item.suggestion]));
  const prioritizedRecommendations: PrioritizedCvRecommendation[] = requirementComparisons
    .flatMap((item) => item.status === 'matched' ? [] : [{
      qualification: item.qualification,
      status: item.status,
      priority: item.status === 'missing' ? 'high' as const : 'medium' as const,
      ...(item.cvEvidence ? {cvEvidence: item.cvEvidence} : {}),
      recommendation: suggestionByKey.get(key(item.qualification)) ?? fallbackRecommendation(item.status),
    }])
    .sort((a, b) => priorityOrder(a.status) - priorityOrder(b.status));

  const matchedCount = requirementComparisons.filter((item) => item.status === 'matched').length;
  const missingCount = requirementComparisons.filter((item) => item.status === 'missing').length;
  let verdict: CvJdSuitabilityAssessment['verdict'];
  let reasoning: string;
  if (requirementComparisons.length === 0) {
    verdict = 'Partial fit';
    reasoning = 'No job requirements were extracted, so the supplied documents cannot be compared yet.';
  } else if (matchedCount === requirementComparisons.length) {
    verdict = 'Strong fit';
    reasoning = 'Every listed job requirement has direct supporting evidence in the supplied CV. This is a document-based comparison, not a hiring outcome.';
  } else if (matchedCount === 0 && missingCount === requirementComparisons.length) {
    verdict = 'Weak fit';
    reasoning = 'No listed requirement has supporting evidence in the supplied CV. This describes the documents only and does not establish the candidate’s actual abilities.';
  } else {
    verdict = 'Partial fit';
    const unresolvedCount = requirementComparisons.length - matchedCount;
    reasoning = `${matchedCount} requirement${matchedCount === 1 ? '' : 's'} have direct CV evidence; ${unresolvedCount} need stronger evidence or clarification. This is a document-based comparison, not a hiring outcome.`;
  }

  return {requirementComparisons, suitabilityAssessment: {verdict, reasoning}, prioritizedRecommendations};
}

function key(value: string): string { return value.trim().replace(/\s+/g, ' ').toLowerCase(); }
function priorityOrder(status: PrioritizedCvRecommendation['status']): number {
  return status === 'missing' ? 0 : status === 'partial' ? 1 : 2;
}
function fallbackRecommendation(status: PrioritizedCvRecommendation['status']): string {
  if (status === 'missing') return 'If you have a truthful example, add it to the CV; otherwise do not claim this qualification.';
  if (status === 'partial') return 'Clarify the scope of the existing example only if you can support the added detail.';
  return 'Review the CV and add accurate detail if available; leave this requirement unclaimed until it can be verified.';
}
