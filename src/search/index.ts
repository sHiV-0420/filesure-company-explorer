import Fuse, { type IFuseOptions } from 'fuse.js'
import type { Company, CompanyState, CompanyStatus } from '../types/company'

export type CompanyMatchType =
  | 'exact-company-number'
  | 'partial-company-number'
  | 'exact-current-name'
  | 'exact-former-name'
  | 'prefix'
  | 'token'
  | 'substring'
  | 'fuzzy'

export type CompanyMatchedField = 'companyNumber' | 'name' | 'oldName'

export interface CompanySearchFilters {
  state?: CompanyState | null
  status?: CompanyStatus | null
}

export interface CompanySearchResult {
  company: Company
  matchType: CompanyMatchType | 'browse'
  matchedField: CompanyMatchedField | null
  relevanceScore: number
  explanation: string
  highlight: { field: CompanyMatchedField | null; terms: string[] }
}

export interface CompanySearchResponse {
  query: string
  normalizedQuery: string
  results: CompanySearchResult[]
  isBrowse: boolean
  queryTruncated: boolean
  filters: CompanySearchFilters
}

export interface CompanyFilterOptions {
  states: CompanyState[]
  statuses: CompanyStatus[]
}

interface SearchDocument {
  company: Company
  currentName: string
  formerName: string
}

const MAX_QUERY_LENGTH = 256
const FUZZY_MIN_LENGTH = 4
const MATCH_PRIORITY: Record<CompanySearchResult['matchType'], number> = {
  'exact-company-number': 0,
  'partial-company-number': 1,
  'exact-current-name': 2,
  'exact-former-name': 3,
  prefix: 4,
  token: 5,
  substring: 6,
  fuzzy: 7,
  browse: 8,
}

const FUSE_OPTIONS: IFuseOptions<SearchDocument> = {
  keys: [
    { name: 'currentName', weight: 0.75 },
    { name: 'formerName', weight: 0.25 },
  ],
  includeScore: true,
  includeMatches: true,
  threshold: 0.5,
  ignoreLocation: true,
  minMatchCharLength: FUZZY_MIN_LENGTH,
  shouldSort: true,
}

/** Normalize names and queries while preserving canonical legal-form equivalence. */
export function normalizeCompanyName(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/\bpvt\b/g, 'private')
    .replace(/\bltd\b/g, 'limited')
    .replace(/\s+/g, ' ')
}

function normalizeCompanyNumber(value: string): string {
  return value.normalize('NFKD').replace(/[^a-z0-9]/gi, '').toUpperCase()
}

function getNameMatch(
  query: string,
  currentName: string,
  formerName: string,
): Omit<CompanySearchResult, 'company'> | undefined {
  if (query === currentName) return namedResult('exact-current-name', 'name', 950, 'Exact current company name match.')
  if (formerName && query === formerName) return namedResult('exact-former-name', 'oldName', 925, 'Exact former company name match.')

  const queryTokens = query.split(' ').filter(Boolean)
  for (const [field, value] of [['name', currentName], ['oldName', formerName]] as const) {
    if (!value) continue
    const firstToken = value.split(' ')[0]
    if (value.startsWith(query) || (queryTokens.length === 1 && firstToken.startsWith(query))) {
      return namedResult('prefix', field, 800, `Prefix match in ${field === 'name' ? 'current' : 'former'} company name.`)
    }
  }

  for (const [field, value] of [['name', currentName], ['oldName', formerName]] as const) {
    if (!value) continue
    const tokens = new Set(value.split(' '))
    if (queryTokens.length > 1 && queryTokens.every((token) => tokens.has(token))) {
      return namedResult('token', field, 780, `All query words match the ${field === 'name' ? 'current' : 'former'} company name.`)
    }
  }

  for (const [field, value] of [['name', currentName], ['oldName', formerName]] as const) {
    if (value && value.includes(query)) {
      return namedResult('substring', field, 700, `Substring match in ${field === 'name' ? 'current' : 'former'} company name.`)
    }
  }
  return undefined
}

function namedResult(
  matchType: Exclude<CompanySearchResult['matchType'], 'browse'>,
  field: CompanyMatchedField,
  relevanceScore: number,
  explanation: string,
): Omit<CompanySearchResult, 'company'> {
  return {
    matchType,
    matchedField: field,
    relevanceScore,
    explanation,
    highlight: { field, terms: [] },
  }
}

function compareResults(a: CompanySearchResult, b: CompanySearchResult): number {
  return MATCH_PRIORITY[a.matchType] - MATCH_PRIORITY[b.matchType]
    || b.relevanceScore - a.relevanceScore
    || a.company.companyNumber.localeCompare(b.company.companyNumber, 'en')
}

export function resetCompanyFilters(): CompanySearchFilters {
  return { state: null, status: null }
}

export function getCompanyFilterOptions(companies: readonly Company[]): CompanyFilterOptions {
  return {
    states: [...new Set(companies.map((company) => company.state))].sort((a, b) => a.localeCompare(b, 'en')),
    statuses: [...new Set(companies.map((company) => company.status))].sort((a, b) => a.localeCompare(b, 'en')),
  }
}

/** Client-side deterministic search. Construct once per dataset and reuse for each query. */
export class CompanySearchEngine {
  private readonly documents: SearchDocument[]
  private readonly byCompanyNumber: Map<string, SearchDocument>
  private readonly fuse: Fuse<SearchDocument>

  constructor(companies: readonly Company[]) {
    this.documents = companies.map((company) => ({
      company,
      currentName: normalizeCompanyName(company.name),
      formerName: company.oldName ? normalizeCompanyName(company.oldName) : '',
    }))
    this.byCompanyNumber = new Map(this.documents.map((document) => [normalizeCompanyNumber(document.company.companyNumber), document]))
    this.fuse = new Fuse(this.documents, FUSE_OPTIONS)
  }

