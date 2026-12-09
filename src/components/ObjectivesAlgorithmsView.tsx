import { useEffect, useState } from 'react';
import { Award, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { AdvisorAnalysis, DatasetProfile } from '../types/analytics';

interface ObjectivesAlgorithmsViewProps {
  profile: DatasetProfile;
  analysis: AdvisorAnalysis | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  preferredTarget: string;
  customGoal: string;
  onRefineAnalysis: (target: string, goal: string) => void;
}

export function ObjectivesAlgorithmsView({
  profile,
  analysis,
  isAnalyzing,
  analysisError,
  preferredTarget,
  customGoal,
  onRefineAnalysis,
}: ObjectivesAlgorithmsViewProps) {
  const [selectedObjectiveIdx, setSelectedObjectiveIdx] = useState(0);
  const [targetInput, setTargetInput] = useState(preferredTarget);
  const [goalInput, setGoalInput] = useState(customGoal);

  useEffect(() => {
    setSelectedObjectiveIdx(0);
  }, [analysis]);

  useEffect(() => {
    setTargetInput(preferredTarget);
    setGoalInput(customGoal);
  }, [preferredTarget, customGoal]);

  const objectives = analysis?.analyticalObjectives ?? [];
  const activeObjective = objectives[selectedObjectiveIdx] ?? objectives[0];

  return (
    <div className="space-y-8">
      {/* Interactive Objective & Target Refiner */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onRefineAnalysis(targetInput, goalInput);
        }}
        className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col lg:flex-row lg:items-end gap-4"
      >
        <div className="w-full lg:w-64 space-y-1.5">
          <label
            htmlFor="preferred-target-select"
            className="block text-xs font-medium text-slate-700"
          >
            Target Variable Focus
          </label>
          <select
            id="preferred-target-select"
            value={targetInput}
            onChange={(e) => setTargetInput(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
          >
            <option value="">Auto-detect best targets</option>
            {profile.columns.map((col) => (
              <option key={col.name} value={col.name}>
                {col.name} ({col.inferredType.replace('_', ' ')})
              </option>
            ))}
          </select>
        </div>

        <div className="flex-1 space-y-1.5">
          <label
            htmlFor="custom-goal-input"
            className="block text-xs font-medium text-slate-700"
          >
            Optional Business Question or Constraints
          </label>
          <input
            id="custom-goal-input"
            type="text"
            value={goalInput}
            onChange={(e) => setGoalInput(e.target.value)}
            placeholder="e.g., Prioritize explainable models for regulatory audit or focus on customer retention..."
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>

        <button
          type="submit"
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium hover:bg-blue-800 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {isAnalyzing ? (
            <>
              <RefreshCw className="w-4 h-4 animate-spin" />
              Analyzing...
            </>
          ) : (
            <>
              <SlidersHorizontal className="w-4 h-4" />
              Generate Recommendations
            </>
          )}
        </button>
      </form>

      {isAnalyzing ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="h-5 bg-slate-100 rounded w-1/3 animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-full animate-pulse" />
          <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse" />
          <div className="h-24 bg-slate-50 rounded border border-slate-100 animate-pulse" />
        </div>
      ) : analysisError ? (
        <div className="bg-white border border-red-200 rounded-lg p-6 text-sm text-red-900">
          {analysisError}
        </div>
      ) : !activeObjective ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
          No analytical objectives generated yet. Click "Generate Recommendations" above.
        </div>
      ) : (
        <div className="space-y-6">
          {/* Objective Switcher */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
            {objectives.map((obj, idx) => {
              const isActive = idx === selectedObjectiveIdx;
              return (
                <button
                  key={obj.id || idx}
                  type="button"
                  onClick={() => setSelectedObjectiveIdx(idx)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {String(idx + 1).padStart(2, '0')}. {obj.objectiveTitle}
                </button>
              );
            })}
          </div>

          {/* Objective Details & Feature Mapping */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="space-y-1">
                <p className="text-xs font-medium text-blue-700">{activeObjective.taskType}</p>
                <h2 className="text-xl font-semibold text-slate-900">
                  {activeObjective.objectiveTitle}
                </h2>
              </div>
              <div className="text-left md:text-right space-y-1 shrink-0">
                <p className="text-xs text-slate-500">Target Variable</p>
                <p className="text-sm font-mono font-semibold text-slate-900">
                  {activeObjective.targetVariable}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500">Target Rationale</h3>
                <p className="text-sm text-slate-700 leading-relaxed">
                  {activeObjective.targetRationale}
                </p>
                <div className="pt-2">
                  <p className="text-xs font-medium text-slate-500 mb-1">Evaluation Metrics</p>
                  <p className="text-xs font-mono text-slate-800 leading-relaxed">
                    {activeObjective.evaluationMetrics.join(' · ')}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500">
                  Relevant Input Variables ({activeObjective.relevantInputVariables.length})
                </h3>
                <div className="text-xs font-mono text-slate-800 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg p-3.5">
                  {activeObjective.relevantInputVariables.join(', ')}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-medium text-slate-500">
                  Excluded Variables ({activeObjective.excludedVariables.length})
                </h3>
                {activeObjective.excludedVariables.length === 0 ? (
                  <p className="text-xs text-slate-500">No columns excluded for this task.</p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/50">
                    {activeObjective.excludedVariables.map((ex, idx) => (
                      <div key={idx} className="p-2.5 text-xs">
                        <span className="font-mono font-medium text-slate-900">{ex.column}</span>
                        <span className="text-slate-500"> — {ex.reason}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Best-Suited Algorithm Spotlight */}
          <div className="bg-white border border-blue-200 rounded-lg p-6 space-y-3">
            <div className="flex items-center gap-2 text-blue-700">
              <Award className="w-5 h-5 shrink-0" />
              <span className="text-xs font-semibold tracking-wide">
                Best-Suited Algorithm for This Objective
              </span>
            </div>
            <h3 className="text-xl font-semibold text-slate-900">
              {activeObjective.bestAlgorithm.algorithmName}
            </h3>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">Selection Justification</p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeObjective.bestAlgorithm.selectionJustification}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-medium text-slate-500">Why It Outperforms Alternatives</p>
                <p className="text-sm text-slate-800 leading-relaxed">
                  {activeObjective.bestAlgorithm.whyItBeatsAlternatives}
                </p>
              </div>
            </div>
          </div>

          {/* Ranked Algorithm Candidates */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="p-5 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">
                Ranked Algorithm Recommendations
              </h3>
              <p className="text-xs text-slate-500">
                Dynamically selected and ordered by fit to dataset size, feature types, missingness, and noise profile
              </p>
            </div>

            <div className="divide-y divide-slate-200">
              {activeObjective.rankedAlgorithms.map((alg) => (
                <div key={alg.rank} className="p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2">
                    <div className="flex items-baseline gap-3">
                      <span className="text-sm font-mono tabular-nums font-semibold text-blue-700">
                        Rank {alg.rank}
                      </span>
                      <h4 className="text-base font-semibold text-slate-900">
                        {alg.algorithmName}
                      </h4>
                    </div>
                    <span className="text-xs text-slate-500">{alg.algorithmFamily}</span>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed">
                    {alg.suitabilityRationale}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 pt-2 border-t border-slate-100 text-xs">
                    <div className="space-y-1">
                      <p className="font-medium text-slate-500">Strengths for This Dataset</p>
                      <p className="text-slate-700 leading-relaxed">{alg.strengthsForThisData}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="font-medium text-slate-500">Limitations & Trade-offs</p>
                      <p className="text-slate-700 leading-relaxed">{alg.limitationsAndTradeoffs}</p>
                    </div>
                    <div className="space-y-1">
                      <p className="font-medium text-slate-500">Key Parameters to Tune</p>
                      <p className="font-mono text-slate-700 leading-relaxed">
                        {alg.keyHyperparameters.join(' · ')}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
