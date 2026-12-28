import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, test } from '@playwright/test'

const screenshotDir = resolve(process.cwd(), 'docs/screenshots')
mkdirSync(screenshotDir, { recursive: true })

async function loaded(page: import('@playwright/test').Page) {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Company directory' })).toBeVisible()
  await expect(page.locator('.company-card')).toHaveCount(10)
}

async function settleAnimations(page: import('@playwright/test').Page) {
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished.catch(() => undefined))))
}

test('captures the required real browser UI states', async ({ page }) => {
  const runtimeErrors: string[] = []
  page.on('pageerror', (error) => runtimeErrors.push(error.message))
  page.on('console', (message) => { if (message.type() === 'error') runtimeErrors.push(message.text()) })
  page.on('response', (response) => { if (response.status() >= 400) runtimeErrors.push(`${response.status()} ${response.url()}`) })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await loaded(page)
  await page.screenshot({ path: resolve(screenshotDir, 'desktop-initial.png'), fullPage: true })

  const search = page.getByRole('combobox', { name: 'Search companies' })
  await search.fill('Manthan Logistics Private Limited')
  await expect(page.locator('[data-company-number="U16488TG1997PTC100685"]')).toBeVisible()
  await search.blur()
  await expect(page.getByRole('listbox')).toBeHidden()
  await page.screenshot({ path: resolve(screenshotDir, 'desktop-search-results.png'), fullPage: true })

  await search.fill('Harbourly Electricals Private Limited')
  await expect(page.locator('[data-company-number="U16488TG1997PTC100685"]')).toBeVisible()
  await search.blur()
  await expect(page.getByRole('listbox')).toBeHidden()
  await page.screenshot({ path: resolve(screenshotDir, 'former-name-search.png'), fullPage: true })

  await search.fill('Manthn Logistcs')
  await expect(page.getByText('Showing similar matches for “Manthn Logistcs”')).toBeVisible()
  await search.blur()
  await expect(page.getByRole('listbox')).toBeHidden()
  await page.screenshot({ path: resolve(screenshotDir, 'fuzzy-search.png'), fullPage: true })

  await page.getByRole('button', { name: 'Clear search' }).click()
  await page.locator('.company-card').first().getByRole('button', { name: 'Details' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await settleAnimations(page)
  await page.screenshot({ path: resolve(screenshotDir, 'company-details-drawer.png') })
  await page.keyboard.press('Escape')

  const cards = page.locator('.company-card')
  await cards.nth(0).getByRole('checkbox').check()
  await cards.nth(1).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Compare 2 selected companies' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await settleAnimations(page)
  await page.screenshot({ path: resolve(screenshotDir, 'company-comparison.png') })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Compare 2 selected companies' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Clear comparison' }).click()

  await page.getByRole('combobox', { name: 'Search companies' }).fill('xyzabc123')
  await expect(page.getByRole('heading', { name: 'No matching companies' })).toBeVisible()
  await page.screenshot({ path: resolve(screenshotDir, 'empty-results.png'), fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Reset search' }).click()
  await expect(page.getByRole('heading', { name: 'Company directory' })).toBeVisible()
  await page.screenshot({ path: resolve(screenshotDir, 'mobile-layout.png'), fullPage: true })

  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.screenshot({ path: resolve(screenshotDir, 'dark-mode.png'), fullPage: true })
  expect(runtimeErrors).toEqual([])
})

test('keeps the document within the viewport at requested widths in both themes', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    for (const width of [320, 375, 390, 430, 768, 1024, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 })
      await loaded(page)
      const currentTheme = await page.locator('html').getAttribute('data-theme')
      if (currentTheme !== theme) {
        await page.getByRole('button', { name: `Switch to ${theme} theme` }).click()
      }
      const measurements = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        scroll: document.documentElement.scrollWidth,
      }))
      expect(measurements.scroll, `${theme} horizontal overflow at ${width}px: ${JSON.stringify(measurements)}`).toBeLessThanOrEqual(measurements.viewport)
      if ([375, 768, 1440, 1920].includes(width)) {
        await page.screenshot({ path: resolve(screenshotDir, `refinement-${width}-${theme}.png`), fullPage: true })
      }
    }
  }
  for (const theme of ['light', 'dark'] as const) {
    for (const viewport of [{ width: 430, height: 932 }, { width: 932, height: 430 }]) {
      await page.setViewportSize(viewport)
      await loaded(page)
      const currentTheme = await page.locator('html').getAttribute('data-theme')
      if (currentTheme !== theme) await page.getByRole('button', { name: `Switch to ${theme} theme` }).click()
      const widths = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
      expect(widths.scroll, `${theme} overflow at ${viewport.width}x${viewport.height}`).toBeLessThanOrEqual(widths.viewport)
    }
  }
})

