// ============================================
// INDEPENDENCE CONFLICT CHECKER - ENTERPRISE EDITION
// Type Definitions for 10GB+ Dataset Processing
// ============================================

// Core Entity Types
export interface CompanyEntity {
  id: string;
  name: string;
  normalizedName: string;
  parentCompany?: string;
  parentId?: string;
  subsidiaries: string[];
  subsidiaryIds: string[];
  industry: string;
  sector?: string;
  ownership?: number;
  revenue?: number;
  employees?: number;
  country?: string;
  stockSymbol?: string;
  isPublic: boolean;
  competitors: string[];
  createdAt: number;
  batchId: string;
}

export interface ClientEngagement {
  id: string;
  companyId: string;
  companyName: string;
  serviceType: ServiceType;
  engagementDate: string;
  engagementValue?: number;
  leadPartner?: string;
  status: 'active' | 'completed' | 'pending';
  batchId: string;
}

export type ServiceType = 
  | 'audit'
  | 'tax'
  | 'advisory'
  | 'consulting'
  | 'assurance'
  | 'forensic'
  | 'valuation'
  | 'transaction';

// Analysis Results
export interface AnalysisResult {
  id: string;
  companyId: string;
  companyName: string;
  parentEntity: string | null;
  subsidiaries: string[];
  industry: string;
  riskLevel: RiskLevel;
  violations: RuleViolation[];
  relatedEntities: string[];
  analyzedAt: number;
  processingTimeMs: number;
  batchId: string;
}

export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'critical';

export interface RuleViolation {
  ruleId: string;
  ruleName: string;
  ruleCode: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  affectedEntities: string[];
  regulatoryReference: string;
  remediation: string;
}

// Independence Rules
export interface IndependenceRule {
  id: string;
  name: string;
  code: string;
  category: RuleCategory;
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  regulatoryReference: string;
  remediation: string;
  isEnabled: boolean;
  check: (company: CompanyEntity, context: AnalysisContext) => RuleViolation | null;
}

export type RuleCategory = 
  | 'ownership'
  | 'service'
  | 'financial'
  | 'relationship'
  | 'industry'
  | 'personnel';

export interface AnalysisContext {
  allCompanies: Map<string, CompanyEntity>;
  engagements: Map<string, ClientEngagement[]>;
  parentChildMap: Map<string, string[]>;
  industryMap: Map<string, string[]>;
  ownershipThreshold: number;
  competitorThreshold: number;
}

// Processing Pipeline
export interface ProcessingJob {
  id: string;
  fileName: string;
  fileSize: number;
  status: JobStatus;
  progress: number;
  totalRows: number;
  processedRows: number;
  errorCount: number;
  startTime: number;
  endTime?: number;
  errors: ProcessingError[];
  chunks: ChunkInfo[];
  memoryUsage: MemoryUsage;
}

export type JobStatus = 
  | 'queued'
  | 'parsing'
  | 'validating'
  | 'processing'
  | 'analyzing'
  | 'indexing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ChunkInfo {
  id: string;
  index: number;
  startRow: number;
  endRow: number;
  rowCount: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  processedAt?: number;
  errorCount: number;
}

export interface ProcessingError {
  row: number;
  column?: string;
  message: string;
  severity: 'warning' | 'error';
  timestamp: number;
}

export interface MemoryUsage {
  heapUsed: number;
  heapTotal: number;
  external: number;
  percentage: number;
}

// File Processing
export interface FileUploadConfig {
  chunkSize: number; // Bytes per chunk (default: 10MB)
  maxConcurrentChunks: number;
  maxFileSize: number; // Maximum file size in bytes
  supportedFormats: string[];
  autoDetectDelimiter: boolean;
  skipEmptyRows: boolean;
  trimWhitespace: boolean;
  headerRow: number;
}

export interface ParsedChunk {
  chunkIndex: number;
  rows: Record<string, unknown>[];
  headers: string[];
  startRow: number;
  endRow: number;
  errors: ProcessingError[];
}

