import { MapPin, Filter, ArrowUpDown, ChevronDown, X } from 'lucide-react'
import type { CompanyFilterOptions, CompanySearchFilters } from '../search'
import type { CompanyState, CompanyStatus } from '../types/company'

export type SortMode =
  'relevance' | 'name-asc' | 'name-desc' | 'newest' | 'oldest' | 'capital-high' | 'capital-low'

interface FilterBarProps {
  options: CompanyFilterOptions
  filters: CompanySearchFilters
  sort: SortMode
  onFiltersChange: (filters: CompanySearchFilters) => void
  onSortChange: (sort: SortMode) => void
  onClear: () => void
}

const sortOptions: Array<[SortMode, string]> = [
  ['relevance', 'Relevance'],
  ['name-asc', 'Name A–Z'],
  ['name-desc', 'Name Z–A'],
  ['newest', 'Newest'],
  ['oldest', 'Oldest'],
  ['capital-high', 'Capital ↓'],
  ['capital-low', 'Capital ↑'],
]

export function FilterBar({
  options,
  filters,
  sort,
  onFiltersChange,
  onSortChange,
  onClear,
}: FilterBarProps) {
  const hasActive = Boolean(filters.state || filters.status || sort !== 'relevance')
  return (
    <div className="filter-wrap">
      <div className="filter-bar">
        <div className="filter-controls">
          <label className="select-label">
            <MapPin size={16} />
            <select
              aria-label="Filter by state"
              value={filters.state ?? ''}
              onChange={(event) =>
                onFiltersChange({ ...filters, state: (event.target.value || null) as CompanyState | null })
              }
            >
              <option value="">All states</option>
              {options.states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
          <label className="select-label">
            <Filter size={16} />
            <select
              aria-label="Filter by company status"
              value={filters.status ?? ''}
              onChange={(event) =>
                onFiltersChange({ ...filters, status: (event.target.value || null) as CompanyStatus | null })
              }
            >
              <option value="">All statuses</option>
              {options.statuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>

          <label className="select-label sort-select">
            <ArrowUpDown size={16} />
            <select
              aria-label="Sort results"
              value={sort}
              onChange={(event) => onSortChange(event.target.value as SortMode)}
            >
              {sortOptions.map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
        </div>
        {hasActive && (
          <button className="clear-filters-button" onClick={onClear}>
            <X size={14} /> Clear all
          </button>
        )}
      </div>
      {(filters.state || filters.status) && (
        <div className="active-filters" aria-label="Active filters">
          {filters.state && (
            <button className="filter-chip" onClick={() => onFiltersChange({ ...filters, state: null })}>
              State: {filters.state}
              <X size={13} />
            </button>
          )}
          {filters.status && (
            <button className="filter-chip" onClick={() => onFiltersChange({ ...filters, status: null })}>
              Status: {filters.status}
              <X size={13} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
