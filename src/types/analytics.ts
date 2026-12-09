export type ColumnDataType =
  | 'numeric_continuous'
  | 'numeric_discrete'
  | 'categorical'
  | 'boolean'
  | 'datetime'
  | 'text'
  | 'identifier';

export interface HistogramBin {
  label: string;
  count: number;
}

export interface NumericStats {
  min: number;
  max: number;
  mean: number;
  median: number;
  stdDev: number;
  q1: number;
  q3: number;
  iqr: number;
  skewness: number;
  zeroCount: number;
  negativeCount: number;
  outlierCount: number;
  histogram: HistogramBin[];
}

export interface CategoricalStats {
  topValues: { value: string; count: number; percent: number }[];
  mode: string;
  modePercent: number;
  isHighCardinality: boolean;
}

export interface DatetimeStats {
  minDate: string;
  maxDate: string;
  spanDays: number;
  granularityHint: string;
}

export interface ColumnQualityFlag {
  severity: 'info' | 'warning' | 'critical';
  code: string;
  message: string;
}

export interface ColumnProfile {
  name: string;
  index: number;
  inferredType: ColumnDataType;
  missingCount: number;
  missingPercent: number;
  nonNullCount: number;
  uniqueCount: number;
  uniqueRatio: number;
  sampleValues: string[];
  numericStats?: NumericStats;
  categoricalStats?: CategoricalStats;
  datetimeStats?: DatetimeStats;
  qualityFlags: ColumnQualityFlag[];
}

export interface DatasetCorrelation {
  colA: string;
  colB: string;
  pearsonR: number;
}

export interface DatasetQualityIssue {
  severity: 'critical' | 'warning' | 'info';
  title: string;
  affectedColumns: string[];
  detail: string;
  metric: string;
}

export interface DatasetProfile {
  fileName: string;
  fileSizeBytes: number;
  fileFormat: 'CSV' | 'Excel';
  sheetName?: string;
  availableSheets?: string[];
  rowCount: number;
  columnCount: number;
  duplicateRowCount: number;
  duplicateRowPercent: number;
  totalMissingCells: number;
  completenessPercent: number;
  typeBreakdown: Record<ColumnDataType, number>;
  columns: ColumnProfile[];
  topCorrelations: DatasetCorrelation[];
  qualityIssues: DatasetQualityIssue[];
  sampleRows: Record<string, string | number | boolean | null>[];
}

export interface RankedAlgorithm {
  rank: number;
  algorithmName: string;
  algorithmFamily: string;
  suitabilityRationale: string;
  keyHyperparameters: string[];
  strengthsForThisData: string;
  limitationsAndTradeoffs: string;
}

export interface AnalyticalObjective {
  id: string;
  objectiveTitle: string;
  taskType: string;
  targetVariable: string;
  targetRationale: string;
  relevantInputVariables: string[];
  excludedVariables: { column: string; reason: string }[];
  evaluationMetrics: string[];
  rankedAlgorithms: RankedAlgorithm[];
  bestAlgorithm: {
    algorithmName: string;
    selectionJustification: string;
    whyItBeatsAlternatives: string;
  };
}

export interface StatisticalTechnique {
  techniqueName: string;
  category: string;
  applicableColumns: string[];
  analyticalPurpose: string;
  assumptionsAndNotes: string;
}

export interface PreprocessingStep {
  stepOrder: number;
  action: string;
  targetColumns: string[];
  technique: string;
  rationale: string;
}

export interface DataQualityFinding {
  issue: string;
  severity: 'High' | 'Medium' | 'Low';
  affectedColumns: string[];
  impact: string;
}

export interface BusinessApplication {
  useCaseTitle: string;
  stakeholderImpact: string;
  expectedOutcome: string;
  measurableKpi: string;
}

export interface AnalysisLimitation {
  limitationTitle: string;
  riskLevel: 'High' | 'Medium' | 'Low';
  explanation: string;
  mitigationStrategy: string;
}

export interface AdvisorAnalysis {
  datasetDomainSummary: string;
  structuralAssessment: string;
  dataQualityAndPreprocessing: {
    overallReadinessSummary: string;
    issuesIdentified: DataQualityFinding[];
    preprocessingSteps: PreprocessingStep[];
  };
  analyticalObjectives: AnalyticalObjective[];
  statisticalTechniques: StatisticalTechnique[];
  businessApplicationsAndLimitations: {
    businessApplications: BusinessApplication[];
    limitationsAndRisks: AnalysisLimitation[];
  };
}

export interface AdvisorChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
}
