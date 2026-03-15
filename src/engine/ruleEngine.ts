// ============================================
// ENTERPRISE RULE ENGINE
// Independence Conflict Detection System
// Based on SEC, PCAOB, and AICPA Standards
// ============================================

import { v4 as uuidv4 } from 'uuid';
import {
  CompanyEntity,
  AnalysisResult,
  RuleViolation,
  IndependenceRule,
  AnalysisContext,
  RiskLevel
} from '../types';
import { dbService } from '../db/database';

// ============================================
// INDEPENDENCE RULES DEFINITIONS
// ============================================

export const INDEPENDENCE_RULES: IndependenceRule[] = [
  // Rule 1: Parent-Subsidiary Dual Engagement
  {
    id: 'RULE-001',
    name: 'Parent-Subsidiary Dual Engagement',
    code: 'SEC-2-01(c)',
    category: 'ownership',
    severity: 'critical',
    description: 'Audit firm provides services to both parent company and its subsidiary within the same audit period.',
    regulatoryReference: 'SEC Regulation S-X, Rule 2-01(c)(4)',
    remediation: 'Discontinue services to subsidiary or decline parent engagement. Consider engagement rotation.',
    isEnabled: true,
    check: (company, context) => {
      const parentEngagements = context.engagements.get(company.parentId || '');
      const companyEngagements = context.engagements.get(company.id);
      
      if (parentEngagements && companyEngagements) {
        const parentHasAudit = parentEngagements.some(e => e.serviceType === 'audit');
        const companyHasService = companyEngagements.length > 0;
        
        if (parentHasAudit && companyHasService) {
          return {
            ruleId: 'RULE-001',
            ruleName: 'Parent-Subsidiary Dual Engagement',
            ruleCode: 'SEC-2-01(c)',
            severity: 'critical',
            description: `Firm audits parent company "${company.parentCompany}" while providing services to subsidiary "${company.name}"`,
            affectedEntities: [company.name, company.parentCompany || ''],
            regulatoryReference: 'SEC Regulation S-X, Rule 2-01(c)(4)',
            remediation: 'Discontinue services to subsidiary or decline parent engagement'
          };
        }
      }
      return null;
    }
  },

  // Rule 2: Cross-Service Independence
  {
    id: 'RULE-002',
    name: 'Cross-Service Independence Violation',
    code: 'PCAOB-3520',
    category: 'service',
    severity: 'high',
    description: 'Firm provides both audit and non-audit services to the same client creating independence concerns.',
    regulatoryReference: 'PCAOB Rule 3520, AS 3101',
    remediation: 'Establish proper safeguards or discontinue conflicting services.',
    isEnabled: true,
    check: (company, context) => {
      const engagements = context.engagements.get(company.id);
      if (!engagements || engagements.length < 2) return null;
      
      const hasAudit = engagements.some(e => e.serviceType === 'audit');
      const hasConsulting = engagements.some(e => 
        e.serviceType === 'consulting' || 
        e.serviceType === 'advisory' ||
        e.serviceType === 'valuation'
      );
      
      if (hasAudit && hasConsulting) {
        const consultingTypes = engagements
          .filter(e => e.serviceType !== 'audit')
          .map(e => e.serviceType);
        
        return {
          ruleId: 'RULE-002',
          ruleName: 'Cross-Service Independence Violation',
          ruleCode: 'PCAOB-3520',
          severity: 'high',
          description: `Firm provides audit services AND ${consultingTypes.join(', ')} services to "${company.name}"`,
          affectedEntities: [company.name],
          regulatoryReference: 'PCAOB Rule 3520, AS 3101',
          remediation: 'Establish proper safeguards or discontinue conflicting services'
        };
      }
      return null;
    }
  },

  // Rule 3: Industry Competitor Engagement
  {
    id: 'RULE-003',
    name: 'Industry Competitor Engagement',
    code: 'AICPA-1.200',
    category: 'industry',
    severity: 'medium',
    description: 'Firm provides services to direct competitors in the same industry, creating potential conflicts of interest.',
    regulatoryReference: 'AICPA Code of Professional Conduct, Section 1.200',
    remediation: 'Implement information barriers or decline engagement.',
    isEnabled: true,
    check: (company, context) => {
      const sameIndustryCompanies = context.industryMap.get(company.industry) || [];
      const companyEngagements = context.engagements.get(company.id);
      
      if (!companyEngagements || sameIndustryCompanies.length < 2) return null;
      
      // Find other companies in same industry with engagements
      const competitorEngagements = sameIndustryCompanies
        .filter(id => id !== company.id)
        .filter(id => {
          const engagements = context.engagements.get(id);
          return engagements && engagements.length > 0;
        });
      
      if (competitorEngagements.length >= context.competitorThreshold) {
        const competitorNames = competitorEngagements.map(id => 
          context.allCompanies.get(id)?.name || id
        );
        
        return {
          ruleId: 'RULE-003',
          ruleName: 'Industry Competitor Engagement',
          ruleCode: 'AICPA-1.200',
          severity: 'medium',
          description: `Firm serves ${competitorEngagements.length + 1} competitors in ${company.industry} industry`,
          affectedEntities: [company.name, ...competitorNames],
          regulatoryReference: 'AICPA Code of Professional Conduct, Section 1.200',
          remediation: 'Implement information barriers between engagement teams'
        };
      }
      return null;
    }
  },

  // Rule 4: Material Ownership Interest
  {
    id: 'RULE-004',
    name: 'Material Ownership Interest',
    code: 'SEC-2-01(c)(1)',
    category: 'ownership',
    severity: 'critical',
    description: 'Ownership stake exceeds regulatory threshold for independence.',
    regulatoryReference: 'SEC Regulation S-X, Rule 2-01(c)(1)',
    remediation: 'Divest ownership interest before accepting engagement.',
    isEnabled: true,
    check: (company, context) => {
      if (company.ownership && company.ownership >= context.ownershipThreshold) {
        return {
          ruleId: 'RULE-004',
          ruleName: 'Material Ownership Interest',
          ruleCode: 'SEC-2-01(c)(1)',
          severity: 'critical',
          description: `Ownership interest of ${company.ownership}% in "${company.name}" exceeds ${context.ownershipThreshold}% threshold`,
          affectedEntities: [company.name],
          regulatoryReference: 'SEC Regulation S-X, Rule 2-01(c)(1)',
          remediation: 'Divest ownership interest before accepting engagement'
        };
      }
      return null;
    }
  },

  // Rule 5: Related Entity Concentration
  {
    id: 'RULE-005',
    name: 'Related Entity Concentration Risk',
    code: 'ISQM-1',
    category: 'relationship',
    severity: 'medium',
    description: 'Multiple related entities appear in client engagement list, creating concentration risk.',
    regulatoryReference: 'ISQM 1, Quality Management Standards',
    remediation: 'Evaluate revenue concentration and implement safeguards.',
    isEnabled: true,
    check: (company, context) => {
      // Count related entities with engagements
      const relatedWithEngagements: string[] = [];
      
      // Check parent
      if (company.parentId) {
        const parentEngagements = context.engagements.get(company.parentId);
        if (parentEngagements && parentEngagements.length > 0) {
          relatedWithEngagements.push(company.parentCompany || company.parentId);
        }
      }
      
      // Check subsidiaries
      for (const subId of company.subsidiaryIds) {
        const subEngagements = context.engagements.get(subId);
        if (subEngagements && subEngagements.length > 0) {
          const sub = context.allCompanies.get(subId);
          relatedWithEngagements.push(sub?.name || subId);
        }
      }
      
      if (relatedWithEngagements.length >= 2) {
        return {
          ruleId: 'RULE-005',
          ruleName: 'Related Entity Concentration Risk',
          ruleCode: 'ISQM-1',
          severity: 'medium',
          description: `${relatedWithEngagements.length + 1} related entities are current clients`,
          affectedEntities: [company.name, ...relatedWithEngagements],
          regulatoryReference: 'ISQM 1, Quality Management Standards',
          remediation: 'Evaluate revenue concentration and implement safeguards'
        };
      }
      return null;
    }
  },

  // Rule 6: Industry Over-Concentration
  {
    id: 'RULE-006',
    name: 'Industry Over-Concentration',
    code: 'ISA-220',
    category: 'industry',
    severity: 'low',
    description: 'Firm has significant client concentration in a single industry sector.',
    regulatoryReference: 'ISA 220, Quality Control for Audits',
    remediation: 'Diversify client portfolio to reduce sector-specific risk.',
    isEnabled: true,
    check: (company, context) => {
      const sameIndustryCompanies = context.industryMap.get(company.industry) || [];
      const totalCompanies = context.allCompanies.size;
      
      if (totalCompanies === 0) return null;
      
      const concentration = sameIndustryCompanies.length / totalCompanies;
      
      if (concentration > 0.25 && sameIndustryCompanies.length >= 5) {
        return {
          ruleId: 'RULE-006',
          ruleName: 'Industry Over-Concentration',
          ruleCode: 'ISA-220',
          severity: 'low',
          description: `${(concentration * 100).toFixed(1)}% of clients are in ${company.industry} industry`,
          affectedEntities: [company.industry],
          regulatoryReference: 'ISA 220, Quality Control for Audits',
          remediation: 'Diversify client portfolio to reduce sector-specific risk'
        };
      }
      return null;
    }
  },

  // Rule 7: Multi-Tier Ownership Chain
  {
    id: 'RULE-007',
    name: 'Multi-Tier Ownership Chain',
    code: 'SEC-2-01(f)',
    category: 'ownership',
    severity: 'high',
    description: 'Complex ownership structure with multiple tiers may obscure independence issues.',
    regulatoryReference: 'SEC Regulation S-X, Rule 2-01(f)',
    remediation: 'Conduct thorough ownership structure analysis.',
    isEnabled: true,
    check: (company, context) => {
      // Check for deep ownership chains
      let depth = 0;
      let current = company;
      const chain: string[] = [company.name];
      
      while (current.parentId && depth < 10) {
        const parent = context.allCompanies.get(current.parentId);
        if (!parent) break;
        chain.push(parent.name);
        current = parent;
        depth++;
      }
      
      if (depth >= 3) {
        return {
          ruleId: 'RULE-007',
          ruleName: 'Multi-Tier Ownership Chain',
          ruleCode: 'SEC-2-01(f)',
          severity: 'high',
          description: `${depth + 1}-tier ownership structure detected: ${chain.join(' → ')}`,
          affectedEntities: chain,
          regulatoryReference: 'SEC Regulation S-X, Rule 2-01(f)',
          remediation: 'Conduct thorough ownership structure analysis'
        };
      }
      return null;
    }
  },

  // Rule 8: Audit Client Securities
  {
    id: 'RULE-008',
    name: 'Audit Client with Public Securities',
    code: 'PCAOB-3501',
    category: 'financial',
    severity: 'high',
    description: 'Audit client has publicly traded securities requiring enhanced independence scrutiny.',
    regulatoryReference: 'PCAOB Rule 3501, Independence Requirements',
    remediation: 'Apply SEC issuer independence standards.',
    isEnabled: true,
    check: (company, context) => {
      const engagements = context.engagements.get(company.id);
      const hasAudit = engagements?.some(e => e.serviceType === 'audit');
      
      if (company.isPublic && hasAudit) {
        return {
          ruleId: 'RULE-008',
          ruleName: 'Audit Client with Public Securities',
          ruleCode: 'PCAOB-3501',
          severity: 'high',
          description: `"${company.name}" is publicly traded (${company.stockSymbol}) and an audit client`,
          affectedEntities: [company.name],
          regulatoryReference: 'PCAOB Rule 3501, Independence Requirements',
          remediation: 'Apply SEC issuer independence standards'
        };
      }
      return null;
    }
  },

  // Rule 9: Geographic Concentration
  {
    id: 'RULE-009',
    name: 'Geographic Concentration Risk',
    code: 'ISQM-1-30',
    category: 'relationship',
    severity: 'low',
    description: 'Significant client concentration in a single geographic region.',
    regulatoryReference: 'ISQM 1, Paragraph 30',
    remediation: 'Assess regional economic risk exposure.',
    isEnabled: true,
    check: (company, context) => {
      if (!company.country) return null;
      
      let sameCountryCount = 0;
      context.allCompanies.forEach(c => {
        if (c.country === company.country) sameCountryCount++;
      });
      
      const totalCompanies = context.allCompanies.size;
      const concentration = sameCountryCount / totalCompanies;
      
      if (concentration > 0.4 && sameCountryCount >= 10) {
        return {
          ruleId: 'RULE-009',
          ruleName: 'Geographic Concentration Risk',
          ruleCode: 'ISQM-1-30',
          severity: 'low',
          description: `${(concentration * 100).toFixed(1)}% of clients are in ${company.country}`,
          affectedEntities: [company.country],
          regulatoryReference: 'ISQM 1, Paragraph 30',
          remediation: 'Assess regional economic risk exposure'
        };
      }
      return null;
    }
  },

  // Rule 10: High-Value Engagement Dependency
  {
    id: 'RULE-010',
    name: 'High-Value Engagement Dependency',
    code: 'IESBA-410',
    category: 'financial',
    severity: 'medium',
    description: 'Single client engagement represents significant fee dependency.',
    regulatoryReference: 'IESBA Code Section 410',
    remediation: 'Implement fee cap policies and consider engagement rotation.',
    isEnabled: true,
    check: (company, context) => {
      const engagements = context.engagements.get(company.id);
      if (!engagements) return null;
      
      const totalValue = engagements.reduce((sum, e) => sum + (e.engagementValue || 0), 0);
      
      if (totalValue > 1000000) { // Over $1M engagement
        return {
          ruleId: 'RULE-010',
          ruleName: 'High-Value Engagement Dependency',
          ruleCode: 'IESBA-410',
          severity: 'medium',
          description: `Total engagement value for "${company.name}" exceeds $1M threshold`,
          affectedEntities: [company.name],
          regulatoryReference: 'IESBA Code Section 410',
          remediation: 'Implement fee cap policies and consider engagement rotation'
        };
      }
      return null;
    }
  }
];

