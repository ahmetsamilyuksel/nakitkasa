"use client"

import * as React from "react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/select"
import { t } from "@/lib/i18n"
import type { Locale } from "@/lib/i18n"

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

interface ExpenseFormData {
  id?: number
  userId: number | ""
  siteId: number | ""
  categoryId: number | ""
  descriptionTr: string
  descriptionRu: string
  storeName: string
  amount: string
  vatAmount: string
  total: string
  paymentMethod: string
  receiptNumber: string
  receiptStatus: string
  entryType: string
  notes: string
}

export interface ExpenseRecord {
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
  user: UserOption
  site: SiteOption
  category: CategoryOption
  approver?: { id: number; name: string } | null
  rawOcrText?: string | null
  aiParsedData?: unknown
}

interface ExpenseFormDialogProps {
  open: boolean
  onClose: () => void
  expense: ExpenseRecord | null
  sites: SiteOption[]
  users: UserOption[]
  categories: CategoryOption[]
  locale: Locale
  onSaved?: () => void
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function getInitialForm(expense: ExpenseRecord | null): ExpenseFormData {
  if (expense) {
    return {
      id: expense.id,
      userId: expense.userId,
      siteId: expense.siteId,
      categoryId: expense.categoryId,
      descriptionTr: expense.descriptionTr || "",
      descriptionRu: expense.descriptionRu || "",
      storeName: expense.storeName || "",
      amount: String(expense.amount),
      vatAmount: expense.vatAmount != null ? String(expense.vatAmount) : "",
      total: String(expense.total),
      paymentMethod: expense.paymentMethod,
      receiptNumber: expense.receiptNumber || "",
      receiptStatus: expense.receiptStatus,
      entryType: expense.entryType,
      notes: expense.notes || "",
    }
  }

  return {
    userId: "",
    siteId: "",
    categoryId: "",
    descriptionTr: "",
    descriptionRu: "",
    storeName: "",
    amount: "",
    vatAmount: "",
    total: "",
    paymentMethod: "CASH",
    receiptNumber: "",
    receiptStatus: "NO_RECEIPT",
    entryType: "MANUAL",
    notes: "",
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ExpenseFormDialog({
  open,
  onClose,
  expense,
  sites,
  users,
  categories,
  locale,
  onSaved,
}: ExpenseFormDialogProps) {
  const [form, setForm] = React.useState<ExpenseFormData>(() =>
    getInitialForm(expense)
  )
  const [saving, setSaving] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const isEditing = expense !== null

  // Reset form when expense changes or dialog opens
  React.useEffect(() => {
    if (open) {
      setForm(getInitialForm(expense))
      setError(null)
    }
  }, [open, expense])

  // Auto-calculate total when amount or vat changes
  React.useEffect(() => {
    const amt = parseFloat(form.amount) || 0
    const vat = parseFloat(form.vatAmount) || 0
    const newTotal = (amt + vat).toFixed(2)
    if (form.total !== newTotal) {
      setForm((prev) => ({ ...prev, total: newTotal }))
    }
  }, [form.amount, form.vatAmount])

  const handleChange = (
    field: keyof ExpenseFormData,
    value: string | number
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    // Validation
    if (!form.userId || !form.siteId || !form.categoryId || !form.amount || !form.entryType) {
      setError("Please fill in all required fields.")
      return
    }

    setSaving(true)

    try {
      const payload = {
        userId: Number(form.userId),
        siteId: Number(form.siteId),
        categoryId: Number(form.categoryId),
        descriptionTr: form.descriptionTr || null,
        descriptionRu: form.descriptionRu || null,
        storeName: form.storeName || null,
        amount: parseFloat(form.amount),
        vatAmount: form.vatAmount ? parseFloat(form.vatAmount) : null,
        total: parseFloat(form.total),
        paymentMethod: form.paymentMethod,
        receiptNumber: form.receiptNumber || null,
        receiptStatus: form.receiptStatus,
        entryType: form.entryType,
        notes: form.notes || null,
      }

      const url = isEditing
        ? `/api/expenses/${expense.id}`
        : "/api/expenses"
      const method = isEditing ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || `Failed to ${isEditing ? "update" : "create"} expense`)
      }

      onSaved?.()
      onClose()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "An unexpected error occurred")
    } finally {
      setSaving(false)
    }
  }

  const getName = (item: { nameTr: string; nameRu: string; nameEn?: string }) => {
    if (locale === "tr") return item.nameTr
    if (locale === "en" && "nameEn" in item && item.nameEn) return item.nameEn
    return item.nameRu
  }

  const getUserName = (user: UserOption) => {
    return locale === "tr" ? user.fullNameTr : user.fullNameRu
  }

