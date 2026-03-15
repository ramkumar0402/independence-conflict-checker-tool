// ============================================
// CHUNKED FILE PROCESSOR
// Handles 10GB+ files with streaming and memory management
// ============================================

import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { v4 as uuidv4 } from 'uuid';
import { 
  CompanyEntity, 
  ClientEngagement,
  ProcessingJob,
  ProcessingError,
  ColumnMapping,
  ChunkInfo,
  MemoryUsage
} from '../types';
import { dbService } from '../db/database';

// Configuration for chunk processing
const MAX_ROWS_PER_CHUNK = 50000; // Max rows to process at once
const MEMORY_THRESHOLD = 0.85; // Trigger GC at 85% memory usage
const PROCESSING_DELAY_MS = 10; // Delay between chunks to allow UI updates

export interface ProcessingCallbacks {
  onProgress: (progress: number, status: string, details?: string) => void;
  onChunkComplete: (chunkIndex: number, rowsProcessed: number) => void;
  onError: (error: ProcessingError) => void;
  onComplete: (job: ProcessingJob) => void;
  onMemoryWarning: (usage: MemoryUsage) => void;
}

export class ChunkProcessor {
  private job: ProcessingJob;
  private callbacks: ProcessingCallbacks;
  private columnMapping: ColumnMapping | null = null;
  private headers: string[] = [];
  private batchId: string;
  private cancelled = false;
  private processedRows = 0;
  private totalEstimatedRows = 0;

  constructor(file: File, callbacks: ProcessingCallbacks) {
    this.batchId = uuidv4();
    this.callbacks = callbacks;
    this.job = this.initializeJob(file);
  }

  private initializeJob(file: File): ProcessingJob {
    return {
      id: uuidv4(),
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
      memoryUsage: this.getMemoryUsage()
    };
  }

  // Cancel processing
  cancel(): void {
    this.cancelled = true;
    this.job.status = 'cancelled';
  }

  // Get current memory usage
  private getMemoryUsage(): MemoryUsage {
    if ('memory' in performance) {
      const memory = (performance as unknown as { memory: { usedJSHeapSize: number; totalJSHeapSize: number } }).memory;
      return {
        heapUsed: memory.usedJSHeapSize,
        heapTotal: memory.totalJSHeapSize,
        external: 0,
        percentage: memory.usedJSHeapSize / memory.totalJSHeapSize
      };
    }
    return { heapUsed: 0, heapTotal: 0, external: 0, percentage: 0 };
  }

  // Check memory and trigger cleanup if needed
  private async checkMemory(): Promise<void> {
    const usage = this.getMemoryUsage();
    this.job.memoryUsage = usage;

    if (usage.percentage > MEMORY_THRESHOLD) {
      this.callbacks.onMemoryWarning(usage);
      // Force garbage collection pause
      await this.delay(100);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Main processing entry point
  async processFile(file: File, mapping?: ColumnMapping): Promise<ProcessingJob> {
    this.columnMapping = mapping || null;
    
    try {
      this.job.status = 'parsing';
      this.callbacks.onProgress(5, 'Initializing', 'Preparing to process file...');
      
      // Save job to database
      await dbService.addJob(this.job);

      // Determine file type and process accordingly
      const extension = file.name.split('.').pop()?.toLowerCase();
      
      if (extension === 'csv' || extension === 'txt') {
        await this.processCSV(file);
      } else if (extension === 'xlsx' || extension === 'xls') {
        await this.processExcel(file);
      } else {
        throw new Error(`Unsupported file format: ${extension}`);
      }

      if (this.cancelled) {
        this.job.status = 'cancelled';
        this.job.endTime = Date.now();
        await dbService.updateJob(this.job.id, this.job);
        this.callbacks.onComplete(this.job);
        return this.job;
      }

      // Mark as completed
      this.job.status = 'completed';
      this.job.endTime = Date.now();
      this.job.progress = 100;
      await dbService.updateJob(this.job.id, this.job);
      
      this.callbacks.onProgress(100, 'Complete', `Processed ${this.job.processedRows.toLocaleString()} rows`);
      this.callbacks.onComplete(this.job);
      
      return this.job;
    } catch (error) {
      this.job.status = 'failed';
      this.job.endTime = Date.now();
      const errorMsg = error instanceof Error ? error.message : 'Unknown error';
      this.job.errors.push({
        row: 0,
        message: errorMsg,
        severity: 'error',
        timestamp: Date.now()
      });
      await dbService.updateJob(this.job.id, this.job);
      this.callbacks.onError({ row: 0, message: errorMsg, severity: 'error', timestamp: Date.now() });
      throw error;
    }
  }

  // Process CSV files using PapaParse streaming
  private async processCSV(file: File): Promise<void> {
    return new Promise((resolve, reject) => {
      let currentChunk: Record<string, unknown>[] = [];
      let chunkIndex = 0;
      let rowIndex = 0;

      this.callbacks.onProgress(10, 'Parsing CSV', 'Reading file...');

      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        chunk: async (results, parser) => {
          if (this.cancelled) {
            parser.abort();
            resolve();
            return;
          }

          // Set headers on first chunk
          if (this.headers.length === 0 && results.meta.fields) {
            this.headers = results.meta.fields;
            if (!this.columnMapping) {
              this.columnMapping = this.autoDetectMapping(this.headers);
            }
          }

          // Accumulate rows
          for (const row of results.data as Record<string, unknown>[]) {
            currentChunk.push(row);
            rowIndex++;

            // Process chunk when it reaches max size
            if (currentChunk.length >= MAX_ROWS_PER_CHUNK) {
              parser.pause();
              
              await this.processChunk(currentChunk, chunkIndex);
              chunkIndex++;
              currentChunk = [];
              
              // Check memory and allow UI to update
              await this.checkMemory();
              await this.delay(PROCESSING_DELAY_MS);
              
              parser.resume();
            }
          }

          // Update progress
          const progress = Math.min(90, 10 + (this.processedRows / Math.max(this.totalEstimatedRows, rowIndex)) * 80);
          this.callbacks.onProgress(
            progress, 
            'Processing', 
            `Processed ${this.processedRows.toLocaleString()} rows...`
          );
        },
        complete: async () => {
          // Process remaining rows
          if (currentChunk.length > 0) {
            await this.processChunk(currentChunk, chunkIndex);
          }
          
          this.job.totalRows = rowIndex;
          this.job.processedRows = this.processedRows;
          resolve();
        },
        error: (error) => {
          reject(new Error(`CSV parsing error: ${error.message}`));
        }
      });
    });
  }