// ============================================
// ANALYSIS ENGINE CLASS
// ============================================

export class AnalysisEngine {
  private rules: IndependenceRule[];
  private context: AnalysisContext | null = null;
  private batchId: string;

  constructor(rules?: IndependenceRule[]) {
    this.rules = rules || INDEPENDENCE_RULES.filter(r => r.isEnabled);
    this.batchId = uuidv4();
  }

  // Build analysis context from database
  async buildContext(ownershipThreshold = 5, competitorThreshold = 2): Promise<AnalysisContext> {
    const companies = await dbService.getAllCompaniesAsMap();
    const engagements = await dbService.getAllEngagementsGrouped();
    
    // Build parent-child map
    const parentChildMap = new Map<string, string[]>();
    companies.forEach((company, id) => {
      if (company.parentId) {
        const siblings = parentChildMap.get(company.parentId) || [];
        siblings.push(id);
        parentChildMap.set(company.parentId, siblings);
      }
    });

    // Build industry map
    const industryMap = new Map<string, string[]>();
    companies.forEach((company, id) => {
      const industryCompanies = industryMap.get(company.industry) || [];
      industryCompanies.push(id);
      industryMap.set(company.industry, industryCompanies);
    });

    this.context = {
      allCompanies: companies,
      engagements,
      parentChildMap,
      industryMap,
      ownershipThreshold,
      competitorThreshold
    };

    return this.context;
  }

