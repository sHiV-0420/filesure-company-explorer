import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  total: number
  page: number
  pageSize: number
  onPageChange: (page: number) => void
  onPageSizeChange: (size: number) => void
}

export function Pagination({ total, page, pageSize, onPageChange, onPageSizeChange }: PaginationProps) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  const start = total ? (page - 1) * pageSize + 1 : 0
  const end = Math.min(page * pageSize, total)
  const visible = Array.from(new Set([1, page - 1, page, page + 1, pages].filter((number) => number >= 1 && number <= pages)))
  return (
    <div className="pagination-wrap">
      <p className="pagination-info">Showing <strong>{start}–{end}</strong> of <strong>{total}</strong> companies</p>
      <div className="pagination-controls">
        <label className="page-size-label">Rows <select aria-label="Companies per page" value={pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}><option value={10}>10</option><option value={25}>25</option><option value={50}>50</option></select></label>
        <div className="page-buttons"><button className="page-arrow" disabled={page <= 1} onClick={() => onPageChange(page - 1)} aria-label="Previous page"><ChevronLeft size={17} /></button>{visible.map((number, index) => <span className="page-slot" key={number}>{index > 0 && number - visible[index - 1] > 1 && <span className="page-ellipsis">…</span>}<button className={`page-number ${page === number ? 'page-current' : ''}`} aria-current={page === number ? 'page' : undefined} aria-label={`Page ${number}`} onClick={() => onPageChange(number)}>{number}</button></span>)}<button className="page-arrow" disabled={page >= pages} onClick={() => onPageChange(page + 1)} aria-label="Next page"><ChevronRight size={17} /></button></div>
      </div>
    </div>
  )
}