export interface ColumnMapping {
  companyName: string;
  parentCompany?: string;
  industry?: string;
  subsidiaries?: string;
  ownership?: string;
  revenue?: string;
  country?: string;
  stockSymbol?: string;
  serviceType?: string;
  engagementDate?: string;
}

// Database Schema
export interface DatabaseStats {
  totalCompanies: number;
  totalEngagements: number;
  totalAnalysisResults: number;
  totalJobs: number;
  databaseSize: number;
  lastUpdated: number;
  indexStatus: IndexStatus;
}

export interface IndexStatus {
  companiesIndexed: boolean;
  engagementsIndexed: boolean;
  resultsIndexed: boolean;
  lastIndexed: number;
}

// Dashboard & Analytics
export interface DashboardMetrics {
  totalEntities: number;
  totalAnalyzed: number;
  riskDistribution: Record<RiskLevel, number>;
  violationsByRule: Record<string, number>;
  violationsBySeverity: Record<string, number>;
  industryDistribution: Record<string, number>;
  processingStats: ProcessingStats;
  trendData: TrendDataPoint[];
}

export interface ProcessingStats {
  totalProcessed: number;
  averageProcessingTime: number;
  throughput: number; // rows per second
  errorRate: number;
  lastProcessedAt: number;
}

export interface TrendDataPoint {
  date: string;
  highRisk: number;
  mediumRisk: number;
  lowRisk: number;
  noRisk: number;
}

// Export Configuration
export interface ExportConfig {
  format: 'xlsx' | 'csv' | 'json' | 'pdf';
  includeMetadata: boolean;
  includeCharts: boolean;
  dateRange?: { start: Date; end: Date };
  riskLevels: RiskLevel[];
  maxRows?: number;
  chunkExport: boolean;
  chunkSize: number;
}

export interface ExportJob {
  id: string;
  config: ExportConfig;
  status: 'pending' | 'generating' | 'completed' | 'failed';
  progress: number;
  totalRows: number;
  exportedRows: number;
  filePath?: string;
  fileSize?: number;
  startTime: number;
  endTime?: number;
  error?: string;
}

// Search & Filter
export interface SearchQuery {
  text: string;
  fields: string[];
  filters: SearchFilter[];
  sort: SortConfig;
  pagination: PaginationConfig;
}

export interface SearchFilter {
  field: string;
  operator: 'eq' | 'ne' | 'gt' | 'lt' | 'gte' | 'lte' | 'contains' | 'in';
  value: unknown;
}

export interface SortConfig {
  field: string;
  direction: 'asc' | 'desc';
}

export interface PaginationConfig {
  page: number;
  pageSize: number;
  offset: number;
}

export interface SearchResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore: boolean;
  searchTime: number;
}

// Real-time Updates
export interface RealtimeUpdate {
  type: 'job_progress' | 'job_completed' | 'job_failed' | 'analysis_complete' | 'memory_warning';
  payload: unknown;
  timestamp: number;
}

// Settings
export interface AppSettings {
  processing: {
    chunkSize: number;
    maxConcurrentWorkers: number;
    memoryThreshold: number;
    autoGarbageCollection: boolean;
  };
  analysis: {
    ownershipThreshold: number;
    competitorThreshold: number;
    enabledRules: string[];
    customRules: IndependenceRule[];
  };
  export: {
    defaultFormat: 'xlsx' | 'csv' | 'json';
    includeMetadata: boolean;
    maxExportRows: number;
  };
  display: {
    theme: 'light' | 'dark' | 'system';
    pageSize: number;
    showProcessingDetails: boolean;
  };
}

// Worker Messages
export interface WorkerMessage {
  type: 'parse' | 'analyze' | 'export' | 'cancel';
  jobId: string;
  payload: unknown;
}

export interface WorkerResponse {
  type: 'progress' | 'chunk_complete' | 'complete' | 'error';
  jobId: string;
  payload: unknown;
}
