import type { CompanyStatus } from '../types/company'

const statusClass: Record<CompanyStatus, string> = {
  Active: 'status-active',
  'Strike Off': 'status-strike-off',
  Amalgamated: 'status-amalgamated',
  'Under Liquidation': 'status-liquidation',
}

export function StatusBadge({ status }: { status: CompanyStatus }) {
  return <span className={`status-badge ${statusClass[status]}`}><span aria-hidden="true" className="status-dot" />{status}</span>
}
