import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import companiesCsv from '../companies.csv?raw'
import App from './App'
import { parseCompaniesCsv } from './data/loadCompanies'
import { formatCompanyDate, formatFullINR } from './utils/companyDisplay'

const expectedCompanies = parseCompaniesCsv(companiesCsv)

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response(companiesCsv, { status: 200 }))))
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function readyApp() {
  render(<App />)
  await screen.findByRole('heading', { name: 'Company directory' })
}

function searchInput() {
  return screen.getByRole('combobox', { name: 'Search companies' })
}

function changeSearch(value: string) {
  fireEvent.change(searchInput(), { target: { value } })
}

describe('FileSure Company Explorer UI integration', () => {
  it('loads the actual directory and paginates the initial browse state', async () => {
    await readyApp()
    expect(document.querySelector('.results-heading')?.textContent).toContain('600 companies across 10 states')
    expect(document.querySelectorAll('.company-card')).toHaveLength(10)
    expect(document.querySelector('.pagination-info')?.textContent).toContain('of 600 companies')
  })

  it('shows exact current-name results without collapsing duplicates', async () => {
    await readyApp()
    changeSearch('Manthan Logistics Private Limited')
    await waitFor(() => expect(document.querySelectorAll('[data-company-number]')).toHaveLength(6))
    expect(document.querySelector('.match-summary')?.textContent).toContain('5 exact matches')
    expect(document.querySelector('.match-summary')?.textContent).toContain('1 related match')
    for (const number of ['U16488TG1997PTC100685', 'U41667KA1994PTC104110', 'U36240MH2012PTC125756', 'U10578RJ2006PTC147813', 'U98736TG2000PTC157129']) {
      expect(document.querySelector(`[data-company-number="${number}"]`)).toBeInTheDocument()
    }
  })

  it('finds companies through a former name', async () => {
    await readyApp()
    changeSearch('Harbourly Electricals Private Limited')
    await waitFor(() => expect(document.querySelector('[data-company-number="U16488TG1997PTC100685"]')).toBeInTheDocument())
    expect(document.querySelector('.former-name')).toHaveTextContent('Formerly')
  })

  it('shows a truthful fuzzy-match notice for typo recovery', async () => {
    await readyApp()
    changeSearch('Manthn Logistcs')
    expect(await screen.findByText('Showing similar matches for “Manthn Logistcs”')).toBeInTheDocument()
    expect(document.querySelector('.match-summary')?.textContent).toContain('6 fuzzy matches')
    expect(document.querySelector('[data-company-number="U16488TG1997PTC100685"]')).toBeInTheDocument()
  })

  it('combines the search with state and status controls', async () => {
    await readyApp()
    changeSearch('Manthan Logistics')
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by state' }), { target: { value: 'Karnataka' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by company status' }), { target: { value: 'Active' } })
    await waitFor(() => expect(document.querySelectorAll('[data-company-number]')).toHaveLength(1))
    expect(document.querySelector('[data-company-number="U41667KA1994PTC104110"]')).toBeInTheDocument()
  })

  it('clears all selected filters and sort state', async () => {
    await readyApp()
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by state' }), { target: { value: 'Karnataka' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort results' }), { target: { value: 'name-desc' } })
    fireEvent.click(screen.getByRole('button', { name: /Clear all/ }))
    expect(screen.getByRole('combobox', { name: 'Filter by state' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Sort results' })).toHaveValue('relevance')
  })

  it('sorts company names in descending order', async () => {
    await readyApp()
    fireEvent.change(screen.getByRole('combobox', { name: 'Sort results' }), { target: { value: 'name-desc' } })
    const names = [...document.querySelectorAll('.company-title-line h3')].map((node) => node.textContent ?? '')
    expect(names[0].localeCompare(names[1], 'en', { sensitivity: 'base' })).toBeGreaterThanOrEqual(0)
  })

  it('moves between pages and page sizes', async () => {
    await readyApp()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Companies per page' }), { target: { value: '25' } })
    await waitFor(() => expect(document.querySelectorAll('[data-company-number]')).toHaveLength(25))
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
  })

  it('resets an out-of-range page when filters change', async () => {
    await readyApp()
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page'))
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by state' }), { target: { value: 'Karnataka' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page'))
    expect(document.querySelectorAll('[data-company-number]')).toHaveLength(10)
    expect([...document.querySelectorAll('.company-state')].every((node) => node.textContent?.includes('Karnataka'))).toBe(true)
  })

  it('applies every sort mode using all dataset values and stable registration ties', async () => {
    await readyApp()
    const sort = screen.getByRole('combobox', { name: 'Sort results' })
    const cases = [
      ['name-asc', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }) || a.companyNumber.localeCompare(b.companyNumber, 'en')],
      ['name-desc', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => b.name.localeCompare(a.name, 'en', { sensitivity: 'base' }) || a.companyNumber.localeCompare(b.companyNumber, 'en')],
      ['newest', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => b.incorporated.localeCompare(a.incorporated) || a.companyNumber.localeCompare(b.companyNumber, 'en')],
      ['oldest', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => a.incorporated.localeCompare(b.incorporated) || a.companyNumber.localeCompare(b.companyNumber, 'en')],
      ['capital-high', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => b.paidUpCapitalInr - a.paidUpCapitalInr || a.companyNumber.localeCompare(b.companyNumber, 'en')],
      ['capital-low', (a: typeof expectedCompanies[number], b: typeof expectedCompanies[number]) => a.paidUpCapitalInr - b.paidUpCapitalInr || a.companyNumber.localeCompare(b.companyNumber, 'en')],
    ] as const
    for (const [value, compare] of cases) {
      fireEvent.change(sort, { target: { value } })
      const expected = [...expectedCompanies].sort(compare).slice(0, 10).map((company) => company.companyNumber)
      await waitFor(() => expect([...document.querySelectorAll<HTMLElement>('[data-company-number]')].map((card) => card.dataset.companyNumber)).toEqual(expected))
    }
  })

  it('opens the seven-field details drawer and closes it with Escape', async () => {
    await readyApp()
    const firstCard = document.querySelector<HTMLElement>('.company-card')!
    const source = expectedCompanies.find((company) => company.companyNumber === firstCard.dataset.companyNumber)!
    const detailsButton = within(firstCard).getByRole('button', { name: 'Details' })
    detailsButton.focus()
    fireEvent.click(detailsButton)
    const dialog = await screen.findByRole('dialog')
    expect(document.body.style.overflow).toBe('hidden')
    const focusables = [...dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex="0"]')]
    expect(focusables[0]).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true })
    expect(focusables.at(-1)).toHaveFocus()
    fireEvent.keyDown(window, { key: 'Tab' })
    expect(focusables[0]).toHaveFocus()
    expect(within(dialog).getByText('Company name')).toBeInTheDocument()
    expect(within(dialog).getByText('Registration number')).toBeInTheDocument()
    expect(within(dialog).getByText('Paid-up capital')).toBeInTheDocument()
    expect(within(dialog).getByText(source.companyNumber)).toBeInTheDocument()
    expect(within(dialog).getAllByText(source.name).length).toBeGreaterThan(0)
    expect(within(dialog).getByText(source.oldName || 'No former name recorded')).toBeInTheDocument()
    expect(within(dialog).getByText(source.state)).toBeInTheDocument()
    expect(within(dialog).getByText(formatCompanyDate(source.incorporated))).toBeInTheDocument()
    expect(within(dialog).getByText(formatFullINR(source.paidUpCapitalInr))).toBeInTheDocument()
    expect(within(dialog).getByText(source.status)).toBeInTheDocument()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(document.body.style.overflow).toBe('')
    expect(detailsButton).toHaveFocus()
  })

  it('adds companies to comparison and renders all dataset fields', async () => {
    await readyApp()
    const cards = [...document.querySelectorAll<HTMLElement>('.company-card')].slice(0, 2)
    for (const card of cards) fireEvent.click(within(card).getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Compare 2 selected companies' }))
    const dialog = await screen.findByRole('dialog', { name: /Compare companies/ })
    expect(within(dialog).getByText('Registration number')).toBeInTheDocument()
    expect(within(dialog).getByText('Former name')).toBeInTheDocument()
    expect(within(dialog).getByText('Paid-up capital')).toBeInTheDocument()
    expect(within(dialog).getAllByText('Differs')).not.toHaveLength(0)
  })

  it('keeps selected company identities across pages and search changes', async () => {
    await readyApp()
    const first = document.querySelector<HTMLElement>('.company-card')!
    const firstId = first.dataset.companyNumber!
    fireEvent.click(within(first).getByRole('checkbox'))
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page'))
    const second = document.querySelector<HTMLElement>('.company-card')!
    const secondId = second.dataset.companyNumber!
    fireEvent.click(within(second).getByRole('checkbox'))
    changeSearch('Manthan')
    expect(screen.getByRole('button', { name: 'Compare 2 selected companies' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Compare 2 selected companies' }))
    const dialog = await screen.findByRole('dialog', { name: /Compare companies/ })
    expect(within(dialog).getAllByText(firstId)).not.toHaveLength(0)
    expect(within(dialog).getAllByText(secondId)).not.toHaveLength(0)
  })

  it('compares same-name records by unique registration number and source values', async () => {
    await readyApp()
    changeSearch('Manthan Logistics Private Limited')
    await waitFor(() => expect(document.querySelectorAll('[data-company-number]')).toHaveLength(6))
    const matching = expectedCompanies.filter((company) => company.name === 'Manthan Logistics Private Limited')
    for (const number of matching.slice(0, 2).map((company) => company.companyNumber)) {
      const card = document.querySelector<HTMLElement>(`[data-company-number="${number}"]`)!
      fireEvent.click(within(card).getByRole('checkbox'))
    }
    fireEvent.click(screen.getByRole('button', { name: 'Compare 2 selected companies' }))
    const dialog = await screen.findByRole('dialog', { name: /Compare companies/ })
    for (const company of matching.slice(0, 2)) {
      expect(within(dialog).getAllByText(company.companyNumber)).not.toHaveLength(0)
      expect(within(dialog).getAllByText(company.name).length).toBeGreaterThan(0)
      expect(within(dialog).getByText(company.state)).toBeInTheDocument()
      expect(within(dialog).getByText(formatCompanyDate(company.incorporated))).toBeInTheDocument()
      expect(within(dialog).getByText(formatFullINR(company.paidUpCapitalInr))).toBeInTheDocument()
    }
    expect(within(dialog).getAllByText('Differs').length).toBeGreaterThan(0)
  })

  it('caps comparison at three distinct companies', async () => {
    await readyApp()
    const cards = [...document.querySelectorAll<HTMLElement>('.company-card')].slice(0, 4)
    for (const card of cards) fireEvent.click(within(card).getByRole('checkbox'))
    expect(screen.getByRole('button', { name: 'Compare 3 selected companies' })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('Comparison supports up to three companies.')
  })

  it('persists the selected theme', async () => {
    await readyApp()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
    expect(window.localStorage.getItem('filesure-company-explorer-theme')).toBe('dark')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'light')
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    cleanup()
    render(<App />)
    await screen.findByRole('heading', { name: 'Company directory' })
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('shows a useful no-results state and can reset the query', async () => {
    await readyApp()
    changeSearch('xyzabc123')
    expect(await screen.findByRole('heading', { name: 'No matching companies' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reset search' }))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Company directory' })).toBeInTheDocument())
  })

  it('distinguishes an empty filtered state and clears its filters', async () => {
    await readyApp()
    changeSearch('xyzabc123')
    fireEvent.change(screen.getByRole('combobox', { name: 'Filter by state' }), { target: { value: 'Karnataka' } })
    expect(await screen.findByRole('heading', { name: 'No companies match these filters' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(await screen.findByRole('heading', { name: 'No matching companies' })).toBeInTheDocument()
  })

  it('copies registration numbers and reports success', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await readyApp()
    const copy = screen.getAllByRole('button', { name: /Copy registration number/ })[0]
    fireEvent.click(copy)
    await waitFor(() => expect(writeText).toHaveBeenCalled())
    expect(await screen.findByRole('status')).toHaveTextContent('Registration number copied.')
  })

  it('reports clipboard failure without throwing', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('permission denied'))
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
    await readyApp()
    fireEvent.click(screen.getAllByRole('button', { name: /Copy registration number/ })[0])
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not copy')
  })

  it('keeps at most five intentional recent searches and clears the history', async () => {
    await readyApp()
    for (const value of ['Manthan', 'Harbourly', 'U16488TG1997PTC100685', 'Quillon', 'Westbrooke', 'Kaveriya']) {
      fireEvent.change(searchInput(), { target: { value } })
      fireEvent.keyDown(searchInput(), { key: 'Enter' })
    }
    const recents = JSON.parse(window.localStorage.getItem('filesure-company-explorer-recent-searches') ?? '[]') as string[]
    expect(recents).toEqual(['Kaveriya', 'Westbrooke', 'Quillon', 'U16488TG1997PTC100685', 'Harbourly'])
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }))
    fireEvent.click(searchInput())
    await screen.findByRole('listbox', { name: 'Recent searches' })
    fireEvent.click(await screen.findByRole('button', { name: 'Clear' }))
    expect(window.localStorage.getItem('filesure-company-explorer-recent-searches')).toBe('[]')
  })

  it('continues when browser localStorage is restricted', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('blocked', 'SecurityError') })
    await readyApp()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  it('formats dates without changing the source calendar day', () => {
    expect(formatCompanyDate('1997-10-23')).toBe('23 Oct 1997')
    for (const company of expectedCompanies) expect(formatCompanyDate(company.incorporated)).not.toBe('Invalid Date')
  })

  it('supports the Ctrl+K shortcut and keyboard suggestion selection', async () => {
    await readyApp()
    expect(document.querySelector('.shortcut-hint')).toHaveAttribute('aria-label', 'Control K shortcut')
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(searchInput()).toHaveFocus()
    fireEvent.change(searchInput(), { target: { value: 'Manthan Logistics' } })
    await screen.findByRole('listbox', { name: 'Company suggestions' })
    const suggestionName = document.querySelector('#company-suggestion-0 strong')?.textContent ?? ''
    fireEvent.keyDown(searchInput(), { key: 'ArrowDown' })
    fireEvent.keyDown(searchInput(), { key: 'Enter' })
    expect(searchInput()).toHaveValue(suggestionName)
    expect(JSON.parse(window.localStorage.getItem('filesure-company-explorer-recent-searches') ?? '[]')).toContain(suggestionName)
  })

  it('closes the suggestions popup with Escape', async () => {
    await readyApp()
    fireEvent.focus(searchInput())
    fireEvent.change(searchInput(), { target: { value: 'Manthan' } })
    await screen.findByRole('listbox', { name: 'Company suggestions' })
    fireEvent.keyDown(searchInput(), { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument())
  })

  it('remains responsive through rapid query replacement and clearing', async () => {
    await readyApp()
    const input = searchInput()
    fireEvent.focus(input)
    for (const query of ['M', 'Man', 'Manthn Logistcs', 'Harbourly', 'U16488TG1997PTC100685', '']) {
      fireEvent.change(input, { target: { value: query } })
    }
    await waitFor(() => expect(document.querySelectorAll('.company-card')).toHaveLength(10))
    expect(document.querySelector('.results-heading')?.textContent).toContain('600 companies across 10 states')
  })

  it('shows the Command shortcut on macOS', async () => {
    Object.defineProperty(window.navigator, 'platform', { configurable: true, value: 'MacIntel' })
    await readyApp()
    expect(document.querySelector('.shortcut-hint')).toHaveAttribute('aria-label', 'Command K shortcut')
    fireEvent.keyDown(window, { key: 'k', metaKey: true })
    expect(searchInput()).toHaveFocus()
  })

  it('opens the search tips dialog and closes it from its action', async () => {
    await readyApp()
    fireEvent.click(screen.getByRole('button', { name: 'Search tips' }))
    const dialog = await screen.findByRole('dialog', { name: 'Find a company faster' })
    expect(within(dialog).getByText(/former names/i)).toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Got it' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('does not crash on a 10,000-character UI query', async () => {
    await readyApp()
    changeSearch('z'.repeat(10_000))
    expect(await screen.findByRole('heading', { name: 'No matching companies' })).toBeInTheDocument()
  })

  it('shows a dataset loading error and retries successfully', async () => {
    const request = vi.mocked(fetch)
    request.mockRejectedValueOnce(new Error('Temporary data error'))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Company data unavailable' })).toBeInTheDocument()
    expect(screen.getByText('Temporary data error')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading data' }))
    expect(await screen.findByRole('heading', { name: 'Company directory' })).toBeInTheDocument()
  })
})

describe('Directory views and bookmarks', () => {
  it('saves a single registration among identical names, survives reload and supports removal', async () => {
    await readyApp()
    changeSearch('Manthan Logistics Private Limited')
    const savedId = 'U16488TG1997PTC100685'
    const button = () => screen.getByRole('button', {name:'Save company '+savedId})
    fireEvent.click(button())
    expect(button()).toHaveAttribute('aria-pressed','true')
    cleanup()
    await readyApp()
    fireEvent.click(screen.getByRole('button', {name:'Saved companies'}))
    expect(document.querySelectorAll('.company-card')).toHaveLength(1)
    expect(document.querySelector('.company-card')).toHaveAttribute('data-company-number',savedId)
    changeSearch('Harbourly Electricals Private Limited')
    expect(document.querySelector('.former-name')).toHaveTextContent('Harbourly Electricals')
    fireEvent.click(button())
    expect(screen.getByText('No saved companies yet')).toBeInTheDocument()
    fireEvent.click(screen.getByText('Browse companies'))
    expect(document.querySelectorAll('.company-card')).toHaveLength(10)
  })

  it('switches layouts without losing the query or comparison and remembers the choice', async () => {
    await readyApp()
    changeSearch('Manthan Logistics Private Limited')
    const first = screen.getAllByRole('checkbox')[0]
    fireEvent.click(first)
    fireEvent.click(screen.getByRole('button', {name:'List view'}))
    expect(first).toBeChecked()
    expect(searchInput()).toHaveValue('Manthan Logistics Private Limited')
    expect(document.querySelector('.company-list')).toHaveAttribute('data-view','list')
    cleanup()
    await readyApp()
    expect(screen.getByRole('button',{name:'List view'})).toHaveAttribute('aria-pressed','true')
    fireEvent.click(screen.getByRole('button', {name:'Grid view'}))
    expect(document.querySelector('.company-list')).toHaveAttribute('data-view','grid')
  })
})
