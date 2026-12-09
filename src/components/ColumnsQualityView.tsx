import { useMemo, useState } from 'react';
import { Search, AlertTriangle, AlertCircle, Info } from 'lucide-react';
import type {
  AdvisorAnalysis,
  ColumnDataType,
  ColumnProfile,
  DatasetProfile,
} from '../types/analytics';

interface ColumnsQualityViewProps {
  profile: DatasetProfile;
  analysis: AdvisorAnalysis | null;
  isAnalyzing: boolean;
}

const TYPE_LABELS: Record<ColumnDataType, string> = {
  numeric_continuous: 'Continuous Numeric',
  numeric_discrete: 'Discrete Numeric',
  categorical: 'Categorical',
  boolean: 'Boolean',
  datetime: 'Datetime',
  text: 'Free Text',
  identifier: 'Identifier',
};

function MiniHistogram({ col }: { col: ColumnProfile }) {
  if (col.numericStats && col.numericStats.histogram.length > 0) {
    const maxCount = Math.max(1, ...col.numericStats.histogram.map((b) => b.count));
    return (
      <div className="flex items-end gap-0.5 h-6 w-24" title="Distribution across value bins">
        {col.numericStats.histogram.map((bin, idx) => {
          const pct = Math.max(8, Math.round((bin.count / maxCount) * 100));
          return (
            <div
              key={idx}
              className="flex-1 bg-blue-600/80 rounded-t-[1px]"
              style={{ height: `${pct}%` }}
              title={`${bin.label}: ${bin.count} rows`}
            />
          );
        })}
      </div>
    );
  }

  if (col.categoricalStats && col.categoricalStats.topValues.length > 0) {
    const top = col.categoricalStats.topValues[0];
    return (
      <div className="w-24 space-y-1">
        <div className="h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
          <div
            className="h-full bg-slate-700"
            style={{ width: `${Math.min(100, Math.max(6, top.percent))}%` }}
          />
        </div>
        <p className="text-[11px] font-mono tabular-nums text-slate-500 truncate">
          {top.value} ({top.percent.toFixed(0)}%)
        </p>
      </div>
    );
  }

  if (col.datetimeStats) {
    return (
      <span className="text-xs font-mono tabular-nums text-slate-600">
        {col.datetimeStats.spanDays}d span
      </span>
    );
  }

  return <span className="text-xs text-slate-400">—</span>;
}

