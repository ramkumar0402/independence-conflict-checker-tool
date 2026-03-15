// ============================================
// ENTERPRISE DATABASE LAYER
// IndexedDB with Dexie for 10GB+ Dataset Storage
// ============================================

import Dexie, { Table } from 'dexie';
import { 
  CompanyEntity, 
  ClientEngagement, 
  AnalysisResult, 
  ProcessingJob,
  DatabaseStats 
} from '../types';

// Database Schema Definition
export class ConflictCheckerDB extends Dexie {
  companies!: Table<CompanyEntity, string>;
  engagements!: Table<ClientEngagement, string>;
  analysisResults!: Table<AnalysisResult, string>;
  processingJobs!: Table<ProcessingJob, string>;

  constructor() {
    super('IndependenceConflictChecker');
    
    // Define schema with indexes for fast querying
    this.version(1).stores({
      companies: 'id, normalizedName, parentId, industry, sector, country, batchId, [industry+country], [parentId+industry]',
      engagements: 'id, companyId, companyName, serviceType, status, batchId, [companyId+serviceType], [serviceType+status]',
      analysisResults: 'id, companyId, companyName, riskLevel, analyzedAt, batchId, [riskLevel+analyzedAt]',
      processingJobs: 'id, status, startTime, [status+startTime]'
    });
  }
}

// Singleton database instance
export const db = new ConflictCheckerDB();

// Database Operations Class
export class DatabaseService {
  private static instance: DatabaseService;
  
  private constructor() {}
  
  static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  // ==========================================
  // COMPANY OPERATIONS
  // ==========================================
  
  async addCompanies(companies: CompanyEntity[]): Promise<void> {
    const BATCH_SIZE = 1000;
    for (let i = 0; i < companies.length; i += BATCH_SIZE) {
      const batch = companies.slice(i, i + BATCH_SIZE);
      await db.companies.bulkPut(batch);
    }
  }

  async getCompany(id: string): Promise<CompanyEntity | undefined> {
    return db.companies.get(id);
  }

  async getCompanyByName(name: string): Promise<CompanyEntity | undefined> {
    const normalized = this.normalizeCompanyName(name);
    return db.companies.where('normalizedName').equals(normalized).first();
  }

  async searchCompanies(query: string, limit = 100): Promise<CompanyEntity[]> {
    const normalized = query.toLowerCase();
    return db.companies
      .filter(c => c.normalizedName.includes(normalized) || c.name.toLowerCase().includes(normalized))
      .limit(limit)
      .toArray();
  }

  async getCompaniesByIndustry(industry: string): Promise<CompanyEntity[]> {
    return db.companies.where('industry').equals(industry).toArray();
  }

  async getSubsidiaries(parentId: string): Promise<CompanyEntity[]> {
    return db.companies.where('parentId').equals(parentId).toArray();
  }

  async getCompaniesCount(): Promise<number> {
    return db.companies.count();
  }

  async getCompaniesPaginated(offset: number, limit: number): Promise<CompanyEntity[]> {
    return db.companies.offset(offset).limit(limit).toArray();
  }

  async getAllCompaniesAsMap(): Promise<Map<string, CompanyEntity>> {
    const companies = await db.companies.toArray();
    return new Map(companies.map(c => [c.id, c]));
  }

  // ==========================================
  // ENGAGEMENT OPERATIONS
  // ==========================================

  async addEngagements(engagements: ClientEngagement[]): Promise<void> {
    const BATCH_SIZE = 1000;
    for (let i = 0; i < engagements.length; i += BATCH_SIZE) {
      const batch = engagements.slice(i, i + BATCH_SIZE);
      await db.engagements.bulkPut(batch);
    }
  }

  async getEngagementsByCompany(companyId: string): Promise<ClientEngagement[]> {
    return db.engagements.where('companyId').equals(companyId).toArray();
  }

  async getEngagementsByService(serviceType: string): Promise<ClientEngagement[]> {
    return db.engagements.where('serviceType').equals(serviceType).toArray();
  }

  async getAllEngagementsGrouped(): Promise<Map<string, ClientEngagement[]>> {
    const engagements = await db.engagements.toArray();
    const grouped = new Map<string, ClientEngagement[]>();
    
    for (const eng of engagements) {
      const existing = grouped.get(eng.companyId) || [];
      existing.push(eng);
      grouped.set(eng.companyId, existing);
    }
    
    return grouped;
  }

  async getEngagementsCount(): Promise<number> {
    return db.engagements.count();
  }

  // ==========================================
  // ANALYSIS RESULTS OPERATIONS
  // ==========================================

