import type { ParsedDataset } from './parser';
import type {
  CategoricalStats,
  ColumnDataType,
  ColumnProfile,
  ColumnQualityFlag,
  DatasetCorrelation,
  DatasetProfile,
  DatasetQualityIssue,
  DatetimeStats,
  HistogramBin,
  NumericStats,
} from '../types/analytics';

const MISSING_TOKENS = new Set([
  '',
  'na',
  'n/a',
  'null',
  'nan',
  'none',
  'nil',
  'undefined',
  '#n/a',
  '#na',
  '#value!',
  'missing',
]);

const BOOLEAN_TRUE_TOKENS = new Set(['true', 'yes', 'y', 't', '1']);
const BOOLEAN_FALSE_TOKENS = new Set(['false', 'no', 'n', 'f', '0']);

function isMissing(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === 'number') return Number.isNaN(val);
  if (val instanceof Date) return Number.isNaN(val.getTime());
  const str = String(val).trim().toLowerCase();
  return MISSING_TOKENS.has(str);
}

function tryParseNumber(val: unknown): number | null {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  if (typeof val === 'boolean' || val instanceof Date) return null;
  const raw = String(val).trim();
  if (!raw) return null;

  // Reject strings with leading zeros like "00123" unless decimal "0.123"
  if (/^0\d+$/.test(raw)) return null;

  // Strip common currency symbols, commas, and trailing %
  const cleaned = raw.replace(/^[$€£¥₹]\s*/, '').replace(/,/g, '').replace(/%$/, '');
  if (!/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function tryParseDate(val: unknown): Date | null {
  if (val instanceof Date) {
    return Number.isNaN(val.getTime()) ? null : val;
  }
  if (typeof val === 'number' || typeof val === 'boolean') return null;

  const raw = String(val).trim();
  if (raw.length < 6 || raw.length > 40) return null;

  // Exclude pure numbers or simple decimals so they aren't misread as timestamps/years
  if (/^[+-]?\d+(\.\d+)?$/.test(raw)) return null;

  // Must contain a common date separator or month name
  const hasDatePattern =
    /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(raw) ||
    /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(raw) ||
    /^[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{2,4}/.test(raw) ||
    /^\d{1,2}\s+[A-Za-z]{3,9}\s+\d{2,4}/.test(raw);

  if (!hasDatePattern) return null;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getFullYear();
  if (year < 1900 || year > 2150) return null;
  return parsed;
}

function formatCellValue(val: unknown): string {
  if (val instanceof Date) {
    return val.toISOString().split('T')[0];
  }
  return String(val).trim();
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function formatBinEdge(num: number): string {
  if (Math.abs(num) >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
  if (Math.abs(num) >= 1000) return `${(num / 1000).toFixed(1)}k`;
  if (Number.isInteger(num)) return String(num);
  return num.toFixed(1);
}

function computeNumericStats(values: number[]): NumericStats {
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];

  let sum = 0;
  let zeroCount = 0;
  let negativeCount = 0;
  for (let i = 0; i < n; i++) {
    sum += sorted[i];
    if (sorted[i] === 0) zeroCount++;
    if (sorted[i] < 0) negativeCount++;
  }
  const mean = sum / n;
  const median = quantile(sorted, 0.5);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const iqr = q3 - q1;

  let sqDiffSum = 0;
  let cubeDiffSum = 0;
  for (let i = 0; i < n; i++) {
    const diff = sorted[i] - mean;
    sqDiffSum += diff * diff;
    cubeDiffSum += diff * diff * diff;
  }
  const variance = n > 1 ? sqDiffSum / (n - 1) : 0;
  const stdDev = Math.sqrt(variance);
  const skewness =
    stdDev > 0 && n > 2 ? cubeDiffSum / n / Math.pow(stdDev, 3) : 0;

  const lowerFence = q1 - 1.5 * iqr;
  const upperFence = q3 + 1.5 * iqr;
  let outlierCount = 0;
  if (iqr > 0) {
    for (let i = 0; i < n; i++) {
      if (sorted[i] < lowerFence || sorted[i] > upperFence) {
        outlierCount++;
      }
    }
  }

  // 8-bin histogram
  const binCount = max === min ? 1 : 8;
  const histogram: HistogramBin[] = [];
  if (binCount === 1) {
    histogram.push({ label: formatBinEdge(min), count: n });
  } else {
    const step = (max - min) / binCount;
    const counts = new Array<number>(binCount).fill(0);
    for (let i = 0; i < n; i++) {
      const idx = Math.min(binCount - 1, Math.floor((sorted[i] - min) / step));
      counts[idx]++;
    }
    for (let b = 0; b < binCount; b++) {
      const start = min + b * step;
      const end = start + step;
      histogram.push({
        label: `${formatBinEdge(start)}–${formatBinEdge(end)}`,
        count: counts[b],
      });
    }
  }

  return {
    min,
    max,
    mean,
    median,
    stdDev,
    q1,
    q3,
    iqr,
    skewness,
    zeroCount,
    negativeCount,
    outlierCount,
    histogram,
  };
}

function computeCategoricalStats(values: string[], totalNonNull: number): CategoricalStats {
  const counts = new Map<string, number>();
  for (const val of values) {
    counts.set(val, (counts.get(val) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const topValues = sorted.slice(0, 6).map(([value, count]) => ({
    value,
    count,
    percent: totalNonNull > 0 ? (count / totalNonNull) * 100 : 0,
  }));

  const mode = sorted[0]?.[0] ?? '';
  const modePercent = sorted[0] ? (sorted[0][1] / totalNonNull) * 100 : 0;

  return {
    topValues,
    mode,
    modePercent,
    isHighCardinality: counts.size > 25 && counts.size / Math.max(1, totalNonNull) > 0.25,
  };
}

function computeDatetimeStats(dates: Date[]): DatetimeStats {
  let minTime = dates[0].getTime();
  let maxTime = dates[0].getTime();
  for (let i = 1; i < dates.length; i++) {
    const t = dates[i].getTime();
    if (t < minTime) minTime = t;
    if (t > maxTime) maxTime = t;
  }
  const spanDays = Math.round((maxTime - minTime) / (1000 * 60 * 60 * 24));
  let granularityHint = 'Irregular / Mixed';
  if (spanDays >= 365) granularityHint = 'Multi-year span';
  else if (spanDays >= 30) granularityHint = 'Multi-month span';
  else if (spanDays >= 1) granularityHint = 'Daily / Sub-month span';
  else granularityHint = 'Intraday / Single day';

  return {
    minDate: new Date(minTime).toISOString().split('T')[0],
    maxDate: new Date(maxTime).toISOString().split('T')[0],
    spanDays,
    granularityHint,
  };
}

function looksLikeIdName(colName: string): boolean {
  const lower = colName.toLowerCase();
  return (
    lower === 'id' ||
    lower.endsWith('_id') ||
    lower.endsWith('id') && lower.length <= 12 ||
    lower.includes('uuid') ||
    lower.includes('guid') ||
    lower.includes('record_key') ||
    lower.includes('account_no') ||
    lower.includes('order_no') ||
    lower.includes('invoice_no')
  );
}

function pearsonCorrelation(xs: (number | null)[], ys: (number | null)[]): number | null {
  let n = 0;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x !== null && y !== null) {
      n++;
      sumX += x;
      sumY += y;
    }
  }
  if (n < 10) return null;

  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let denX = 0;
  let denY = 0;

  for (let i = 0; i < xs.length; i++) {
    const x = xs[i];
    const y = ys[i];
    if (x !== null && y !== null) {
      const dx = x - meanX;
      const dy = y - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
  }

  const denom = Math.sqrt(denX * denY);
  if (denom === 0) return null;
  return num / denom;
}

export function profileDataset(parsed: ParsedDataset): DatasetProfile {
  const { headers, rows } = parsed;
  const rowCount = rows.length;
  const columnCount = headers.length;

  // Duplicate row detection
  const rowHashes = new Set<string>();
  let duplicateRowCount = 0;
  for (let r = 0; r < rowCount; r++) {
    const key = rows[r]
      .map((cell) => (isMissing(cell) ? '__NULL__' : formatCellValue(cell)))
      .join('\u0001');
    if (rowHashes.has(key)) {
      duplicateRowCount++;
    } else {
      rowHashes.add(key);
    }
  }

  const typeBreakdown: Record<ColumnDataType, number> = {
    numeric_continuous: 0,
    numeric_discrete: 0,
    categorical: 0,
    boolean: 0,
    datetime: 0,
    text: 0,
    identifier: 0,
  };

  let totalMissingCells = 0;
  const columns: ColumnProfile[] = [];
  const numericColumnVectors = new Map<string, (number | null)[]>();

  for (let c = 0; c < columnCount; c++) {
    const name = headers[c];
    let missingCount = 0;
    const nonNullStrings: string[] = [];
    const parsedNums: number[] = [];
    const parsedDates: Date[] = [];
    let boolHits = 0;
    const uniqueSet = new Set<string>();
    const numericVector: (number | null)[] = new Array(rowCount).fill(null);

    for (let r = 0; r < rowCount; r++) {
      const cell = rows[r][c];
      if (isMissing(cell)) {
        missingCount++;
        continue;
      }

      const strVal = formatCellValue(cell);
      nonNullStrings.push(strVal);
      uniqueSet.add(strVal);

      const lower = strVal.toLowerCase();
      if (BOOLEAN_TRUE_TOKENS.has(lower) || BOOLEAN_FALSE_TOKENS.has(lower)) {
        boolHits++;
      }

      const num = tryParseNumber(cell);
      if (num !== null) {
        parsedNums.push(num);
        numericVector[r] = num;
      } else {
        const dt = tryParseDate(cell);
        if (dt !== null) {
          parsedDates.push(dt);
        }
      }
    }

    totalMissingCells += missingCount;
    const nonNullCount = rowCount - missingCount;
    const missingPercent = rowCount > 0 ? (missingCount / rowCount) * 100 : 0;
    const uniqueCount = uniqueSet.size;
    const uniqueRatio = nonNullCount > 0 ? uniqueCount / nonNullCount : 0;

    // Infer semantic column type
    let inferredType: ColumnDataType = 'categorical';
    const numRatio = nonNullCount > 0 ? parsedNums.length / nonNullCount : 0;
    const dateRatio = nonNullCount > 0 ? parsedDates.length / nonNullCount : 0;
    const boolRatio = nonNullCount > 0 ? boolHits / nonNullCount : 0;

    if (nonNullCount === 0) {
      inferredType = 'text';
    } else if (boolRatio >= 0.98 && uniqueCount <= 2) {
      inferredType = 'boolean';
    } else if (dateRatio >= 0.85) {
      inferredType = 'datetime';
    } else if (
      looksLikeIdName(name) &&
      uniqueRatio >= 0.85 &&
      nonNullCount >= 10
    ) {
      inferredType = 'identifier';
    } else if (numRatio >= 0.9) {
      const allIntegers = parsedNums.every((n) => Number.isInteger(n));
      if (looksLikeIdName(name) && uniqueRatio >= 0.9 && nonNullCount >= 10) {
        inferredType = 'identifier';
      } else if (allIntegers) {
        inferredType = 'numeric_discrete';
      } else {
        inferredType = 'numeric_continuous';
      }
    } else {
      const avgLen =
        nonNullStrings.reduce((acc, s) => acc + s.length, 0) / Math.max(1, nonNullStrings.length);
      const avgWords =
        nonNullStrings.reduce((acc, s) => acc + s.split(/\s+/).length, 0) /
        Math.max(1, nonNullStrings.length);

      if (uniqueRatio >= 0.95 && nonNullCount >= 20 && avgWords <= 1.5 && avgLen <= 32) {
        inferredType = 'identifier';
      } else if (avgLen > 45 || avgWords > 6) {
        inferredType = 'text';
      } else {
        inferredType = 'categorical';
      }
    }

    typeBreakdown[inferredType]++;

    let numericStats: NumericStats | undefined;
    let categoricalStats: CategoricalStats | undefined;
    let datetimeStats: DatetimeStats | undefined;

    if (
      (inferredType === 'numeric_continuous' || inferredType === 'numeric_discrete') &&
      parsedNums.length > 0
    ) {
      numericStats = computeNumericStats(parsedNums);
      numericColumnVectors.set(name, numericVector);
    } else if (inferredType === 'datetime' && parsedDates.length > 0) {
      datetimeStats = computeDatetimeStats(parsedDates);
    } else if (
      inferredType === 'categorical' ||
      inferredType === 'boolean'
    ) {
      categoricalStats = computeCategoricalStats(nonNullStrings, nonNullCount);
    }

    // Per-column quality flags
    const qualityFlags: ColumnQualityFlag[] = [];
    if (missingPercent >= 30) {
      qualityFlags.push({
        severity: 'critical',
        code: 'HIGH_MISSING',
        message: `${missingPercent.toFixed(1)}% missing values`,
      });
    } else if (missingPercent > 0) {
      qualityFlags.push({
        severity: 'warning',
        code: 'MISSING_VALUES',
        message: `${missingCount} missing (${missingPercent.toFixed(1)}%)`,
      });
    }

    if (nonNullCount > 0 && uniqueCount === 1) {
      qualityFlags.push({
        severity: 'warning',
        code: 'ZERO_VARIANCE',
        message: 'Constant column (only 1 unique value)',
      });
    }

    if (inferredType === 'identifier') {
      qualityFlags.push({
        severity: 'info',
        code: 'IDENTIFIER_LEAKAGE',
        message: 'Identifier column — exclude from model features',
      });
    }

    if (numericStats && nonNullCount >= 15) {
      const outlierPct = (numericStats.outlierCount / parsedNums.length) * 100;
      if (outlierPct >= 5) {
        qualityFlags.push({
          severity: 'warning',
          code: 'OUTLIERS',
          message: `${numericStats.outlierCount} IQR outliers (${outlierPct.toFixed(1)}%)`,
        });
      }
      if (Math.abs(numericStats.skewness) >= 1.5) {
        qualityFlags.push({
          severity: 'info',
          code: 'SKEWED',
          message: `Highly skewed (${numericStats.skewness.toFixed(2)})`,
        });
      }
    }

    if (categoricalStats && categoricalStats.isHighCardinality) {
      qualityFlags.push({
        severity: 'warning',
        code: 'HIGH_CARDINALITY',
        message: `${uniqueCount} distinct categories`,
      });
    }

    if (
      (inferredType === 'categorical' || inferredType === 'boolean') &&
      categoricalStats &&
      uniqueCount >= 2 &&
      uniqueCount <= 5 &&
      categoricalStats.modePercent >= 80
    ) {
      qualityFlags.push({
        severity: 'info',
        code: 'CLASS_IMBALANCE',
        message: `Dominant class "${categoricalStats.mode}" (${categoricalStats.modePercent.toFixed(1)}%)`,
      });
    }

    const sampleValues = [...uniqueSet].slice(0, 4);

    columns.push({
      name,
      index: c,
      inferredType,
      missingCount,
      missingPercent,
      nonNullCount,
      uniqueCount,
      uniqueRatio,
      sampleValues,
      numericStats,
      categoricalStats,
      datetimeStats,
      qualityFlags,
    });
  }

  // Pairwise correlations across numeric columns
  const numericCols = [...numericColumnVectors.keys()];
  const topCorrelations: DatasetCorrelation[] = [];
  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const r = pearsonCorrelation(
        numericColumnVectors.get(numericCols[i])!,
        numericColumnVectors.get(numericCols[j])!
      );
      if (r !== null && Math.abs(r) >= 0.25) {
        topCorrelations.push({
          colA: numericCols[i],
          colB: numericCols[j],
          pearsonR: Number(r.toFixed(3)),
        });
      }
    }
  }
  topCorrelations.sort((a, b) => Math.abs(b.pearsonR) - Math.abs(a.pearsonR));

  // Dataset-level quality issues
  const qualityIssues: DatasetQualityIssue[] = [];
  const totalCells = rowCount * columnCount;
  const completenessPercent = totalCells > 0 ? ((totalCells - totalMissingCells) / totalCells) * 100 : 100;
  const duplicateRowPercent = rowCount > 0 ? (duplicateRowCount / rowCount) * 100 : 0;

  const highMissingCols = columns.filter((col) => col.missingPercent >= 20);
  const someMissingCols = columns.filter((col) => col.missingCount > 0 && col.missingPercent < 20);

  if (highMissingCols.length > 0) {
    qualityIssues.push({
      severity: 'critical',
      title: 'Severe Missingness Detected',
      affectedColumns: highMissingCols.map((c) => c.name),
      detail: `${highMissingCols.length} column(s) have 20%+ missing values and require targeted imputation or structural removal.`,
      metric: `Up to ${Math.max(...highMissingCols.map((c) => c.missingPercent)).toFixed(1)}% missing`,
    });
  }
  if (someMissingCols.length > 0) {
    qualityIssues.push({
      severity: 'warning',
      title: 'Partial Missing Values Require Imputation',
      affectedColumns: someMissingCols.map((c) => c.name),
      detail: `${someMissingCols.length} column(s) contain missing entries that will break un-imputed linear or neural models.`,
      metric: `${someMissingCols.reduce((a, b) => a + b.missingCount, 0)} cells`,
    });
  }

  if (duplicateRowCount > 0) {
    qualityIssues.push({
      severity: duplicateRowPercent > 5 ? 'critical' : 'warning',
      title: 'Exact Duplicate Rows Found',
      affectedColumns: ['All Columns'],
      detail: 'Identical rows can inflate validation accuracy and bias frequency-based estimators if not deduplicated.',
      metric: `${duplicateRowCount} rows (${duplicateRowPercent.toFixed(1)}%)`,
    });
  }

  const outlierCols = columns.filter(
    (c) => c.numericStats && c.numericStats.outlierCount > 0 && (c.numericStats.outlierCount / Math.max(1, c.nonNullCount)) >= 0.04
  );
  if (outlierCols.length > 0) {
    qualityIssues.push({
      severity: 'warning',
      title: 'Numeric Outliers & Heavy Tails',
      affectedColumns: outlierCols.map((c) => c.name),
      detail: 'Values beyond 1.5×IQR may distort MSE loss, K-Means centroids, and unscaled linear coefficients.',
      metric: `${outlierCols.length} feature(s)`,
    });
  }

  const skewedCols = columns.filter((c) => c.numericStats && Math.abs(c.numericStats.skewness) >= 1.5);
  if (skewedCols.length > 0) {
    qualityIssues.push({
      severity: 'info',
      title: 'Skewed Numeric Distributions',
      affectedColumns: skewedCols.map((c) => c.name),
      detail: 'Strong distribution skewness suggests log/Yeo-Johnson transforms for parametric models.',
      metric: `${skewedCols.length} feature(s)`,
    });
  }

  const zeroVarCols = columns.filter((c) => c.nonNullCount > 0 && c.uniqueCount === 1);
  if (zeroVarCols.length > 0) {
    qualityIssues.push({
      severity: 'warning',
      title: 'Zero-Variance Constant Columns',
      affectedColumns: zeroVarCols.map((c) => c.name),
      detail: 'Constant columns carry zero predictive signal and should be dropped before modeling.',
      metric: `${zeroVarCols.length} column(s)`,
    });
  }

  const idCols = columns.filter((c) => c.inferredType === 'identifier');
  if (idCols.length > 0) {
    qualityIssues.push({
      severity: 'info',
      title: 'Identifier Columns Present (Leakage Risk)',
      affectedColumns: idCols.map((c) => c.name),
      detail: 'Unique identifier fields must be excluded from input features to prevent overfitting and data leakage.',
      metric: `${idCols.length} ID column(s)`,
    });
  }

  const highCollinearPairs = topCorrelations.filter((p) => Math.abs(p.pearsonR) >= 0.8);
  if (highCollinearPairs.length > 0) {
    qualityIssues.push({
      severity: 'warning',
      title: 'High Multicollinearity Detected',
      affectedColumns: [...new Set(highCollinearPairs.flatMap((p) => [p.colA, p.colB]))],
      detail: 'Feature pairs with |r| ≥ 0.80 destabilize linear regression weights and inflate feature importance variance.',
      metric: `${highCollinearPairs.length} pair(s)`,
    });
  }

  if (rowCount < 100) {
    qualityIssues.push({
      severity: 'warning',
      title: 'Small Sample Size Regime',
      affectedColumns: ['Dataset'],
      detail: 'Fewer than 100 observations increases overfitting risk in high-capacity ensemble or deep learning models.',
      metric: `${rowCount} rows`,
    });
  }

  // Build sample rows (first 100 rows)
  const sampleRows = rows.slice(0, 100).map((row) => {
    const obj: Record<string, string | number | boolean | null> = {};
    for (let c = 0; c < columnCount; c++) {
      const cell = row[c];
      if (isMissing(cell)) {
        obj[headers[c]] = null;
      } else if (cell instanceof Date) {
        obj[headers[c]] = cell.toISOString().split('T')[0];
      } else if (typeof cell === 'number' || typeof cell === 'boolean') {
        obj[headers[c]] = cell;
      } else {
        obj[headers[c]] = String(cell).trim();
      }
    }
    return obj;
  });

  return {
    fileName: parsed.fileName,
    fileSizeBytes: parsed.fileSizeBytes,
    fileFormat: parsed.fileFormat,
    sheetName: parsed.sheetName,
    availableSheets: parsed.availableSheets,
    rowCount,
    columnCount,
    duplicateRowCount,
    duplicateRowPercent,
    totalMissingCells,
    completenessPercent,
    typeBreakdown,
    columns,
    topCorrelations: topCorrelations.slice(0, 12),
    qualityIssues,
    sampleRows,
  };
}
