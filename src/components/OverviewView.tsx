import { useMemo, useState } from 'react';
import { Search, ArrowUpDown, RefreshCw } from 'lucide-react';
import type { AdvisorAnalysis, ColumnDataType, DatasetProfile } from '../types/analytics';

interface OverviewViewProps {
  profile: DatasetProfile;
  analysis: AdvisorAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onRetryAnalysis: () => void;
}

const TYPE_LABELS: Record<ColumnDataType, string> = {
  numeric_continuous: 'Numeric (Continuous)',
  numeric_discrete: 'Numeric (Discrete)',
  categorical: 'Categorical',
  boolean: 'Boolean',
  datetime: 'Datetime',
  text: 'Free Text',
  identifier: 'Identifier / ID',
};

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function OverviewView({
  profile,
  analysis,
  isAnalyzing,
  analysisError,
  onRetryAnalysis,
}: OverviewViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(0);
  const pageSize = 15;

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let rows = profile.sampleRows;
    if (q) {
      rows = rows.filter((row) =>
        Object.values(row).some((val) => val !== null && String(val).toLowerCase().includes(q))
      );
    }
    if (sortColumn) {
      rows = [...rows].sort((a, b) => {
        const va = a[sortColumn];
        const vb = b[sortColumn];
        if (va === null && vb === null) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        if (typeof va === 'number' && typeof vb === 'number') {
          return sortAsc ? va - vb : vb - va;
        }
        return sortAsc
          ? String(va).localeCompare(String(vb))
          : String(vb).localeCompare(String(va));
      });
    }
    return rows;
  }, [profile.sampleRows, searchQuery, sortColumn, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const visibleRows = filteredRows.slice(safePage * pageSize, (safePage + 1) * pageSize);

  const handleSort = (colName: string) => {
    if (sortColumn === colName) {
      setSortAsc(!sortAsc);
    } else {
      setSortColumn(colName);
      setSortAsc(true);
    }
  };

  const activeTypeEntries = (Object.entries(profile.typeBreakdown) as [ColumnDataType, number][]).filter(
    ([, count]) => count > 0
  );

  const criticalOrWarningCount = profile.qualityIssues.filter(
    (i) => i.severity === 'critical' || i.severity === 'warning'
  ).length;

  return (
    <div className="space-y-8">
      {/* KPI Strip — real computed metrics only */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <p className="text-xs text-slate-500">Total Observations</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {profile.rowCount.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {formatBytes(profile.fileSizeBytes)} · {profile.fileFormat}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <p className="text-xs text-slate-500">Schema Width</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {profile.columnCount} Columns
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {profile.typeBreakdown.numeric_continuous + profile.typeBreakdown.numeric_discrete} numeric ·{' '}
            {profile.typeBreakdown.categorical + profile.typeBreakdown.boolean} categorical
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <p className="text-xs text-slate-500">Cell Completeness</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {profile.completenessPercent.toFixed(1)}%
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {profile.totalMissingCells.toLocaleString()} missing cells
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-1">
          <p className="text-xs text-slate-500">Quality Signals</p>
          <p className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {criticalOrWarningCount} Flagged
          </p>
          <p className="text-xs text-slate-500 font-mono tabular-nums">
            {profile.duplicateRowCount.toLocaleString()} duplicate rows
          </p>
        </div>
      </div>

      {/* Gemini Executive Assessment */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              AI Structural & Domain Assessment
            </h2>
            <p className="text-xs text-slate-500">
              Dynamically generated from full dataset schema and statistical summary
            </p>
          </div>
          {!isAnalyzing && analysis && (
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Regenerate Advice
            </button>
          )}
        </div>

        {isAnalyzing ? (
          <div className="space-y-3 py-2" aria-busy="true">
            <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
            <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
            <p className="text-xs text-slate-500 pt-1">
              Consulting Gemini to inspect distributions, select analytical objectives, and rank candidate algorithms...
            </p>
          </div>
        ) : analysisError ? (
          <div className="p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <p className="font-medium">Gemini analysis could not be completed</p>
              <p className="text-red-800 mt-0.5">{analysisError}</p>
            </div>
            <button
              type="button"
              onClick={onRetryAnalysis}
              className="px-3.5 py-2 rounded-lg bg-red-700 text-white text-xs font-medium hover:bg-red-800 whitespace-nowrap shrink-0"
            >
              Retry Analysis
            </button>
          </div>
        ) : analysis ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Domain Context</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {analysis.datasetDomainSummary}
              </p>
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-500">Modeling Geometry & Readiness</p>
              <p className="text-sm text-slate-800 leading-relaxed">
                {analysis.structuralAssessment}
              </p>
            </div>
          </div>
        ) : null}
      </div>

      {/* Schema Type Breakdown & Pairwise Correlations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-2 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Column Type Composition</h3>
            <p className="text-xs text-slate-500">Inferred semantic types across {profile.columnCount} columns</p>
          </div>
          <div className="divide-y divide-slate-100">
            {activeTypeEntries.map(([typeKey, count]) => {
              const pct = (count / Math.max(1, profile.columnCount)) * 100;
              return (
                <div key={typeKey} className="py-2.5 flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-700">{TYPE_LABELS[typeKey]}</span>
                  <div className="flex items-center gap-3 w-48">
                    <div className="flex-1 h-2 bg-slate-100 rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-blue-600"
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-700 w-10 text-right">
                      {count}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="pb-2 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Strongest Numeric Correlations</h3>
            <p className="text-xs text-slate-500">
              Pairwise Pearson r (|r| ≥ 0.25) computed across all non-missing pairs
            </p>
          </div>
          {profile.topCorrelations.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              No strong linear numeric correlations (|r| ≥ 0.25) were detected across numeric features.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {profile.topCorrelations.slice(0, 6).map((corr) => {
                const absR = Math.abs(corr.pearsonR);
                const isPositive = corr.pearsonR >= 0;
                return (
                  <div
                    key={`${corr.colA}-${corr.colB}`}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0 truncate text-slate-800">
                      <span className="font-mono text-xs">{corr.colA}</span>
                      <span className="text-slate-400 mx-1.5">×</span>
                      <span className="font-mono text-xs">{corr.colB}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs font-mono tabular-nums font-medium ${
                          absR >= 0.75
                            ? 'text-amber-700'
                            : isPositive
                              ? 'text-blue-700'
                              : 'text-slate-700'
                        }`}
                      >
                        r = {corr.pearsonR > 0 ? '+' : ''}
                        {corr.pearsonR.toFixed(3)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Interactive Data Preview Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Dataset Sample Preview</h3>
            <p className="text-xs text-slate-500">
              Showing {filteredRows.length} of first {profile.sampleRows.length} rows ({profile.rowCount.toLocaleString()} total rows profiled)
            </p>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(0);
              }}
              placeholder="Filter rows..."
              className="w-full pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-2.5 px-3 text-xs font-medium text-slate-500 font-mono w-12">#</th>
                {profile.columns.map((col) => (
                  <th
                    key={col.name}
                    className="py-2.5 px-3 text-xs font-medium text-slate-700 whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(col.name)}
                      className="inline-flex items-center gap-1 hover:text-blue-700"
                    >
                      <span>{col.name}</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={profile.columns.length + 1}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No preview rows match "{searchQuery}".
                  </td>
                </tr>
              ) : (
                visibleRows.map((row, rIdx) => (
                  <tr key={safePage * pageSize + rIdx} className="hover:bg-slate-50/80 h-10">
                    <td className="px-3 text-xs font-mono tabular-nums text-slate-400">
                      {safePage * pageSize + rIdx + 1}
                    </td>
                    {profile.columns.map((col) => {
                      const val = row[col.name];
                      const isNumeric =
                        col.inferredType === 'numeric_continuous' ||
                        col.inferredType === 'numeric_discrete';
                      return (
                        <td
                          key={col.name}
                          className={`px-3 py-2 text-xs whitespace-nowrap max-w-[220px] truncate ${
                            isNumeric ? 'font-mono tabular-nums text-slate-800' : 'text-slate-700'
                          }`}
                        >
                          {val === null ? (
                            <span className="text-amber-700 italic">missing</span>
                          ) : (
                            String(val)
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
            <span className="font-mono tabular-nums">
              Page {safePage + 1} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage === 0}
                onClick={() => setPage(safePage - 1)}
                className="px-3 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages - 1}
                onClick={() => setPage(safePage + 1)}
                className="px-3 py-1 rounded border border-slate-200 bg-white hover:bg-slate-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
