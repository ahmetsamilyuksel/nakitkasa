import { format, parseISO } from "date-fns"
import { ru, tr, enUS } from "date-fns/locale"
import type { Locale as DateFnsLocale } from "date-fns"

const dateFnsLocales: Record<string, DateFnsLocale> = {
  ru,
  tr,
  en: enUS,
}

/**
 * Format a number as Russian-style currency: "12 500 ₽"
 * Uses non-breaking spaces as thousand separators.
 */
export function formatCurrency(amount: number): string {
  const parts = Math.abs(amount).toFixed(2).split(".")
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0")
  const decimalPart = parts[1]

  const formatted =
    decimalPart === "00" ? integerPart : `${integerPart},${decimalPart}`

  return amount < 0 ? `-${formatted}\u00A0\u20BD` : `${formatted}\u00A0\u20BD`
}

/**
 * Format date based on locale.
 * ru -> "25.01.2025"
 * tr -> "25.01.2025"
 * en -> "01/25/2025"
 */
export function formatDate(
  date: string | Date,
  locale: string = "ru"
): string {
  const d = typeof date === "string" ? parseISO(date) : date

  if (locale === "en") {
    return format(d, "MM/dd/yyyy", { locale: dateFnsLocales[locale] || enUS })
  }

  return format(d, "dd.MM.yyyy", {
    locale: dateFnsLocales[locale] || dateFnsLocales.ru,
  })
}

/**
 * Format date + time based on locale.
 * ru -> "25.01.2025 14:30"
 * tr -> "25.01.2025 14:30"
 * en -> "01/25/2025 2:30 PM"
 */
export function formatDateTime(
  date: string | Date,
  locale: string = "ru"
): string {
  const d = typeof date === "string" ? parseISO(date) : date

  if (locale === "en") {
    return format(d, "MM/dd/yyyy h:mm a", {
      locale: dateFnsLocales[locale] || enUS,
    })
  }

  return format(d, "dd.MM.yyyy HH:mm", {
    locale: dateFnsLocales[locale] || dateFnsLocales.ru,
  })
}
