import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  FileSearch2,
  LayoutGrid,
  List,
  LoaderCircle,
  Sparkles,
} from 'lucide-react'
import { useDirectoryPreferences } from './hooks/useDirectoryPreferences'
import { AppHeader } from './components/AppHeader'
import { CompanyCard } from './components/CompanyCard'
import { CompanyDetailsDrawer } from './components/CompanyDetailsDrawer'
import { ComparisonDialog, SearchTipsDialog } from './components/ComparisonDialog'
import { FilterBar, type SortMode } from './components/FilterBar'
import { Pagination } from './components/Pagination'
import { SearchBar } from './components/SearchBar'
import { Toast, type ToastMessage } from './components/Toast'
import { loadCompanies } from './data/loadCompanies'
import {
  CompanySearchEngine,
  getCompanyFilterOptions,
  resetCompanyFilters,
  type CompanySearchFilters,
} from './search'
import type { Company } from './types/company'

const RECENTS_KEY = 'filesure-company-explorer-recent-searches'
const THEME_KEY = 'filesure-company-explorer-theme'
const EXAMPLE_SEARCHES = [
  { query: 'Manthan Logistics Private Limited', label: 'Manthan Logistics' },
  { query: 'Harbourly Electricals Private Limited', label: 'Harbourly Electricals' },
  { query: 'U16488TG1997PTC100685', label: 'U16488TG1997PTC100685' },
]

function readRecents(): string[] {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENTS_KEY) ?? '[]') as unknown
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 5)
      : []
  } catch {
    return []
  }
}

