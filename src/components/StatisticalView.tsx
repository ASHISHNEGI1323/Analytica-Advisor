import type { AdvisorAnalysis, DatasetProfile } from '../types/analytics';

interface StatisticalViewProps {
  profile: DatasetProfile;
  analysis: AdvisorAnalysis | null;
  isAnalyzing: boolean;
}

export function StatisticalView({
  profile,
  analysis,
  isAnalyzing,
}: StatisticalViewProps) {
  const techniques = analysis?.statisticalTechniques ?? [];

  return (
    <div className="space-y-8">
      {/* Gemini Statistical & Analytical Techniques */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h2 className="text-lg font-semibold text-slate-900">
            Recommended Statistical & Analytical Techniques
          </h2>
          <p className="text-xs text-slate-500">
            Hypothesis tests, diagnostic checks, and exploratory methods matched to your column types
          </p>
        </div>

        {isAnalyzing ? (
          <div className="p-6 space-y-4">
            <div className="h-4 bg-slate-100 rounded w-1/2 animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
          </div>
        ) : techniques.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            Statistical recommendations will appear once analysis completes.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {techniques.map((tech, idx) => (
              <div key={idx} className="p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                  <h3 className="text-base font-semibold text-slate-900">
                    {String(idx + 1).padStart(2, '0')}. {tech.techniqueName}
                  </h3>
                  <span className="text-xs font-medium text-blue-700">{tech.category}</span>
                </div>

                <p className="text-xs font-mono text-slate-600">
                  Applicable columns: {tech.applicableColumns.join(', ')}
                </p>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100 text-sm">
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-500">Analytical Purpose</p>
                    <p className="text-slate-700 leading-relaxed">{tech.analyticalPurpose}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-slate-500">Assumptions & Diagnostic Notes</p>
                    <p className="text-slate-700 leading-relaxed">{tech.assumptionsAndNotes}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Computed Pairwise Correlation Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200">
          <h3 className="text-base font-semibold text-slate-900">
            Computed Numeric Correlations (|r| ≥ 0.25)
          </h3>
          <p className="text-xs text-slate-500">
            Exact Pearson correlation coefficients calculated across all complete pairs in the uploaded dataset
          </p>
        </div>

        {profile.topCorrelations.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No numeric column pairs exhibited a linear correlation of |r| ≥ 0.25.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                  <th className="py-2.5 px-4">Feature A</th>
                  <th className="py-2.5 px-4">Feature B</th>
                  <th className="py-2.5 px-4 text-right">Pearson r</th>
                  <th className="py-2.5 px-4">Direction & Strength</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {profile.topCorrelations.map((c) => {
                  const abs = Math.abs(c.pearsonR);
                  const strength =
                    abs >= 0.8
                      ? 'Very Strong (Collinearity Risk)'
                      : abs >= 0.5
                        ? 'Moderate to Strong'
                        : 'Mild';
                  return (
                    <tr key={`${c.colA}-${c.colB}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{c.colA}</td>
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-900">{c.colB}</td>
                      <td
                        className={`py-2.5 px-4 font-mono tabular-nums text-xs text-right font-medium ${
                          abs >= 0.8 ? 'text-amber-700' : 'text-slate-900'
                        }`}
                      >
                        {c.pearsonR > 0 ? '+' : ''}
                        {c.pearsonR.toFixed(3)}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-600">
                        {c.pearsonR >= 0 ? 'Positive' : 'Negative'} · {strength}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