  async addAnalysisResults(results: AnalysisResult[]): Promise<void> {
    const BATCH_SIZE = 1000;
    for (let i = 0; i < results.length; i += BATCH_SIZE) {
      const batch = results.slice(i, i + BATCH_SIZE);
      await db.analysisResults.bulkPut(batch);
    }
  }

  async getAnalysisResult(id: string): Promise<AnalysisResult | undefined> {
    return db.analysisResults.get(id);
  }

  async getResultsByRiskLevel(riskLevel: string): Promise<AnalysisResult[]> {
    return db.analysisResults.where('riskLevel').equals(riskLevel).toArray();
  }

  async getResultsPaginated(
    offset: number, 
    limit: number, 
    riskFilter?: string
  ): Promise<AnalysisResult[]> {
    let query = db.analysisResults.orderBy('analyzedAt').reverse();
    
    if (riskFilter && riskFilter !== 'all') {
      return db.analysisResults
        .where('riskLevel')
        .equals(riskFilter)
        .offset(offset)
        .limit(limit)
        .toArray();
    }
    
    return query.offset(offset).limit(limit).toArray();
  }

  async getResultsCount(riskFilter?: string): Promise<number> {
    if (riskFilter && riskFilter !== 'all') {
      return db.analysisResults.where('riskLevel').equals(riskFilter).count();
    }
    return db.analysisResults.count();
  }

  async getRiskDistribution(): Promise<Record<string, number>> {
    const results = await db.analysisResults.toArray();
    const distribution: Record<string, number> = {
      none: 0,
      low: 0,
      medium: 0,
      high: 0,
      critical: 0
    };
    
    for (const result of results) {
      distribution[result.riskLevel] = (distribution[result.riskLevel] || 0) + 1;
    }
    
    return distribution;
  }

  // ==========================================
  // JOB OPERATIONS
  // ==========================================

  async addJob(job: ProcessingJob): Promise<void> {
    await db.processingJobs.put(job);
  }

  async updateJob(id: string, updates: Partial<ProcessingJob>): Promise<void> {
    await db.processingJobs.update(id, updates);
  }

  async getJob(id: string): Promise<ProcessingJob | undefined> {
    return db.processingJobs.get(id);
  }

  async getActiveJobs(): Promise<ProcessingJob[]> {
    return db.processingJobs
      .where('status')
      .anyOf(['queued', 'parsing', 'validating', 'processing', 'analyzing', 'indexing'])
      .toArray();
  }

  async getRecentJobs(limit = 10): Promise<ProcessingJob[]> {
    return db.processingJobs
      .orderBy('startTime')
      .reverse()
      .limit(limit)
      .toArray();
  }

  // ==========================================
  // DATABASE MANAGEMENT
  // ==========================================

  async getStats(): Promise<DatabaseStats> {
    const [companies, engagements, results, jobs] = await Promise.all([
      db.companies.count(),
      db.engagements.count(),
      db.analysisResults.count(),
      db.processingJobs.count()
    ]);

    // Estimate database size
    const estimate = await navigator.storage?.estimate();
    const usage = estimate?.usage || 0;

    return {
      totalCompanies: companies,
      totalEngagements: engagements,
      totalAnalysisResults: results,
      totalJobs: jobs,
      databaseSize: usage,
      lastUpdated: Date.now(),
      indexStatus: {
        companiesIndexed: true,
        engagementsIndexed: true,
        resultsIndexed: true,
        lastIndexed: Date.now()
      }
    };
  }

  async clearAll(): Promise<void> {
    await Promise.all([
      db.companies.clear(),
      db.engagements.clear(),
      db.analysisResults.clear(),
      db.processingJobs.clear()
    ]);
  }

  async clearResults(): Promise<void> {
    await db.analysisResults.clear();
  }

  async clearByBatch(batchId: string): Promise<void> {
    await Promise.all([
      db.companies.where('batchId').equals(batchId).delete(),
      db.engagements.where('batchId').equals(batchId).delete(),
      db.analysisResults.where('batchId').equals(batchId).delete()
    ]);
  }

  async exportToJSON(): Promise<string> {
    const [companies, engagements, results] = await Promise.all([
      db.companies.toArray(),
      db.engagements.toArray(),
      db.analysisResults.toArray()
    ]);

    return JSON.stringify({ companies, engagements, results }, null, 2);
  }

  // Utility Functions
  private normalizeCompanyName(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/\s+/g, '');
  }
}

// Export singleton instance
export const dbService = DatabaseService.getInstance();
