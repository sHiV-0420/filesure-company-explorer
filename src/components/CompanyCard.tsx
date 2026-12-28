import { ArrowRight, Bookmark, Check, Copy } from 'lucide-react'
import type { CompanySearchResult } from '../search'
import { formatCompactINR, formatCompanyDate } from '../utils/companyDisplay'
import { StatusBadge } from './StatusBadge'

interface CompanyCardProps {
  result: CompanySearchResult
  saved: boolean
  onSave: (id: string) => void
  selected: boolean
  copied: boolean
  onCopy: (companyNumber: string) => void
  onDetails: (companyNumber: string, trigger: HTMLButtonElement) => void
  onCompare: (companyNumber: string) => void
}

function HighlightedName({ text, terms, isFuzzy }: { text: string; terms: string[]; isFuzzy: boolean }) {
  if (isFuzzy || !terms.length) return <>{text}</>
  const escaped = [...new Set(terms.filter(Boolean))]
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (!escaped.length) return <>{text}</>
  const regex = new RegExp(`(${escaped.join('|')})`, 'ig')
  return (
    <>
      {text
        .split(regex)
        .map((part, index) =>
          escaped.some((term) => term.toLowerCase() === part.toLowerCase()) ? (
            <mark key={`${part}-${index}`}>{part}</mark>
          ) : (
            part
          ),
        )}
    </>
  )
}

// Decorative marks are stable for the same name, never used for company identity.
const marks = [
  ['#7944d6', '#f0e9ff', 'M4 12 12 4h10L4 22Zm4 13L25 8v10l-7 7Zm10 3 10-10v8l-2 2Z'],
  ['#2565df', '#e6efff', 'M1 26 14 4l4 7-9 15Zm11 0 10-17 10 17h-7l-3-6-3 6Z'],
  [
    '#078e8b',
    '#dcf6f4',
    'M3 16Q3 3 16 3L5 23Q3 20 3 16M8 26 21 4Q24 5 26 8L13 29Q9 28 8 26M17 29 28 11Q33 27 17 29',
  ],
  ['#db6929', '#ffecdf', 'M3 10 16 3l13 7-13 7ZM3 14l13 7 13-7v7l-13 8-13-8Z'],
  ['#3b63d5', '#e7f0ff', 'M3 13 9 7v20H3Zm10-5 6-6v25h-6Zm10 7 6-6v18h-6Z'],
  ['#ac48ac', '#fbe9fa', 'M2 4h8l6 9 6-9h8v24h-7V15l-7 10-7-10v13H2Z'],
  ['#148660', '#ddf6e7', 'M15 28Q-1 26 3 8q14 1 12 20m2-8Q13 5 29 2q2 15-12 18'],
] as const

function CompanyMark({ name }: { name: string }) {
  const word = name.split(' ')[0]
  const hash = Array.from(word).reduce((n, char) => n * 31 + char.charCodeAt(0), 0)
  const [color, background, path] = marks[hash % marks.length]
  return (
    <span className="company-avatar" style={{ background }} aria-hidden="true">
      <svg width="32" height="32" viewBox="0 0 32 32">
        <path d={path} fill={color} />
      </svg>
    </span>
  )
}

export function CompanyCard({
  saved,
  onSave,
  result,
  selected,
  copied,
  onCopy,
  onDetails,
  onCompare,
}: CompanyCardProps) {
  const { company } = result
  const matchName = result.matchedField === 'oldName' ? company.oldName : company.name
  return (
    <article className="company-card" data-selected={selected} data-company-number={company.companyNumber}>
      <CompanyMark name={company.name} />
      <StatusBadge status={company.status} />
      <button
        className="icon-button bookmark"
        type="button"
        aria-pressed={saved}
        aria-label={`Save company ${company.companyNumber}`}
        title={saved ? 'Remove from saved' : 'Save company'}
        onClick={() => onSave(company.companyNumber)}
      >
        <Bookmark size={19} fill={saved ? 'currentColor' : 'none'} />
      </button>
      <div className="company-card-content">
        <div className="company-title-line">
          <h3>
            <HighlightedName
              text={company.name}
              terms={result.matchedField === 'name' ? result.highlight.terms : []}
              isFuzzy={result.matchType === 'fuzzy'}
            />
          </h3>
        </div>
        {company.oldName && (
          <p className="former-name">
            Formerly{' '}
            <HighlightedName
              text={company.oldName}
              terms={result.matchedField === 'oldName' ? result.highlight.terms : []}
              isFuzzy={result.matchType === 'fuzzy'}
            />
          </p>
        )}
        <div className="company-card-meta">
          <span className="registration-number">{company.companyNumber}</span>
          <button
            className={`copy-button ${copied ? 'copy-success' : ''}`}
            onClick={() => onCopy(company.companyNumber)}
            aria-label={`Copy registration number ${company.companyNumber}`}
            title="Copy registration number"
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
          </button>
        </div>
        {result.matchType !== 'browse' && (
          <div className="match-note">
            <span className="match-indicator" />
            {result.explanation}
            {matchName && result.matchType === 'fuzzy' ? ' · Similar name' : ''}
          </div>
        )}
      </div>
      <div className="facts">
        <div className="company-fact">
          <span>State</span>
          <strong className="company-state">{company.state}</strong>
        </div>
        <div className="company-fact">
          <span>Incorporated</span>
          <strong>{formatCompanyDate(company.incorporated)}</strong>
        </div>
        <div className="company-fact">
          <span>Paid-up capital</span>
          <strong>{formatCompactINR(company.paidUpCapitalInr)}</strong>
        </div>
      </div>
      <div className="company-card-actions">
        <label
          className={`compare-check ${selected ? 'compare-checked' : ''}`}
          title={selected ? 'Remove from comparison' : 'Add to comparison'}
        >
          <input
            type="checkbox"
            aria-label={`${selected ? 'Remove' : 'Add'} ${company.name} (${company.companyNumber}) to comparison`}
            checked={selected}
            onChange={() => onCompare(company.companyNumber)}
          />
          <span>Compare</span>
        </label>
        <button
          className="details-button"
          onClick={(event) => onDetails(company.companyNumber, event.currentTarget)}
        >
          Details <ArrowRight size={15} />
        </button>
      </div>
    </article>
  )
}