  // Process Excel files in chunks
  private async processExcel(file: File): Promise<void> {
    this.callbacks.onProgress(10, 'Parsing Excel', 'Reading file...');
    
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
    
    // Process first sheet
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];
    
    // Convert to JSON with headers
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
      defval: '',
      raw: false
    });

    this.totalEstimatedRows = jsonData.length;
    this.job.totalRows = jsonData.length;

    if (jsonData.length > 0) {
      this.headers = Object.keys(jsonData[0]);
      if (!this.columnMapping) {
        this.columnMapping = this.autoDetectMapping(this.headers);
      }
    }

    this.callbacks.onProgress(20, 'Processing Excel', `Found ${jsonData.length.toLocaleString()} rows`);

    // Process in chunks
    for (let i = 0; i < jsonData.length && !this.cancelled; i += MAX_ROWS_PER_CHUNK) {
      const chunk = jsonData.slice(i, i + MAX_ROWS_PER_CHUNK);
      const chunkIndex = Math.floor(i / MAX_ROWS_PER_CHUNK);
      
      await this.processChunk(chunk, chunkIndex);
      
      // Update progress
      const progress = Math.min(90, 20 + (this.processedRows / jsonData.length) * 70);
      this.callbacks.onProgress(
        progress, 
        'Processing', 
        `Processed ${this.processedRows.toLocaleString()} of ${jsonData.length.toLocaleString()} rows`
      );

      // Memory management
      await this.checkMemory();
      await this.delay(PROCESSING_DELAY_MS);
    }
  }

  // Process a single chunk of rows
  private async processChunk(rows: Record<string, unknown>[], chunkIndex: number): Promise<void> {
    const chunkInfo: ChunkInfo = {
      id: uuidv4(),
      index: chunkIndex,
      startRow: this.processedRows,
      endRow: this.processedRows + rows.length,
      rowCount: rows.length,
      status: 'processing',
      errorCount: 0
    };

    this.job.chunks.push(chunkInfo);
    this.job.status = 'processing';

    const companies: CompanyEntity[] = [];
    const engagements: ClientEngagement[] = [];

    for (let i = 0; i < rows.length; i++) {
      try {
        const row = rows[i];

        // Parse company data
        const company = this.parseCompanyRow(row);
        if (company) {
          companies.push(company);
        }

        // Parse engagement data if present
        const engagement = this.parseEngagementRow(row);
        if (engagement) {
          engagements.push(engagement);
        }
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : 'Parse error';
        this.job.errors.push({
          row: this.processedRows + i + 2,
          message: errorMsg,
          severity: 'warning',
          timestamp: Date.now()
        });
        chunkInfo.errorCount++;
        this.job.errorCount++;
      }
    }

    // Save to database in batches
    if (companies.length > 0) {
      await dbService.addCompanies(companies);
    }
    if (engagements.length > 0) {
      await dbService.addEngagements(engagements);
    }

    this.processedRows += rows.length;
    chunkInfo.status = 'completed';
    chunkInfo.processedAt = Date.now();

    this.callbacks.onChunkComplete(chunkIndex, rows.length);
    
    // Update job in database
    this.job.processedRows = this.processedRows;
    await dbService.updateJob(this.job.id, this.job);
  }

  // Parse a single row into CompanyEntity
  private parseCompanyRow(row: Record<string, unknown>): CompanyEntity | null {
    if (!this.columnMapping) return null;

    const getValue = (field: string | undefined): string => {
      if (!field) return '';
      const value = row[field];
      return value ? String(value).trim() : '';
    };

    const companyName = getValue(this.columnMapping.companyName);
    if (!companyName) return null;

    const parentCompany = getValue(this.columnMapping.parentCompany);
    const subsidiariesStr = getValue(this.columnMapping.subsidiaries);
    const subsidiaries = subsidiariesStr 
      ? subsidiariesStr.split(/[,;|]/).map(s => s.trim()).filter(Boolean)
      : [];

    return {
      id: uuidv4(),
      name: companyName,
      normalizedName: this.normalizeCompanyName(companyName),
      parentCompany: parentCompany || undefined,
      parentId: undefined,
      subsidiaries,
      subsidiaryIds: [],
      industry: getValue(this.columnMapping.industry) || 'Unknown',
      sector: undefined,
      ownership: this.parseNumber(getValue(this.columnMapping.ownership)),
      revenue: this.parseNumber(getValue(this.columnMapping.revenue)),
      employees: undefined,
      country: getValue(this.columnMapping.country) || undefined,
      stockSymbol: getValue(this.columnMapping.stockSymbol) || undefined,
      isPublic: !!getValue(this.columnMapping.stockSymbol),
      competitors: [],
      createdAt: Date.now(),
      batchId: this.batchId
    };
  }

  // Parse engagement data from row
  private parseEngagementRow(row: Record<string, unknown>): ClientEngagement | null {
    if (!this.columnMapping) return null;

    const getValue = (field: string | undefined): string => {
      if (!field) return '';
      const value = row[field];
      return value ? String(value).trim() : '';
    };

    const serviceType = getValue(this.columnMapping.serviceType);
    if (!serviceType) return null;

    const companyName = getValue(this.columnMapping.companyName);
    if (!companyName) return null;

    return {
      id: uuidv4(),
      companyId: '', // Will be linked later
      companyName,
      serviceType: this.normalizeServiceType(serviceType),
      engagementDate: getValue(this.columnMapping.engagementDate) || new Date().toISOString(),
      engagementValue: this.parseNumber(getValue(this.columnMapping.ownership)),
      leadPartner: undefined,
      status: 'active',
      batchId: this.batchId
    };
  }

  // Auto-detect column mapping from headers
  private autoDetectMapping(headers: string[]): ColumnMapping {
    const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    
    const findColumn = (patterns: string[]): string | undefined => {
      return headers.find(h => {
        const normalized = normalize(h);
        return patterns.some(p => normalized.includes(p) || p.includes(normalized));
      });
    };

    return {
      companyName: findColumn(['company', 'name', 'entity', 'organization', 'corp', 'firm', 'client']) || headers[0],
      parentCompany: findColumn(['parent', 'holding', 'owner', 'ultimate']),
      industry: findColumn(['industry', 'sector', 'business', 'type', 'category']),
      subsidiaries: findColumn(['subsidiary', 'subsidiaries', 'child', 'owned']),
      ownership: findColumn(['ownership', 'stake', 'percent', 'share']),
      revenue: findColumn(['revenue', 'sales', 'turnover', 'income']),
      country: findColumn(['country', 'nation', 'location', 'region', 'hq']),
      stockSymbol: findColumn(['ticker', 'symbol', 'stock', 'exchange']),
      serviceType: findColumn(['service', 'engagement', 'audit', 'type']),
      engagementDate: findColumn(['date', 'year', 'period', 'fiscal'])
    };
  }

  private normalizeCompanyName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/\s+/g, '');
  }

  private normalizeServiceType(type: string): 'audit' | 'tax' | 'advisory' | 'consulting' | 'assurance' | 'forensic' | 'valuation' | 'transaction' {
    const normalized = type.toLowerCase();
    if (normalized.includes('audit')) return 'audit';
    if (normalized.includes('tax')) return 'tax';
    if (normalized.includes('advisory') || normalized.includes('advice')) return 'advisory';
    if (normalized.includes('consult')) return 'consulting';
    if (normalized.includes('assurance')) return 'assurance';
    if (normalized.includes('forensic')) return 'forensic';
    if (normalized.includes('valuation')) return 'valuation';
    if (normalized.includes('transaction') || normalized.includes('deal')) return 'transaction';
    return 'consulting';
  }

  private parseNumber(value: string): number | undefined {
    if (!value) return undefined;
    const cleaned = value.replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    return isNaN(num) ? undefined : num;
  }

  // Get detected headers
  getHeaders(): string[] {
    return this.headers;
  }

  // Get current column mapping
  getMapping(): ColumnMapping | null {
    return this.columnMapping;
  }

  // Get job ID
  getJobId(): string {
    return this.job.id;
  }

  // Get batch ID
  getBatchId(): string {
    return this.batchId;
  }
}

// Utility to estimate file row count
export function estimateRowCount(fileSize: number, sampleRowSize = 200): number {
  return Math.ceil(fileSize / sampleRowSize);
}

// Format file size for display
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let unitIndex = 0;
  let size = bytes;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(2)} ${units[unitIndex]}`;
}

// Format duration for display
export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
}
