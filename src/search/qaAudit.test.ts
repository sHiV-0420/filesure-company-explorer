import { describe, expect, it } from 'vitest'
import companiesCsv from '../../companies.csv?raw'
import { parseCompaniesCsv } from '../data/loadCompanies'
import type { Company } from '../types/company'
import { CompanySearchEngine, type CompanySearchResult } from './index'

const companies = parseCompaniesCsv(companiesCsv)
const engine = new CompanySearchEngine(companies)

// Kept separate from the production normalizer so expected exact-name cohorts
// are calculated independently from the engine's matching implementation.
function independentlyNormalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ')
    .replace(/\bpvt\b/g, 'private').replace(/\bltd\b/g, 'limited')
}

const numberOf = (result: CompanySearchResult) => result.company.companyNumber

describe('Phase 4 exhaustive dataset audit', () => {
  it('returns the exact unique registration record for every one of 600 records', () => {
    expect(companies).toHaveLength(600)
    for (const company of companies) {
      const results = engine.search(company.companyNumber).results
      expect(results[0]?.matchType, company.companyNumber).toBe('exact-company-number')
      expect(results[0]?.company.companyNumber, company.companyNumber).toBe(company.companyNumber)
      expect(results.filter((result) => result.matchType === 'exact-company-number')).toHaveLength(1)
      expect(new Set(results.map(numberOf)).size, company.companyNumber).toBe(results.length)
    }
  })

  it('finds the independently calculated exact current-name cohort for every record', () => {
    for (const company of companies) {
      const expected = companies.filter((candidate) => independentlyNormalize(candidate.name) === independentlyNormalize(company.name))
      const results = engine.search(company.name).results
      const actualExact = results.filter((result) => result.matchType === 'exact-current-name').map(numberOf)
      expect(new Set(actualExact), company.name).toEqual(new Set(expected.map((candidate) => candidate.companyNumber)))
      const firstRelated = results.findIndex((result) => result.matchType !== 'exact-current-name')
      if (firstRelated >= 0) expect(results.slice(0, firstRelated).every((result) => result.matchType === 'exact-current-name')).toBe(true)
      expect(new Set(results.map(numberOf)).size, company.name).toBe(results.length)
    }
  })

  it('discovers every one of the 90 former-name records when queried by its former name', () => {
    const formerRecords = companies.filter((company) => company.oldName)
    expect(formerRecords).toHaveLength(90)
    for (const company of formerRecords) {
      const results = engine.search(company.oldName!).results
      expect(results.some((result) => result.company.companyNumber === company.companyNumber), `${company.companyNumber}: ${company.oldName}`).toBe(true)
      expect(new Set(results.map(numberOf)).size).toBe(results.length)
      const record = results.find((result) => result.company.companyNumber === company.companyNumber)!
      expect(record.matchedField).toBe('oldName')
    }
  })

  it('preserves current/former-name collisions and ranks each field at its correct tier', () => {
    const currentByName = new Map<string, Set<string>>()
    const formerByName = new Map<string, Set<string>>()
    for (const company of companies) {
      const current = independentlyNormalize(company.name)
      currentByName.set(current, new Set([...(currentByName.get(current) ?? []), company.companyNumber]))
      if (company.oldName) {
        const former = independentlyNormalize(company.oldName)
        formerByName.set(former, new Set([...(formerByName.get(former) ?? []), company.companyNumber]))
      }
    }
    const collisions = [...currentByName.keys()].filter((name) => formerByName.has(name))
    expect(collisions).toHaveLength(49)
    for (const name of collisions) {
      const results = engine.search(name).results
      const currentIds = currentByName.get(name)!
      const formerIds = formerByName.get(name)!
      for (const id of currentIds) {
        const result = results.find((candidate) => candidate.company.companyNumber === id)
        expect(result?.matchType, `${name}: current ${id}`).toBe('exact-current-name')
        expect(result?.matchedField).toBe('name')
      }
      for (const id of formerIds) {
        const result = results.find((candidate) => candidate.company.companyNumber === id)
        expect(result?.matchType, `${name}: former ${id}`).toBe('exact-former-name')
        expect(result?.matchedField).toBe('oldName')
      }
      const allIds = [...currentIds, ...formerIds]
      const currentLastPosition = Math.max(...[...currentIds].map((id) => results.findIndex((result) => result.company.companyNumber === id)))
      const formerFirstPosition = Math.min(...[...formerIds].map((id) => results.findIndex((result) => result.company.companyNumber === id)))
      if (allIds.length > 1) expect(currentLastPosition).toBeLessThan(formerFirstPosition)
      expect(new Set(results.map(numberOf)).size).toBe(results.length)
    }
  })

  it('matches each state/status combination against independently filtered CSV records', () => {
    const states = [...new Set(companies.map((company) => company.state))]
    const statuses = [...new Set(companies.map((company) => company.status))]
    expect(states).toHaveLength(10)
    expect(statuses).toHaveLength(4)
    for (const state of states) {
      for (const status of statuses) {
        const expected = companies.filter((company) => company.state === state && company.status === status).map((company) => company.companyNumber).sort()
        const actual = engine.search('', { state, status }).results.map(numberOf).sort()
        expect(actual, `${state} / ${status}`).toEqual(expected)
      }
    }
  })

  it('keeps repeated-name groups intact and registration numbers unique in each group', () => {
    const groups = new Map<string, Company[]>()
    for (const company of companies) groups.set(company.name, [...(groups.get(company.name) ?? []), company])
    const repeated = [...groups.values()].filter((group) => group.length > 1)
    expect(repeated).toHaveLength(132)
    expect(repeated.reduce((sum, group) => sum + group.length, 0)).toBe(308)
    for (const group of repeated) {
      const results = engine.search(group[0].name).results
      for (const company of group) expect(results.some((result) => result.company.companyNumber === company.companyNumber)).toBe(true)
    }
  })

  it('handles spelling, case, abbreviation, former-name, number, and prefix queries', () => {
    const targetIds = new Set(companies.filter((company) => independentlyNormalize(company.name) === 'manthan logistics private limited').map((company) => company.companyNumber))
    const abbreviated = engine.search('Manthan Logistics Pvt Ltd').results
    expect(abbreviated.filter((result) => result.matchType === 'exact-current-name').map(numberOf).sort()).toEqual([...targetIds].sort())
    const capitalization = engine.search('MANThAN LOGISTICS').results
    expect([...targetIds].every((id) => capitalization.some((result) => result.company.companyNumber === id))).toBe(true)
    expect(capitalization.some((result) => result.matchType === 'fuzzy')).toBe(false)
    for (const query of ['Manthn Logistcs', 'Manthan Logistcs', 'Manthan Logisitcs']) {
      const results = engine.search(query).results
      expect(results.some((result) => result.matchType === 'fuzzy' && result.company.name === 'Manthan Logistics Private Limited')).toBe(true)
    }
    for (const query of ['Harbourly Electricals Private Limited', 'Harbourly Electricals Pvt Ltd']) {
      expect(engine.search(query).results.some((result) => result.company.companyNumber === 'U16488TG1997PTC100685')).toBe(true)
    }
    for (const query of ['U16488TG1997PTC100685', 'u16488tg1997ptc100685']) {
      expect(engine.search(query).results[0].company.companyNumber).toBe('U16488TG1997PTC100685')
    }
    expect(engine.search('100685').results.some((result) => result.company.companyNumber === 'U16488TG1997PTC100685')).toBe(true)
    expect(engine.search('Manthan').results.some((result) => result.company.name === 'Manthan Logistics Private Limited')).toBe(true)
    expect(engine.search('M').results.every((result) => result.matchType !== 'fuzzy')).toBe(true)
  })

  it('keeps whitespace-only input as browse but does not turn symbols into a 600-record browse', () => {
    expect(engine.search('').isBrowse).toBe(true)
    expect(engine.search('   ').results).toHaveLength(600)
    for (const query of ['????', '---', '!!!', '😀🧪']) {
      expect(engine.search(query).results, JSON.stringify(query)).toHaveLength(0)
      expect(engine.search(query).isBrowse).toBe(false)
    }
  })

  it('handles spacing and punctuation equivalence without introducing duplicates', () => {
    const baseline = engine.search('Manthan Logistics').results.map(numberOf)
    for (const query of ['Manthan   Logistics', '  Manthan Logistics  ', 'Manthan-Logistics']) {
      const ids = engine.search(query).results.map(numberOf)
      expect(ids).toEqual(baseline)
      expect(new Set(ids).size).toBe(ids.length)
    }
  })

  it('handles a pasted multiline composite query safely without treating it as a batch lookup', () => {
    const results = engine.search('Manthan Logistics Private Limited\nU16488TG1997PTC100685').results
    expect(results).toHaveLength(0)
    expect(engine.search('Manthan Logistics Private Limited\nU16488TG1997PTC100685').isBrowse).toBe(false)
  })

  it.each(['123456789', 'xyzabc123', 'zzzzzzzz', 'x'.repeat(10_000), '9'.repeat(10_000)])('does not crash or return unrelated records for adversarial query %j', (query) => {
    const results = engine.search(query).results
    expect(results.length).toBeLessThanOrEqual(600)
    expect(new Set(results.map(numberOf)).size).toBe(results.length)
    if (query === 'xyzabc123' || query === 'zzzzzzzz' || query.startsWith('x')) expect(results).toHaveLength(0)
  })

  it('does not add fuzzy candidates when deterministic matches exist', () => {
    const results = engine.search('Manthan Logistics').results
    expect(results.some((result) => result.matchType === 'fuzzy')).toBe(false)
    expect(results.filter((result) => result.matchType === 'prefix' || result.matchType === 'token' || result.matchType === 'substring').length).toBeGreaterThan(0)
  })

  it('retains company values without date or numeric coercion drift', () => {
    for (const company of companies) {
      expect(engine.search(company.companyNumber).results[0].company.incorporated).toBe(company.incorporated)
      expect(engine.search(company.companyNumber).results[0].company.paidUpCapitalInr).toBe(company.paidUpCapitalInr)
    }
  })

  it('measures generated single-character typo recovery across current and former names', async () => {
    type Mutation = 'missing' | 'extra' | 'transposition' | 'substitution'
    interface MutationStats {
      queries: number
      expectedRecords: number
      recordRecall1: number
      recordRecall5: number
      recordRecall10: number
      queryHit1: number
      queryHit5: number
      queryHit10: number
      relevantAt10: number
      returnedAt10: number
      completeGroup5: number
      completeGroup10: number
      hiddenByDeterministic: number
      currentQueryFormerField: number
      misses: string[]
    }
    const candidates = new Map<string, { value: string; ids: Set<string>; currentIds: Set<string>; formerIds: Set<string> }>()
    for (const company of companies) {
      for (const [value, field] of [[company.name, 'current'], [company.oldName, 'former']] as const) {
        if (!value) continue
        const key = independentlyNormalize(value)
        const existing = candidates.get(key) ?? { value, ids: new Set<string>(), currentIds: new Set<string>(), formerIds: new Set<string>() }
        existing.ids.add(company.companyNumber)
        if (field === 'current') existing.currentIds.add(company.companyNumber)
        else existing.formerIds.add(company.companyNumber)
        candidates.set(key, existing)
      }
    }
    const emptyStats = (): MutationStats => ({
      queries: 0, expectedRecords: 0, recordRecall1: 0, recordRecall5: 0, recordRecall10: 0,
      queryHit1: 0, queryHit5: 0, queryHit10: 0, relevantAt10: 0, returnedAt10: 0,
      completeGroup5: 0, completeGroup10: 0, hiddenByDeterministic: 0, currentQueryFormerField: 0, misses: [],
    })
    const stats: Record<Mutation, MutationStats> = {
      missing: emptyStats(), extra: emptyStats(), transposition: emptyStats(), substitution: emptyStats(),
    }
    // Let Vitest service its worker channel during this CPU-heavy audit.
    let processed = 0
    for (const candidate of candidates.values()) {
      if (++processed % 32 === 0) await new Promise(resolve => setTimeout(resolve, 0))
      const tokens = candidate.value.split(' ')
      const index = tokens.reduce((best, token, i) => token.length > (tokens[best]?.length ?? 0) ? i : best, 0)
      const token = tokens[index]
      if (token.length < 5) continue
      const midpoint = Math.floor(token.length / 2)
      const pairStart = token[midpoint] === token[midpoint + 1] ? Math.max(0, midpoint - 1) : midpoint
      const variants: Array<[Mutation, string]> = [
        ['missing', token.slice(0, midpoint) + token.slice(midpoint + 1)],
        ['extra', token.slice(0, midpoint) + 'e' + token.slice(midpoint)],
        ['transposition', token.slice(0, pairStart) + token[pairStart + 1] + token[pairStart] + token.slice(pairStart + 2)],
        ['substitution', token.slice(0, midpoint) + (token[midpoint] === 'e' ? 'r' : 'e') + token.slice(midpoint + 1)],
      ]
      for (const [kind, replacement] of variants) {
        if (replacement === token) continue
        const queryTokens = [...tokens]
        queryTokens[index] = replacement
        const results = engine.search(queryTokens.join(' ')).results
        const returned = (limit: number) => results.slice(0, limit).reduce((count, result) => count + Number(candidate.ids.has(result.company.companyNumber)), 0)
        const statsForKind = stats[kind]
        statsForKind.queries += 1
        statsForKind.expectedRecords += candidate.ids.size
        statsForKind.recordRecall1 += returned(1)
        statsForKind.recordRecall5 += returned(5)
        statsForKind.recordRecall10 += returned(10)
        statsForKind.queryHit1 += Number(returned(1) > 0)
        statsForKind.queryHit5 += Number(returned(5) > 0)
        statsForKind.queryHit10 += Number(returned(10) > 0)
        statsForKind.relevantAt10 += returned(10)
        statsForKind.returnedAt10 += Math.min(results.length, 10)
        statsForKind.currentQueryFormerField += Number(candidate.currentIds.size > 0
          && results.slice(0, 10).some((result) => candidate.currentIds.has(result.company.companyNumber)
            && result.matchType === 'fuzzy' && result.matchedField === 'oldName'))
        statsForKind.completeGroup5 += Number(returned(5) === candidate.ids.size)
        statsForKind.completeGroup10 += Number(returned(10) === candidate.ids.size)
        if (returned(10) !== candidate.ids.size && statsForKind.misses.length < 5) {
          statsForKind.misses.push(`${candidate.value} -> ${queryTokens.join(' ')}; ${results.slice(0, 3).map((result) => `${result.company.name} [${result.matchType}]`).join(' | ')}`)
        }
        if (!candidate.ids.size || returned(10) > 0) continue
        if (results.some((result) => result.matchType !== 'fuzzy')) statsForKind.hiddenByDeterministic += 1
      }
    }
    const report = Object.fromEntries(Object.entries(stats).map(([kind, metric]) => [kind, {
      queries: metric.queries,
      recordRecallAt1: `${(100 * metric.recordRecall1 / metric.expectedRecords).toFixed(1)}%`,
      recordRecallAt5: `${(100 * metric.recordRecall5 / metric.expectedRecords).toFixed(1)}%`,
      recordRecallAt10: `${(100 * metric.recordRecall10 / metric.expectedRecords).toFixed(1)}%`,
      queryHitAt1: `${(100 * metric.queryHit1 / metric.queries).toFixed(1)}%`,
      queryHitAt5: `${(100 * metric.queryHit5 / metric.queries).toFixed(1)}%`,
      queryHitAt10: `${(100 * metric.queryHit10 / metric.queries).toFixed(1)}%`,
      precisionAt10: `${(100 * metric.relevantAt10 / Math.max(1, metric.returnedAt10)).toFixed(1)}%`,
      completeGroupAt5: `${(100 * metric.completeGroup5 / metric.queries).toFixed(1)}%`,
      completeGroupAt10: `${(100 * metric.completeGroup10 / metric.queries).toFixed(1)}%`,
      hiddenByDeterministic: metric.hiddenByDeterministic,
      currentQueryFormerField: metric.currentQueryFormerField,
      missedExamples: metric.misses,
    }]))
    console.info(`[independent typo audit] ${JSON.stringify(report)}`)
    for (const metric of Object.values(stats)) expect(metric.queries).toBeGreaterThan(0)
  }, 180_000)

  it('attributes a current-name typo to the current-name field', () => {
    const currentTypo = engine.search('Manthan Logitics Private Limited').results
      .find((result) => result.company.companyNumber === 'U16488TG1997PTC100685')
    expect(currentTypo?.matchType).toBe('fuzzy')
    expect(currentTypo?.matchedField).toBe('name')

    const formerTypo = engine.search('Harbourly Electircals Private Limited').results
      .find((result) => result.company.companyNumber === 'U16488TG1997PTC100685')
    expect(formerTypo?.matchType).toBe('fuzzy')
    expect(formerTypo?.matchedField).toBe('oldName')

  })
})