  return (
    <Dialog open={open} onOpenChange={(val) => !val && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? t(locale, "common.edit") + " " + t(locale, "nav.expenses").toLowerCase()
              : t(locale, "expenses.addExpense")}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? `ID: ${expense.id}`
              : t(locale, "expenses.addExpense")}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md bg-destructive/10 border border-destructive/30 px-3 py-2 text-sm text-destructive">
              {error}
            </div>
          )}

          {/* Row 1: User, Site, Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="userId">
                {t(locale, "expenses.spentBy")} <span className="text-destructive">*</span>
              </Label>
              <NativeSelect
                id="userId"
                value={String(form.userId)}
                onChange={(e) => handleChange("userId", e.target.value)}
                required
              >
                <option value="">--</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {getUserName(u)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="siteId">
                {t(locale, "expenses.site")} <span className="text-destructive">*</span>
              </Label>
              <NativeSelect
                id="siteId"
                value={String(form.siteId)}
                onChange={(e) => handleChange("siteId", e.target.value)}
                required
              >
                <option value="">--</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getName(s)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="categoryId">
                {t(locale, "expenses.category")} <span className="text-destructive">*</span>
              </Label>
              <NativeSelect
                id="categoryId"
                value={String(form.categoryId)}
                onChange={(e) => handleChange("categoryId", e.target.value)}
                required
              >
                <option value="">--</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getName(c)}
                  </option>
                ))}
              </NativeSelect>
            </div>
          </div>

          {/* Row 2: Entry Type, Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="entryType">
                {t(locale, "expenses.entryType")} <span className="text-destructive">*</span>
              </Label>
              <NativeSelect
                id="entryType"
                value={form.entryType}
                onChange={(e) => handleChange("entryType", e.target.value)}
                required
              >
                <option value="RECEIPT">{t(locale, "expenses.receipt")}</option>
                <option value="MANUAL">{t(locale, "expenses.manual")}</option>
                <option value="DEBT">{t(locale, "expenses.debt")}</option>
                <option value="PAYMENT">{t(locale, "expenses.payment")}</option>
              </NativeSelect>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="paymentMethod">
                {t(locale, "expenses.paymentMethod")}
              </Label>
              <NativeSelect
                id="paymentMethod"
                value={form.paymentMethod}
                onChange={(e) => handleChange("paymentMethod", e.target.value)}
              >
                <option value="CASH">{t(locale, "expenses.cash")}</option>
                <option value="CARD">{t(locale, "expenses.card")}</option>
                <option value="TRANSFER">{t(locale, "expenses.transfer")}</option>
              </NativeSelect>
            </div>
          </div>

          {/* Row 3: Descriptions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="descriptionTr">
                {t(locale, "expenses.description")} (TR)
              </Label>
              <Input
                id="descriptionTr"
                value={form.descriptionTr}
                onChange={(e) => handleChange("descriptionTr", e.target.value)}
                placeholder="Aciklama..."
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="descriptionRu">
                {t(locale, "expenses.description")} (RU)
              </Label>
              <Input
                id="descriptionRu"
                value={form.descriptionRu}
                onChange={(e) => handleChange("descriptionRu", e.target.value)}
                placeholder="Описание..."
              />
            </div>
          </div>

          {/* Row 4: Store / Receipt # / Receipt Status */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="storeName">{t(locale, "expenses.store")}</Label>
              <Input
                id="storeName"
                value={form.storeName}
                onChange={(e) => handleChange("storeName", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receiptNumber">
                {t(locale, "expenses.receiptNumber")}
              </Label>
              <Input
                id="receiptNumber"
                value={form.receiptNumber}
                onChange={(e) => handleChange("receiptNumber", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="receiptStatus">
                {t(locale, "expenses.receiptStatus")}
              </Label>
              <NativeSelect
                id="receiptStatus"
                value={form.receiptStatus}
                onChange={(e) => handleChange("receiptStatus", e.target.value)}
              >
                <option value="READ">{t(locale, "expenses.read")}</option>
                <option value="PARTIAL">{t(locale, "expenses.partial")}</option>
                <option value="UNREADABLE">{t(locale, "expenses.unreadable")}</option>
                <option value="MANUAL">{t(locale, "expenses.manual")}</option>
                <option value="NO_RECEIPT">{t(locale, "expenses.noReceipt")}</option>
              </NativeSelect>
            </div>
          </div>

          {/* Row 5: Amount / VAT / Total */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="amount">
                {t(locale, "expenses.amount")} &#8381;{" "}
                <span className="text-destructive">*</span>
              </Label>
              <Input
                id="amount"
                type="number"
                step="0.01"
                min="0"
                value={form.amount}
                onChange={(e) => handleChange("amount", e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="vatAmount">
                {t(locale, "expenses.vat")} &#8381;
              </Label>
              <Input
                id="vatAmount"
                type="number"
                step="0.01"
                min="0"
                value={form.vatAmount}
                onChange={(e) => handleChange("vatAmount", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="total">
                {t(locale, "expenses.total")} &#8381;
              </Label>
              <Input
                id="total"
                type="number"
                step="0.01"
                min="0"
                value={form.total}
                onChange={(e) => handleChange("total", e.target.value)}
                className="font-semibold"
                readOnly
              />
            </div>
          </div>

          {/* Row 6: Notes */}
          <div className="space-y-1.5">
            <Label htmlFor="notes">{t(locale, "expenses.notes")}</Label>
            <textarea
              id="notes"
              value={form.notes}
              onChange={(e) => handleChange("notes", e.target.value)}
              rows={2}
              className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 resize-none"
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={saving}
            >
              {t(locale, "common.cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving
                ? t(locale, "common.loading")
                : t(locale, "common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
