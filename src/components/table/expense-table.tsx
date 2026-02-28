"use client"

import * as React from "react"
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  type ColumnDef,
  type SortingState,
  type RowSelectionState,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  Table,
  TableHeader,
  TableBody,
  TableHead,
  TableRow,
  TableCell,
} from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { formatCurrency, formatDate, formatDateTime } from "@/lib/utils/format"
import { t } from "@/lib/i18n"
import type { Locale } from "@/lib/i18n"
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  MoreHorizontal,
  Pencil,
  Trash2,
  CheckCircle,
  Image as ImageIcon,
  Columns,
  Eye,
  EyeOff,
} from "lucide-react"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ExpenseRow {
  id: number
  userId: number
  siteId: number
  categoryId: number
  descriptionTr: string | null
  descriptionRu: string | null
  storeName: string | null
  amount: number | string
  vatAmount: number | string | null
  total: number | string
  paymentMethod: string
  receiptNumber: string | null
  receiptImageUrl: string | null
  receiptStatus: string
  entryType: string
  approvalStatus: string
  approvedBy: number | null
  notes: string | null
  createdAt: string
  updatedAt: string
  user: { id: number; fullNameTr: string; fullNameRu: string }
  site: { id: number; nameTr: string; nameRu: string }
  category: { id: number; nameTr: string; nameRu: string; nameEn: string }
  approver?: { id: number; name: string } | null
  rawOcrText?: string | null
  aiParsedData?: unknown
}

type LangView = "tr" | "ru" | "en"

interface ExpenseTableProps {
  data: ExpenseRow[]
  locale: Locale
  langView: LangView
  pageOffset: number
  onEdit: (expense: ExpenseRow) => void
  onDelete: (expense: ExpenseRow) => void
  onApprove: (expense: ExpenseRow) => void
  onImageClick: (expense: ExpenseRow) => void
  rowSelection: RowSelectionState
  onRowSelectionChange: (state: RowSelectionState) => void
}

// ---------------------------------------------------------------------------
// Badge helpers
// ---------------------------------------------------------------------------

function PaymentMethodBadge({ method, langView }: { method: string; langView: LangView }) {
  const labels: Record<string, Record<LangView, string>> = {
    CASH: { tr: "Nakit", ru: "\u041D\u0430\u043B\u0438\u0447\u043D\u044B\u0435", en: "Cash" },
    CARD: { tr: "Kart", ru: "\u041A\u0430\u0440\u0442\u0430", en: "Card" },
    TRANSFER: { tr: "Havale", ru: "\u041F\u0435\u0440\u0435\u0432\u043E\u0434", en: "Transfer" },
  }
  const icons: Record<string, string> = {
    CASH: "\u{1F4B5}",
    CARD: "\u{1F4B3}",
    TRANSFER: "\u{1F3E6}",
  }

  return (
    <Badge variant="outline" className="font-normal whitespace-nowrap">
      <span className="mr-1">{icons[method] || ""}</span>
      {labels[method]?.[langView] || method}
    </Badge>
  )
}

function ReceiptStatusBadge({ status, langView }: { status: string; langView: LangView }) {
  const config: Record<string, { emoji: string; labels: Record<LangView, string> }> = {
    READ: { emoji: "\u2705", labels: { tr: "Okundu", ru: "\u0421\u0447\u0438\u0442\u0430\u043D", en: "Read" } },
    PARTIAL: { emoji: "\u26A0\uFE0F", labels: { tr: "K\u0131smen", ru: "\u0427\u0430\u0441\u0442\u0438\u0447\u043D\u043E", en: "Partial" } },
    UNREADABLE: { emoji: "\u274C", labels: { tr: "Okunam\u0131yor", ru: "\u041D\u0435\u0447\u0438\u0442\u0430\u0435\u043C", en: "Unreadable" } },
    MANUAL: { emoji: "\u{1F4DD}", labels: { tr: "Manuel", ru: "\u0412\u0440\u0443\u0447\u043D\u0443\u044E", en: "Manual" } },
    NO_RECEIPT: { emoji: "\u{1F6AB}", labels: { tr: "Fi\u015Fsiz", ru: "\u0411\u0435\u0437 \u0447\u0435\u043A\u0430", en: "No receipt" } },
  }
  const c = config[status]

  return (
    <span className="text-xs whitespace-nowrap">
      {c ? `${c.emoji} ${c.labels[langView]}` : status}
    </span>
  )
}