  search(rawQuery: string, filters: CompanySearchFilters = {}): CompanySearchResponse {
    const originalQuery = rawQuery ?? ''
    const queryTruncated = originalQuery.length > MAX_QUERY_LENGTH
    const query = originalQuery.slice(0, MAX_QUERY_LENGTH).trim()
    const normalizedQuery = normalizeCompanyName(query)
    const filteredDocuments = this.documents.filter(({ company }) =>
      (!filters.state || company.state === filters.state)
      && (!filters.status || company.status === filters.status),
    )
    const filteredCompanyNumbers = new Set(filteredDocuments.map(({ company }) => company.companyNumber))

    if (!normalizedQuery && !query) {
      const results = filteredDocuments
        .map(({ company }) => ({
          company,
          matchType: 'browse' as const,
          matchedField: null,
          relevanceScore: 0,
          explanation: 'Available company record.',
          highlight: { field: null, terms: [] },
        }))
        .sort((a, b) => a.company.companyNumber.localeCompare(b.company.companyNumber, 'en'))
      return { query: originalQuery, normalizedQuery: '', results, isBrowse: true, queryTruncated, filters }
    }

    // A non-empty query containing only punctuation/symbols has no searchable
    // tokens. Keep it distinct from the intentional empty-query browse state.
    if (!normalizedQuery) {
      return { query: originalQuery, normalizedQuery: '', results: [], isBrowse: false, queryTruncated, filters }
    }

    const results: CompanySearchResult[] = []
    const matchedNumbers = new Set<string>()
    const normalizedNumberQuery = normalizeCompanyNumber(query)
    const looksLikeNumberQuery = normalizedNumberQuery.length >= 3 && /\d/.test(normalizedNumberQuery) && !/\s/.test(query)
    if (looksLikeNumberQuery) {
      const exact = this.byCompanyNumber.get(normalizedNumberQuery)
      if (exact && filteredCompanyNumbers.has(exact.company.companyNumber)) {
        results.push({
          company: exact.company,
          matchType: 'exact-company-number',
          matchedField: 'companyNumber',
          relevanceScore: 1000,
          explanation: 'Exact company number match.',
          highlight: { field: 'companyNumber', terms: [query] },
        })
        matchedNumbers.add(exact.company.companyNumber)
      }
      for (const document of filteredDocuments) {
        const companyNumber = normalizeCompanyNumber(document.company.companyNumber)
        if (filteredCompanyNumbers.has(document.company.companyNumber)
          && companyNumber.includes(normalizedNumberQuery)
          && !matchedNumbers.has(document.company.companyNumber)) {
          results.push({
            company: document.company,
            matchType: 'partial-company-number',
            matchedField: 'companyNumber',
            relevanceScore: 900,
            explanation: 'Partial company number match.',
            highlight: { field: 'companyNumber', terms: [query] },
          })
          matchedNumbers.add(document.company.companyNumber)
        }
      }
    }

    for (const document of filteredDocuments) {
      if (matchedNumbers.has(document.company.companyNumber)) continue
      const match = getNameMatch(normalizedQuery, document.currentName, document.formerName)
      if (match) {
        results.push({
          company: document.company,
          ...match,
          highlight: { field: match.matchedField, terms: normalizedQuery.split(' ') },
        })
        matchedNumbers.add(document.company.companyNumber)
      }
    }

    const shouldRunFuzzy = normalizedQuery.length >= FUZZY_MIN_LENGTH
      && normalizedQuery.length <= MAX_QUERY_LENGTH
      && !/\d/.test(normalizedQuery)
      && !queryTruncated
    if (shouldRunFuzzy && results.length === 0) {
      for (const fuzzy of this.fuse.search(normalizedQuery)) {
        const company = fuzzy.item.company
        if (matchedNumbers.has(company.companyNumber) || !filteredCompanyNumbers.has(company.companyNumber)) continue
        const distance = fuzzy.score ?? 1
        if (distance > FUSE_OPTIONS.threshold!) continue
        // Fuse may return a weak incidental hit for both fields (for example,
        // "private limited"). Attribute the result to the field whose matched
        // spans cover the largest share of its indexed value; ties prefer the
        // current name, which also has the higher configured Fuse weight.
        const fieldCoverage = new Map<string, number>()
        for (const match of fuzzy.matches ?? []) {
          const matchedCharacters = match.indices.reduce((total, [start, end]) => total + end - start + 1, 0)
          const coverage = matchedCharacters / Math.max(1, match.value?.length ?? 0)
          fieldCoverage.set(match.key ?? '', Math.max(fieldCoverage.get(match.key ?? '') ?? 0, coverage))
        }
        const field: CompanyMatchedField = (fieldCoverage.get('formerName') ?? 0) > (fieldCoverage.get('currentName') ?? 0)
          ? 'oldName'
          : 'name'
        results.push({
          company,
          matchType: 'fuzzy',
          matchedField: field,
          relevanceScore: Math.max(1, 399 - Math.round(distance * 100)),
          explanation: `Typo-tolerant match in ${field === 'name' ? 'current' : 'former'} company name.`,
          highlight: { field, terms: normalizedQuery.split(' ') },
        })
        matchedNumbers.add(company.companyNumber)
      }
    }

    return {
      query: originalQuery,
      normalizedQuery,
      results: results.sort(compareResults),
      isBrowse: false,
      queryTruncated,
      filters,
    }
  }
}

export function searchCompanies(
  engine: CompanySearchEngine,
  query: string,
  filters: CompanySearchFilters = {},
): CompanySearchResponse {
  return engine.search(query, filters)
}
