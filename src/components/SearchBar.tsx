import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Building2, Clock3, Command, Search, X } from 'lucide-react'
import type { CompanySearchResult } from '../search'

interface SearchBarProps {
  value: string
  suggestions: CompanySearchResult[]
  recentSearches: string[]
  onChange: (value: string) => void
  onCommit: (value: string) => void
  onClearRecents: () => void
}

export function SearchBar({
  value,
  suggestions,
  recentSearches,
  onChange,
  onCommit,
  onClearRecents,
}: SearchBarProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [focused, setFocused] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform)
  const showSuggestions = focused && (value.trim() ? suggestions.length > 0 : recentSearches.length > 0)

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        inputRef.current?.focus()
      }
      if (event.key === 'Escape') {
        if (event.target === inputRef.current) event.preventDefault()
        setFocused(false)
        inputRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onShortcut)
    return () => window.removeEventListener('keydown', onShortcut)
  }, [])

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    const itemCount = value.trim() ? suggestions.length : recentSearches.length
    if (event.key === 'ArrowDown' && itemCount) {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % itemCount)
    } else if (event.key === 'ArrowUp' && itemCount) {
      event.preventDefault()
      setActiveIndex((index) => (index <= 0 ? itemCount - 1 : index - 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      if (!value.trim()) {
        const recent = recentSearches[activeIndex]
        if (recent) onCommit(recent)
      } else if (activeIndex >= 0 && suggestions[activeIndex]) {
        const company = suggestions[activeIndex].company
        onCommit(company.companyNumber === value.trim() ? company.companyNumber : company.name)
      } else {
        onCommit(value.trim())
      }
      setFocused(false)
      inputRef.current?.blur()
    }
  }

  const chooseSuggestion = (result: CompanySearchResult) => {
    onCommit(result.company.name)
    setFocused(false)
    inputRef.current?.blur()
  }

  return (
    <div className="search-area">
      <div className={`search-box ${focused ? 'search-box-focused' : ''}`}>
        <Search size={21} className="search-symbol" aria-hidden="true" />
        <input
          ref={inputRef}
          id="company-search"
          type="search"
          role="combobox"
          aria-label="Search companies"
          aria-autocomplete="list"
          aria-expanded={showSuggestions}
          aria-controls="company-search-suggestions"
          aria-activedescendant={
            showSuggestions && activeIndex >= 0 ? `company-suggestion-${activeIndex}` : undefined
          }
          placeholder="Name, former name or CIN"
          value={value}
          maxLength={10_000}
          onChange={(event) => {
            onChange(event.target.value)
            setActiveIndex(-1)
            setFocused(true)
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 130)}
          onKeyDown={onKeyDown}
        />
        {value && (
          <button
            className="search-clear"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onChange('')
              inputRef.current?.focus()
            }}
            aria-label="Clear search"
          >
            <X size={17} />
          </button>
        )}
        <span className="shortcut-hint" aria-label={`${isMac ? 'Command' : 'Control'} K shortcut`}>
          {isMac ? (
            <>
              <Command size={13} /> K
            </>
          ) : (
            <>
              <kbd>Ctrl</kbd>
              <span>+</span>
              <kbd>K</kbd>
            </>
          )}
        </span>
        <button
          type="button"
          className="submit-search"
          onClick={() => {
            setFocused(false)
            setActiveIndex(-1)
            onCommit(value)
            document.querySelector('.results-section')?.scrollIntoView?.({ block: 'start' })
          }}
        >
          Search
        </button>
      </div>

      {showSuggestions && (
        <div
          className="suggestions-popover"
          id="company-search-suggestions"
          role="listbox"
          aria-label={value.trim() ? 'Company suggestions' : 'Recent searches'}
        >
          {value.trim() ? (
            suggestions.slice(0, 6).map((result, index) => (
              <button
                id={`company-suggestion-${index}`}
                role="option"
                aria-selected={activeIndex === index}
                className={`suggestion-row ${activeIndex === index ? 'suggestion-active' : ''}`}
                key={result.company.companyNumber}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => chooseSuggestion(result)}
              >
                <span className="suggestion-icon">
                  <Building2 size={16} />
                </span>
                <span className="suggestion-copy">
                  <strong>{result.company.name}</strong>
                  <small>
                    {result.company.companyNumber} · {result.company.state}
                  </small>
                </span>
                <ArrowUpRight size={15} className="suggestion-arrow" />
              </button>
            ))
          ) : (
            <>
              <div className="suggestion-heading">
                <span>
                  <Clock3 size={14} /> Recent searches
                </span>
                <button onMouseDown={(event) => event.preventDefault()} onClick={onClearRecents}>
                  Clear
                </button>
              </div>
              {recentSearches.map((recent, index) => (
                <button
                  id={`company-suggestion-${index}`}
                  role="option"
                  aria-selected={activeIndex === index}
                  className={`recent-row ${activeIndex === index ? 'suggestion-active' : ''}`}
                  key={`${recent}-${index}`}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => {
                    onCommit(recent)
                    setFocused(false)
                  }}
                >
                  <Search size={14} />
                  {recent}
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  )
}
