import type { AdvisorAnalysis } from '../types/analytics';

interface BusinessRisksViewProps {
  analysis: AdvisorAnalysis | null;
  isAnalyzing: boolean;
}

export function BusinessRisksView({ analysis, isAnalyzing }: BusinessRisksViewProps) {
  const apps = analysis?.businessApplicationsAndLimitations.businessApplications ?? [];
  const risks = analysis?.businessApplicationsAndLimitations.limitationsAndRisks ?? [];

  if (isAnalyzing) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="h-5 bg-slate-100 rounded w-1/3 animate-pulse" />
        <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
        <div className="h-4 bg-slate-100 rounded w-4/5 animate-pulse" />
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
        Business applications and limitations will appear once Gemini analysis completes.
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Potential Business Applications */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Potential Business Applications & Expected Outcomes
          </h2>
          <p className="text-xs text-slate-500">
            How recommended models translate into operational decisions and measurable business KPIs
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {apps.map((item, idx) => (
            <div key={idx} className="p-6 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                <h3 className="text-base font-semibold text-slate-900">
                  {String(idx + 1).padStart(2, '0')}. {item.useCaseTitle}
                </h3>
                <span className="text-xs font-medium text-emerald-700">
                  Target KPI: {item.measurableKpi}
                </span>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100 text-sm">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Expected Analytical Outcome</p>
                  <p className="text-slate-700 leading-relaxed">{item.expectedOutcome}</p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-medium text-slate-500">Stakeholder & Workflow Impact</p>
                  <p className="text-slate-700 leading-relaxed">{item.stakeholderImpact}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Limitations, Biases & Risks */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Limitations, Caveats & Risk Mitigations
          </h2>
          <p className="text-xs text-slate-500">
            Dataset constraints, statistical caveats, and deployment risks to monitor before acting on model outputs
          </p>
        </div>

        <div className="divide-y divide-slate-200">
          {risks.map((risk, idx) => {
            const levelLower = risk.riskLevel.toLowerCase();
            const levelColor =
              levelLower === 'high'
                ? 'text-red-700'
                : levelLower === 'medium'
                  ? 'text-amber-700'
                  : 'text-slate-600';

            return (
              <div key={idx} className="p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {risk.limitationTitle}
                  </h3>
                  <span className={`text-xs font-medium ${levelColor}`}>
                    {risk.riskLevel} Risk
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-500">Technical & Business Constraint</p>
                    <p className="text-slate-700 leading-relaxed">{risk.explanation}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-500">Recommended Mitigation</p>
                    <p className="text-slate-700 leading-relaxed">{risk.mitigationStrategy}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