test('reaches every company exactly once for all supported page sizes', async ({ page }) => {
  test.setTimeout(150_000) // Traverse 96 pages with real clicks on slower runners.
  await page.setViewportSize({ width: 1366, height: 900 })
  await loaded(page)
  const pageSize = page.getByRole('combobox', { name: 'Companies per page' })
  const cards = page.locator('[data-company-number]')
  const next = page.getByRole('button', { name: 'Next page' })
  for (const size of [10, 25, 50]) {
    await pageSize.selectOption(String(size))
    const seen = new Set<string>()
    let currentPage = 1
    while (true) {
      await expect(page.getByRole('button', { name: 'Page ' + currentPage, exact: true })).toHaveAttribute('aria-current', 'page')
      for (const id of await cards.evaluateAll((items) => items.map((item) => item.getAttribute('data-company-number')!))) {
        expect(seen.has(id), `duplicate ${id} at page size ${size}`).toBe(false)
        seen.add(id)
      }
      if (await next.isDisabled()) break
      await next.click()
      currentPage++
    }
    expect(seen.size, `reachable records at page size ${size}`).toBe(600)
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeEnabled()
  }
})

test('keeps source dates stable across browser time zones', async ({ browser }) => {
  for (const timezoneId of ['America/Los_Angeles', 'Pacific/Kiritimati']) {
    const context = await browser.newContext({ timezoneId, viewport: { width: 1024, height: 900 } })
    const page = await context.newPage()
    await loaded(page)
    await page.locator('.company-card').first().getByRole('button', { name: 'Details' }).click()
    await expect(page.getByRole('dialog')).toContainText('17 Feb 2018')
    await context.close()
  }
})

test('keeps comparison usable in a narrow mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await loaded(page)
  await page.locator('.company-card').nth(0).getByRole('checkbox').check()
  await page.locator('.company-card').nth(1).getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Compare 2 selected companies' }).click()
  const dialog = page.getByRole('dialog', { name: /Compare companies/ })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByRole('region', { name: 'Company comparison table' })).toBeVisible()
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, scroll: document.documentElement.scrollWidth }))
  expect(dimensions.scroll).toBeLessThanOrEqual(dimensions.viewport)
})

test('restores theme and intentional recent searches after browser refresh', async ({ page }) => {
  await loaded(page)
  await page.getByRole('button', { name: 'Switch to dark theme' }).click()
  const search = page.getByRole('combobox', { name: 'Search companies' })
  await search.fill('Manthan Logistics')
  await search.press('Enter')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('heading', { name: 'Company directory' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Search companies' }).focus()
  await expect(page.getByRole('listbox', { name: 'Recent searches' })).toContainText('Manthan Logistics')
})

test('retains saved identities and layout from mobile to desktop', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 })
  await loaded(page)
  const query = page.getByRole('combobox', { name: 'Search companies' })
  await query.fill('Manthan Logistics Private Limited')
  await query.press('Escape')
  await expect(query).toHaveValue('Manthan Logistics Private Limited')
  await page.getByRole('button', { name: 'Search', exact: true }).click()
  const selected = 'U16488TG1997PTC100685'
  await page.getByRole('button', { name: 'Save company ' + selected }).click()
  await page.getByRole('button', { name: 'List view' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Saved companies' }).click()
  await expect(page.locator('.company-card')).toHaveCount(1)
  await expect(page.locator('.company-card')).toHaveAttribute('data-company-number', selected)
  await expect(page.getByRole('button', { name: 'List view' })).toHaveAttribute('aria-pressed', 'true')
  for (const width of [320, 390, 768, 980, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await page.getByRole('button', { name: 'Explore', exact: true }).click()
  await expect(page.locator('.company-card')).toHaveCount(10)
  await page.screenshot({ path: resolve(screenshotDir, 'list-view.png') })
})
