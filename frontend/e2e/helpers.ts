import { expect } from '@playwright/test'
import type { Page } from '@playwright/test'

export const accounts = {
  customer: 'customer@evently.test',
  customer2: 'customer2@evently.test',
  admin: 'admin@evently.test',
} as const

export const password = 'EventlyE2ETest!2026'

export async function login(
  page: Page,
  email: string,
  secret = password,
) {
  await page.goto('/login')

  await page.getByLabel(/email address/i).fill(email)

  await page
    .getByLabel(/^password\s*\*?$/i)
    .fill(secret)

  await page
    .getByRole('button', {
      name: 'Sign in',
      exact: true,
    })
    .click()

  await expect(page).toHaveURL(/\/events$/)

  await expect(
    page.getByRole('heading', {
      name: 'Upcoming events',
      exact: true,
    }),
  ).toBeVisible()
}

export async function logout(page: Page) {
  await page.getByRole('button', {
    name: /sign out/i,
  }).click()

  await page.goto('/events')

  await expect(page).toHaveURL(/\/login$/)
}

export function eventCard(
  page: Page,
  name: string,
) {
  return page
    .getByRole('listitem')
    .filter({
      has: page.getByRole('heading', {
        name,
        exact: true,
      }),
    })
}

export function eventRow(
  page: Page,
  name: string,
) {
  return page
    .getByRole('row')
    .filter({ hasText: name })
}

export function dialog(page: Page) {
  return page.getByRole('dialog')
}

export function futureDate(days = 30): string {
  const date = new Date(
    Date.now() + days * 86_400_000,
  )

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value

  return `${get('year')}-${get('month')}-${get('day')}T10:00`
}

export async function openAdminEvents(page: Page) {
  await login(page, accounts.admin)

  await page.goto('/admin/events')

  await expect(
    page.getByRole('heading', {
      name: 'Manage events',
      exact: true,
    }),
  ).toBeVisible()

  await expect(
    eventRow(page, 'Technology Conference'),
  ).toBeVisible()
}

export async function createEvent(
  page: Page,
  options: {
    code: string
    name: string
    seats: number
    price?: string
  },
) {
  await page.getByRole('button', {
    name: 'Create event',
    exact: true,
  }).click()

  const modal = dialog(page)

  await modal.getByLabel(/^Event code/i).fill(options.code)
  await modal.getByLabel(/^Event name/i).fill(options.name)
  await modal.getByLabel(/^Venue/i).fill('E2E Convention Hall')

  await modal.getByLabel(/^Category/i)
    .selectOption('conference')

  await modal.getByLabel(/^Event date and time/i)
    .fill(futureDate())

  await modal.getByLabel(/^Ticket price/i)
    .fill(options.price ?? '250.00')

  await modal.getByLabel(/^Initial seats/i)
    .fill(String(options.seats))

  await modal.getByRole('button', {
    name: 'Create event',
    exact: true,
  }).click()

  await expect(
    page.getByText('Event created successfully.', {
      exact: true,
    }),
  ).toBeVisible()

  await expect(
    eventRow(page, options.name),
  ).toBeVisible()
}