  // Analyze a single company
  analyzeCompany(company: CompanyEntity): AnalysisResult {
    if (!this.context) {
      throw new Error('Analysis context not built. Call buildContext() first.');
    }

    const startTime = performance.now();
    const violations: RuleViolation[] = [];

    // Run each enabled rule
    for (const rule of this.rules) {
      try {
        const violation = rule.check(company, this.context);
        if (violation) {
          violations.push(violation);
        }
      } catch (error) {
        console.error(`Error running rule ${rule.id}:`, error);
      }
    }

    // Determine risk level based on violations
    const riskLevel = this.calculateRiskLevel(violations);

    // Get related entities
    const relatedEntities = this.getRelatedEntities(company);

    const processingTime = performance.now() - startTime;

    return {
      id: uuidv4(),
      companyId: company.id,
      companyName: company.name,
      parentEntity: company.parentCompany || null,
      subsidiaries: company.subsidiaries,
      industry: company.industry,
      riskLevel,
      violations,
      relatedEntities,
      analyzedAt: Date.now(),
      processingTimeMs: processingTime,
      batchId: this.batchId
    };
  }

  // Calculate risk level based on violations
  private calculateRiskLevel(violations: RuleViolation[]): RiskLevel {
    if (violations.length === 0) return 'none';
    
    const hasCritical = violations.some(v => v.severity === 'critical');
    const hasHigh = violations.some(v => v.severity === 'high');
    const hasMedium = violations.some(v => v.severity === 'medium');
    
    if (hasCritical || violations.length >= 4) return 'critical';
    if (hasHigh || violations.length >= 3) return 'high';
    if (hasMedium || violations.length >= 2) return 'medium';
    return 'low';
  }