export function ColumnsQualityView({
  profile,
  analysis,
  isAnalyzing,
}: ColumnsQualityViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'numeric' | 'categorical' | 'issues'>('all');

  const filteredColumns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return profile.columns.filter((col) => {
      if (q && !col.name.toLowerCase().includes(q)) return false;
      if (typeFilter === 'numeric') {
        return col.inferredType === 'numeric_continuous' || col.inferredType === 'numeric_discrete';
      }
      if (typeFilter === 'categorical') {
        return col.inferredType === 'categorical' || col.inferredType === 'boolean';
      }
      if (typeFilter === 'issues') {
        return col.qualityFlags.length > 0 || col.missingCount > 0;
      }
      return true;
    });
  }, [profile.columns, search, typeFilter]);

  return (
    <div className="space-y-8">
      {/* Column Diagnostics Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Column Schema & Statistical Diagnostics
            </h2>
            <p className="text-xs text-slate-500">
              All {profile.columnCount} columns profiled across {profile.rowCount.toLocaleString()} rows
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['all', 'All Columns'],
                  ['numeric', 'Numeric'],
                  ['categorical', 'Categorical'],
                  ['issues', 'Flagged'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTypeFilter(key)}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    typeFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-56">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search columns..."
                className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Column Name</th>
                <th className="py-3 px-4">Inferred Type</th>
                <th className="py-3 px-4 text-right">Missing</th>
                <th className="py-3 px-4 text-right">Unique</th>
                <th className="py-3 px-4">Distribution</th>
                <th className="py-3 px-4">Key Statistics</th>
                <th className="py-3 px-4">Quality Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredColumns.map((col) => (
                <tr key={col.name} className="hover:bg-slate-50/70 align-top">
                  <td className="py-3 px-4 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                    {col.name}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-700 whitespace-nowrap">
                    {TYPE_LABELS[col.inferredType]}
                  </td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-right whitespace-nowrap">
                    <span
                      className={
                        col.missingPercent >= 20
                          ? 'text-red-700 font-medium'
                          : col.missingCount > 0
                            ? 'text-amber-700'
                            : 'text-slate-600'
                      }
                    >
                      {col.missingCount.toLocaleString()} ({col.missingPercent.toFixed(1)}%)
                    </span>
                  </td>
                  <td className="py-3 px-4 text-xs font-mono tabular-nums text-right text-slate-700 whitespace-nowrap">
                    {col.uniqueCount.toLocaleString()}
                  </td>
                  <td className="py-3 px-4">
                    <MiniHistogram col={col} />
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-600 min-w-[220px]">
                    {col.numericStats ? (
                      <div className="font-mono tabular-nums space-y-0.5">
                        <div>
                          Range: {col.numericStats.min.toFixed(2)} – {col.numericStats.max.toFixed(2)}
                        </div>
                        <div className="text-slate-500">
                          Mean {col.numericStats.mean.toFixed(2)} · Med {col.numericStats.median.toFixed(2)} · Skew{' '}
                          {col.numericStats.skewness.toFixed(2)}
                        </div>
                      </div>
                    ) : col.datetimeStats ? (
                      <div className="font-mono tabular-nums text-slate-700">
                        {col.datetimeStats.minDate} to {col.datetimeStats.maxDate}
                      </div>
                    ) : col.categoricalStats ? (
                      <div className="text-slate-600 truncate max-w-[240px]">
                        Top: {col.categoricalStats.topValues.slice(0, 3).map((v) => v.value).join(', ')}
                      </div>
                    ) : (
                      <div className="text-slate-500 truncate max-w-[220px]">
                        Samples: {col.sampleValues.slice(0, 2).join(', ')}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-xs min-w-[200px]">
                    {col.qualityFlags.length === 0 ? (
                      <span className="text-emerald-700">Nominal</span>
                    ) : (
                      <div className="space-y-1">
                        {col.qualityFlags.map((flag, idx) => (
                          <div
                            key={idx}
                            className={`flex items-start gap-1.5 ${
                              flag.severity === 'critical'
                                ? 'text-red-700'
                                : flag.severity === 'warning'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                            }`}
                          >
                            {flag.severity === 'critical' ? (
                              <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            ) : flag.severity === 'warning' ? (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            ) : (
                              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            )}
                            <span>{flag.message}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deterministic Quality Issues + Gemini Preprocessing Playbook */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Detected Quality Signals */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-2 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">
              Detected Quality & Structural Risks
            </h3>
            <p className="text-xs text-slate-500">
              Deterministic checks across full dataset rows
            </p>
          </div>

          {profile.qualityIssues.length === 0 ? (
            <p className="text-sm text-emerald-700 py-2">
              No structural or missingness issues detected in this dataset.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {profile.qualityIssues.map((issue, idx) => (
                <div key={idx} className="py-3 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-medium ${
                        issue.severity === 'critical'
                          ? 'text-red-700'
                          : issue.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-blue-700'
                      }`}
                    >
                      {issue.severity === 'critical'
                        ? 'Critical'
                        : issue.severity === 'warning'
                          ? 'Warning'
                          : 'Advisory'}{' '}
                      · {issue.title}
                    </span>
                    <span className="text-xs font-mono tabular-nums text-slate-500">
                      {issue.metric}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{issue.detail}</p>
                  <p className="text-xs font-mono text-slate-500">
                    Affected: {issue.affectedColumns.join(', ')}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Gemini Preprocessing Playbook */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-2 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">
              Recommended Preprocessing Pipeline
            </h3>
            <p className="text-xs text-slate-500">
              Ordered cleaning, imputation, encoding, and scaling plan tailored by Gemini
            </p>
          </div>

          {isAnalyzing ? (
            <div className="space-y-3 py-2">
              <div className="h-4 bg-slate-100 rounded w-4/5 animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
              <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse" />
            </div>
          ) : analysis ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                {analysis.dataQualityAndPreprocessing.overallReadinessSummary}
              </p>

              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {analysis.dataQualityAndPreprocessing.preprocessingSteps.map((step) => (
                  <div key={step.stepOrder} className="py-3.5 space-y-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h4 className="text-sm font-semibold text-slate-900">
                        {String(step.stepOrder).padStart(2, '0')}. {step.action}
                      </h4>
                      <span className="text-xs font-medium text-blue-700">
                        {step.technique}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500">
                      Target columns: {step.targetColumns.join(', ')}
                    </p>
                    <p className="text-xs text-slate-600 leading-relaxed">{step.rationale}</p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500 py-4">
              Run Gemini analysis to generate tailored preprocessing steps.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
