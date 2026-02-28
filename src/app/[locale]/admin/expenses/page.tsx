"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import { t } from "@/lib/i18n"
import type { Locale } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { NativeSelect } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { ExpenseTable, type ExpenseRow } from "@/components/table/expense-table"
import { ExpenseFormDialog, type ExpenseRecord } from "@/components/table/expense-form-dialog"
import { ReceiptImageModal } from "@/components/table/receipt-image-modal"
import { exportToExcel } from "@/lib/utils/export"
import type { RowSelectionState } from "@tanstack/react-table"
import {
  Plus,
  Download,
  X,
  CheckCircle,
  XCircle,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SiteOption {
  id: number
  nameTr: string
  nameRu: string
}

interface UserOption {
  id: number
  fullNameTr: string
  fullNameRu: string
}

interface CategoryOption {
  id: number
  nameTr: string
  nameRu: string
  nameEn: string
}

interface Filters {
  dateFrom: string
  dateTo: string
  siteId: string
  userId: string
  categoryId: string
  entryType: string
  approvalStatus: string
  search: string
}

const EMPTY_FILTERS: Filters = {
  dateFrom: "",
  dateTo: "",
  siteId: "",
  userId: "",
  categoryId: "",
  entryType: "",
  approvalStatus: "",
  search: "",
}

const PAGE_SIZE = 25

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function ExpensesPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data state
  const [expenses, setExpenses] = React.useState<ExpenseRow[]>([])
  const [totalCount, setTotalCount] = React.useState(0)
  const [loading, setLoading] = React.useState(true)
  const [sites, setSites] = React.useState<SiteOption[]>([])
  const [users, setUsers] = React.useState<UserOption[]>([])
  const [categories, setCategories] = React.useState<CategoryOption[]>([])

  // Filter state
  const [filters, setFilters] = React.useState<Filters>(EMPTY_FILTERS)
  const [appliedFilters, setAppliedFilters] = React.useState<Filters>(EMPTY_FILTERS)

  // Pagination
  const [page, setPage] = React.useState(1)
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  // Language view tabs
  const [langView, setLangView] = React.useState<"tr" | "ru">("ru")

  // Selection
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({})

  // Dialogs
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingExpense, setEditingExpense] = React.useState<ExpenseRecord | null>(null)
  const [imageModalOpen, setImageModalOpen] = React.useState(false)
  const [imageModalExpense, setImageModalExpense] = React.useState<ExpenseRow | null>(null)

  // -------------------------------------------------------------------------
  // Fetch reference data on mount
  // -------------------------------------------------------------------------

  React.useEffect(() => {
    const fetchRefData = async () => {
      try {
        const [sitesRes, usersRes, categoriesRes] = await Promise.all([
          fetch("/api/sites"),
          fetch("/api/users"),
          fetch("/api/categories"),
        ])

        if (sitesRes.ok) {
          const data = await sitesRes.json()
          setSites(data)
        }
        if (usersRes.ok) {
          const data = await usersRes.json()
          setUsers(data)
        }
        if (categoriesRes.ok) {
          const data = await categoriesRes.json()
          setCategories(data)
        }
      } catch (err) {
        console.error("Failed to fetch reference data:", err)
      }
    }

    fetchRefData()
  }, [])

  // -------------------------------------------------------------------------
  // Fetch expenses
  // -------------------------------------------------------------------------

  const fetchExpenses = React.useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams()
      params.set("page", String(page))
      params.set("pageSize", String(PAGE_SIZE))

      if (appliedFilters.dateFrom) params.set("dateFrom", appliedFilters.dateFrom)
      if (appliedFilters.dateTo) params.set("dateTo", appliedFilters.dateTo)
      if (appliedFilters.siteId) params.set("siteId", appliedFilters.siteId)
      if (appliedFilters.userId) params.set("userId", appliedFilters.userId)
      if (appliedFilters.categoryId) params.set("categoryId", appliedFilters.categoryId)
      if (appliedFilters.entryType) params.set("entryType", appliedFilters.entryType)
      if (appliedFilters.approvalStatus) params.set("approvalStatus", appliedFilters.approvalStatus)
      if (appliedFilters.search) params.set("search", appliedFilters.search)

      const res = await fetch(`/api/expenses?${params.toString()}`)
      if (res.ok) {
        const json = await res.json()
        setExpenses(json.data || json)
        setTotalCount(json.total ?? (json.data?.length || 0))
      }
    } catch (err) {
      console.error("Failed to fetch expenses:", err)
    } finally {
      setLoading(false)
    }
  }, [page, appliedFilters])

  React.useEffect(() => {
    fetchExpenses()
  }, [fetchExpenses])

  // -------------------------------------------------------------------------
  // Filter handlers
  // -------------------------------------------------------------------------

  const handleFilterChange = (field: keyof Filters, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }))
  }

  const applyFilters = () => {
    setPage(1)
    setRowSelection({})
    setAppliedFilters({ ...filters })
  }

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS)
    setAppliedFilters(EMPTY_FILTERS)
    setPage(1)
    setRowSelection({})
  }

  // Apply filters on Enter key
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      applyFilters()
    }
  }

  const hasActiveFilters = Object.values(appliedFilters).some((v) => v !== "")

  // -------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------

  const handleAddExpense = () => {
    setEditingExpense(null)
    setFormOpen(true)
  }

  const handleEditExpense = (expense: ExpenseRow) => {
    setEditingExpense(expense as ExpenseRecord)
    setFormOpen(true)
  }

  const handleDeleteExpense = async (expense: ExpenseRow) => {
    const confirmed = window.confirm(
      `${t(locale, "common.delete")}? ID: ${expense.id}`
    )
    if (!confirmed) return

    try {
      const res = await fetch(`/api/expenses/${expense.id}`, {
        method: "DELETE",
      })
      if (res.ok) {
        fetchExpenses()
      }
    } catch (err) {
      console.error("Failed to delete expense:", err)
    }
  }

  const handleApproveExpense = async (expense: ExpenseRow) => {
    try {
      const res = await fetch(`/api/expenses/${expense.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ approvalStatus: "APPROVED" }),
      })
      if (res.ok) {
        fetchExpenses()
      }
    } catch (err) {
      console.error("Failed to approve expense:", err)
    }
  }

  const handleImageClick = (expense: ExpenseRow) => {
    setImageModalExpense(expense)
    setImageModalOpen(true)
  }

  const handleFormSaved = () => {
    fetchExpenses()
  }

  // Bulk operations
  const selectedIds = Object.keys(rowSelection)
    .filter((key) => rowSelection[key])
    .map((key) => expenses[parseInt(key)]?.id)
    .filter(Boolean)

  const handleBulkApprove = async () => {
    if (selectedIds.length === 0) return
    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/expenses/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approvalStatus: "APPROVED" }),
          })
        )
      )
      setRowSelection({})
      fetchExpenses()
    } catch (err) {
      console.error("Bulk approve failed:", err)
    }
  }

  const handleBulkReject = async () => {
    if (selectedIds.length === 0) return
    try {
      await Promise.all(
        selectedIds.map((id) =>
          fetch(`/api/expenses/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ approvalStatus: "REJECTED" }),
          })
        )
      )
      setRowSelection({})
      fetchExpenses()
    } catch (err) {
      console.error("Bulk reject failed:", err)
    }
  }

  // Export
  const handleExport = () => {
    const blob = exportToExcel(expenses as unknown as Parameters<typeof exportToExcel>[0])
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = `expenses_${new Date().toISOString().slice(0, 10)}.xlsx`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  // -------------------------------------------------------------------------
  // Name helpers for filter dropdowns
  // -------------------------------------------------------------------------

  const getSiteName = (site: SiteOption) =>
    locale === "tr" ? site.nameTr : site.nameRu

  const getUserName = (user: UserOption) =>
    locale === "tr" ? user.fullNameTr : user.fullNameRu

  const getCategoryName = (cat: CategoryOption) => {
    if (locale === "tr") return cat.nameTr
    if (locale === "en") return cat.nameEn
    return cat.nameRu
  }

  // -------------------------------------------------------------------------
  // Render
  // -------------------------------------------------------------------------

  return (
    <div className="space-y-4 p-4 md:p-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            {t(locale, "expenses.title")}
          </h1>
          <p className="text-sm text-muted-foreground">
            {totalCount} {t(locale, "common.total").toLowerCase()}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport}>
            <Download className="mr-1.5 h-4 w-4" />
            {t(locale, "common.export")}
          </Button>
          <Button size="sm" onClick={handleAddExpense}>
            <Plus className="mr-1.5 h-4 w-4" />
            {t(locale, "expenses.addExpense")}
          </Button>
        </div>
      </div>

      {/* Filter bar */}
      <div className="rounded-lg border bg-card p-3 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-2" onKeyDown={handleKeyDown}>
          {/* Date from */}
          <Input
            type="date"
            value={filters.dateFrom}
            onChange={(e) => handleFilterChange("dateFrom", e.target.value)}
            placeholder={t(locale, "expenses.date")}
            className="text-xs h-8"
          />

          {/* Date to */}
          <Input
            type="date"
            value={filters.dateTo}
            onChange={(e) => handleFilterChange("dateTo", e.target.value)}
            className="text-xs h-8"
          />

          {/* Site */}
          <NativeSelect
            value={filters.siteId}
            onChange={(e) => handleFilterChange("siteId", e.target.value)}
            className="text-xs h-8"
          >
            <option value="">{t(locale, "expenses.site")}</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>
                {getSiteName(s)}
              </option>
            ))}
          </NativeSelect>

          {/* User */}
          <NativeSelect
            value={filters.userId}
            onChange={(e) => handleFilterChange("userId", e.target.value)}
            className="text-xs h-8"
          >
            <option value="">{t(locale, "expenses.spentBy")}</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {getUserName(u)}
              </option>
            ))}
          </NativeSelect>

          {/* Category */}
          <NativeSelect
            value={filters.categoryId}
            onChange={(e) => handleFilterChange("categoryId", e.target.value)}
            className="text-xs h-8"
          >
            <option value="">{t(locale, "expenses.category")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryName(c)}
              </option>
            ))}
          </NativeSelect>

          {/* Entry type */}
          <NativeSelect
            value={filters.entryType}
            onChange={(e) => handleFilterChange("entryType", e.target.value)}
            className="text-xs h-8"
          >
            <option value="">{t(locale, "expenses.entryType")}</option>
            <option value="RECEIPT">{t(locale, "expenses.receipt")}</option>
            <option value="MANUAL">{t(locale, "expenses.manual")}</option>
            <option value="DEBT">{t(locale, "expenses.debt")}</option>
            <option value="PAYMENT">{t(locale, "expenses.payment")}</option>
          </NativeSelect>

          {/* Approval status */}
          <NativeSelect
            value={filters.approvalStatus}
            onChange={(e) => handleFilterChange("approvalStatus", e.target.value)}
            className="text-xs h-8"
          >
            <option value="">{t(locale, "expenses.approvalStatus")}</option>
            <option value="PENDING">{t(locale, "expenses.pending")}</option>
            <option value="APPROVED">{t(locale, "expenses.approved")}</option>
            <option value="REJECTED">{t(locale, "expenses.rejected")}</option>
          </NativeSelect>

          {/* Search */}
          <Input
            value={filters.search}
            onChange={(e) => handleFilterChange("search", e.target.value)}
            placeholder={t(locale, "common.search")}
            className="text-xs h-8"
          />
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="default" onClick={applyFilters} className="h-7 text-xs">
            {t(locale, "common.filter")}
          </Button>
          {hasActiveFilters && (
            <Button size="sm" variant="ghost" onClick={clearFilters} className="h-7 text-xs">
              <X className="mr-1 h-3 w-3" />
              {t(locale, "common.cancel")}
            </Button>
          )}
        </div>
      </div>

      {/* Language view tabs + Bulk actions */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center border rounded-md overflow-hidden">
          <button
            type="button"
            className={`px-4 py-1.5 text-sm font-medium transition-colors ${
              langView === "ru"
                ? "bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted"
            }`}
            onClick={() => setLangView("ru")}
          >
            \u0420\u0443\u0441\u0441\u043A\u0438\u0439
          </button>
          <button
            type="button"
            className={`px-4 py-1.5 text-sm font-medium transition-colors border-l ${
              langView === "tr"
                ? "bg-primary text-primary-foreground"
                : "bg-background hover:bg-muted"
            }`}
            onClick={() => setLangView("tr")}
          >
            T\u00FCrk\u00E7e
          </button>
        </div>

        {/* Bulk actions */}
        {selectedIds.length > 0 && (
          <div className="flex items-center gap-2">
            <Badge variant="secondary" className="text-xs">
              {selectedIds.length} selected
            </Badge>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs text-green-600 border-green-300 hover:bg-green-50 dark:hover:bg-green-950"
              onClick={handleBulkApprove}
            >
              <CheckCircle className="mr-1 h-3.5 w-3.5" />
              {t(locale, "expenses.approved")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-7 text-xs text-red-600 border-red-300 hover:bg-red-50 dark:hover:bg-red-950"
              onClick={handleBulkReject}
            >
              <XCircle className="mr-1 h-3.5 w-3.5" />
              {t(locale, "expenses.rejected")}
            </Button>
          </div>
        )}
      </div>

      {/* Table */}
      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <ExpenseTable
          data={expenses}
          locale={locale}
          langView={langView}
          pageOffset={(page - 1) * PAGE_SIZE}
          onEdit={handleEditExpense}
          onDelete={handleDeleteExpense}
          onApprove={handleApproveExpense}
          onImageClick={handleImageClick}
          rowSelection={rowSelection}
          onRowSelectionChange={setRowSelection}
        />
      )}

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {t(locale, "expenses.rowNumber")}{" "}
          {(page - 1) * PAGE_SIZE + 1}
          {"\u2013"}
          {Math.min(page * PAGE_SIZE, totalCount)} / {totalCount}
        </p>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page <= 1}
            onClick={() => setPage(1)}
            title="First page"
          >
            <ChevronsLeft className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            title="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>

          <div className="flex items-center gap-1 mx-2">
            {generatePageNumbers(page, totalPages).map((p, idx) =>
              p === "..." ? (
                <span key={`dots-${idx}`} className="px-1 text-muted-foreground text-sm">
                  ...
                </span>
              ) : (
                <Button
                  key={p}
                  variant={p === page ? "default" : "outline"}
                  size="icon"
                  className="h-8 w-8 text-xs"
                  onClick={() => setPage(p as number)}
                >
                  {p}
                </Button>
              )
            )}
          </div>

          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            title="Next page"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="h-8 w-8"
            disabled={page >= totalPages}
            onClick={() => setPage(totalPages)}
            title="Last page"
          >
            <ChevronsRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Expense form dialog */}
      <ExpenseFormDialog
        open={formOpen}
        onClose={() => {
          setFormOpen(false)
          setEditingExpense(null)
        }}
        expense={editingExpense}
        sites={sites}
        users={users}
        categories={categories}
        locale={locale}
        onSaved={handleFormSaved}
      />

      {/* Receipt image modal */}
      <ReceiptImageModal
        open={imageModalOpen}
        onClose={() => {
          setImageModalOpen(false)
          setImageModalExpense(null)
        }}
        imageUrl={imageModalExpense?.receiptImageUrl || null}
        receiptData={
          imageModalExpense
            ? {
                storeName: imageModalExpense.storeName,
                receiptNumber: imageModalExpense.receiptNumber,
                amount: imageModalExpense.amount,
                vatAmount: imageModalExpense.vatAmount,
                total: imageModalExpense.total,
                rawOcrText: imageModalExpense.rawOcrText || null,
                items:
                  imageModalExpense.aiParsedData &&
                  typeof imageModalExpense.aiParsedData === "object" &&
                  "items" in (imageModalExpense.aiParsedData as Record<string, unknown>)
                    ? ((imageModalExpense.aiParsedData as Record<string, unknown>).items as Array<{
                        name: string
                        qty: number
                        price: number
                      }>)
                    : null,
              }
            : null
        }
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Pagination helper
// ---------------------------------------------------------------------------

function generatePageNumbers(
  current: number,
  total: number
): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages: (number | "...")[] = []

  if (current <= 4) {
    for (let i = 1; i <= 5; i++) pages.push(i)
    pages.push("...")
    pages.push(total)
  } else if (current >= total - 3) {
    pages.push(1)
    pages.push("...")
    for (let i = total - 4; i <= total; i++) pages.push(i)
  } else {
    pages.push(1)
    pages.push("...")
    for (let i = current - 1; i <= current + 1; i++) pages.push(i)
    pages.push("...")
    pages.push(total)
  }

  return pages
}
