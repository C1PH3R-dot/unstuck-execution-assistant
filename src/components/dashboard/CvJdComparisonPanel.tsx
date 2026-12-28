import { buildCvJdComparisonView } from "../../services/taskIntelligence/cvJdComparison";
import type { InternshipCvAnalysis } from "../../types";
import { Badge } from "../ui";

export function CvJdComparisonPanel({
  analysis,
  showSaveHint = false,
}: {
  analysis: InternshipCvAnalysis;
  showSaveHint?: boolean;
}) {
  const view = buildCvJdComparisonView(analysis);
  return (
    <section aria-label="CV vs Job Description Analysis" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold text-navy-900">
          CV vs Job Description Analysis
        </h2>
        <Badge
          tone={
            view.suitabilityAssessment.verdict === "Strong fit"
              ? "success"
              : view.suitabilityAssessment.verdict === "Weak fit"
                ? "warning"
                : "violet"
          }
        >
          {view.suitabilityAssessment.verdict}
        </Badge>
      </div>
      <p className="text-xs leading-relaxed text-ink-secondary">
        {view.suitabilityAssessment.reasoning}
      </p>
      {showSaveHint && (
        <p className="text-xs text-success-ink">
          Comparison ready. Save this task to keep the evidence and checklist in
          its workspace.
        </p>
      )}
      <ul className="space-y-2.5">
        {view.requirementComparisons.map((item) => (
          <li
            key={item.qualification}
            className="rounded-lg border-border-subtle bg-surface px-3 py-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-navy-900">
                {item.qualification}
              </span>
              <Badge
                tone={
                  item.status === "matched"
                    ? "success"
                    : item.status === "missing"
                      ? "warning"
                      : item.status === "partial"
                        ? "violet"
                        : "neutral"
                }
              >
                {item.status === "unable_to_verify"
                  ? "Unable to verify"
                  : item.status.charAt(0).toUpperCase() + item.status.slice(1)}
              </Badge>
            </div>
            <p className="mt-1 text-ink-muted">
              JD: “{item.jobDescriptionEvidence}”
            </p>
            {item.cvEvidence && (
              <p className="mt-1 text-ink-secondary">CV: “{item.cvEvidence}”</p>
            )}
            <p className="mt-1 leading-relaxed text-ink-secondary">
              {item.explanation}
            </p>
          </li>
        ))}
      </ul>
      {view.prioritizedRecommendations.length > 0 && (
        <section>
          <h3 className="text-xs font-semibold text-navy-900">
            Prioritised application recommendations
          </h3>
          <ol className="mt-1 list-none space-y-1 text-xs text-ink-secondary">
            {view.prioritizedRecommendations.map((item, index) => (
              <li key={item.qualification}>
                <span className="font-mono font-semibold text-violet-700">
                  {index + 1}.
                </span>{" "}
                <span className="font-medium">{item.qualification}</span> ·{" "}
                {item.priority} priority — {item.recommendation}
              </li>
            ))}
          </ol>
        </section>
      )}
      <p className="text-[11px] text-ink-muted">{analysis.providerLabel}</p>
    </section>
  );
}
