// ============================================
// SAMPLE DATA FOR DEMO
// Enterprise Corporate Database Simulation
// ============================================

import { CompanyEntity, ClientEngagement } from '../types';

const batchId = 'sample-demo-batch';

// Sample Fortune 500 Companies with relationships
export const SAMPLE_COMPANIES: CompanyEntity[] = [
  // Technology Sector
  {
    id: 'company-001',
    name: 'Alphabet Inc.',
    normalizedName: 'alphabetinc',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Google LLC', 'YouTube', 'Waymo', 'DeepMind'],
    subsidiaryIds: ['company-002', 'company-003', 'company-004', 'company-005'],
    industry: 'Technology',
    sector: 'Internet Services',
    ownership: undefined,
    revenue: 282836000000,
    employees: 190234,
    country: 'United States',
    stockSymbol: 'GOOGL',
    isPublic: true,
    competitors: ['Microsoft Corporation', 'Meta Platforms', 'Amazon.com Inc.'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-002',
    name: 'Google LLC',
    normalizedName: 'googlellc',
    parentCompany: 'Alphabet Inc.',
    parentId: 'company-001',
    subsidiaries: ['Google Cloud', 'Google Ads'],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Internet Services',
    ownership: 100,
    revenue: 257637000000,
    employees: 156500,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Microsoft Corporation', 'Meta Platforms'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-003',
    name: 'YouTube',
    normalizedName: 'youtube',
    parentCompany: 'Alphabet Inc.',
    parentId: 'company-001',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Digital Media',
    ownership: 100,
    revenue: 29243000000,
    employees: 10000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['TikTok', 'Netflix', 'Twitch'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-004',
    name: 'Microsoft Corporation',
    normalizedName: 'microsoftcorporation',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['LinkedIn', 'GitHub', 'Azure'],
    subsidiaryIds: ['company-006', 'company-007'],
    industry: 'Technology',
    sector: 'Software',
    ownership: undefined,
    revenue: 211915000000,
    employees: 221000,
    country: 'United States',
    stockSymbol: 'MSFT',
    isPublic: true,
    competitors: ['Alphabet Inc.', 'Amazon.com Inc.', 'Apple Inc.'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-005',
    name: 'Meta Platforms',
    normalizedName: 'metaplatforms',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Facebook', 'Instagram', 'WhatsApp'],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Social Media',
    ownership: undefined,
    revenue: 116609000000,
    employees: 77114,
    country: 'United States',
    stockSymbol: 'META',
    isPublic: true,
    competitors: ['Alphabet Inc.', 'TikTok', 'Twitter'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-006',
    name: 'LinkedIn',
    normalizedName: 'linkedin',
    parentCompany: 'Microsoft Corporation',
    parentId: 'company-004',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Professional Networking',
    ownership: 100,
    revenue: 15000000000,
    employees: 21000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Indeed', 'Glassdoor'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-007',
    name: 'GitHub',
    normalizedName: 'github',
    parentCompany: 'Microsoft Corporation',
    parentId: 'company-004',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Developer Tools',
    ownership: 100,
    revenue: 1000000000,
    employees: 3000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['GitLab', 'Bitbucket'],
    createdAt: Date.now(),
    batchId
  },
  
  // Financial Services
  {
    id: 'company-008',
    name: 'JPMorgan Chase & Co.',
    normalizedName: 'jpmorganchase',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Chase Bank', 'J.P. Morgan Securities'],
    subsidiaryIds: ['company-009'],
    industry: 'Financial Services',
    sector: 'Banking',
    ownership: undefined,
    revenue: 154792000000,
    employees: 293723,
    country: 'United States',
    stockSymbol: 'JPM',
    isPublic: true,
    competitors: ['Bank of America', 'Goldman Sachs', 'Citigroup'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-009',
    name: 'Chase Bank',
    normalizedName: 'chasebank',
    parentCompany: 'JPMorgan Chase & Co.',
    parentId: 'company-008',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Financial Services',
    sector: 'Consumer Banking',
    ownership: 100,
    revenue: 50000000000,
    employees: 120000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Wells Fargo', 'Bank of America'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-010',
    name: 'Goldman Sachs',
    normalizedName: 'goldmansachs',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Marcus by Goldman Sachs'],
    subsidiaryIds: [],
    industry: 'Financial Services',
    sector: 'Investment Banking',
    ownership: undefined,
    revenue: 47365000000,
    employees: 48500,
    country: 'United States',
    stockSymbol: 'GS',
    isPublic: true,
    competitors: ['JPMorgan Chase & Co.', 'Morgan Stanley', 'Citigroup'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-011',
    name: 'Berkshire Hathaway',
    normalizedName: 'berkshirehathaway',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['GEICO', 'Duracell', 'Dairy Queen', 'BNSF Railway'],
    subsidiaryIds: ['company-012', 'company-013'],
    industry: 'Financial Services',
    sector: 'Diversified Holdings',
    ownership: undefined,
    revenue: 302089000000,
    employees: 383000,
    country: 'United States',
    stockSymbol: 'BRK.A',
    isPublic: true,
    competitors: [],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-012',
    name: 'GEICO',
    normalizedName: 'geico',
    parentCompany: 'Berkshire Hathaway',
    parentId: 'company-011',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Insurance',
    sector: 'Property & Casualty',
    ownership: 100,
    revenue: 42000000000,
    employees: 40000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['State Farm', 'Progressive', 'Allstate'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-013',
    name: 'BNSF Railway',
    normalizedName: 'bnsfrailway',
    parentCompany: 'Berkshire Hathaway',
    parentId: 'company-011',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Transportation',
    sector: 'Railroads',
    ownership: 100,
    revenue: 23000000000,
    employees: 35000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Union Pacific', 'CSX'],
    createdAt: Date.now(),
    batchId
  },
  
  // E-Commerce & Retail
  {
    id: 'company-014',
    name: 'Amazon.com Inc.',
    normalizedName: 'amazoncom',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Amazon Web Services', 'Whole Foods Market', 'MGM Holdings', 'Twitch'],
    subsidiaryIds: ['company-015', 'company-016'],
    industry: 'Technology',
    sector: 'E-Commerce',
    ownership: undefined,
    revenue: 513983000000,
    employees: 1541000,
    country: 'United States',
    stockSymbol: 'AMZN',
    isPublic: true,
    competitors: ['Walmart', 'Microsoft Corporation', 'Alphabet Inc.'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-015',
    name: 'Amazon Web Services',
    normalizedName: 'amazonwebservices',
    parentCompany: 'Amazon.com Inc.',
    parentId: 'company-014',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Technology',
    sector: 'Cloud Computing',
    ownership: 100,
    revenue: 80000000000,
    employees: 100000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Microsoft Azure', 'Google Cloud'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-016',
    name: 'Whole Foods Market',
    normalizedName: 'wholefoodsmarket',
    parentCompany: 'Amazon.com Inc.',
    parentId: 'company-014',
    subsidiaries: [],
    subsidiaryIds: [],
    industry: 'Retail',
    sector: 'Grocery',
    ownership: 100,
    revenue: 17000000000,
    employees: 87000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Trader Joe\'s', 'Kroger'],
    createdAt: Date.now(),
    batchId
  },
  
  // Healthcare
  {
    id: 'company-017',
    name: 'Johnson & Johnson',
    normalizedName: 'johnsonjohnson',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Janssen Pharmaceuticals', 'DePuy Synthes'],
    subsidiaryIds: [],
    industry: 'Healthcare',
    sector: 'Pharmaceuticals',
    ownership: undefined,
    revenue: 94943000000,
    employees: 152700,
    country: 'United States',
    stockSymbol: 'JNJ',
    isPublic: true,
    competitors: ['Pfizer', 'Merck', 'AbbVie'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-018',
    name: 'Pfizer Inc.',
    normalizedName: 'pfizerinc',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Pfizer CentreOne', 'Greenstone'],
    subsidiaryIds: [],
    industry: 'Healthcare',
    sector: 'Pharmaceuticals',
    ownership: undefined,
    revenue: 100330000000,
    employees: 83000,
    country: 'United States',
    stockSymbol: 'PFE',
    isPublic: true,
    competitors: ['Johnson & Johnson', 'Merck', 'Moderna'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-019',
    name: 'UnitedHealth Group',
    normalizedName: 'unitedhealthgroup',
    parentCompany: undefined,
    parentId: undefined,
    subsidiaries: ['Optum', 'UnitedHealthcare'],
    subsidiaryIds: ['company-020'],
    industry: 'Healthcare',
    sector: 'Health Insurance',
    ownership: undefined,
    revenue: 324162000000,
    employees: 400000,
    country: 'United States',
    stockSymbol: 'UNH',
    isPublic: true,
    competitors: ['CVS Health', 'Anthem', 'Cigna'],
    createdAt: Date.now(),
    batchId
  },
  {
    id: 'company-020',
    name: 'Optum',
    normalizedName: 'optum',
    parentCompany: 'UnitedHealth Group',
    parentId: 'company-019',
    subsidiaries: ['OptumRx', 'OptumHealth', 'OptumInsight'],
    subsidiaryIds: [],
    industry: 'Healthcare',
    sector: 'Health Services',
    ownership: 100,
    revenue: 200000000000,
    employees: 210000,
    country: 'United States',
    stockSymbol: undefined,
    isPublic: false,
    competitors: ['Express Scripts', 'CVS Caremark'],
    createdAt: Date.now(),
    batchId
  }
];

// Sample Client Engagements
export const SAMPLE_ENGAGEMENTS: ClientEngagement[] = [
  // Alphabet Group - Creates Parent-Subsidiary conflict
  {
    id: 'eng-001',
    companyId: 'company-001',
    companyName: 'Alphabet Inc.',
    serviceType: 'audit',
    engagementDate: '2024-01-15',
    engagementValue: 15000000,
    leadPartner: 'John Smith',
    status: 'active',
    batchId
  },
  {
    id: 'eng-002',
    companyId: 'company-002',
    companyName: 'Google LLC',
    serviceType: 'consulting',
    engagementDate: '2024-02-01',
    engagementValue: 5000000,
    leadPartner: 'Sarah Johnson',
    status: 'active',
    batchId
  },
  {
    id: 'eng-003',
    companyId: 'company-003',
    companyName: 'YouTube',
    serviceType: 'tax',
    engagementDate: '2024-01-20',
    engagementValue: 2000000,
    leadPartner: 'Michael Chen',
    status: 'active',
    batchId
  },
  
  // Microsoft Group - Cross-service violation
  {
    id: 'eng-004',
    companyId: 'company-004',
    companyName: 'Microsoft Corporation',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 20000000,
    leadPartner: 'Emily Davis',
    status: 'active',
    batchId
  },
  {
    id: 'eng-005',
    companyId: 'company-004',
    companyName: 'Microsoft Corporation',
    serviceType: 'advisory',
    engagementDate: '2024-03-01',
    engagementValue: 8000000,
    leadPartner: 'Robert Wilson',
    status: 'active',
    batchId
  },
  {
    id: 'eng-006',
    companyId: 'company-006',
    companyName: 'LinkedIn',
    serviceType: 'consulting',
    engagementDate: '2024-02-15',
    engagementValue: 3000000,
    leadPartner: 'Jennifer Lee',
    status: 'active',
    batchId
  },
  
  // Financial Services - Industry concentration
  {
    id: 'eng-007',
    companyId: 'company-008',
    companyName: 'JPMorgan Chase & Co.',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 25000000,
    leadPartner: 'David Brown',
    status: 'active',
    batchId
  },
  {
    id: 'eng-008',
    companyId: 'company-009',
    companyName: 'Chase Bank',
    serviceType: 'tax',
    engagementDate: '2024-02-01',
    engagementValue: 5000000,
    leadPartner: 'Lisa Anderson',
    status: 'active',
    batchId
  },
  {
    id: 'eng-009',
    companyId: 'company-010',
    companyName: 'Goldman Sachs',
    serviceType: 'audit',
    engagementDate: '2024-01-15',
    engagementValue: 18000000,
    leadPartner: 'James Taylor',
    status: 'active',
    batchId
  },
  {
    id: 'eng-010',
    companyId: 'company-011',
    companyName: 'Berkshire Hathaway',
    serviceType: 'advisory',
    engagementDate: '2024-03-01',
    engagementValue: 10000000,
    leadPartner: 'Michelle Martinez',
    status: 'active',
    batchId
  },
  
  // Amazon Group - Multiple services
  {
    id: 'eng-011',
    companyId: 'company-014',
    companyName: 'Amazon.com Inc.',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 30000000,
    leadPartner: 'Christopher White',
    status: 'active',
    batchId
  },
  {
    id: 'eng-012',
    companyId: 'company-014',
    companyName: 'Amazon.com Inc.',
    serviceType: 'valuation',
    engagementDate: '2024-02-01',
    engagementValue: 5000000,
    leadPartner: 'Amanda Garcia',
    status: 'active',
    batchId
  },
  {
    id: 'eng-013',
    companyId: 'company-015',
    companyName: 'Amazon Web Services',
    serviceType: 'consulting',
    engagementDate: '2024-02-15',
    engagementValue: 8000000,
    leadPartner: 'Daniel Thompson',
    status: 'active',
    batchId
  },
  
  // Healthcare - Industry concentration
  {
    id: 'eng-014',
    companyId: 'company-017',
    companyName: 'Johnson & Johnson',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 12000000,
    leadPartner: 'Patricia Robinson',
    status: 'active',
    batchId
  },
  {
    id: 'eng-015',
    companyId: 'company-018',
    companyName: 'Pfizer Inc.',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 14000000,
    leadPartner: 'Kevin Clark',
    status: 'active',
    batchId
  },
  {
    id: 'eng-016',
    companyId: 'company-019',
    companyName: 'UnitedHealth Group',
    serviceType: 'audit',
    engagementDate: '2024-01-01',
    engagementValue: 16000000,
    leadPartner: 'Nancy Lewis',
    status: 'active',
    batchId
  },
  {
    id: 'eng-017',
    companyId: 'company-020',
    companyName: 'Optum',
    serviceType: 'tax',
    engagementDate: '2024-02-01',
    engagementValue: 4000000,
    leadPartner: 'Steven Walker',
    status: 'active',
    batchId
  }
];

// Generate CSV template content
export function generateSampleCSV(): string {
  const headers = [
    'Company Name',
    'Parent Company',
    'Industry',
    'Subsidiaries',
    'Ownership %',
    'Revenue',
    'Country',
    'Stock Symbol',
    'Service Type',
    'Engagement Date'
  ];

  const rows = SAMPLE_COMPANIES.map(company => {
    const engagement = SAMPLE_ENGAGEMENTS.find(e => e.companyId === company.id);
    return [
      company.name,
      company.parentCompany || '',
      company.industry,
      company.subsidiaries.join('; '),
      company.ownership?.toString() || '',
      company.revenue?.toString() || '',
      company.country || '',
      company.stockSymbol || '',
      engagement?.serviceType || '',
      engagement?.engagementDate || ''
    ].map(v => `"${v}"`).join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

// Load sample data into database
export async function loadSampleData(): Promise<void> {
  const { dbService } = await import('../db/database');
  await dbService.clearAll();
  await dbService.addCompanies(SAMPLE_COMPANIES);
  await dbService.addEngagements(SAMPLE_ENGAGEMENTS);
}