function getInitialTheme(): 'light' | 'dark' {
  try {
    const saved = window.localStorage.getItem(THEME_KEY)
    if (saved === 'dark' || saved === 'light') return saved
  } catch {
    /* storage may be disabled */
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function sortCompanies<T extends { company: Company }>(results: T[], sort: SortMode): T[] {
  if (sort === 'relevance') return results
  const copy = [...results]
  copy.sort((a, b) => {
    const byNumber = a.company.companyNumber.localeCompare(b.company.companyNumber, 'en')
    switch (sort) {
      case 'name-asc':
        return a.company.name.localeCompare(b.company.name, 'en', { sensitivity: 'base' }) || byNumber
      case 'name-desc':
        return b.company.name.localeCompare(a.company.name, 'en', { sensitivity: 'base' }) || byNumber
      case 'newest':
        return b.company.incorporated.localeCompare(a.company.incorporated) || byNumber
      case 'oldest':
        return a.company.incorporated.localeCompare(b.company.incorporated) || byNumber
      case 'capital-high':
        return b.company.paidUpCapitalInr - a.company.paidUpCapitalInr || byNumber
      case 'capital-low':
        return a.company.paidUpCapitalInr - b.company.paidUpCapitalInr || byNumber
      default:
        return byNumber
    }
  })
  return copy
}

export default function App() {
  const { saved, toggleSaved, view, setView } = useDirectoryPreferences()
  const [savedOnly, setSavedOnly] = useState(false)
  const [companies, setCompanies] = useState<Company[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [query, setQuery] = useState('')
  const [recentSearches, setRecentSearches] = useState<string[]>(readRecents)
  const [filters, setFilters] = useState<CompanySearchFilters>(resetCompanyFilters)
  const [sort, setSort] = useState<SortMode>('relevance')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [drawerId, setDrawerId] = useState<string | null>(null)
  const [comparisonOpen, setComparisonOpen] = useState(false)
  const [tipsOpen, setTipsOpen] = useState(false)
  const [toast, setToast] = useState<ToastMessage | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const toastId = useRef(0)
  const toastTimer = useRef<number | null>(null)
  const copyTimer = useRef<number | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoadError(null)
    loadCompanies()
      .then((records) => {
        if (!cancelled) setCompanies(records)
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setLoadError(error instanceof Error ? error.message : 'Company data could not be loaded.')
      })
    return () => {
      cancelled = true
    }
  }, [loadAttempt])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      window.localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* theme still works for this session */
    }
  }, [theme])

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENTS_KEY, JSON.stringify(recentSearches.slice(0, 5)))
    } catch {
      /* recent searches are optional */
    }
  }, [recentSearches])

  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
    },
    [],
  )

  const engine = useMemo(() => (companies.length ? new CompanySearchEngine(companies) : null), [companies])
  const visibleEngine = useMemo(() => {
    if (!savedOnly || !engine) return engine
    return new CompanySearchEngine(companies.filter((company) => saved.has(company.companyNumber)))
  }, [engine, companies, savedOnly, saved])
  const filterOptions = useMemo(() => getCompanyFilterOptions(companies), [companies])
  const searchResponse = useMemo(
    () => visibleEngine?.search(query, filters) ?? null,
    [visibleEngine, query, filters],
  )
  const sortedResults = useMemo(
    () => sortCompanies(searchResponse?.results ?? [], sort),
    [searchResponse, sort],
  )
  const pageCount = Math.max(1, Math.ceil(sortedResults.length / pageSize))
  const safePage = Math.min(page, pageCount)
  const pageResults = sortedResults.slice((safePage - 1) * pageSize, safePage * pageSize)
  const companiesByNumber = useMemo(
    () => new Map(companies.map((company) => [company.companyNumber, company])),
    [companies],
  )
  const drawerCompany = drawerId ? (companiesByNumber.get(drawerId) ?? null) : null
  const compareCompanies = selectedIds
    .map((id) => companiesByNumber.get(id))
    .filter((company): company is Company => Boolean(company))
  const hasFilters = Boolean(filters.state || filters.status)
  const suggestions = useMemo(() => searchResponse?.results.slice(0, 6) ?? [], [searchResponse])
  const fuzzySearch = Boolean(query.trim() && searchResponse?.results[0]?.matchType === 'fuzzy')
  const matchSummary = useMemo(() => {
    const results = searchResponse?.results ?? []
    const exact = results.filter(
      (result) => result.matchType === 'exact-company-number' || result.matchType === 'exact-current-name',
    ).length
    const former = results.filter(
      (result) => result.matchType !== 'fuzzy' && result.matchedField === 'oldName',
    ).length
    const fuzzy = results.filter((result) => result.matchType === 'fuzzy').length
    const related = results.length - exact - former - fuzzy
    return { exact, former, fuzzy, related }
  }, [searchResponse])
  const resultStates = useMemo(
    () => new Set(sortedResults.map((result) => result.company.state)).size,
    [sortedResults],
  )

  useEffect(() => {
    setPage(1)
  }, [query, filters.state, filters.status, sort, pageSize])

  const notify = useCallback((text: string, kind: ToastMessage['kind'] = 'success') => {
    const id = ++toastId.current
    setToast({ id, text, kind })
    if (toastTimer.current !== null) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(
      () => setToast((current) => (current?.id === id ? null : current)),
      2600,
    )
  }, [])

  const commitSearch = useCallback((value: string) => {
    const clean = value.trim().slice(0, 10_000)
    setQuery(clean)
    if (clean)
      setRecentSearches((current) =>
        [clean, ...current.filter((item) => item.toLowerCase() !== clean.toLowerCase())].slice(0, 5),
      )
  }, [])

  const clearRecents = useCallback(() => setRecentSearches([]), [])
  const clearFilters = useCallback(() => {
    setFilters(resetCompanyFilters())
    setSort('relevance')
  }, [])
  const closeDrawer = useCallback(() => setDrawerId(null), [])
  const closeComparison = useCallback(() => setComparisonOpen(false), [])
  const closeTips = useCallback(() => setTipsOpen(false), [])

  const copyCompanyNumber = useCallback(
    async (companyNumber: string) => {
      try {
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(companyNumber)
        else {
          const temporary = document.createElement('textarea')
          temporary.value = companyNumber
          temporary.style.position = 'fixed'
          temporary.style.opacity = '0'
          document.body.append(temporary)
          temporary.select()
          const copied = document.execCommand('copy')
          temporary.remove()
          if (!copied) throw new Error('Clipboard unavailable')
        }
        setCopiedId(companyNumber)
        if (copyTimer.current !== null) window.clearTimeout(copyTimer.current)
        copyTimer.current = window.setTimeout(
          () => setCopiedId((current) => (current === companyNumber ? null : current)),
          1600,
        )
        notify('Registration number copied.')
      } catch {
        notify('Could not copy. Select the registration number and copy it manually.', 'error')
      }
    },
    [notify],
  )

  const toggleCompare = useCallback(
    (companyNumber: string) => {
      setSelectedIds((current) => {
        if (current.includes(companyNumber)) return current.filter((id) => id !== companyNumber)
        if (current.length >= 3) {
          notify('Comparison supports up to three companies.', 'error')
          return current
        }
        return [...current, companyNumber]
      })
    },
    [notify],
  )

  const openDetails = useCallback(
    (companyNumber: string, _trigger: HTMLButtonElement) => setDrawerId(companyNumber),
    [],
  )
  const handleClearSearch = useCallback(() => {
    setQuery('')
    setFilters(resetCompanyFilters())
    setSort('relevance')
  }, [])

  function navigate(toSaved: boolean) {
    setSavedOnly(toSaved)
    setPage(1)
    handleClearSearch()
  }
  const emptyLibrary = savedOnly && !companies.some((company) => saved.has(company.companyNumber))
  return (
    <div id="top" className="app-shell">
      <AppHeader
        onNavigate={navigate}
        savedOnly={savedOnly}
        theme={theme}
        compareCount={selectedIds.length}
        onToggleTheme={() => setTheme((current) => (current === 'light' ? 'dark' : 'light'))}
        onOpenCompare={() => setComparisonOpen(true)}
        onOpenHelp={() => setTipsOpen(true)}
      />
      <main className="main-content">
        <section className="search-hero" aria-labelledby="page-title">
          <div className="hero-copy">
            <h1 id="page-title">{savedOnly ? 'Saved companies' : 'Company Explorer'}</h1>
            <p>
              {savedOnly
                ? 'Search your bookmarks on this device.'
                : engine
                  ? `Discover and compare ${companies.length} companies across ${filterOptions.states.length} Indian states.`
                  : 'Search by current name, former name or registration number.'}
            </p>
          </div>
          <SearchBar
            value={query}
            suggestions={suggestions}
            recentSearches={recentSearches}
            onChange={setQuery}
            onCommit={commitSearch}
            onClearRecents={clearRecents}
          />
          <div className="example-searches">
            {savedOnly ? (
              <button onClick={() => navigate(false)}>Explore all companies</button>
            ) : (
              <>
                <span>Try searching</span>
                {EXAMPLE_SEARCHES.map((example) => (
                  <button
                    key={example.query}
                    title={example.query}
                    onClick={() => commitSearch(example.query)}
                  >
                    {example.label}
                  </button>
                ))}
              </>
            )}
          </div>
        </section>

        {loadError ? (
          <section className="load-error-panel" role="alert">
            <span className="empty-icon error-icon">
              <AlertTriangle size={22} />
            </span>
            <h2>Company data unavailable</h2>
            <p>{loadError}</p>
            <button
              className="primary-action"
              onClick={() => {
                setCompanies([])
                setLoadAttempt((attempt) => attempt + 1)
              }}
            >
              <ArrowRight size={15} /> Retry loading data
            </button>
          </section>
        ) : !engine ? (
          <section className="loading-state" aria-live="polite">
            <LoaderCircle size={20} className="spin" />
            <span>Loading company directory…</span>
          </section>
        ) : (
          <section className="results-section" aria-labelledby="results-title">
            <div className="toolbar">
              <div className="results-heading" aria-live="polite">
                <div>
                  <div className="results-title-line">
                    <h2 id="results-title">
                      {query.trim() ? 'Search results' : savedOnly ? 'Bookmarks' : 'Company directory'}
                    </h2>
                    <span className="result-total">{sortedResults.length}</span>
                  </div>
                  <p className={query.trim() || hasFilters ? 'query-caption' : 'sr-only'}>
                    {query.trim()
                      ? `Results for “${query.trim().slice(0, 96)}${query.trim().length > 96 ? '…' : ''}”`
                      : `${sortedResults.length.toLocaleString('en-IN')} companies across ${resultStates.toLocaleString('en-IN')} ${resultStates === 1 ? 'state' : 'states'}`}
                  </p>
                  {query.trim() && sortedResults.length > 0 && (
                    <div className="match-summary" aria-label="Search match summary">
                      {matchSummary.exact > 0 && (
                        <span>
                          <strong>{matchSummary.exact}</strong> exact{' '}
                          {matchSummary.exact === 1 ? 'match' : 'matches'}
                        </span>
                      )}
                      {matchSummary.former > 0 && (
                        <span>
                          <strong>{matchSummary.former}</strong> former-name{' '}
                          {matchSummary.former === 1 ? 'match' : 'matches'}
                        </span>
                      )}
                      {matchSummary.related > 0 && (
                        <span>
                          <strong>{matchSummary.related}</strong> related{' '}
                          {matchSummary.related === 1 ? 'match' : 'matches'}
                        </span>
                      )}
                      {matchSummary.fuzzy > 0 && (
                        <span>
                          <strong>{matchSummary.fuzzy}</strong> fuzzy{' '}
                          {matchSummary.fuzzy === 1 ? 'match' : 'matches'}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <FilterBar
                options={filterOptions}
                filters={filters}
                sort={sort}
                onFiltersChange={setFilters}
                onSortChange={setSort}
                onClear={clearFilters}
              />
              <div className="view-toggle" role="group" aria-label="Result layout">
                <button
                  title="Grid view"
                  aria-label="Grid view"
                  aria-pressed={view === 'grid'}
                  onClick={() => setView('grid')}
                >
                  <LayoutGrid size={18} />
                </button>
                <button
                  title="List view"
                  aria-label="List view"
                  aria-pressed={view === 'list'}
                  onClick={() => setView('list')}
                >
                  <List size={19} />
                </button>
              </div>
            </div>

            {fuzzySearch && (
              <div className="fuzzy-notice" role="status">
                <Sparkles size={15} />
                <span>
                  Showing similar matches for “{query.trim().slice(0, 100)}
                  {query.trim().length > 100 ? '…' : ''}”
                </span>
              </div>
            )}

            {sortedResults.length ? (
              <>
                <div className="company-list" data-view={view} aria-label="Company results">
                  {pageResults.map((result) => (
                    <CompanyCard
                      key={result.company.companyNumber}
                      result={result}
                      saved={saved.has(result.company.companyNumber)}
                      onSave={toggleSaved}
                      selected={selectedIds.includes(result.company.companyNumber)}
                      copied={copiedId === result.company.companyNumber}
                      onCopy={copyCompanyNumber}
                      onDetails={openDetails}
                      onCompare={toggleCompare}
                    />
                  ))}
                </div>
                <Pagination
                  total={sortedResults.length}
                  page={safePage}
                  pageSize={pageSize}
                  onPageChange={(next) => {
                    setPage(next)
                    document
                      .querySelector('.results-section')
                      ?.scrollIntoView?.({ block: 'start', behavior: 'instant' })
                  }}
                  onPageSizeChange={setPageSize}
                />
              </>
            ) : emptyLibrary ? (
              <div className="empty-state">
                <div className="empty-icon">
                  <Bookmark size={24} />
                </div>
                <h2>No saved companies yet</h2>
                <p>Use the bookmark on a company card to save it here.</p>
                <div className="empty-actions">
                  <button className="primary-action" onClick={() => navigate(false)}>
                    Browse companies
                  </button>
                </div>
              </div>
            ) : (
              <div className="empty-state">
                <div className="empty-icon">
                  <FileSearch2 size={24} />
                </div>
                <h2>{hasFilters ? 'No companies match these filters' : 'No matching companies'}</h2>
                <p>
                  {hasFilters
                    ? 'Try removing a state or status filter to broaden your results.'
                    : 'Check the spelling, search with fewer words, or try a registration number.'}
                </p>
                <div className="empty-actions">
                  {hasFilters && (
                    <button className="secondary-action" onClick={clearFilters}>
                      Clear filters
                    </button>
                  )}
                  {query && (
                    <button className="primary-action" onClick={handleClearSearch}>
                      Reset search
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>
        )}
        <footer className="page-footer">
          <span>FileSure Company Explorer · Fictional company records</span>
          <span>Independent assessment prototype</span>
        </footer>
      </main>

      {drawerCompany && (
        <CompanyDetailsDrawer
          company={drawerCompany}
          copied={copiedId === drawerCompany.companyNumber}
          selected={selectedIds.includes(drawerCompany.companyNumber)}
          onClose={closeDrawer}
          onCopy={copyCompanyNumber}
          onCompare={toggleCompare}
        />
      )}
      {comparisonOpen && compareCompanies.length > 0 && (
        <ComparisonDialog
          companies={compareCompanies}
          onClose={closeComparison}
          onRemove={toggleCompare}
          onClear={() => {
            setSelectedIds([])
            setComparisonOpen(false)
          }}
        />
      )}
      {tipsOpen && <SearchTipsDialog onClose={closeTips} />}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  )
}
