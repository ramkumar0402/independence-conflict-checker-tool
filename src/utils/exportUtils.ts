// ============================================
// ENTERPRISE EXPORT UTILITIES
// Excel, CSV, JSON Export for Large Datasets
// ============================================

import * as XLSX from 'xlsx';
import { AnalysisResult, RiskLevel, ExportConfig, DatabaseStats } from '../types';
import { dbService } from '../db/database';
import { formatFileSize } from '../processing/chunkProcessor';

// Risk level display mapping
const RISK_LABELS: Record<RiskLevel, string> = {
  none: 'No Conflict',
  low: 'Low Risk',
  medium: 'Medium Risk',
  high: 'High Risk',
  critical: 'Critical Risk'
};



export class ExportService {
  private static instance: ExportService;
  
  private constructor() {}
  
  static getInstance(): ExportService {
    if (!ExportService.instance) {
      ExportService.instance = new ExportService();
    }
    return ExportService.instance;
  }

  // Export to Excel workbook
  async exportToExcel(config: Partial<ExportConfig> = {}): Promise<Blob> {
    const {
      riskLevels = ['none', 'low', 'medium', 'high', 'critical'],
      includeMetadata = true,
      maxRows = 100000,
      chunkExport = false,
      chunkSize = 50000
    } = config;

    // Fetch data from database
    const results = await this.fetchResults(riskLevels, maxRows);
    const stats = await dbService.getStats();

    // Create workbook
    const workbook = XLSX.utils.book_new();

    // Summary Sheet
    if (includeMetadata) {
      const summarySheet = this.createSummarySheet(results, stats);
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Executive Summary');
    }

    // Results Sheet
    if (chunkExport && results.length > chunkSize) {
      // Split into multiple sheets
      for (let i = 0; i < results.length; i += chunkSize) {
        const chunk = results.slice(i, i + chunkSize);
        const sheetName = `Results ${Math.floor(i / chunkSize) + 1}`;
        const sheet = this.createResultsSheet(chunk);
        XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
      }
    } else {
      const resultsSheet = this.createResultsSheet(results);
      XLSX.utils.book_append_sheet(workbook, resultsSheet, 'Analysis Results');
    }

    // Violations Sheet
    const violationsSheet = this.createViolationsSheet(results);
    XLSX.utils.book_append_sheet(workbook, violationsSheet, 'Violations Detail');

    // Risk Distribution Sheet
    const riskSheet = this.createRiskDistributionSheet(results);
    XLSX.utils.book_append_sheet(workbook, riskSheet, 'Risk Distribution');

    // Rules Reference Sheet
    const rulesSheet = this.createRulesSheet();
    XLSX.utils.book_append_sheet(workbook, rulesSheet, 'Rules Reference');

    // Generate Excel file
    const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
    return new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    });
  }

  // Export to CSV
  async exportToCSV(config: Partial<ExportConfig> = {}): Promise<Blob> {
    const {
      riskLevels = ['none', 'low', 'medium', 'high', 'critical'],
      maxRows = 100000
    } = config;

    const results = await this.fetchResults(riskLevels, maxRows);
    
    const headers = [
      'Company Name',
      'Parent Entity',
      'Industry',
      'Subsidiaries',
      'Risk Level',
      'Violations Count',
      'Violation Rules',
      'Related Entities',
      'Analysis Date'
    ];

    const rows = results.map((r: AnalysisResult) => [
      r.companyName,
      r.parentEntity || '',
      r.industry,
      r.subsidiaries.join('; '),
      RISK_LABELS[r.riskLevel],
      r.violations.length.toString(),
      r.violations.map(v => v.ruleCode).join('; '),
      r.relatedEntities.join('; '),
      new Date(r.analyzedAt).toISOString()
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    return new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  }

  // Export to JSON
  async exportToJSON(config: Partial<ExportConfig> = {}): Promise<Blob> {
    const {
      riskLevels = ['none', 'low', 'medium', 'high', 'critical'],
      includeMetadata = true,
      maxRows = 100000
    } = config;

    const results = await this.fetchResults(riskLevels, maxRows);
    const stats = includeMetadata ? await dbService.getStats() : null;

    const exportData = {
      metadata: includeMetadata ? {
        exportDate: new Date().toISOString(),
        totalRecords: results.length,
        databaseStats: stats,
        filters: { riskLevels }
      } : undefined,
      results
    };

    return new Blob([JSON.stringify(exportData, null, 2)], { 
      type: 'application/json' 
    });
  }

  // Fetch results from database with filters
  private async fetchResults(riskLevels: RiskLevel[], maxRows: number): Promise<AnalysisResult[]> {
    const allResults: AnalysisResult[] = [];
    
    for (const level of riskLevels) {
      const results = await dbService.getResultsByRiskLevel(level);
      allResults.push(...results);
      
      if (allResults.length >= maxRows) {
        return allResults.slice(0, maxRows);
      }
    }
    
    return allResults.slice(0, maxRows);
  }

  // Create summary sheet
  private createSummarySheet(results: AnalysisResult[], stats: DatabaseStats): XLSX.WorkSheet {
    const riskCounts = {
      none: 0,
      low: 0,
      medium: 0,
      high: 0,
      critical: 0
    };
    
    results.forEach((r: AnalysisResult) => {
      riskCounts[r.riskLevel]++;
    });

    const summaryData = [
      ['Independence Conflict Checker - Executive Summary'],
      [''],
      ['Report Generated:', new Date().toLocaleString()],
      [''],
      ['Database Statistics'],
      ['Total Companies:', stats.totalCompanies],
      ['Total Engagements:', stats.totalEngagements],
      ['Total Results:', stats.totalAnalysisResults],
      ['Database Size:', formatFileSize(stats.databaseSize)],
      [''],
      ['Risk Distribution'],
      ['No Conflict:', riskCounts.none],
      ['Low Risk:', riskCounts.low],
      ['Medium Risk:', riskCounts.medium],
      ['High Risk:', riskCounts.high],
      ['Critical Risk:', riskCounts.critical],
      [''],
      ['Top Violations'],
      ...this.getTopViolations(results)
    ];

    return XLSX.utils.aoa_to_sheet(summaryData);
  }

  // Create results sheet
  private createResultsSheet(results: AnalysisResult[]): XLSX.WorkSheet {
    const data = [
      ['Company Name', 'Parent Entity', 'Industry', 'Subsidiaries', 'Risk Level', 
       'Violations', 'Related Entities', 'Processing Time (ms)', 'Analysis Date']
    ];

    results.forEach((r: AnalysisResult) => {
      data.push([
        r.companyName,
        r.parentEntity || 'N/A',
        r.industry,
        r.subsidiaries.join('; ') || 'None',
        RISK_LABELS[r.riskLevel],
        r.violations.length.toString(),
        r.relatedEntities.join('; ') || 'None',
        r.processingTimeMs.toFixed(2),
        new Date(r.analyzedAt).toLocaleString()
      ]);
    });

    const sheet = XLSX.utils.aoa_to_sheet(data);
    
    // Set column widths
    sheet['!cols'] = [
      { wch: 30 }, // Company Name
      { wch: 25 }, // Parent Entity
      { wch: 20 }, // Industry
      { wch: 40 }, // Subsidiaries
      { wch: 15 }, // Risk Level
      { wch: 12 }, // Violations
      { wch: 40 }, // Related Entities
      { wch: 18 }, // Processing Time
      { wch: 22 }  // Analysis Date
    ];

    return sheet;
  }

  // Create violations detail sheet
  private createViolationsSheet(results: AnalysisResult[]): XLSX.WorkSheet {
    const data = [
      ['Company Name', 'Rule ID', 'Rule Name', 'Rule Code', 'Severity', 
       'Description', 'Affected Entities', 'Regulatory Reference', 'Remediation']
    ];

    results.forEach((result: AnalysisResult) => {
      result.violations.forEach(violation => {
        data.push([
          result.companyName,
          violation.ruleId,
          violation.ruleName,
          violation.ruleCode,
          violation.severity.toUpperCase(),
          violation.description,
          violation.affectedEntities.join('; '),
          violation.regulatoryReference,
          violation.remediation
        ]);
      });
    });

    const sheet = XLSX.utils.aoa_to_sheet(data);
    
    sheet['!cols'] = [
      { wch: 25 }, // Company Name
      { wch: 12 }, // Rule ID
      { wch: 30 }, // Rule Name
      { wch: 15 }, // Rule Code
      { wch: 10 }, // Severity
      { wch: 50 }, // Description
      { wch: 35 }, // Affected Entities
      { wch: 30 }, // Regulatory Reference
      { wch: 40 }  // Remediation
    ];

    return sheet;
  }

  // Create risk distribution sheet
  private createRiskDistributionSheet(results: AnalysisResult[]): XLSX.WorkSheet {
    const riskCounts: Record<string, number> = {};
    const industryRisks: Record<string, Record<string, number>> = {};
    
    results.forEach((r: AnalysisResult) => {
      // Overall risk counts
      riskCounts[r.riskLevel] = (riskCounts[r.riskLevel] || 0) + 1;
      
      // Industry breakdown
      if (!industryRisks[r.industry]) {
        industryRisks[r.industry] = { none: 0, low: 0, medium: 0, high: 0, critical: 0 };
      }
      industryRisks[r.industry][r.riskLevel]++;
    });

    const data = [
      ['Risk Distribution Analysis'],
      [''],
      ['Overall Risk Distribution'],
      ['Risk Level', 'Count', 'Percentage'],
      ...Object.entries(riskCounts).map(([level, count]) => [
        RISK_LABELS[level as RiskLevel],
        count,
        `${((count / results.length) * 100).toFixed(1)}%`
      ]),
      [''],
      ['Risk by Industry'],
      ['Industry', 'No Conflict', 'Low', 'Medium', 'High', 'Critical', 'Total'],
      ...Object.entries(industryRisks).map(([industry, risks]) => [
        industry,
        risks.none,
        risks.low,
        risks.medium,
        risks.high,
        risks.critical,
        Object.values(risks).reduce((a, b) => a + b, 0)
      ])
    ];

    return XLSX.utils.aoa_to_sheet(data);
  }

  // Create rules reference sheet
  private createRulesSheet(): XLSX.WorkSheet {
    const data = [
      ['Independence Rules Reference'],
      [''],
      ['Rule ID', 'Rule Name', 'Code', 'Category', 'Severity', 'Description', 'Regulatory Reference'],
      ['RULE-001', 'Parent-Subsidiary Dual Engagement', 'SEC-2-01(c)', 'ownership', 'critical', 
       'Audit firm provides services to both parent and subsidiary', 'SEC Regulation S-X, Rule 2-01(c)(4)'],
      ['RULE-002', 'Cross-Service Independence Violation', 'PCAOB-3520', 'service', 'high', 
       'Firm provides both audit and non-audit services to same client', 'PCAOB Rule 3520, AS 3101'],
      ['RULE-003', 'Industry Competitor Engagement', 'AICPA-1.200', 'industry', 'medium', 
       'Firm provides services to direct competitors', 'AICPA Code Section 1.200'],
      ['RULE-004', 'Material Ownership Interest', 'SEC-2-01(c)(1)', 'ownership', 'critical', 
       'Ownership stake exceeds regulatory threshold', 'SEC Regulation S-X, Rule 2-01(c)(1)'],
      ['RULE-005', 'Related Entity Concentration Risk', 'ISQM-1', 'relationship', 'medium', 
       'Multiple related entities in client list', 'ISQM 1, Quality Management Standards'],
      ['RULE-006', 'Industry Over-Concentration', 'ISA-220', 'industry', 'low', 
       'Significant client concentration in single industry', 'ISA 220, Quality Control'],
      ['RULE-007', 'Multi-Tier Ownership Chain', 'SEC-2-01(f)', 'ownership', 'high', 
       'Complex ownership structure may obscure independence issues', 'SEC Regulation S-X, Rule 2-01(f)'],
      ['RULE-008', 'Audit Client with Public Securities', 'PCAOB-3501', 'financial', 'high', 
       'Audit client has publicly traded securities', 'PCAOB Rule 3501'],
      ['RULE-009', 'Geographic Concentration Risk', 'ISQM-1-30', 'relationship', 'low', 
       'Significant client concentration in single region', 'ISQM 1, Paragraph 30'],
      ['RULE-010', 'High-Value Engagement Dependency', 'IESBA-410', 'financial', 'medium', 
       'Single client represents significant fee dependency', 'IESBA Code Section 410']
    ];

    const sheet = XLSX.utils.aoa_to_sheet(data);
    
    sheet['!cols'] = [
      { wch: 12 },
      { wch: 35 },
      { wch: 15 },
      { wch: 12 },
      { wch: 10 },
      { wch: 50 },
      { wch: 35 }
    ];

    return sheet;
  }

  // Get top violations for summary
  private getTopViolations(results: AnalysisResult[]): string[][] {
    const violationCounts: Record<string, number> = {};
    
    results.forEach((r: AnalysisResult) => {
      r.violations.forEach(v => {
        violationCounts[v.ruleName] = (violationCounts[v.ruleName] || 0) + 1;
      });
    });

    return Object.entries(violationCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([rule, count]) => [`  ${rule}:`, count.toString()]);
  }

  // Download file helper
  downloadFile(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export const exportService = ExportService.getInstance();
