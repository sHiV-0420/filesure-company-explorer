/** Normalized company record parsed from companies.csv. */
export type CompanyState =
  | 'Delhi'
  | 'Gujarat'
  | 'Karnataka'
  | 'Kerala'
  | 'Maharashtra'
  | 'Rajasthan'
  | 'Tamil Nadu'
  | 'Telangana'
  | 'Uttar Pradesh'
  | 'West Bengal'

export type CompanyStatus = 'Active' | 'Amalgamated' | 'Strike Off' | 'Under Liquidation'

export interface Company {
  companyNumber: string
  name: string
  oldName: string | null
  state: CompanyState
  incorporated: string
  status: CompanyStatus
  paidUpCapitalInr: number
}

export const COMPANY_CSV_HEADERS = [
  'company_number',
  'name',
  'old_name',
  'state',
  'incorporated',
  'status',
  'paid_up_capital_inr',
] as const