  // Get related entities for a company
  private getRelatedEntities(company: CompanyEntity): string[] {
    if (!this.context) return [];
    
    const related: string[] = [];
    
    // Add parent
    if (company.parentCompany) {
      related.push(company.parentCompany);
    }
    
    // Add subsidiaries
    related.push(...company.subsidiaries);
    
    // Add siblings (other subsidiaries of same parent)
    if (company.parentId) {
      const siblings = this.context.parentChildMap.get(company.parentId) || [];
      siblings.forEach(siblingId => {
        if (siblingId !== company.id) {
          const sibling = this.context!.allCompanies.get(siblingId);
          if (sibling) {
            related.push(sibling.name);
          }
        }
      });
    }
    
    return [...new Set(related)]; // Remove duplicates
  }

  // Analyze all companies in batches
  async analyzeAll(
    onProgress?: (progress: number, current: string) => void
  ): Promise<AnalysisResult[]> {
    if (!this.context) {
      await this.buildContext();
    }

    const companies = Array.from(this.context!.allCompanies.values());
    const results: AnalysisResult[] = [];
    const BATCH_SIZE = 100;

    for (let i = 0; i < companies.length; i += BATCH_SIZE) {
      const batch = companies.slice(i, i + BATCH_SIZE);
      
      for (const company of batch) {
        const result = this.analyzeCompany(company);
        results.push(result);
      }

      // Save batch to database
      await dbService.addAnalysisResults(results.slice(-batch.length));

      // Report progress
      if (onProgress) {
        const progress = Math.round(((i + batch.length) / companies.length) * 100);
        onProgress(progress, companies[Math.min(i + batch.length - 1, companies.length - 1)]?.name || '');
      }

      // Allow UI to update
      await new Promise(resolve => setTimeout(resolve, 0));
    }

    return results;
  }

