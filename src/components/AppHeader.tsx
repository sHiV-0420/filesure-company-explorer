import { Bookmark, Building2, CircleHelp, GitCompareArrows, Moon, Sun } from 'lucide-react'

interface AppHeaderProps {
  savedOnly: boolean
  onNavigate: (savedOnly: boolean) => void
  theme: 'light' | 'dark'
  compareCount: number
  onToggleTheme: () => void
  onOpenCompare: () => void
  onOpenHelp: () => void
}

export function AppHeader({
  savedOnly,
  onNavigate,
  theme,
  compareCount,
  onToggleTheme,
  onOpenCompare,
  onOpenHelp,
}: AppHeaderProps) {
  return (
    <header className="app-header">
      <div className="header-inner">
        <a
          className="brand"
          href="#top"
          onClick={() => onNavigate(false)}
          aria-label="FileSure Company Explorer home"
        >
          <img src="/favicon.svg" width="35" height="38" alt="" />
          <strong>
            File<span>Sure</span>
          </strong>
        </a>
        <nav className="sections" aria-label="Directory">
          <button aria-label="Explore" aria-pressed={!savedOnly} onClick={() => onNavigate(false)}>
            <Building2 size={18} />
            <span>Explore</span>
          </button>
          <button aria-label="Saved companies" aria-pressed={savedOnly} onClick={() => onNavigate(true)}>
            <Bookmark size={18} />
            <span>Saved</span>
          </button>
        </nav>
        <nav className="header-actions" aria-label="Application tools">
          <button
            className="header-button compare-header-button"
            onClick={onOpenCompare}
            disabled={!compareCount}
            aria-label={`Compare ${compareCount} selected companies`}
          >
            <GitCompareArrows size={16} />
            <span>Compare</span>
            <span className="count-pill">{compareCount}</span>
          </button>
          <button className="icon-button" onClick={onOpenHelp} aria-label="Search tips" title="Search tips">
            <CircleHelp size={18} />
          </button>
          <button
            className="icon-button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            title={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </nav>
      </div>
    </header>
  )
}
