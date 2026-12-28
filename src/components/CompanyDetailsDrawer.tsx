import { useCallback } from 'react'
import { Check, Copy, GitCompareArrows, X } from 'lucide-react'
import type { Company } from '../types/company'
import { companyDisplayValue } from '../utils/companyDisplay'
import { useDialogAccessibility } from '../hooks/useDialogAccessibility'
import { StatusBadge } from './StatusBadge'

const fields: Array<{ key: keyof Company; label: string }> = [
  { key: 'name', label: 'Company name' },
  { key: 'companyNumber', label: 'Company number' },
  { key: 'oldName', label: 'Former name' },
  { key: 'state', label: 'State' },
  { key: 'incorporated', label: 'Incorporation date' },
  { key: 'status', label: 'Company status' },
  { key: 'paidUpCapitalInr', label: 'Paid-up capital' },
]

interface CompanyDetailsDrawerProps {
  company: Company
  copied: boolean
  selected: boolean
  onClose: () => void
  onCopy: (number: string) => void
  onCompare: (number: string) => void
}

export function CompanyDetailsDrawer({ company, copied, selected, onClose, onCopy, onCompare }: CompanyDetailsDrawerProps) {
  const closeStable = useCallback(() => onClose(), [onClose])
  const dialogRef = useDialogAccessibility(closeStable)
  return (
    <div className="drawer-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="details-drawer" role="dialog" aria-modal="true" aria-labelledby="details-title" tabIndex={-1}>
        <div className="drawer-topline"><span className="drawer-kicker">Company profile</span><button className="icon-button" onClick={onClose} aria-label="Close company details"><X size={19} /></button></div>
        <div className="drawer-heading"><h2 id="details-title">{company.name}</h2></div>
        <p className="drawer-subtitle">Company information sourced from the provided dataset.</p>
        <div className="drawer-number-block"><div><span>Registration number</span><strong>{company.companyNumber}</strong></div><button className={`outline-icon-button ${copied ? 'copy-success' : ''}`} onClick={() => onCopy(company.companyNumber)} aria-label="Copy registration number" title="Copy registration number">{copied ? <Check size={16} /> : <Copy size={16} />}</button></div>
        <dl className="details-list">
          {fields.filter((field) => field.key !== 'companyNumber' && field.key !== 'status').map(({ key, label }) => <div className="details-field" key={key}><dt>{label}</dt><dd>{companyDisplayValue(company, key)}</dd></div>)}
          <div className="details-field"><dt>Company status</dt><dd><StatusBadge status={company.status} /></dd></div>
        </dl>
        <div className="drawer-actions"><button className={`secondary-action ${selected ? 'selected-action' : ''}`} onClick={() => onCompare(company.companyNumber)}><GitCompareArrows size={16} />{selected ? 'Remove from comparison' : 'Add to comparison'}</button><button className="primary-action" onClick={onClose}>Done</button></div>
      </section>
    </div>
  )
}
