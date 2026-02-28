import * as XLSX from "xlsx"
import { formatDate, formatCurrency } from "./format"

// ---------------------------------------------------------------------------
// Types matching the API response shape
// ---------------------------------------------------------------------------

interface ExpenseExport {
  id: number
  createdAt: string
  amount: number | string
  vatAmount: number | string | null
  total: number | string
  storeName: string | null
  descriptionTr: string | null
  descriptionRu: string | null
  receiptNumber: string | null
  receiptStatus: string
  entryType: string
  approvalStatus: string
  paymentMethod: string
  notes: string | null
  user: { id: number; fullNameTr: string; fullNameRu: string }
  site: { id: number; nameTr: string; nameRu: string }
  category: { id: number; nameTr: string; nameRu: string; nameEn: string }
  approver?: { name: string } | null
}

// ---------------------------------------------------------------------------
// Column header translations
// ---------------------------------------------------------------------------

const headersTr = [
  "No",
  "Tarih",
  "Santiye",
  "Harcayan",
  "Kategori",
  "Aciklama",
  "Magaza/Tedarikci",
  "Tutar (RUB)",
  "KDV (RUB)",
  "Toplam (RUB)",
  "Odeme Yontemi",
  "Fis Numarasi",
  "Fis Durumu",
  "Kayit Turu",
  "Onay Durumu",
  "Onaylayan",
  "Notlar",
  "Kayit Zamani",
]

const headersRu = [
  "\u2116",
  "\u0414\u0430\u0442\u0430",
  "\u041E\u0431\u044A\u0435\u043A\u0442",
  "\u041A\u0442\u043E \u043F\u043E\u0442\u0440\u0430\u0442\u0438\u043B",
  "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F",
  "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435",
  "\u041C\u0430\u0433\u0430\u0437\u0438\u043D/\u041F\u043E\u0441\u0442\u0430\u0432\u0449\u0438\u043A",
  "\u0421\u0443\u043C\u043C\u0430 (\u20BD)",
  "\u041D\u0414\u0421 (\u20BD)",
  "\u0418\u0442\u043E\u0433\u043E (\u20BD)",
  "\u0421\u043F\u043E\u0441\u043E\u0431 \u043E\u043F\u043B\u0430\u0442\u044B",
  "\u041D\u043E\u043C\u0435\u0440 \u0447\u0435\u043A\u0430",
  "\u0421\u0442\u0430\u0442\u0443\u0441 \u0447\u0435\u043A\u0430",
  "\u0422\u0438\u043F \u0437\u0430\u043F\u0438\u0441\u0438",
  "\u0421\u0442\u0430\u0442\u0443\u0441 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u0438\u044F",
  "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u043B",
  "\u041F\u0440\u0438\u043C\u0435\u0447\u0430\u043D\u0438\u044F",
  "\u0412\u0440\u0435\u043C\u044F \u0437\u0430\u043F\u0438\u0441\u0438",
]

// ---------------------------------------------------------------------------
// Translation helpers for enum values
// ---------------------------------------------------------------------------

const paymentMethodLabels: Record<string, Record<string, string>> = {
  tr: { CASH: "Nakit", CARD: "Kart", TRANSFER: "Havale" },
  ru: {
    CASH: "\u041D\u0430\u043B\u0438\u0447\u043D\u044B\u0435",
    CARD: "\u041A\u0430\u0440\u0442\u0430",
    TRANSFER: "\u041F\u0435\u0440\u0435\u0432\u043E\u0434",
  },
}

const receiptStatusLabels: Record<string, Record<string, string>> = {
  tr: {
    READ: "Okundu",
    PARTIAL: "Kismen Okundu",
    UNREADABLE: "Okunamiyor",
    MANUAL: "Manuel",
    NO_RECEIPT: "Fissiz",
  },
  ru: {
    READ: "\u0421\u0447\u0438\u0442\u0430\u043D",
    PARTIAL:
      "\u0427\u0430\u0441\u0442\u0438\u0447\u043D\u043E",
    UNREADABLE:
      "\u041D\u0435\u0447\u0438\u0442\u0430\u0435\u043C\u044B\u0439",
    MANUAL:
      "\u0412\u0440\u0443\u0447\u043D\u0443\u044E",
    NO_RECEIPT:
      "\u0411\u0435\u0437 \u0447\u0435\u043A\u0430",
  },
}

