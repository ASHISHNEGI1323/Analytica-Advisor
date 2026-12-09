import React, { useRef, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Columns3,
  Download,
  FileSpreadsheet,
  Menu,
  MessageSquare,
  Sigma,
  Target,
  Upload,
  X,
} from 'lucide-react';
import { parseCsvText, parseDatasetFile } from './lib/parser';
import { profileDataset } from './lib/profiler';
import { SAMPLE_DATASETS, type SampleDatasetMeta } from './lib/sampleDatasets';
import { buildMarkdownReport } from './lib/exportReport';
import type {
  AdvisorAnalysis,
  AdvisorChatMessage,
  DatasetProfile,
} from './types/analytics';
import { UploadWorkspace } from './components/UploadWorkspace';
import { OverviewView } from './components/OverviewView';
import { ColumnsQualityView } from './components/ColumnsQualityView';
import { ObjectivesAlgorithmsView } from './components/ObjectivesAlgorithmsView';
import { StatisticalView } from './components/StatisticalView';
import { BusinessRisksView } from './components/BusinessRisksView';
import { AdvisorChatView } from './components/AdvisorChatView';

type ActiveSection =
  | 'overview'
  | 'columns'
  | 'objectives'
  | 'statistics'
  | 'business'
  | 'chat';

export default function App() {
  const hiddenFileInputRef = useRef<HTMLInputElement | null>(null);

  const [activeFile, setActiveFile] = useState<File | null>(null);
  const [profile, setProfile] = useState<DatasetProfile | null>(null);
  const [analysis, setAnalysis] = useState<AdvisorAnalysis | null>(null);

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [preferredTarget, setPreferredTarget] = useState('');
  const [customGoal, setCustomGoal] = useState('');

  const [activeSection, setActiveSection] = useState<ActiveSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [chatMessages, setChatMessages] = useState<AdvisorChatMessage[]>([]);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const runGeminiAnalysis = async (
    targetProfile: DatasetProfile,
    targetOverride = '',
    goalOverride = ''
  ) => {
    setIsAnalyzing(true);
    setAnalysisError(null);

    try {
      const response = await fetch('/api/analyze-dataset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile: targetProfile,
          preferredTarget: targetOverride,
          customGoal: goalOverride,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Server error (${response.status})`);
      }

      setAnalysis(data.analysis as AdvisorAnalysis);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Unable to reach the Gemini analysis service.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const loadProfiledDataset = async (nextProfile: DatasetProfile) => {
    setProfile(nextProfile);
    setAnalysis(null);
    setPreferredTarget('');
    setCustomGoal('');
    setChatMessages([]);
    setChatError(null);
    setActiveSection('overview');
    await runGeminiAnalysis(nextProfile, '', '');
  };

  const handleFileSelected = async (file: File, requestedSheet?: string) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseDatasetFile(file, requestedSheet);
      const profiled = profileDataset(parsed);
      setActiveFile(file);
      await loadProfiledDataset(profiled);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to read the uploaded file.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSampleSelected = async (sample: SampleDatasetMeta) => {
    setIsParsing(true);
    setParseError(null);
    try {
      const csvText = sample.generateCsv();
      const parsed = await parseCsvText(csvText, sample.fileName, csvText.length);
      const profiled = profileDataset(parsed);
      setActiveFile(null);
      await loadProfiledDataset(profiled);
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Failed to load sample dataset.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const handleSheetSwitch = async (nextSheet: string) => {
    if (!activeFile) return;
    await handleFileSelected(activeFile, nextSheet);
  };

  const handleRefineAnalysis = async (target: string, goal: string) => {
    if (!profile) return;
    setPreferredTarget(target);
    setCustomGoal(goal);
    await runGeminiAnalysis(profile, target, goal);
  };

  const handleSendChatQuestion = async (question: string) => {
    if (!profile) return;
    const timestamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const userMsg: AdvisorChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: question,
      timestamp,
    };

    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setIsSendingChat(true);
    setChatError(null);

    try {
      const response = await fetch('/api/ask-advisor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question,
          profile,
          analysis,
          history: chatMessages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || `Request failed (${response.status})`);
      }

      const assistantMsg: AdvisorChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        content: data.answer,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatMessages([...nextHistory, assistantMsg]);
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : 'Failed to get response from advisor.'
      );
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleExportReport = () => {
    if (!profile) return;
    const markdown = buildMarkdownReport(profile, analysis);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    const cleanBase = profile.fileName.replace(/\.[^.]+$/, '');
    anchor.download = `analytica_report_${cleanBase}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  const handleHeaderFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0];
    if (picked) {
      handleFileSelected(picked);
      e.target.value = '';
    }
  };

  const navItems: {
    id: ActiveSection;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    meta?: string;
  }[] = [
    {
      id: 'overview',
      label: 'Overview & Preview',
      icon: BarChart3,
      meta: profile ? `${profile.rowCount.toLocaleString()} rows` : undefined,
    },
    {
      id: 'columns',
      label: 'Columns & Quality',
      icon: Columns3,
      meta: profile ? `${profile.columnCount} cols` : undefined,
    },
    {
      id: 'objectives',
      label: 'Objectives & Models',
      icon: Target,
      meta: analysis ? `${analysis.analyticalObjectives.length} goals` : undefined,
    },
    {
      id: 'statistics',
      label: 'Statistical Methods',
      icon: Sigma,
      meta: analysis ? `${analysis.statisticalTechniques.length} tests` : undefined,
    },
    {
      id: 'business',
      label: 'Business & Risks',
      icon: Briefcase,
    },
    {
      id: 'chat',
      label: 'Advisor Q&A',
      icon: MessageSquare,
    },
  ];

  const sectionLabels: Record<ActiveSection, string> = {
    overview: 'Overview & Preview',
    columns: 'Columns & Quality',
    objectives: 'Objectives & ML Algorithms',
    statistics: 'Statistical & Analytical Methods',
    business: 'Business Applications & Limitations',
    chat: 'Methodology Q&A',
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <input
        ref={hiddenFileInputRef}
        type="file"
        accept=".csv,.tsv,.txt,.xlsx,.xls"
        onChange={handleHeaderFileInput}
        className="hidden"
        aria-label="Upload new dataset file"
      />

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 lg:static lg:translate-x-0 shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => {
                setProfile(null);
                setAnalysis(null);
                setParseError(null);
                setAnalysisError(null);
                setMobileMenuOpen(false);
              }}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap text-left"
            >
              Analytica Advisor
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden p-1 text-slate-500 hover:text-slate-900"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Active Dataset Box */}
          {profile ? (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-start gap-2">
                <FileSpreadsheet className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p
                    className="text-xs font-mono font-medium text-slate-900 truncate"
                    title={profile.fileName}
                  >
                    {profile.fileName}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                    {profile.rowCount.toLocaleString()} × {profile.columnCount} ·{' '}
                    {profile.completenessPercent.toFixed(1)}% full
                  </p>
                </div>
              </div>

              {profile.availableSheets && profile.availableSheets.length > 1 && (
                <div className="space-y-1">
                  <label
                    htmlFor="excel-sheet-select"
                    className="block text-[11px] text-slate-500"
                  >
                    Worksheet
                  </label>
                  <select
                    id="excel-sheet-select"
                    value={profile.sheetName}
                    onChange={(e) => handleSheetSwitch(e.target.value)}
                    className="w-full px-2 py-1 text-xs border border-slate-200 rounded bg-white text-slate-800"
                  >
                    {profile.availableSheets.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => hiddenFileInputRef.current?.click()}
                className="w-full py-1.5 px-3 rounded border border-slate-200 bg-white hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors"
              >
                Replace Dataset
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => hiddenFileInputRef.current?.click()}
              className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload CSV / Excel
            </button>
          )}

          {/* Workspace Navigation */}
          <nav className="space-y-1" aria-label="Workspace sections">
            <p className="px-2 pb-1 text-xs font-medium text-slate-400">Workspace</p>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = profile !== null && activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!profile}
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-sm transition-colors ${
                    !profile
                      ? 'text-slate-400 cursor-not-allowed'
                      : isActive
                        ? 'bg-slate-100 text-slate-900 font-medium'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-blue-700' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {item.meta && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {item.meta}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Sample Datasets Switcher */}
        <div className="p-5 border-t border-slate-200 space-y-2">
          <p className="text-xs font-medium text-slate-500">Benchmark Datasets</p>
          <div className="space-y-1">
            {SAMPLE_DATASETS.map((sample) => (
              <button
                key={sample.id}
                type="button"
                disabled={isParsing}
                onClick={() => {
                  handleSampleSelected(sample);
                  setMobileMenuOpen(false);
                }}
                className={`w-full text-left px-2 py-1.5 rounded text-xs transition-colors truncate ${
                  profile?.fileName === sample.fileName
                    ? 'text-blue-700 font-medium bg-blue-50/70'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
              >
                {sample.title}
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb — Spacer — 1 Primary Action */}
        <header className="h-16 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-8 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap shrink-0">
                Data Analytics Advisor
              </span>
              {profile && (
                <>
                  <span className="text-slate-300" aria-hidden="true">/</span>
                  <span className="font-medium text-slate-900 truncate">
                    {sectionLabels[activeSection]}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {profile ? (
              <button
                type="button"
                onClick={handleExportReport}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" />
                Export Brief
              </button>
            ) : (
              <button
                type="button"
                onClick={() => hiddenFileInputRef.current?.click()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-medium hover:bg-blue-800 transition-colors whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                Upload Dataset
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto">
          {!profile ? (
            <UploadWorkspace
              onFileSelected={(file) => handleFileSelected(file)}
              onSampleSelected={handleSampleSelected}
              isParsing={isParsing}
              parseError={parseError}
            />
          ) : (
            <div className="max-w-6xl mx-auto px-6 py-8">
              {parseError && (
                <div
                  role="alert"
                  className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-900"
                >
                  {parseError}
                </div>
              )}

              {activeSection === 'overview' && (
                <OverviewView
                  profile={profile}
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                  analysisError={analysisError}
                  onRetryAnalysis={() =>
                    runGeminiAnalysis(profile, preferredTarget, customGoal)
                  }
                />
              )}

              {activeSection === 'columns' && (
                <ColumnsQualityView
                  profile={profile}
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                />
              )}

              {activeSection === 'objectives' && (
                <ObjectivesAlgorithmsView
                  profile={profile}
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                  analysisError={analysisError}
                  preferredTarget={preferredTarget}
                  customGoal={customGoal}
                  onRefineAnalysis={handleRefineAnalysis}
                />
              )}

              {activeSection === 'statistics' && (
                <StatisticalView
                  profile={profile}
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                />
              )}

              {activeSection === 'business' && (
                <BusinessRisksView
                  analysis={analysis}
                  isAnalyzing={isAnalyzing}
                />
              )}

              {activeSection === 'chat' && (
                <AdvisorChatView
                  profile={profile}
                  analysis={analysis}
                  messages={chatMessages}
                  isSending={isSendingChat}
                  chatError={chatError}
                  onSendQuestion={handleSendChatQuestion}
                />
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