  // Get analysis summary
  async getSummary(): Promise<{
    totalAnalyzed: number;
    riskDistribution: Record<RiskLevel, number>;
    violationsByRule: Record<string, number>;
    violationsBySeverity: Record<string, number>;
    topViolations: { rule: string; count: number }[];
  }> {
    const distribution = await dbService.getRiskDistribution();
    const results = await dbService.getResultsPaginated(0, 10000);
    
    const violationsByRule: Record<string, number> = {};
    const violationsBySeverity: Record<string, number> = {
      low: 0,
      medium: 0,
      high: 0,
      critical: 0
    };

    for (const result of results) {
      for (const violation of result.violations) {
        violationsByRule[violation.ruleName] = (violationsByRule[violation.ruleName] || 0) + 1;
        violationsBySeverity[violation.severity]++;
      }
    }

    const topViolations = Object.entries(violationsByRule)
      .map(([rule, count]) => ({ rule, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    return {
      totalAnalyzed: results.length,
      riskDistribution: distribution as Record<RiskLevel, number>,
      violationsByRule,
      violationsBySeverity,
      topViolations
    };
  }

  // Get available rules
  getRules(): IndependenceRule[] {
    return this.rules;
  }

  // Enable/disable a rule
  setRuleEnabled(ruleId: string, enabled: boolean): void {
    const rule = this.rules.find(r => r.id === ruleId);
    if (rule) {
      rule.isEnabled = enabled;
    }
  }
}

// Export singleton instance
export const analysisEngine = new AnalysisEngine();
