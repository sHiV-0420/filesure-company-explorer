import { performance } from 'node:perf_hooks'
import { describe, expect, it } from 'vitest'
import companiesCsv from '../../companies.csv?raw'
import { parseCompaniesCsv } from '../data/loadCompanies'
import { CompanySearchEngine } from './index'

describe('search performance baseline', () => {
  it('reuses one index for repeatable searches across the 600-record dataset', () => {
    const loadStart = performance.now()
    const companies = parseCompaniesCsv(companiesCsv)
    const loadMs = performance.now() - loadStart
    const indexStart = performance.now()
    const engine = new CompanySearchEngine(companies)
    const indexMs = performance.now() - indexStart
    const queries = [
      'Manthan Logistics Private Limited',
      'Manthn Logistcs',
      'U16488TG1997PTC100685',
      'Harbourly Electricals',
      'xyzabc123',
    ]
    const iterations = 120
    const searchStart = performance.now()
    for (let index = 0; index < iterations; index += 1) {
      engine.search(queries[index % queries.length])
    }
    const searchMs = performance.now() - searchStart

    const timed = (query: string, filters = {}) => {
      const start = performance.now()
      for (let index = 0; index < iterations; index += 1) engine.search(query, filters)
      return (performance.now() - start) / iterations
    }
    const exactAvgMs = timed('U16488TG1997PTC100685')
    const fuzzyAvgMs = timed('Manthn Logistcs')
    const filterAvgMs = timed('', { state: 'Karnataka', status: 'Active' })

    console.info(
      `[search benchmark] records=${companies.length} csvParseMs=${loadMs.toFixed(2)} indexBuildMs=${indexMs.toFixed(2)} `
      + `mixedQueries=${iterations} totalMs=${searchMs.toFixed(2)} avgMs=${(searchMs / iterations).toFixed(3)} `
      + `exactAvgMs=${exactAvgMs.toFixed(3)} fuzzyAvgMs=${fuzzyAvgMs.toFixed(3)} filterAvgMs=${filterAvgMs.toFixed(3)}`,
    )
    expect(searchMs).toBeLessThan(5_000)
  })
})
