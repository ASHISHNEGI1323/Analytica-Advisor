import type { AdvisorAnalysis, DatasetProfile } from '../types/analytics';

export function buildMarkdownReport(
  profile: DatasetProfile,
  analysis: AdvisorAnalysis | null
): string {
  const lines: string[] = [];

  lines.push(`# Data Analytics Advisory Report: ${profile.fileName}`);
  lines.push('');
  lines.push(
    `**Format:** ${profile.fileFormat}${profile.sheetName ? ` (Sheet: ${profile.sheetName})` : ''} · **Rows:** ${profile.rowCount.toLocaleString()} · **Columns:** ${profile.columnCount} · **Completeness:** ${profile.completenessPercent.toFixed(1)}% · **Duplicates:** ${profile.duplicateRowCount.toLocaleString()}`
  );
  lines.push('');

  if (analysis) {
    lines.push('## 1. Executive Domain & Structural Summary');
    lines.push(analysis.datasetDomainSummary);
    lines.push('');
    lines.push(analysis.structuralAssessment);
    lines.push('');
  }

  lines.push('## 2. Column Schema & Profiling');
  lines.push('| Column | Type | Missing | Unique | Summary |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const col of profile.columns) {
    let summary = col.sampleValues.slice(0, 3).join(', ');
    if (col.numericStats) {
      summary = `Min ${col.numericStats.min.toFixed(2)}, Median ${col.numericStats.median.toFixed(2)}, Max ${col.numericStats.max.toFixed(2)}, Skew ${col.numericStats.skewness.toFixed(2)}`;
    } else if (col.datetimeStats) {
      summary = `${col.datetimeStats.minDate} to ${col.datetimeStats.maxDate} (${col.datetimeStats.spanDays}d)`;
    }
    lines.push(
      `| ${col.name} | ${col.inferredType} | ${col.missingCount} (${col.missingPercent.toFixed(1)}%) | ${col.uniqueCount} | ${summary.replace(/\|/g, '/')} |`
    );
  }
  lines.push('');

  if (analysis) {
    lines.push('## 3. Data Quality & Preprocessing Plan');
    lines.push(analysis.dataQualityAndPreprocessing.overallReadinessSummary);
    lines.push('');
    for (const issue of analysis.dataQualityAndPreprocessing.issuesIdentified) {
      lines.push(
        `- **[${issue.severity}] ${issue.issue}** (${issue.affectedColumns.join(', ')}): ${issue.impact}`
      );
    }
    lines.push('');
    lines.push('### Recommended Preprocessing Steps');
    for (const step of analysis.dataQualityAndPreprocessing.preprocessingSteps) {
      lines.push(
        `${step.stepOrder}. **${step.action}** — *${step.technique}* on \`${step.targetColumns.join(', ')}\`. ${step.rationale}`
      );
    }
    lines.push('');

    lines.push('## 4. Analytical Objectives & Ranked ML Algorithms');
    for (const obj of analysis.analyticalObjectives) {
      lines.push(`### ${obj.objectiveTitle} (${obj.taskType})`);
      lines.push(`- **Target Variable:** ${obj.targetVariable} — ${obj.targetRationale}`);
      lines.push(`- **Input Variables:** ${obj.relevantInputVariables.join(', ')}`);
      if (obj.excludedVariables.length > 0) {
        lines.push(
          `- **Excluded Variables:** ${obj.excludedVariables.map((e) => `${e.column} (${e.reason})`).join('; ')}`
        );
      }
      lines.push(`- **Evaluation Metrics:** ${obj.evaluationMetrics.join(', ')}`);
      lines.push('');
      lines.push(`**Best-Suited Algorithm:** ${obj.bestAlgorithm.algorithmName}`);
      lines.push(`${obj.bestAlgorithm.selectionJustification}`);
      lines.push('');
      lines.push('**Ranked Candidates:**');
      for (const alg of obj.rankedAlgorithms) {
        lines.push(
          `${alg.rank}. **${alg.algorithmName}** (${alg.algorithmFamily}) — ${alg.suitabilityRationale} | Trade-offs: ${alg.limitationsAndTradeoffs}`
        );
      }
      lines.push('');
    }

    lines.push('## 5. Statistical & Analytical Techniques');
    for (const tech of analysis.statisticalTechniques) {
      lines.push(
        `- **${tech.techniqueName}** (${tech.category}) on \`${tech.applicableColumns.join(', ')}\`: ${tech.analyticalPurpose} *Notes:* ${tech.assumptionsAndNotes}`
      );
    }
    lines.push('');

    lines.push('## 6. Business Applications & Limitations');
    lines.push('### Potential Business Applications');
    for (const app of analysis.businessApplicationsAndLimitations.businessApplications) {
      lines.push(
        `- **${app.useCaseTitle}**: ${app.expectedOutcome} (Stakeholders: ${app.stakeholderImpact}; KPI: ${app.measurableKpi})`
      );
    }
    lines.push('');
    lines.push('### Limitations & Risks');
    for (const lim of analysis.businessApplicationsAndLimitations.limitationsAndRisks) {
      lines.push(
        `- **[${lim.riskLevel} Risk] ${lim.limitationTitle}**: ${lim.explanation} *Mitigation:* ${lim.mitigationStrategy}`
      );
    }
  }

  return lines.join('\n');
}
