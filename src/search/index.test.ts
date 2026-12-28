import { beforeAll, describe, expect, it } from 'vitest'
import companiesCsv from '../../companies.csv?raw'
import { parseCompaniesCsv } from '../data/loadCompanies'
import type { Company } from '../types/company'
import {
  CompanySearchEngine,
  getCompanyFilterOptions,
  normalizeCompanyName,
  resetCompanyFilters,
} from './index'

const companies = parseCompaniesCsv(companiesCsv)
let engine: CompanySearchEngine
const EXPECTED_MANTHAN_IDS = [
  'U16488TG1997PTC100685',
  'U41667KA1994PTC104110',
  'U36240MH2012PTC125756',
  'U10578RJ2006PTC147813',
  'U98736TG2000PTC157129',
].sort()

beforeAll(() => {
  engine = new CompanySearchEngine(companies)
})

function ids(query: string, filters = {}) {
  return engine.search(query, filters).results.map(({ company }) => company.companyNumber)
}

function company(companyNumber: string): Company {
  const found = companies.find((item) => item.companyNumber === companyNumber)
  if (!found) throw new Error(`Missing fixture company ${companyNumber}`)
  return found
}

describe('CompanySearchEngine against companies.csv', () => {
  it('indexes the complete 600-record dataset', () => {
    expect(engine.search('').results).toHaveLength(600)
  })

  it('ranks all five exact Manthan Logistics Private Limited records first', () => {
    const results = engine.search('Manthan Logistics Private Limited').results
    expect(results.slice(0, 5).map((result) => result.company.companyNumber).sort()).toEqual(EXPECTED_MANTHAN_IDS)
    expect(results.slice(0, 5).every((result) => result.matchType === 'exact-current-name')).toBe(true)
  })

  it('preserves duplicate company names as distinct company numbers', () => {
    const results = engine.search('Manthan Logistics Private Limited').results
    const exactNameResults = results.filter((result) => result.matchType === 'exact-current-name')
    expect(exactNameResults).toHaveLength(5)
    expect(new Set(results.map((result) => result.company.companyNumber)).size).toBe(results.length)
  })

  it('ranks exact-name duplicates consistently by company number', () => {
    const first = ids('Manthan Logistics Private Limited')
    expect(ids('Manthan Logistics Private Limited')).toEqual(first)
    expect(first.slice(0, 5)).toEqual([...first.slice(0, 5)].sort())
  })

  it('returns the expected company for an exact registration number', () => {
    expect(ids('U16488TG1997PTC100685')).toEqual(['U16488TG1997PTC100685'])
  })

  it('gives exact company number matches the strongest match type', () => {
    expect(engine.search('U16488TG1997PTC100685').results[0].matchType).toBe('exact-company-number')
  })

  it('puts exact company number matches ahead of name matches', () => {
    const result = engine.search('U16488TG1997PTC100685').results[0]
    expect(result.relevanceScore).toBeGreaterThan(900)
    expect(result.matchedField).toBe('companyNumber')
  })

  it('ranks exact current names ahead of exact former-name matches', () => {
    const results = engine.search('Harbourly Electricals Private Limited').results
    const currentNameIndex = results.findIndex((result) => result.matchType === 'exact-current-name')
    const formerNameIndex = results.findIndex((result) => result.matchType === 'exact-former-name')
    expect(currentNameIndex).toBeGreaterThanOrEqual(0)
    expect(formerNameIndex).toBeGreaterThan(currentNameIndex)
  })

  it('supports partial company number lookup without fuzzy matching', () => {
    const response = engine.search('U16488TG1997')
    expect(response.results.map((result) => result.company.companyNumber)).toContain('U16488TG1997PTC100685')
    expect(response.results.every((result) => result.matchType === 'partial-company-number')).toBe(true)
  })

  it('matches company numbers irrespective of capitalization', () => {
    expect(ids('u16488tg1997ptc100685')).toEqual(['U16488TG1997PTC100685'])
  })

  it('ignores leading and trailing whitespace', () => {
    expect(ids('  Manthan Logistics Private Limited  ').slice(0, 5).sort()).toEqual(EXPECTED_MANTHAN_IDS)
  })

  it('collapses multiple spaces between query words', () => {
    expect(ids('Manthan     Logistics')).toEqual(ids('Manthan Logistics'))
  })

  it('normalizes punctuation variations in names', () => {
    expect(normalizeCompanyName('Manthan-Logistics, Private Limited')).toBe('manthan logistics private limited')
    expect(ids('Manthan-Logistics, Private Limited').slice(0, 5).sort()).toEqual(EXPECTED_MANTHAN_IDS)
  })

  it('treats Pvt Ltd as Private Limited', () => {
    expect(ids('Manthan Logistics Pvt Ltd').slice(0, 5).sort()).toEqual(EXPECTED_MANTHAN_IDS)
  })

  it('treats Ltd as Limited', () => {
    expect(normalizeCompanyName('Tarangini Chemicals Ltd')).toBe('tarangini chemicals limited')
    const exactNames = engine.search('Tarangini Chemicals Ltd').results
      .filter((result) => result.matchType === 'exact-current-name')
      .map((result) => result.company.companyNumber)
    expect(exactNames.sort()).toEqual(['U78103KL2005PLC104247', 'U77309DL1993PLC147676'].sort())
  })

  it('treats Pvt as Private', () => {
    expect(normalizeCompanyName('Example Pvt')).toBe('example private')
  })

  it('matches without regard to capitalization', () => {
    expect(ids('manthan logistics')).toEqual(ids('Manthan Logistics'))
  })

  it('finds a company by its exact former name', () => {
    const response = engine.search('Harbourly Electricals Private Limited')
    const formerNameMatch = response.results.find((result) => result.company.companyNumber === 'U16488TG1997PTC100685')
    expect(formerNameMatch?.matchType).toBe('exact-former-name')
    expect(formerNameMatch?.matchedField).toBe('oldName')
  })

  it('supports former-name abbreviation equivalence', () => {
    expect(engine.search('Harbourly Electricals Pvt Ltd').results
      .find((result) => result.company.companyNumber === 'U16488TG1997PTC100685')?.matchedField).toBe('oldName')
  })

  it('supports name prefix matching', () => {
    expect(engine.search('Manthan Log').results[0].matchType).toBe('prefix')
    expect(engine.search('Manthan Log').results.map((result) => result.company.companyNumber))
      .toEqual(expect.arrayContaining(EXPECTED_MANTHAN_IDS))
  })

  it('supports complete tokens independent of order', () => {
    const response = engine.search('logistics manthan')
    expect(response.results[0].matchType).toBe('token')
    expect(response.results.map((result) => result.company.companyNumber)).toEqual(expect.arrayContaining(EXPECTED_MANTHAN_IDS))
  })

  it('supports an in-name substring', () => {
    const response = engine.search('istics private')
    expect(response.results.some((result) => result.company.companyNumber === 'U16488TG1997PTC100685')).toBe(true)
    expect(response.results[0].matchType).toBe('substring')
  })

  it('recovers relevant records through typo-tolerant fuzzy matching', () => {
    const response = engine.search('Manthn Logistcs')
    expect(response.results.some((result) => result.company.companyNumber === 'U16488TG1997PTC100685')).toBe(true)
    expect(response.results[0].matchType).toBe('fuzzy')
  })

  it('avoids unrelated fuzzy matches', () => {
    expect(engine.search('xyzabc123').results).toHaveLength(0)
    expect(engine.search('xyzabc').results).toHaveLength(0)
  })

  it('does not use fuzzy matching for numeric queries', () => {
    expect(engine.search('8675309').results.every((result) => result.matchType !== 'fuzzy')).toBe(true)
  })

  it('treats an invalid registration number as a literal identifier query', () => {
    const response = engine.search('U00000XX1900ABC000000')
    expect(response.results).toEqual([])
    expect(response.results.every((result) => result.matchType !== 'fuzzy')).toBe(true)
  })

  it('handles a single-character query without fuzzy results', () => {
    expect(engine.search('x').results.every((result) => result.matchType !== 'fuzzy')).toBe(true)
  })

  it('applies a state filter', () => {
    const response = engine.search('Manthan Logistics Private Limited', { state: 'Karnataka' })
    expect(response.results.map((result) => result.company.companyNumber)).toEqual(['U41667KA1994PTC104110'])
  })

  it('applies a status filter', () => {
    expect(engine.search('Manthan Logistics Private Limited', { status: 'Amalgamated' }).results.map((result) => result.company.companyNumber))
      .toEqual(['U36240MH2012PTC125756', 'U42931RJ2008PTC175761'])
  })

  it('combines the search with state and status filters', () => {
    expect(engine.search('Manthan Logistics', { state: 'Karnataka', status: 'Active' }).results.map((result) => result.company.companyNumber))
      .toEqual(['U41667KA1994PTC104110'])
  })

  it('returns no results when combined filters exclude the matching company', () => {
    expect(engine.search('Manthan Logistics Private Limited', { state: 'Karnataka', status: 'Amalgamated' }).results).toEqual([])
  })

  it('derives filter choices from the dataset', () => {
    const options = getCompanyFilterOptions(companies)
    expect(options.states).toHaveLength(10)
    expect(options.statuses).toEqual(['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation'])
  })

  it('resets both filters', () => {
    expect(resetCompanyFilters()).toEqual({ state: null, status: null })
  })

  it('returns a browse state for empty input', () => {
    const response = engine.search('')
    expect(response.isBrowse).toBe(true)
    expect(response.results).toHaveLength(600)
  })

  it('returns a filtered browse state for whitespace-only input', () => {
    const response = engine.search('   ', { state: 'Karnataka' })
    expect(response.isBrowse).toBe(true)
    expect(response.results.length).toBe(companies.filter((item) => item.state === 'Karnataka').length)
  })

  it('handles regex metacharacters as literal search punctuation', () => {
    expect(() => engine.search('Manthan (Logistics) [Private]+')).not.toThrow()
    expect(ids('Manthan (Logistics) [Private]+').slice(0, 5).sort()).toEqual(EXPECTED_MANTHAN_IDS)
  })

  it('caps excessively long input and reports truncation', () => {
    const response = engine.search('z'.repeat(10_000))
    expect(response.queryTruncated).toBe(true)
    expect(response.results).toEqual([])
  })

  it('handles missing former names without throwing', () => {
    const response = engine.search('Manthan Logistics Private Limited')
    expect(response.results.every((result) => result.company.oldName === null || typeof result.company.oldName === 'string')).toBe(true)
  })

  it('searches populated former names and skips missing former names safely', () => {
    const response = engine.search('Westbrooke Healthcare Private Limited')
    expect(response.results.some((result) => result.company.companyNumber === 'U19826UP2022PTC129318')).toBe(true)
    expect(response.results.every((result) => result.company.oldName !== null || result.matchedField !== 'oldName')).toBe(true)
  })

  it('returns each company at most once when more than one strategy could match', () => {
    const results = engine.search('Manthan Logistics').results
    expect(new Set(results.map((result) => result.company.companyNumber)).size).toBe(results.length)
  })

  it('provides a field and terms for downstream match highlighting', () => {
    const result = engine.search('manthan logistics').results[0]
    expect(result.highlight.field).toBe('name')
    expect(result.highlight.terms).toEqual(['manthan', 'logistics'])
  })

  it('applies filters to exact company number results too', () => {
    expect(engine.search('U16488TG1997PTC100685', { state: 'Karnataka' }).results).toEqual([])
  })

  it('keeps source records as the returned original company objects', () => {
    const result = engine.search('U16488TG1997PTC100685').results[0]
    expect(result.company).toBe(company('U16488TG1997PTC100685'))
    expect(result.company.name).toBe('Manthan Logistics Private Limited')
  })
})