const entryTypeLabels: Record<string, Record<string, string>> = {
  tr: {
    RECEIPT: "Fisten",
    MANUAL: "Manuel",
    DEBT: "Borc",
    PAYMENT: "Odeme",
  },
  ru: {
    RECEIPT: "\u041F\u043E \u0447\u0435\u043A\u0443",
    MANUAL: "\u0412\u0440\u0443\u0447\u043D\u0443\u044E",
    DEBT: "\u0414\u043E\u043B\u0433",
    PAYMENT: "\u041E\u043F\u043B\u0430\u0442\u0430",
  },
}

const approvalStatusLabels: Record<string, Record<string, string>> = {
  tr: {
    PENDING: "Beklemede",
    APPROVED: "Onaylandi",
    REJECTED: "Reddedildi",
  },
  ru: {
    PENDING: "\u041E\u0436\u0438\u0434\u0430\u0435\u0442",
    APPROVED:
      "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D",
    REJECTED:
      "\u041E\u0442\u043A\u043B\u043E\u043D\u0451\u043D",
  },
}

// ---------------------------------------------------------------------------
// Build one row of data for a given language
// ---------------------------------------------------------------------------

function buildRow(
  expense: ExpenseExport,
  index: number,
  lang: "tr" | "ru"
): (string | number)[] {
  const amount = typeof expense.amount === "string" ? parseFloat(expense.amount) : expense.amount
  const vat = expense.vatAmount
    ? typeof expense.vatAmount === "string"
      ? parseFloat(expense.vatAmount)
      : expense.vatAmount
    : 0
  const total = typeof expense.total === "string" ? parseFloat(expense.total) : expense.total

  return [
    index + 1,
    formatDate(expense.createdAt, lang),
    lang === "tr" ? expense.site.nameTr : expense.site.nameRu,
    lang === "tr" ? expense.user.fullNameTr : expense.user.fullNameRu,
    lang === "tr" ? expense.category.nameTr : expense.category.nameRu,
    (lang === "tr" ? expense.descriptionTr : expense.descriptionRu) || "",
    expense.storeName || "",
    amount,
    vat,
    total,
    paymentMethodLabels[lang]?.[expense.paymentMethod] || expense.paymentMethod,
    expense.receiptNumber || "",
    receiptStatusLabels[lang]?.[expense.receiptStatus] || expense.receiptStatus,
    entryTypeLabels[lang]?.[expense.entryType] || expense.entryType,
    approvalStatusLabels[lang]?.[expense.approvalStatus] ||
      expense.approvalStatus,
    expense.approver?.name || "",
    expense.notes || "",
    formatDate(expense.createdAt, lang),
  ]
}

// ---------------------------------------------------------------------------
// Main export function
// ---------------------------------------------------------------------------

/**
 * Creates an XLSX workbook with two sheets:
 *  - "\u0420\u0430\u0441\u0445\u043E\u0434\u044B (RU)" with Russian headers
 *  - "Harcamalar (TR)" with Turkish headers
 *
 * Returns a Blob ready for download.
 */
export function exportToExcel(expenses: ExpenseExport[]): Blob {
  const wb = XLSX.utils.book_new()

  // --- Russian sheet ---
  const ruData = expenses.map((e, i) => buildRow(e, i, "ru"))
  const wsRu = XLSX.utils.aoa_to_sheet([headersRu, ...ruData])

  // Set column widths
  wsRu["!cols"] = headersRu.map((h) => ({ wch: Math.max(h.length + 4, 14) }))

  XLSX.utils.book_append_sheet(
    wb,
    wsRu,
    "\u0420\u0430\u0441\u0445\u043E\u0434\u044B (RU)"
  )

  // --- Turkish sheet ---
  const trData = expenses.map((e, i) => buildRow(e, i, "tr"))
  const wsTr = XLSX.utils.aoa_to_sheet([headersTr, ...trData])

  wsTr["!cols"] = headersTr.map((h) => ({ wch: Math.max(h.length + 4, 14) }))

  XLSX.utils.book_append_sheet(wb, wsTr, "Harcamalar (TR)")

  // Write to buffer and return as Blob
  const wbout = XLSX.write(wb, { bookType: "xlsx", type: "array" })
  return new Blob([wbout], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
}
