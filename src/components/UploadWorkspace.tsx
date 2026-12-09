import React, { useRef, useState } from 'react';
import { FileSpreadsheet, Upload, ArrowRight, AlertCircle } from 'lucide-react';
import { SAMPLE_DATASETS, type SampleDatasetMeta } from '../lib/sampleDatasets';

interface UploadWorkspaceProps {
  onFileSelected: (file: File) => void;
  onSampleSelected: (sample: SampleDatasetMeta) => void;
  isParsing: boolean;
  parseError: string | null;
}

export function UploadWorkspace({
  onFileSelected,
  onSampleSelected,
  isParsing,
  parseError,
}: UploadWorkspaceProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files?.[0];
    if (droppedFile) {
      onFileSelected(droppedFile);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) {
      onFileSelected(picked);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-10 space-y-10">
      {/* Hero Header */}
      <div className="space-y-3 max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-blue-700">
          AI-Powered Data Analytics Advisor
        </p>
        <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 [text-wrap:balance]">
          Upload any dataset to profile structure and generate tailored ML strategy
        </h1>
        <p className="text-base text-slate-600 leading-relaxed">
          Automatically inspect column schemas, missingness, distributions, and correlations, then receive dynamic machine learning algorithm rankings, statistical tests, and business insight recommendations powered by Gemini.
        </p>
      </div>

      {/* Primary Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`group cursor-pointer rounded-xl border-2 border-dashed transition-colors p-10 text-center bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
          isDragging
            ? 'border-blue-600 bg-blue-50/40'
            : 'border-slate-300 hover:border-blue-500 hover:bg-slate-50/60'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.tsv,.txt,.xlsx,.xls"
          onChange={handleFileChange}
          className="hidden"
          aria-label="Upload CSV or Excel dataset"
        />

        <div className="mx-auto w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 group-hover:text-blue-700 group-hover:border-blue-200 group-hover:bg-blue-50 transition-colors mb-4">
          {isParsing ? (
            <FileSpreadsheet className="w-6 h-6 animate-pulse" />
          ) : (
            <Upload className="w-6 h-6" />
          )}
        </div>

        <h2 className="text-lg font-semibold text-slate-900">
          {isParsing ? 'Parsing and profiling dataset...' : 'Drop a CSV or Excel workbook here'}
        </h2>
        <p className="text-sm text-slate-600 mt-1.5 max-w-md mx-auto">
          Supports <span className="font-mono text-slate-800">.csv</span>,{' '}
          <span className="font-mono text-slate-800">.tsv</span>, and multi-sheet{' '}
          <span className="font-mono text-slate-800">.xlsx</span> files. Profiling runs locally on every row before consulting Gemini.
        </p>

        <div className="mt-6">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-sm font-medium group-hover:bg-blue-800 transition-colors whitespace-nowrap">
            Select Dataset File
            <ArrowRight className="w-4 h-4" />
          </span>
        </div>
      </div>

      {parseError && (
        <div
          role="alert"
          className="flex items-start gap-3 p-4 rounded-lg border border-red-200 bg-red-50 text-red-900 text-sm"
        >
          <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">Unable to load dataset</p>
            <p className="text-red-800 mt-0.5">{parseError}</p>
          </div>
        </div>
      )}

      {/* Sample Datasets Section */}
      <div className="pt-2 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-2 border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-slate-900">
            Or explore with a benchmark business dataset
          </h2>
          <span className="text-xs text-slate-500">
            Includes realistic missingness, skew, and mixed data types
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {SAMPLE_DATASETS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isParsing}
              onClick={() => onSampleSelected(sample)}
              className="text-left bg-white border border-slate-200 rounded-lg p-5 hover:border-blue-500 hover:bg-slate-50/50 transition-colors flex flex-col justify-between gap-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:opacity-50"
            >
              <div className="space-y-2">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <span>{sample.domain}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{sample.rowCountHint}</span>
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {sample.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  {sample.description}
                </p>
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs font-medium text-blue-700">
                <span className="font-mono text-slate-500 truncate max-w-[160px]">
                  {sample.fileName}
                </span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap shrink-0">
                  Analyze
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Capabilities Strip */}
      <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500">01. Schema & Profiling</p>
          <p className="text-sm font-medium text-slate-900">Full-file type & stat inference</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Reads every row to compute quantiles, skewness, outliers, cardinality, and correlations.
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500">02. Quality & Cleaning</p>
          <p className="text-sm font-medium text-slate-900">Actionable preprocessing steps</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Flags missingness, leakage IDs, duplicates, and high multicollinearity with tailored fixes.
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500">03. Open Algorithm Ranking</p>
          <p className="text-sm font-medium text-slate-900">Unrestricted ML model selection</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Gemini dynamically selects and justifies the best-suited models for each analytical goal.
          </p>
        </div>
        <div className="space-y-1">
          <p className="text-xs font-mono text-slate-500">04. Business & Statistical Brief</p>
          <p className="text-sm font-medium text-slate-900">Outcomes, KPIs & limitations</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            Maps models to statistical tests, business workflows, expected impact, and data caveats.
          </p>
        </div>
      </div>
    </div>
  );
}
