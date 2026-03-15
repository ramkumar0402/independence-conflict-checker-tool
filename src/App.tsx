// ============================================
// INDEPENDENCE CONFLICT CHECKER
// Enterprise Edition - Main Application
// ============================================

import React, { useState, useEffect, useCallback } from 'react';
import { 
  Shield, 
  Upload, 
  BarChart3, 
  Settings, 
  Database,
  AlertTriangle,
  CheckCircle,
  FileSpreadsheet,
  RefreshCw,
  Trash2,
  Play,
  Moon,
  Sun,
  HelpCircle,
  Menu,
  X
} from 'lucide-react';

import { ProcessingJob, DatabaseStats, AnalysisResult, RiskLevel } from './types';
import { dbService } from './db/database';
import { ChunkProcessor, formatFileSize, formatDuration } from './processing/chunkProcessor';
import { AnalysisEngine, INDEPENDENCE_RULES } from './engine/ruleEngine';
import { exportService } from './utils/exportUtils';
import { loadSampleData, generateSampleCSV } from './data/sampleData';

// ============================================
// MAIN APP COMPONENT
// ============================================

type TabType = 'upload' | 'analysis' | 'results' | 'settings';

const App: React.FC = () => {
  // State management
  const [activeTab, setActiveTab] = useState<TabType>('upload');
  const [darkMode, setDarkMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  
  // Data state
  const [dbStats, setDbStats] = useState<DatabaseStats | null>(null);
  const [activeJob, setActiveJob] = useState<ProcessingJob | null>(null);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStatus, setAnalysisStatus] = useState('');
  const [results, setResults] = useState<AnalysisResult[]>([]);
  const [riskFilter, setRiskFilter] = useState<string>('all');
  const [currentPage, setCurrentPage] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  
  const PAGE_SIZE = 50;

  // Load database stats on mount
  useEffect(() => {
    loadStats();
  }, []);

  const loadStats = async () => {
    const stats = await dbService.getStats();
    setDbStats(stats);
  };

  const loadResults = async (filter?: string, page = 0) => {
    setIsLoading(true);
    const data = await dbService.getResultsPaginated(
      page * PAGE_SIZE, 
      PAGE_SIZE, 
      filter === 'all' ? undefined : filter
    );
    setResults(data);
    setCurrentPage(page);
    setIsLoading(false);
  };

  // File upload handler
  const handleFileUpload = useCallback(async (file: File) => {
    const processor = new ChunkProcessor(file, {
      onProgress: (progress, status, details) => {
        setActiveJob(prev => prev ? { ...prev, progress, status: status as ProcessingJob['status'] } : null);
        setAnalysisStatus(`${status}: ${details || ''}`);
      },
      onChunkComplete: (chunkIndex, rowsProcessed) => {
        console.log(`Chunk ${chunkIndex} complete: ${rowsProcessed} rows`);
      },
      onError: (error) => {
        console.error('Processing error:', error);
      },
      onComplete: async (job) => {
        setActiveJob(job);
        await loadStats();
        setActiveTab('analysis');
      },
      onMemoryWarning: (usage) => {
        console.warn('Memory warning:', usage);
      }
    });

    setActiveJob({
      id: processor.getJobId(),
      fileName: file.name,
      fileSize: file.size,
      status: 'queued',
      progress: 0,
      totalRows: 0,
      processedRows: 0,
      errorCount: 0,
      startTime: Date.now(),
      errors: [],
      chunks: [],
      memoryUsage: { heapUsed: 0, heapTotal: 0, external: 0, percentage: 0 }
    });

    try {
      await processor.processFile(file);
    } catch (error) {
      console.error('File processing failed:', error);
    }
  }, []);

  // Run analysis
  const runAnalysis = async () => {
    setIsLoading(true);
    setAnalysisProgress(0);
    setAnalysisStatus('Initializing analysis engine...');
    setActiveTab('analysis');

    try {
      const engine = new AnalysisEngine();
      await engine.buildContext();
      
      setAnalysisStatus('Analyzing entities...');
      
      await engine.analyzeAll((progress, current) => {
        setAnalysisProgress(progress);
        setAnalysisStatus(`Analyzing: ${current}`);
      });

      setAnalysisStatus('Analysis complete!');
      await loadStats();
      await loadResults('all', 0);
      setActiveTab('results');
    } catch (error) {
      console.error('Analysis failed:', error);
      setAnalysisStatus('Analysis failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Load sample data
  const handleLoadSample = async () => {
    setIsLoading(true);
    setAnalysisStatus('Loading sample data...');
    
    try {
      await loadSampleData();
      await loadStats();
      setAnalysisStatus('Sample data loaded!');
    } catch (error) {
      console.error('Failed to load sample data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Clear database
  const handleClearDatabase = async () => {
    if (confirm('Are you sure you want to clear all data? This cannot be undone.')) {
      await dbService.clearAll();
      await loadStats();
      setResults([]);
    }
  };

  // Export handlers
  const handleExport = async (format: 'xlsx' | 'csv' | 'json') => {
    setIsLoading(true);
    try {
      let blob: Blob;
      let filename: string;

      switch (format) {
        case 'xlsx':
          blob = await exportService.exportToExcel({ includeMetadata: true });
          filename = `independence_analysis_${Date.now()}.xlsx`;
          break;
        case 'csv':
          blob = await exportService.exportToCSV();
          filename = `independence_analysis_${Date.now()}.csv`;
          break;
        case 'json':
          blob = await exportService.exportToJSON({ includeMetadata: true });
          filename = `independence_analysis_${Date.now()}.json`;
          break;
      }

      exportService.downloadFile(blob, filename);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  // Download sample CSV template
  const downloadSampleCSV = () => {
    const csv = generateSampleCSV();
    const blob = new Blob([csv], { type: 'text/csv' });
    exportService.downloadFile(blob, 'sample_company_data.csv');
  };

  // Risk level colors
  const riskColors: Record<RiskLevel, { bg: string; text: string; border: string }> = {
    none: { bg: 'bg-green-100', text: 'text-green-800', border: 'border-green-300' },
    low: { bg: 'bg-yellow-100', text: 'text-yellow-800', border: 'border-yellow-300' },
    medium: { bg: 'bg-orange-100', text: 'text-orange-800', border: 'border-orange-300' },
    high: { bg: 'bg-red-100', text: 'text-red-800', border: 'border-red-300' },
    critical: { bg: 'bg-red-200', text: 'text-red-900', border: 'border-red-500' }
  };

  const riskLabels: Record<RiskLevel, string> = {
    none: 'No Conflict',
    low: 'Low Risk',
    medium: 'Medium Risk',
    high: 'High Risk',
    critical: 'Critical'
  };

  return (
    <div className={`min-h-screen ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'}`}>
      {/* Header */}
      <header className={`${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} border-b shadow-sm`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-700"
              >
                {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <div className="flex items-center gap-2">
                <Shield className="h-8 w-8 text-blue-600" />
                <div>
                  <h1 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    Independence Conflict Checker
                  </h1>
                  <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                    Enterprise Edition • 10GB+ Dataset Support
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Database Stats */}
              {dbStats && (
                <div className={`hidden md:flex items-center gap-4 px-4 py-2 rounded-lg ${
                  darkMode ? 'bg-gray-700' : 'bg-gray-100'
                }`}>
                  <div className="flex items-center gap-2">
                    <Database size={16} className="text-blue-500" />
                    <span className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      {dbStats.totalCompanies.toLocaleString()} entities
                    </span>
                  </div>
                  <div className={`h-4 w-px ${darkMode ? 'bg-gray-600' : 'bg-gray-300'}`} />
                  <span className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                    {formatFileSize(dbStats.databaseSize)}
                  </span>
                </div>
              )}
              
              {/* Theme Toggle */}
              <button
                onClick={() => setDarkMode(!darkMode)}
                className={`p-2 rounded-lg ${darkMode ? 'bg-gray-700 text-yellow-400' : 'bg-gray-100 text-gray-600'}`}
              >
                {darkMode ? <Sun size={20} /> : <Moon size={20} />}
              </button>
              
              {/* Help */}
              <button className={`p-2 rounded-lg ${darkMode ? 'bg-gray-700 text-gray-300' : 'bg-gray-100 text-gray-600'}`}>
                <HelpCircle size={20} />
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar */}
        <aside className={`${sidebarOpen ? 'w-64' : 'w-0 lg:w-64'} transition-all duration-300 ${
          darkMode ? 'bg-gray-800' : 'bg-white'
        } border-r ${darkMode ? 'border-gray-700' : 'border-gray-200'} min-h-[calc(100vh-4rem)] overflow-hidden`}>
          <nav className="p-4 space-y-2">
            {[
              { id: 'upload', icon: Upload, label: 'Data Upload' },
              { id: 'analysis', icon: Play, label: 'Run Analysis' },
              { id: 'results', icon: BarChart3, label: 'Results' },
              { id: 'settings', icon: Settings, label: 'Settings' }
            ].map(item => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id as TabType)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  activeTab === item.id
                    ? 'bg-blue-600 text-white'
                    : darkMode 
                      ? 'text-gray-300 hover:bg-gray-700' 
                      : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <item.icon size={20} />
                <span className="font-medium">{item.label}</span>
              </button>
            ))}
          </nav>

          {/* Quick Actions */}
          <div className="p-4 border-t border-gray-200 dark:border-gray-700">
            <h3 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${
              darkMode ? 'text-gray-400' : 'text-gray-500'
            }`}>
              Quick Actions
            </h3>
            <div className="space-y-2">
              <button
                onClick={handleLoadSample}
                disabled={isLoading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300"
              >
                <FileSpreadsheet size={16} />
                Load Sample Data
              </button>
              <button
                onClick={handleClearDatabase}
                disabled={isLoading}
                className="w-full flex items-center gap-2 px-3 py-2 text-sm rounded-lg bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300"
              >
                <Trash2 size={16} />
                Clear Database
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 p-6 overflow-auto">
          {/* Upload Tab */}
          {activeTab === 'upload' && (
            <div className="max-w-4xl mx-auto">
              <div className={`rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-lg p-8`}>
                <h2 className={`text-2xl font-bold mb-2 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  Upload Company Data
                </h2>
                <p className={`mb-6 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                  Upload CSV or Excel files up to 10GB. Data is processed in chunks for optimal performance.
                </p>

                {/* Dropzone */}
                <div
                  className={`border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
                    darkMode 
                      ? 'border-gray-600 hover:border-blue-500 bg-gray-700/50' 
                      : 'border-gray-300 hover:border-blue-500 bg-gray-50'
                  }`}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files[0];
                    if (file) handleFileUpload(file);
                  }}
                >
                  <Upload className={`mx-auto h-16 w-16 mb-4 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`} />
                  <p className={`text-lg mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                    Drag and drop your file here, or
                  </p>
                  <label className="inline-block">
                    <input
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileUpload(file);
                      }}
                    />
                    <span className="px-6 py-3 bg-blue-600 text-white rounded-lg cursor-pointer hover:bg-blue-700 transition-colors">
                      Browse Files
                    </span>
                  </label>
                  <p className={`mt-4 text-sm ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                    Supports CSV and Excel files up to 10GB
                  </p>
                </div>

                {/* Processing Status */}
                {activeJob && (
                  <div className={`mt-6 p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                    <div className="flex items-center justify-between mb-2">
                      <span className={`font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {activeJob.fileName}
                      </span>
                      <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        {formatFileSize(activeJob.fileSize)}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${activeJob.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        {analysisStatus}
                      </span>
                      <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {activeJob.progress}%
                      </span>
                    </div>
                    {activeJob.status === 'completed' && (
                      <div className="mt-3 flex items-center gap-2 text-green-600">
                        <CheckCircle size={16} />
                        <span className="text-sm">
                          Processed {activeJob.processedRows.toLocaleString()} rows in {formatDuration(activeJob.endTime! - activeJob.startTime)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Download Template */}
                <div className={`mt-6 p-4 rounded-lg ${darkMode ? 'bg-gray-700/50' : 'bg-blue-50'}`}>
                  <h3 className={`font-medium mb-2 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    Need a template?
                  </h3>
                  <p className={`text-sm mb-3 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                    Download our sample CSV template with example Fortune 500 company data.
                  </p>
                  <button
                    onClick={downloadSampleCSV}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <FileSpreadsheet size={16} />
                    Download Sample CSV
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Analysis Tab */}
          {activeTab === 'analysis' && (
            <div className="max-w-4xl mx-auto">
              <div className={`rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-lg p-8`}>
                <h2 className={`text-2xl font-bold mb-2 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  Run Independence Analysis
                </h2>
                <p className={`mb-6 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                  Analyze loaded entities for potential independence conflicts using regulatory rules.
                </p>

                {/* Stats Cards */}
                {dbStats && (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <div className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {dbStats.totalCompanies.toLocaleString()}
                      </div>
                      <div className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Companies Loaded
                      </div>
                    </div>
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <div className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {dbStats.totalEngagements.toLocaleString()}
                      </div>
                      <div className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Client Engagements
                      </div>
                    </div>
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <div className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {INDEPENDENCE_RULES.length}
                      </div>
                      <div className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        Active Rules
                      </div>
                    </div>
                  </div>
                )}

                {/* Run Analysis Button */}
                <button
                  onClick={runAnalysis}
                  disabled={isLoading || !dbStats || dbStats.totalCompanies === 0}
                  className={`w-full flex items-center justify-center gap-3 px-6 py-4 rounded-xl font-medium transition-colors ${
                    isLoading || !dbStats || dbStats.totalCompanies === 0
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
                      : 'bg-blue-600 text-white hover:bg-blue-700'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <RefreshCw className="animate-spin" size={20} />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <Play size={20} />
                      Run Independence Analysis
                    </>
                  )}
                </button>

                {/* Analysis Progress */}
                {isLoading && analysisProgress > 0 && (
                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                        {analysisStatus}
                      </span>
                      <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                        {analysisProgress}%
                      </span>
                    </div>
                    <div className="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${analysisProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Rules Reference */}
                <div className="mt-8">
                  <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    Active Independence Rules
                  </h3>
                  <div className="space-y-3">
                    {INDEPENDENCE_RULES.map(rule => (
                      <div 
                        key={rule.id}
                        className={`p-4 rounded-lg border ${
                          darkMode 
                            ? 'bg-gray-700 border-gray-600' 
                            : 'bg-gray-50 border-gray-200'
                        }`}
                      >
                        <div className="flex items-start justify-between">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                                {rule.name}
                              </span>
                              <span className={`px-2 py-0.5 text-xs rounded-full ${
                                rule.severity === 'critical' ? 'bg-red-100 text-red-800' :
                                rule.severity === 'high' ? 'bg-orange-100 text-orange-800' :
                                rule.severity === 'medium' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-green-100 text-green-800'
                              }`}>
                                {rule.severity}
                              </span>
                            </div>
                            <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                              {rule.description}
                            </p>
                            <p className={`text-xs mt-1 ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                              {rule.regulatoryReference}
                            </p>
                          </div>
                          <span className={`text-xs font-mono ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                            {rule.code}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Results Tab */}
          {activeTab === 'results' && (
            <div className="max-w-7xl mx-auto">
              <div className={`rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-lg p-8`}>
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h2 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      Analysis Results
                    </h2>
                    <p className={`${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      {dbStats?.totalAnalysisResults.toLocaleString() || 0} entities analyzed
                    </p>
                  </div>
                  
                  {/* Export Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleExport('xlsx')}
                      disabled={isLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                    >
                      <FileSpreadsheet size={16} />
                      Export Excel
                    </button>
                    <button
                      onClick={() => handleExport('csv')}
                      disabled={isLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      Export CSV
                    </button>
                    <button
                      onClick={() => handleExport('json')}
                      disabled={isLoading}
                      className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
                    >
                      Export JSON
                    </button>
                  </div>
                </div>

                {/* Risk Filter */}
                <div className="flex items-center gap-2 mb-6 flex-wrap">
                  <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Filter:</span>
                  {['all', 'none', 'low', 'medium', 'high', 'critical'].map(level => (
                    <button
                      key={level}
                      onClick={() => {
                        setRiskFilter(level);
                        loadResults(level, 0);
                      }}
                      className={`px-3 py-1 rounded-full text-sm transition-colors ${
                        riskFilter === level
                          ? 'bg-blue-600 text-white'
                          : darkMode
                            ? 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      }`}
                    >
                      {level === 'all' ? 'All' : riskLabels[level as RiskLevel]}
                    </button>
                  ))}
                  <button
                    onClick={() => loadResults(riskFilter, currentPage)}
                    className={`p-1 rounded ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'}`}
                  >
                    <RefreshCw size={16} className={darkMode ? 'text-gray-400' : 'text-gray-600'} />
                  </button>
                </div>

                {/* Results Table */}
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className={darkMode ? 'border-b border-gray-700' : 'border-b border-gray-200'}>
                        <th className={`text-left py-3 px-4 font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Company
                        </th>
                        <th className={`text-left py-3 px-4 font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Parent Entity
                        </th>
                        <th className={`text-left py-3 px-4 font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Industry
                        </th>
                        <th className={`text-left py-3 px-4 font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Risk Level
                        </th>
                        <th className={`text-left py-3 px-4 font-semibold ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Violations
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((result, idx) => (
                        <tr 
                          key={result.id}
                          className={`${
                            darkMode 
                              ? idx % 2 === 0 ? 'bg-gray-700/50' : '' 
                              : idx % 2 === 0 ? 'bg-gray-50' : ''
                          } hover:${darkMode ? 'bg-gray-700' : 'bg-gray-100'} transition-colors`}
                        >
                          <td className={`py-3 px-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                            {result.companyName}
                          </td>
                          <td className={`py-3 px-4 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                            {result.parentEntity || '-'}
                          </td>
                          <td className={`py-3 px-4 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                            {result.industry}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                              riskColors[result.riskLevel].bg
                            } ${riskColors[result.riskLevel].text}`}>
                              {result.riskLevel === 'none' ? (
                                <CheckCircle size={12} />
                              ) : (
                                <AlertTriangle size={12} />
                              )}
                              {riskLabels[result.riskLevel]}
                            </span>
                          </td>
                          <td className={`py-3 px-4 ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                            {result.violations.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {result.violations.slice(0, 3).map((v, i) => (
                                  <span 
                                    key={i}
                                    className="px-2 py-0.5 text-xs bg-gray-200 dark:bg-gray-600 rounded"
                                    title={v.description}
                                  >
                                    {v.ruleCode}
                                  </span>
                                ))}
                                {result.violations.length > 3 && (
                                  <span className="px-2 py-0.5 text-xs bg-gray-200 dark:bg-gray-600 rounded">
                                    +{result.violations.length - 3}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="text-green-600">✓ Clean</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {results.length > 0 && (
                  <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <button
                      onClick={() => loadResults(riskFilter, Math.max(0, currentPage - 1))}
                      disabled={currentPage === 0}
                      className={`px-4 py-2 rounded-lg ${
                        currentPage === 0
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      Previous
                    </button>
                    <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      Page {currentPage + 1}
                    </span>
                    <button
                      onClick={() => loadResults(riskFilter, currentPage + 1)}
                      disabled={results.length < PAGE_SIZE}
                      className={`px-4 py-2 rounded-lg ${
                        results.length < PAGE_SIZE
                          ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          : 'bg-blue-600 text-white hover:bg-blue-700'
                      }`}
                    >
                      Next
                    </button>
                  </div>
                )}

                {/* Empty State */}
                {results.length === 0 && !isLoading && (
                  <div className="text-center py-12">
                    <BarChart3 className={`mx-auto h-16 w-16 mb-4 ${darkMode ? 'text-gray-600' : 'text-gray-300'}`} />
                    <p className={`text-lg ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      No analysis results yet
                    </p>
                    <p className={`text-sm mt-2 ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                      Upload data and run analysis to see results
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Settings Tab */}
          {activeTab === 'settings' && (
            <div className="max-w-4xl mx-auto">
              <div className={`rounded-2xl ${darkMode ? 'bg-gray-800' : 'bg-white'} shadow-lg p-8`}>
                <h2 className={`text-2xl font-bold mb-6 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  Settings
                </h2>
                
                {/* Processing Settings */}
                <div className="mb-8">
                  <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    Processing Configuration
                  </h3>
                  <div className="space-y-4">
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        Chunk Size (rows per batch)
                      </label>
                      <input
                        type="number"
                        defaultValue={50000}
                        className={`w-full px-3 py-2 rounded-lg border ${
                          darkMode 
                            ? 'bg-gray-600 border-gray-500 text-white' 
                            : 'bg-white border-gray-300 text-gray-900'
                        }`}
                      />
                      <p className={`text-xs mt-1 ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                        Larger chunks process faster but use more memory
                      </p>
                    </div>
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        Ownership Threshold (%)
                      </label>
                      <input
                        type="number"
                        defaultValue={5}
                        min={1}
                        max={100}
                        className={`w-full px-3 py-2 rounded-lg border ${
                          darkMode 
                            ? 'bg-gray-600 border-gray-500 text-white' 
                            : 'bg-white border-gray-300 text-gray-900'
                        }`}
                      />
                      <p className={`text-xs mt-1 ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                        Material ownership interest threshold for independence violations
                      </p>
                    </div>
                  </div>
                </div>

                {/* Database Info */}
                <div className="mb-8">
                  <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    Database Information
                  </h3>
                  {dbStats && (
                    <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            Total Companies
                          </span>
                          <p className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                            {dbStats.totalCompanies.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            Total Engagements
                          </span>
                          <p className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                            {dbStats.totalEngagements.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            Analysis Results
                          </span>
                          <p className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                            {dbStats.totalAnalysisResults.toLocaleString()}
                          </p>
                        </div>
                        <div>
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                            Database Size
                          </span>
                          <p className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                            {formatFileSize(dbStats.databaseSize)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* About */}
                <div>
                  <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    About
                  </h3>
                  <div className={`p-4 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-100'}`}>
                    <p className={`text-sm ${darkMode ? 'text-gray-300' : 'text-gray-600'}`}>
                      <strong>Independence Conflict Checker - Enterprise Edition</strong>
                    </p>
                    <p className={`text-sm mt-2 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                      A professional compliance analytics tool simulating auditor independence 
                      conflict detection used by Big 4 audit firms. Automatically reconciles 
                      entity relationships and flags potential independence risks across 
                      corporate ownership structures using publicly available data.
                    </p>
                    <div className={`mt-4 pt-4 border-t ${darkMode ? 'border-gray-600' : 'border-gray-300'}`}>
                      <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                        Supports datasets up to 10GB+ with chunked processing, IndexedDB storage, 
                        and real-time progress tracking. Based on SEC, PCAOB, and AICPA independence standards.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default App;
