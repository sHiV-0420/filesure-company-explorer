import { useCallback } from 'react'
import { Check, GitCompareArrows, X } from 'lucide-react'
import type { Company } from '../types/company'
import { companyDisplayValue } from '../utils/companyDisplay'
import { useDialogAccessibility } from '../hooks/useDialogAccessibility'
import { StatusBadge } from './StatusBadge'

const compareFields: Array<{ key: keyof Company; label: string }> = [
  { key: 'name', label: 'Company name' },
  { key: 'companyNumber', label: 'Registration number' },
  { key: 'oldName', label: 'Former name' },
  { key: 'state', label: 'State' },
  { key: 'incorporated', label: 'Incorporated' },
  { key: 'status', label: 'Status' },
  { key: 'paidUpCapitalInr', label: 'Paid-up capital' },
]

interface ComparisonDialogProps {
  companies: Company[]
  onClose: () => void
  onRemove: (companyNumber: string) => void
  onClear: () => void
}

export function ComparisonDialog({ companies, onClose, onRemove, onClear }: ComparisonDialogProps) {
  const closeStable = useCallback(() => onClose(), [onClose])
  const dialogRef = useDialogAccessibility(closeStable)
  if (!companies.length) return null
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="comparison-dialog" role="dialog" aria-modal="true" aria-labelledby="compare-title" tabIndex={-1}>
        <div className="dialog-header"><div><span className="drawer-kicker">Company comparison</span><h2 id="compare-title">Compare companies <span className="dialog-count">{companies.length} of 3</span></h2><p>Review the fields side by side to distinguish similar company names.</p></div><button className="icon-button" onClick={onClose} aria-label="Close comparison"><X size={19} /></button></div>
        <div className="comparison-scroll" role="region" aria-label="Company comparison table" tabIndex={0}>
          <table className="comparison-table"><thead><tr><th scope="col">Company details</th>{companies.map((company) => <th scope="col" key={company.companyNumber}><div className="comparison-company-head"><strong>{company.name}</strong><button className="remove-company" onClick={() => onRemove(company.companyNumber)} aria-label={`Remove ${company.name} from comparison`}><X size={14} /></button></div><span>{company.companyNumber}</span></th>)}</tr></thead>
            <tbody>{compareFields.map(({ key, label }) => {
              const values = companies.map((company) => companyDisplayValue(company, key))
              const differs = new Set(values).size > 1
              return <tr key={key} className={differs ? 'comparison-different' : ''}><th scope="row">{label}{differs && <span className="difference-tag"><Check size={11} /> Differs</span>}</th>{companies.map((company) => <td key={company.companyNumber}>{key === 'status' ? <StatusBadge status={company.status} /> : companyDisplayValue(company, key)}</td>)}</tr>
            })}</tbody>
          </table>
        </div>
        <div className="dialog-footer"><span><GitCompareArrows size={15} /> {companies.length} selected</span><div><button className="text-action" onClick={onClear}>Clear comparison</button><button className="primary-action" onClick={onClose}>Done</button></div></div>
      </section>
    </div>
  )
}

export function SearchTipsDialog({ onClose }: { onClose: () => void }) {
  const closeStable = useCallback(() => onClose(), [onClose])
  const dialogRef = useDialogAccessibility(closeStable)
  return (
    <div className="dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <section ref={dialogRef} className="tips-dialog" role="dialog" aria-modal="true" aria-labelledby="tips-title" tabIndex={-1}>
        <div className="dialog-header"><div><span className="drawer-kicker">Search guide</span><h2 id="tips-title">Find a company faster</h2><p>Use names, former names, or registration numbers.</p></div><button className="icon-button" onClick={onClose} aria-label="Close search tips"><X size={19} /></button></div>
        <ul className="tips-list"><li><strong>Start with a name or number.</strong><span>Search is instant and supports partial registration numbers.</span></li><li><strong>Try a former name.</strong><span>Former company names are included when recorded in the dataset.</span></li><li><strong>Use a few words.</strong><span>Abbreviations and common typing mistakes are supported.</span></li><li><strong>Compare similar names.</strong><span>Select up to three companies to see every available field side by side.</span></li></ul>
        <div className="tips-shortcut"><span>Open search any time</span><kbd>Ctrl</kbd><span>or</span><kbd>⌘</kbd><kbd>K</kbd></div>
        <div className="dialog-footer"><span>Assessment prototype · local dataset</span><button className="primary-action" onClick={onClose}>Got it</button></div>
      </section>
    </div>
  )
}