function EntryTypeBadge({ type, langView }: { type: string; langView: LangView }) {
  const config: Record<string, { emoji: string; labels: Record<LangView, string> }> = {
    RECEIPT: { emoji: "\u{1F9FE}", labels: { tr: "Fi\u015Ften", ru: "\u041F\u043E \u0447\u0435\u043A\u0443", en: "Receipt" } },
    MANUAL: { emoji: "\u270D\uFE0F", labels: { tr: "Manuel", ru: "\u0412\u0440\u0443\u0447\u043D\u0443\u044E", en: "Manual" } },
    DEBT: { emoji: "\u{1F4B0}", labels: { tr: "Bor\u00E7", ru: "\u0414\u043E\u043B\u0433", en: "Debt" } },
    PAYMENT: { emoji: "\u{1F4B3}", labels: { tr: "\u00D6deme", ru: "\u041E\u043F\u043B\u0430\u0442\u0430", en: "Payment" } },
  }
  const c = config[type]

  return (
    <Badge variant="secondary" className="font-normal whitespace-nowrap">
      {c ? `${c.emoji} ${c.labels[langView]}` : type}
    </Badge>
  )
}

function ApprovalStatusBadge({ status, langView }: { status: string; langView: LangView }) {
  const config: Record<string, { variant: "warning" | "success" | "destructive"; labels: Record<LangView, string> }> = {
    PENDING: { variant: "warning", labels: { tr: "Beklemede", ru: "\u041E\u0436\u0438\u0434\u0430\u0435\u0442", en: "Pending" } },
    APPROVED: { variant: "success", labels: { tr: "Onayland\u0131", ru: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D", en: "Approved" } },
    REJECTED: { variant: "destructive", labels: { tr: "Reddedildi", ru: "\u041E\u0442\u043A\u043B\u043E\u043D\u0451\u043D", en: "Rejected" } },
  }
  const c = config[status]

  return (
    <Badge variant={c?.variant || "outline"} className="whitespace-nowrap">
      {c ? c.labels[langView] : status}
    </Badge>
  )
}

// ---------------------------------------------------------------------------
// Column header helper
// ---------------------------------------------------------------------------

function SortableHeader({
  column,
  children,
}: {
  column: { getIsSorted: () => false | "asc" | "desc"; toggleSorting: (desc?: boolean) => void }
  children: React.ReactNode
}) {
  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      className="flex items-center gap-1 hover:text-foreground transition-colors -ml-1 px-1"
      onClick={() => column.toggleSorting(sorted === "asc")}
    >
      {children}
      {sorted === "asc" ? (
        <ArrowUp className="h-3.5 w-3.5" />
      ) : sorted === "desc" ? (
        <ArrowDown className="h-3.5 w-3.5" />
      ) : (
        <ArrowUpDown className="h-3.5 w-3.5 opacity-40" />
      )}
    </button>
  )
}

// ---------------------------------------------------------------------------
// Column definitions builder
// ---------------------------------------------------------------------------

function buildColumns(
  langView: LangView,
  locale: Locale,
  pageOffset: number,
  onEdit: (e: ExpenseRow) => void,
  onDelete: (e: ExpenseRow) => void,
  onApprove: (e: ExpenseRow) => void,
  onImageClick: (e: ExpenseRow) => void
): ColumnDef<ExpenseRow, unknown>[] {
  const lv = langView

  return [
    // 1. Select checkbox
    {
      id: "select",
      header: ({ table }) => (
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-gray-300 accent-primary"
          checked={table.getIsAllPageRowsSelected()}
          onChange={(e) => table.toggleAllPageRowsSelected(e.target.checked)}
          aria-label="Select all"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          className="h-4 w-4 rounded border-gray-300 accent-primary"
          checked={row.getIsSelected()}
          onChange={(e) => row.toggleSelected(e.target.checked)}
          aria-label="Select row"
        />
      ),
      size: 40,
      enableSorting: false,
      enableResizing: false,
    },

    // 2. Row number
    {
      id: "rowNumber",
      header: () => t(lv, "expenses.rowNumber"),
      cell: ({ row }) => (
        <span className="text-muted-foreground text-xs">
          {pageOffset + row.index + 1}
        </span>
      ),
      size: 50,
      enableSorting: false,
    },

    // 3. Date
    {
      accessorKey: "createdAt",
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.date")}
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-xs">
          {formatDate(getValue() as string, lv)}
        </span>
      ),
      size: 100,
    },

    // 4. Construction Site
    {
      id: "site",
      accessorFn: (row) => (lv === "tr" ? row.site.nameTr : row.site.nameRu),
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.site")}
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-xs font-medium">
          {getValue() as string}
        </span>
      ),
      size: 150,
    },

    // 5. Spent By
    {
      id: "spentBy",
      accessorFn: (row) =>
        lv === "tr" ? row.user.fullNameTr : row.user.fullNameRu,
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.spentBy")}
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-xs">{getValue() as string}</span>
      ),
      size: 140,
    },

    // 6. Category
    {
      id: "category",
      accessorFn: (row) => {
        if (lv === "tr") return row.category.nameTr
        if (lv === "en") return row.category.nameEn
        return row.category.nameRu
      },
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.category")}
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-xs">{getValue() as string}</span>
      ),
      size: 130,
    },

    // 7. Description
    {
      id: "description",
      accessorFn: (row) =>
        lv === "tr" ? row.descriptionTr : row.descriptionRu,
      header: () => t(lv, "expenses.description"),
      cell: ({ getValue }) => {
        const val = getValue() as string | null
        return (
          <span className="text-xs max-w-[200px] truncate block" title={val || ""}>
            {val || "\u2014"}
          </span>
        )
      },
      size: 180,
    },

    // 8. Store / Supplier
    {
      accessorKey: "storeName",
      header: () => t(lv, "expenses.store"),
      cell: ({ getValue }) => (
        <span className="text-xs whitespace-nowrap">
          {(getValue() as string) || "\u2014"}
        </span>
      ),
      size: 130,
    },

    // 9. Amount
    {
      accessorKey: "amount",
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.amount")} &#8381;
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="text-xs font-medium whitespace-nowrap text-right block">
          {formatCurrency(Number(getValue()))}
        </span>
      ),
      size: 110,
    },

    // 10. VAT
    {
      accessorKey: "vatAmount",
      header: () => <span>{t(lv, "expenses.vat")} &#8381;</span>,
      cell: ({ getValue }) => {
        const val = getValue()
        return (
          <span className="text-xs whitespace-nowrap text-right block text-muted-foreground">
            {val != null ? formatCurrency(Number(val)) : "\u2014"}
          </span>
        )
      },
      size: 100,
    },

    // 11. Total
    {
      accessorKey: "total",
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.total")} &#8381;
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <span className="text-xs font-semibold whitespace-nowrap text-right block">
          {formatCurrency(Number(getValue()))}
        </span>
      ),
      size: 110,
    },

    // 12. Payment Method
    {
      accessorKey: "paymentMethod",
      header: () => t(lv, "expenses.paymentMethod"),
      cell: ({ getValue }) => (
        <PaymentMethodBadge method={getValue() as string} langView={lv} />
      ),
      size: 130,
    },

    // 13. Receipt #
    {
      accessorKey: "receiptNumber",
      header: () => t(lv, "expenses.receiptNumber"),
      cell: ({ getValue }) => (
        <span className="text-xs whitespace-nowrap font-mono">
          {(getValue() as string) || "\u2014"}
        </span>
      ),
      size: 110,
    },

    // 14. Receipt Status
    {
      accessorKey: "receiptStatus",
      header: () => t(lv, "expenses.receiptStatus"),
      cell: ({ getValue }) => (
        <ReceiptStatusBadge status={getValue() as string} langView={lv} />
      ),
      size: 120,
    },

    // 15. Receipt Image
    {
      id: "receiptImage",
      header: () => t(lv, "expenses.receiptImage"),
      cell: ({ row }) => {
        const url = row.original.receiptImageUrl
        if (!url) return <span className="text-xs text-muted-foreground">\u2014</span>

        return (
          <button
            type="button"
            className="flex items-center gap-1 text-xs text-primary hover:underline"
            onClick={(e) => {
              e.stopPropagation()
              onImageClick(row.original)
            }}
          >
            <ImageIcon className="h-3.5 w-3.5" />
            <span>View</span>
          </button>
        )
      },
      size: 90,
      enableSorting: false,
    },

    // 16. Entry Type
    {
      accessorKey: "entryType",
      header: () => t(lv, "expenses.entryType"),
      cell: ({ getValue }) => (
        <EntryTypeBadge type={getValue() as string} langView={lv} />
      ),
      size: 110,
    },

    // 17. Approval Status
    {
      accessorKey: "approvalStatus",
      header: ({ column }) => (
        <SortableHeader column={column}>
          {t(lv, "expenses.approvalStatus")}
        </SortableHeader>
      ),
      cell: ({ getValue }) => (
        <ApprovalStatusBadge status={getValue() as string} langView={lv} />
      ),
      size: 130,
    },

    // 18. Approved By
    {
      id: "approvedByName",
      accessorFn: (row) => row.approver?.name || null,
      header: () => t(lv, "expenses.approvedBy"),
      cell: ({ getValue }) => (
        <span className="text-xs whitespace-nowrap">
          {(getValue() as string) || "\u2014"}
        </span>
      ),
      size: 120,
    },

    // 19. Notes
    {
      accessorKey: "notes",
      header: () => t(lv, "expenses.notes"),
      cell: ({ getValue }) => {
        const val = getValue() as string | null
        return (
          <span className="text-xs max-w-[150px] truncate block" title={val || ""}>
            {val || "\u2014"}
          </span>
        )
      },
      size: 140,
    },

    // 20. Record Time
    {
      id: "recordTime",
      accessorKey: "createdAt",
      header: () => t(lv, "expenses.recordTime"),
      cell: ({ getValue }) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatDateTime(getValue() as string, lv)}
        </span>
      ),
      size: 140,
    },

    // Actions column
    {
      id: "actions",
      header: () => t(lv === "en" ? "en" : lv, "common.actions"),
      cell: ({ row }) => {
        const expense = row.original

        return (
          <DropdownMenu>
            <DropdownMenuTrigger
              className="flex h-8 w-8 items-center justify-center rounded-md border border-input bg-background hover:bg-accent hover:text-accent-foreground"
              aria-label="Actions"
            >
              <MoreHorizontal className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuLabel>{t(lv === "en" ? "en" : lv, "common.actions")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => onEdit(expense)}>
                <Pencil className="mr-2 h-3.5 w-3.5" />
                {t(lv === "en" ? "en" : lv, "common.edit")}
              </DropdownMenuItem>
              {expense.approvalStatus === "PENDING" && (
                <DropdownMenuItem onClick={() => onApprove(expense)}>
                  <CheckCircle className="mr-2 h-3.5 w-3.5" />
                  {t(lv === "en" ? "en" : lv, "common.confirm")}
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-destructive focus:text-destructive"
                onClick={() => onDelete(expense)}
              >
                <Trash2 className="mr-2 h-3.5 w-3.5" />
                {t(lv === "en" ? "en" : lv, "common.delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )
      },
      size: 60,
      enableSorting: false,
      enableResizing: false,
    },
  ]
}

// ---------------------------------------------------------------------------
// Column visibility toggle
// ---------------------------------------------------------------------------

function ColumnVisibilityToggle({
  columnVisibility,
  setColumnVisibility,
  allColumnIds,
  langView,
}: {
  columnVisibility: VisibilityState
  setColumnVisibility: React.Dispatch<React.SetStateAction<VisibilityState>>
  allColumnIds: string[]
  langView: LangView
}) {
  const columnLabels: Record<string, Record<LangView, string>> = {
    select: { tr: "Se\u00E7im", ru: "\u0412\u044B\u0431\u043E\u0440", en: "Select" },
    rowNumber: { tr: "No", ru: "\u2116", en: "No." },
    createdAt: { tr: "Tarih", ru: "\u0414\u0430\u0442\u0430", en: "Date" },
    site: { tr: "\u015Eantiye", ru: "\u041E\u0431\u044A\u0435\u043A\u0442", en: "Site" },
    spentBy: { tr: "Harcayan", ru: "\u041A\u0442\u043E", en: "Spent By" },
    category: { tr: "Kategori", ru: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F", en: "Category" },
    description: { tr: "A\u00E7\u0131klama", ru: "\u041E\u043F\u0438\u0441\u0430\u043D\u0438\u0435", en: "Description" },
    storeName: { tr: "Ma\u011Faza", ru: "\u041C\u0430\u0433\u0430\u0437\u0438\u043D", en: "Store" },
    amount: { tr: "Tutar", ru: "\u0421\u0443\u043C\u043C\u0430", en: "Amount" },
    vatAmount: { tr: "KDV", ru: "\u041D\u0414\u0421", en: "VAT" },
    total: { tr: "Toplam", ru: "\u0418\u0442\u043E\u0433\u043E", en: "Total" },
    paymentMethod: { tr: "\u00D6deme", ru: "\u041E\u043F\u043B\u0430\u0442\u0430", en: "Payment" },
    receiptNumber: { tr: "Fi\u015F No", ru: "\u041D\u043E\u043C\u0435\u0440 \u0447\u0435\u043A\u0430", en: "Receipt #" },
    receiptStatus: { tr: "Fi\u015F Durumu", ru: "\u0421\u0442\u0430\u0442\u0443\u0441 \u0447\u0435\u043A\u0430", en: "Receipt Status" },
    receiptImage: { tr: "Fi\u015F Foto", ru: "\u0424\u043E\u0442\u043E \u0447\u0435\u043A\u0430", en: "Receipt Image" },
    entryType: { tr: "Kay\u0131t T\u00FCr\u00FC", ru: "\u0422\u0438\u043F", en: "Entry Type" },
    approvalStatus: { tr: "Onay", ru: "\u041F\u043E\u0434\u0442\u0432.", en: "Approval" },
    approvedByName: { tr: "Onaylayan", ru: "\u041F\u043E\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u043B", en: "Approved By" },
    notes: { tr: "Notlar", ru: "\u041F\u0440\u0438\u043C\u0435\u0447.", en: "Notes" },
    recordTime: { tr: "Kay\u0131t Zaman\u0131", ru: "\u0412\u0440\u0435\u043C\u044F", en: "Record Time" },
    actions: { tr: "\u0130\u015Flemler", ru: "\u0414\u0435\u0439\u0441\u0442\u0432\u0438\u044F", en: "Actions" },
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium shadow-sm hover:bg-accent hover:text-accent-foreground">
        <Columns className="h-3.5 w-3.5" />
        <span>Columns</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 overflow-y-auto w-52">
        <DropdownMenuLabel className="text-xs">Toggle Columns</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {allColumnIds
          .filter((id) => id !== "select" && id !== "actions")
          .map((colId) => {
            const visible = columnVisibility[colId] !== false
            return (
              <DropdownMenuItem
                key={colId}
                onClick={() =>
                  setColumnVisibility((prev) => ({
                    ...prev,
                    [colId]: !visible,
                  }))
                }
              >
                {visible ? (
                  <Eye className="mr-2 h-3.5 w-3.5 text-primary" />
                ) : (
                  <EyeOff className="mr-2 h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className={visible ? "" : "text-muted-foreground"}>
                  {columnLabels[colId]?.[langView] || colId}
                </span>
              </DropdownMenuItem>
            )
          })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function ExpenseTable({
  data,
  locale,
  langView,
  pageOffset,
  onEdit,
  onDelete,
  onApprove,
  onImageClick,
  rowSelection,
  onRowSelectionChange,
}: ExpenseTableProps) {
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({})

  const columns = React.useMemo(
    () => buildColumns(langView, locale, pageOffset, onEdit, onDelete, onApprove, onImageClick),
    [langView, locale, pageOffset, onEdit, onDelete, onApprove, onImageClick]
  )

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      columnVisibility,
      rowSelection,
    },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: (updater) => {
      const newState =
        typeof updater === "function" ? updater(rowSelection) : updater
      onRowSelectionChange(newState)
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    enableRowSelection: true,
    enableColumnResizing: true,
    columnResizeMode: "onChange",
  })

  const allColumnIds = columns.map(
    (c) => ("accessorKey" in c ? (c.accessorKey as string) : c.id) || ""
  )

  return (
    <div className="space-y-2">
      {/* Column visibility toggle */}
      <div className="flex justify-end">
        <ColumnVisibilityToggle
          columnVisibility={columnVisibility}
          setColumnVisibility={setColumnVisibility}
          allColumnIds={allColumnIds}
          langView={langView}
        />
      </div>

      {/* Table container - spreadsheet-like */}
      <div className="relative border rounded-md overflow-auto max-h-[calc(100vh-320px)]">
        <table
          className="w-full caption-bottom text-sm border-collapse"
          style={{ minWidth: table.getTotalSize() }}
        >
          {/* Sticky header */}
          <thead className="sticky top-0 z-20 bg-muted/95 dark:bg-muted/80 backdrop-blur-sm">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="border-b">
                {headerGroup.headers.map((header, headerIdx) => (
                  <th
                    key={header.id}
                    className={`h-10 px-2 text-left align-middle font-medium text-muted-foreground text-xs uppercase tracking-wide border-r last:border-r-0 select-none ${
                      headerIdx === 0
                        ? "sticky left-0 z-30 bg-muted/95 dark:bg-muted/80"
                        : ""
                    }`}
                    style={{
                      width: header.getSize(),
                      minWidth: header.getSize(),
                      position: headerIdx === 0 ? "sticky" : undefined,
                    }}
                  >
                    {header.isPlaceholder
                      ? null
                      : flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}

                    {/* Column resize handle */}
                    {header.column.getCanResize() && (
                      <div
                        onMouseDown={header.getResizeHandler()}
                        onTouchStart={header.getResizeHandler()}
                        className={`absolute right-0 top-0 h-full w-1 cursor-col-resize select-none touch-none hover:bg-primary/50 ${
                          header.column.getIsResizing() ? "bg-primary" : ""
                        }`}
                        style={{ position: "absolute" }}
                      />
                    )}
                  </th>
                ))}
              </tr>
            ))}
          </thead>

          <tbody>
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  {t(locale, "common.noData")}
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  data-state={row.getIsSelected() ? "selected" : undefined}
                  className="border-b transition-colors hover:bg-muted/50 dark:hover:bg-muted/30 data-[state=selected]:bg-primary/5 dark:data-[state=selected]:bg-primary/10 group"
                >
                  {row.getVisibleCells().map((cell, cellIdx) => (
                    <td
                      key={cell.id}
                      className={`p-2 align-middle border-r last:border-r-0 ${
                        cellIdx === 0
                          ? "sticky left-0 z-10 bg-background group-hover:bg-muted/50 dark:group-hover:bg-muted/30 group-data-[state=selected]:bg-primary/5 dark:group-data-[state=selected]:bg-primary/10"
                          : ""
                      }`}
                      style={{
                        width: cell.column.getSize(),
                        minWidth: cell.column.getSize(),
                      }}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext()
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Selection info */}
      {Object.keys(rowSelection).length > 0 && (
        <div className="text-xs text-muted-foreground">
          {Object.keys(rowSelection).length} of {data.length} row(s) selected
        </div>
      )}
    </div>
  )
}
