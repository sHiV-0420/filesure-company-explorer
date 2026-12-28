import { describe, expect, it } from 'vitest'
import companiesCsv from '../../companies.csv?raw'
import { CompanyDataError, parseCompaniesCsv } from './loadCompanies'

const HEADER = 'company_number,name,old_name,state,incorporated,status,paid_up_capital_inr'

describe('parseCompaniesCsv', () => {
  it('loads all 600 source records and retains duplicate names', () => {
    const companies = parseCompaniesCsv(companiesCsv)
    const names = companies.map((company) => company.name)

    expect(companies).toHaveLength(600)
    expect(new Set(companies.map((company) => company.companyNumber)).size).toBe(600)
    expect(names.length).toBeGreaterThan(new Set(names).size)
    expect(companies.filter((company) => company.oldName === null)).toHaveLength(510)
  })

  it('normalizes an empty former name to null and capital to a number', () => {
    const [company] = parseCompaniesCsv(
      `${HEADER}\nU12345DL2020PTC123456,Example Private Limited,,Delhi,2020-01-02,Active,1200000`,
    )
    expect(company.oldName).toBeNull()
    expect(company.paidUpCapitalInr).toBe(1_200_000)
  })

  it('rejects missing headers and invalid numeric values', () => {
    expect(() => parseCompaniesCsv('company_number,name\n1,Example')).toThrow(CompanyDataError)
    expect(() =>
      parseCompaniesCsv(`${HEADER}\nU12345DL2020PTC123456,Example,,Delhi,2020-01-02,Active,not-a-number`),
    ).toThrow(/invalid paid_up_capital_inr/)
  })

  it('rejects duplicate company numbers while allowing duplicate company names', () => {
    const row = 'U12345DL2020PTC123456,Example Private Limited,,Delhi,2020-01-02,Active,1200000'
    expect(() => parseCompaniesCsv(`${HEADER}\n${row}\n${row}`)).toThrow(/Duplicate company_number/)
    expect(parseCompaniesCsv(`${HEADER}\n${row}\nU12345DL2020PTC123457,Example Private Limited,,Delhi,2020-01-02,Active,1200000`)).toHaveLength(2)
  })
})
