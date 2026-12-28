import { useEffect, useState } from 'react'

const savedKey = 'filesure-company-explorer-saved'
const viewKey = 'filesure-company-explorer-view'
export type DirectoryView = 'grid' | 'list'

function readSaved(): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(savedKey) ?? '[]')
    if (Array.isArray(stored)) return new Set(stored.filter((id) => typeof id === 'string'))
  } catch {
    /* Private or disabled storage. */
  }
  return new Set()
}

export function useDirectoryPreferences() {
  const [saved, setSaved] = useState(readSaved)
  const [view, setView] = useState<DirectoryView>(() => {
    try {
      return localStorage.getItem(viewKey) === 'list' ? 'list' : 'grid'
    } catch {
      return 'grid'
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(savedKey, JSON.stringify([...saved]))
    } catch {
      /* Keep in memory. */
    }
  }, [saved])
  useEffect(() => {
    try {
      localStorage.setItem(viewKey, view)
    } catch {
      /* Keep in memory. */
    }
  }, [view])
  function toggleSaved(id: string) {
    setSaved((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }
  return { saved, toggleSaved, view, setView }
}
