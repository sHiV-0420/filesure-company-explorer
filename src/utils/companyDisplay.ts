import type { Company } from '../types/company'

export function formatCompanyDate(value: string): string {
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date)
}

export function formatCompactINR(value: number): string {
  const format = (amount: number) => amount.toFixed(2).replace(/\.00$/, '').replace(/(\.\d)0$/, '$1')
  if (value >= 10_000_000) return `₹${format(value / 10_000_000)} Cr`
  if (value >= 100_000) return `₹${format(value / 100_000)} L`
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}

export function formatFullINR(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value)
}

export function companyDisplayValue(company: Company, field: keyof Company): string {
  switch (field) {
    case 'oldName': return company.oldName || 'No former name recorded'
    case 'paidUpCapitalInr': return formatFullINR(company.paidUpCapitalInr)
    case 'incorporated': return formatCompanyDate(company.incorporated)
    default: return String(company[field])
  }
}
