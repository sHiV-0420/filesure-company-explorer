import Papa from 'papaparse'
import { COMPANY_CSV_HEADERS, type Company, type CompanyState, type CompanyStatus } from '../types/company'

const COMPANY_STATES: readonly CompanyState[] = [
  'Delhi', 'Gujarat', 'Karnataka', 'Kerala', 'Maharashtra', 'Rajasthan',
  'Tamil Nadu', 'Telangana', 'Uttar Pradesh', 'West Bengal',
]
const COMPANY_STATUSES: readonly CompanyStatus[] = ['Active', 'Amalgamated', 'Strike Off', 'Under Liquidation']

export class CompanyDataError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CompanyDataError'
  }
}

type CsvRow = Record<(typeof COMPANY_CSV_HEADERS)[number], string>

/** Parse and validate CSV text while retaining every row, including repeated names. */
export function parseCompaniesCsv(csvText: string): Company[] {
  const result = Papa.parse<CsvRow>(csvText, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (header) => header.trim(),
  })

  if (result.errors.length > 0) {
    const firstError = result.errors[0]
    throw new CompanyDataError(`Invalid CSV at row ${firstError.row ?? 'unknown'}: ${firstError.message}`)
  }

  const headers = result.meta.fields ?? []
  const missingHeaders = COMPANY_CSV_HEADERS.filter((header) => !headers.includes(header))
  const unexpectedHeaders = headers.filter(
    (header) => !COMPANY_CSV_HEADERS.includes(header as (typeof COMPANY_CSV_HEADERS)[number]),
  )
  if (missingHeaders.length || unexpectedHeaders.length) {
    throw new CompanyDataError(
      `CSV headers do not match expected schema. Missing: ${missingHeaders.join(', ') || 'none'}; unexpected: ${unexpectedHeaders.join(', ') || 'none'}.`,
    )
  }

  const seenNumbers = new Set<string>()
  return result.data.map((row, index) => {
    const line = index + 2
    const companyNumber = row.company_number?.trim() ?? ''
    const name = row.name?.trim() ?? ''
    const state = row.state?.trim() ?? ''
    const incorporated = row.incorporated?.trim() ?? ''
    const status = row.status?.trim() ?? ''
    const capitalText = row.paid_up_capital_inr?.trim() ?? ''
    const required = { company_number: companyNumber, name, state, incorporated, status, paid_up_capital_inr: capitalText }
    const emptyFields = Object.entries(required).filter(([, value]) => !value).map(([key]) => key)
    if (emptyFields.length) {
      throw new CompanyDataError(`CSV row ${line} is missing required values: ${emptyFields.join(', ')}.`)
    }
    if (!COMPANY_STATES.includes(state as CompanyState)) {
      throw new CompanyDataError(`CSV row ${line} has an unknown state "${state}".`)
    }
    if (!COMPANY_STATUSES.includes(status as CompanyStatus)) {
      throw new CompanyDataError(`CSV row ${line} has an unknown status "${status}".`)
    }
    if (seenNumbers.has(companyNumber)) {
      throw new CompanyDataError(`Duplicate company_number "${companyNumber}" at CSV row ${line}.`)
    }
    seenNumbers.add(companyNumber)

    const paidUpCapitalInr = Number(capitalText)
    if (!Number.isFinite(paidUpCapitalInr) || paidUpCapitalInr < 0) {
      throw new CompanyDataError(`CSV row ${line} has an invalid paid_up_capital_inr value.`)
    }
    const validDateShape = /^\d{4}-\d{2}-\d{2}$/.test(incorporated)
    const parsedDate = validDateShape ? new Date(`${incorporated}T00:00:00.000Z`) : null
    if (!parsedDate || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== incorporated) {
      throw new CompanyDataError(`CSV row ${line} has an invalid incorporated date.`)
    }

    return {
      companyNumber,
      name,
      oldName: row.old_name?.trim() || null,
      state: state as CompanyState,
      incorporated,
      status: status as CompanyStatus,
      paidUpCapitalInr,
    }
  })
}

/** Fetch the bundled static dataset from Vite's public directory. */
export async function loadCompanies(url = '/data/companies.csv'): Promise<Company[]> {
  const response = await fetch(url)
  if (!response.ok) {
    throw new CompanyDataError(`Could not load company data (${response.status} ${response.statusText}).`)
  }
  return parseCompaniesCsv(await response.text())
}
