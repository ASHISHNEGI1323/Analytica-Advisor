import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

const ADVISOR_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    datasetDomainSummary: {
      type: Type.STRING,
      description: 'Concise 2-3 sentence executive summary of what real-world domain and business processes this dataset represents.',
    },
    structuralAssessment: {
      type: Type.STRING,
      description: 'Technical assessment of the dataset geometry (N vs p, feature mix, temporal signals, sparsity, and modeling readiness).',
    },
    dataQualityAndPreprocessing: {
      type: Type.OBJECT,
      properties: {
        overallReadinessSummary: {
          type: Type.STRING,
          description: 'Summary of overall data cleanliness and critical preprocessing priorities.',
        },
        issuesIdentified: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              issue: { type: Type.STRING },
              severity: { type: Type.STRING, description: 'High, Medium, or Low' },
              affectedColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              impact: { type: Type.STRING },
            },
            required: ['issue', 'severity', 'affectedColumns', 'impact'],
          },
        },
        preprocessingSteps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              stepOrder: { type: Type.INTEGER },
              action: { type: Type.STRING },
              targetColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
              technique: { type: Type.STRING },
              rationale: { type: Type.STRING },
            },
            required: ['stepOrder', 'action', 'targetColumns', 'technique', 'rationale'],
          },
        },
      },
      required: ['overallReadinessSummary', 'issuesIdentified', 'preprocessingSteps'],
    },
    analyticalObjectives: {
      type: Type.ARRAY,
      description: '2 to 4 distinct, realistic analytical/ML objectives derivable from this specific dataset.',
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          objectiveTitle: { type: Type.STRING },
          taskType: {
            type: Type.STRING,
            description: 'e.g., Binary Classification, Multi-class Classification, Regression, Customer Segmentation / Clustering, Time-Series Forecasting, Anomaly Detection, Survival Analysis',
          },
          targetVariable: {
            type: Type.STRING,
            description: 'Exact column name from the dataset, or "Unsupervised (No Target Variable)" for clustering/anomaly tasks.',
          },
          targetRationale: { type: Type.STRING },
          relevantInputVariables: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: 'Exact column names from the dataset to use as predictors/features.',
          },
          excludedVariables: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                column: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['column', 'reason'],
            },
          },
          evaluationMetrics: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          rankedAlgorithms: {
            type: Type.ARRAY,
            description: '3 to 4 dynamically selected algorithms ranked from 1 (best) downward based strictly on dataset traits.',
            items: {
              type: Type.OBJECT,
              properties: {
                rank: { type: Type.INTEGER },
                algorithmName: { type: Type.STRING },
                algorithmFamily: { type: Type.STRING },
                suitabilityRationale: { type: Type.STRING },
                keyHyperparameters: { type: Type.ARRAY, items: { type: Type.STRING } },
                strengthsForThisData: { type: Type.STRING },
                limitationsAndTradeoffs: { type: Type.STRING },
              },
              required: [
                'rank',
                'algorithmName',
                'algorithmFamily',
                'suitabilityRationale',
                'keyHyperparameters',
                'strengthsForThisData',
                'limitationsAndTradeoffs',
              ],
            },
          },
          bestAlgorithm: {
            type: Type.OBJECT,
            properties: {
              algorithmName: { type: Type.STRING },
              selectionJustification: { type: Type.STRING },
              whyItBeatsAlternatives: { type: Type.STRING },
            },
            required: ['algorithmName', 'selectionJustification', 'whyItBeatsAlternatives'],
          },
        },
        required: [
          'id',
          'objectiveTitle',
          'taskType',
          'targetVariable',
          'targetRationale',
          'relevantInputVariables',
          'excludedVariables',
          'evaluationMetrics',
          'rankedAlgorithms',
          'bestAlgorithm',
        ],
      },
    },
    statisticalTechniques: {
      type: Type.ARRAY,
      description: '4 to 6 relevant statistical tests, diagnostic methods, and exploratory techniques grounded in the dataset columns.',
      items: {
        type: Type.OBJECT,
        properties: {
          techniqueName: { type: Type.STRING },
          category: { type: Type.STRING },
          applicableColumns: { type: Type.ARRAY, items: { type: Type.STRING } },
          analyticalPurpose: { type: Type.STRING },
          assumptionsAndNotes: { type: Type.STRING },
        },
        required: [
          'techniqueName',
          'category',
          'applicableColumns',
          'analyticalPurpose',
          'assumptionsAndNotes',
        ],
      },
    },
    businessApplicationsAndLimitations: {
      type: Type.OBJECT,
      properties: {
        businessApplications: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              useCaseTitle: { type: Type.STRING },
              stakeholderImpact: { type: Type.STRING },
              expectedOutcome: { type: Type.STRING },
              measurableKpi: { type: Type.STRING },
            },
            required: ['useCaseTitle', 'stakeholderImpact', 'expectedOutcome', 'measurableKpi'],
          },
        },
        limitationsAndRisks: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              limitationTitle: { type: Type.STRING },
              riskLevel: { type: Type.STRING, description: 'High, Medium, or Low' },
              explanation: { type: Type.STRING },
              mitigationStrategy: { type: Type.STRING },
            },
            required: ['limitationTitle', 'riskLevel', 'explanation', 'mitigationStrategy'],
          },
        },
      },
      required: ['businessApplications', 'limitationsAndRisks'],
    },
  },
  required: [
    'datasetDomainSummary',
    'structuralAssessment',
    'dataQualityAndPreprocessing',
    'analyticalObjectives',
    'statisticalTechniques',
    'businessApplicationsAndLimitations',
  ],
};

function sanitizeProfileSummary(rawProfile: Record<string, unknown>) {
  const columns = Array.isArray(rawProfile.columns) ? rawProfile.columns.slice(0, 120) : [];
  const compactColumns = columns.map((col: Record<string, unknown>) => ({
    name: String(col.name ?? ''),
    inferredType: String(col.inferredType ?? ''),
    missingCount: Number(col.missingCount ?? 0),
    missingPercent: Number(Number(col.missingPercent ?? 0).toFixed(2)),
    uniqueCount: Number(col.uniqueCount ?? 0),
    uniqueRatio: Number(Number(col.uniqueRatio ?? 0).toFixed(3)),
    sampleValues: Array.isArray(col.sampleValues) ? col.sampleValues.slice(0, 4) : [],
    numericStats: col.numericStats
      ? {
          min: (col.numericStats as Record<string, unknown>).min,
          max: (col.numericStats as Record<string, unknown>).max,
          mean: Number(Number((col.numericStats as Record<string, unknown>).mean ?? 0).toFixed(3)),
          median: Number(Number((col.numericStats as Record<string, unknown>).median ?? 0).toFixed(3)),
          stdDev: Number(Number((col.numericStats as Record<string, unknown>).stdDev ?? 0).toFixed(3)),
          skewness: Number(Number((col.numericStats as Record<string, unknown>).skewness ?? 0).toFixed(2)),
          outlierCount: (col.numericStats as Record<string, unknown>).outlierCount,
          zeroCount: (col.numericStats as Record<string, unknown>).zeroCount,
          negativeCount: (col.numericStats as Record<string, unknown>).negativeCount,
        }
      : undefined,
    categoricalStats: col.categoricalStats
      ? {
          topValues: Array.isArray((col.categoricalStats as Record<string, unknown>).topValues)
            ? ((col.categoricalStats as Record<string, unknown>).topValues as unknown[]).slice(0, 5)
            : [],
          isHighCardinality: (col.categoricalStats as Record<string, unknown>).isHighCardinality,
        }
      : undefined,
    datetimeStats: col.datetimeStats,
    qualityFlags: col.qualityFlags,
  }));

  const sampleRows = Array.isArray(rawProfile.sampleRows)
    ? rawProfile.sampleRows.slice(0, 6)
    : [];

  return {
    fileName: String(rawProfile.fileName ?? 'dataset'),
    fileFormat: String(rawProfile.fileFormat ?? 'CSV'),
    sheetName: rawProfile.sheetName ? String(rawProfile.sheetName) : undefined,
    rowCount: Number(rawProfile.rowCount ?? 0),
    columnCount: Number(rawProfile.columnCount ?? 0),
    duplicateRowCount: Number(rawProfile.duplicateRowCount ?? 0),
    completenessPercent: Number(Number(rawProfile.completenessPercent ?? 100).toFixed(2)),
    typeBreakdown: rawProfile.typeBreakdown,
    topCorrelations: Array.isArray(rawProfile.topCorrelations)
      ? rawProfile.topCorrelations.slice(0, 12)
      : [],
    qualityIssues: Array.isArray(rawProfile.qualityIssues)
      ? rawProfile.qualityIssues.slice(0, 15)
      : [],
    columns: compactColumns,
    sampleRows,
  };
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  let rawMsg = err instanceof Error ? err.message : 'Unexpected error calling Gemini API.';
  try {
    const parsed = JSON.parse(rawMsg);
    if (parsed?.error?.message) {
      rawMsg = String(parsed.error.message);
    }
  } catch {
    // rawMsg is already plain text
  }

  if (rawMsg.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: rawMsg };
  }
  if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('403')) {
    return {
      status: 403,
      message: 'Gemini API authentication failed. Verify your GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message: 'Gemini API quota or rate limit reached. Please wait briefly and try again.',
    };
  }
  if (rawMsg.includes('high demand') || rawMsg.includes('UNAVAILABLE') || rawMsg.includes('503')) {
    return {
      status: 503,
      message: 'The Gemini service is temporarily experiencing high demand. Please retry in a few moments.',
    };
  }
  return { status: 500, message: rawMsg };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/analyze-dataset', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body.profile !== 'object' || body.profile === null) {
        res.status(400).json({ error: 'Invalid request: dataset profile object is required.' });
        return;
      }

      const compactProfile = sanitizeProfileSummary(body.profile as Record<string, unknown>);
      if (compactProfile.columnCount === 0 || compactProfile.rowCount === 0) {
        res.status(400).json({ error: 'Dataset must contain at least one row and one column.' });
        return;
      }

      const customGoal =
        typeof body.customGoal === 'string' && body.customGoal.trim()
          ? body.customGoal.trim().slice(0, 400)
          : '';
      const preferredTarget =
        typeof body.preferredTarget === 'string' && body.preferredTarget.trim()
          ? body.preferredTarget.trim().slice(0, 120)
          : '';

      const ai = getGeminiClient();

      const systemInstruction = [
        'You are a Principal Data Scientist and Machine Learning Architect advising a business team.',
        'Analyze the exact dataset profile provided and generate rigorous, tailored recommendations.',
        'CRITICAL RULES:',
        '1. Use ONLY exact column names present in the dataset profile. Never invent columns.',
        '2. Do NOT restrict algorithm recommendations to a fixed or generic list. Dynamically select the best algorithms from across all of statistical learning and ML (e.g., CatBoost, LightGBM, XGBoost, ElasticNet, Ridge/Lasso, GAMs, Random Forest, TabPFN for small tabular N, Cox Proportional Hazards, Isolation Forest, HDBSCAN, Gaussian Mixture Models, SARIMAX, Prophet, Temporal Fusion, Logistic Regression with WoE, etc.) based on actual N (row count), p (feature count), missingness, skewness, outliers, cardinality, multicollinearity, and temporal signals.',
        '3. Every justification must cite specific computed numbers from the profile (e.g., row count, missing %, skewness, outlier counts, or correlations).',
        '4. Identify concrete data quality issues, preprocessing steps, multiple analytical objectives (including supervised and unsupervised/exploratory where appropriate), statistical hypothesis/diagnostic tests, business applications, expected KPIs, and dataset-specific limitations.',
        '5. If the user specifies a preferred target variable or business goal, prioritize an objective centered on it while still surfacing high-value secondary analytical objectives.',
      ].join('\n');

      const userPromptParts = [
        'Examine this profiled dataset and return a comprehensive, dynamically tailored analytics advisory report in JSON.',
      ];

      if (preferredTarget) {
        userPromptParts.push(`User Preferred Target Variable: ${preferredTarget}`);
      }
      if (customGoal) {
        userPromptParts.push(`User Business Objective / Context: ${customGoal}`);
      }

      userPromptParts.push(`Dataset Profile JSON:\n${JSON.stringify(compactProfile, null, 2)}`);

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: userPromptParts.join('\n\n'),
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: ADVISOR_RESPONSE_SCHEMA,
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.MEDIUM,
            },
          },
        })
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        throw new Error('Gemini returned an empty response. Please retry analysis.');
      }

      const parsed = JSON.parse(rawText);
      res.json({ analysis: parsed });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ask-advisor', async (req: Request, res: Response) => {
    try {
      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body.question !== 'string' || !body.question.trim()) {
        res.status(400).json({ error: 'A question is required.' });
        return;
      }
      if (!body.profile || typeof body.profile !== 'object') {
        res.status(400).json({ error: 'Dataset profile context is required.' });
        return;
      }

      const question = body.question.trim().slice(0, 1200);
      const compactProfile = sanitizeProfileSummary(body.profile as Record<string, unknown>);
      const analysisContext = body.analysis ? JSON.stringify(body.analysis).slice(0, 12000) : '';
      const history = Array.isArray(body.history)
        ? body.history
            .slice(-6)
            .map((m: Record<string, unknown>) => `${m.role === 'user' ? 'User' : 'Advisor'}: ${String(m.content ?? '').slice(0, 800)}`)
            .join('\n')
        : '';

      const ai = getGeminiClient();

      const prompt = [
        `Dataset Profile:\n${JSON.stringify(compactProfile)}`,
        analysisContext ? `Prior Advisory Summary:\n${analysisContext}` : '',
        history ? `Recent Conversation:\n${history}` : '',
        `User Question: ${question}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'You are a Principal Data Scientist answering follow-up questions about the user’s uploaded dataset. Ground every answer in the exact column names, data types, sample sizes, and statistics from the provided dataset profile. Be direct, practical, and concise (under 280 words unless code or a detailed comparison is requested).',
            thinkingConfig: {
              thinkingLevel: ThinkingLevel.LOW,
            },
          },
        })
      );

      const answer = (response.text ?? '').trim();
      if (!answer) {
        throw new Error('Gemini returned an empty answer.');
      }

      res.json({ answer });
    } catch (err) {
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Analytica Advisor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
