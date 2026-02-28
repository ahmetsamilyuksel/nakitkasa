"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { t, type Locale } from "@/lib/i18n"
import { cn } from "@/lib/utils/cn"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Category {
  id: number
  nameTr: string
  nameRu: string
  nameEn: string
  icon: string | null
  sortOrder: number
  isActive: boolean
}

interface CategoryFormData {
  nameTr: string
  nameRu: string
  nameEn: string
  icon: string
  sortOrder: number
  isActive: boolean
}

const emptyForm: CategoryFormData = {
  nameTr: "",
  nameRu: "",
  nameEn: "",
  icon: "",
  sortOrder: 0,
  isActive: true,
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function TableSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Skeleton className="ml-auto h-9 w-44" />
      </div>
      <div className="rounded-md border">
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function AdminCategoriesPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data state
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingCategory, setEditingCategory] = useState<Category | null>(null)
  const [form, setForm] = useState<CategoryFormData>(emptyForm)
  const [saving, setSaving] = useState(false)

  // ------------------------------------------
  // Fetch data
  // ------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const res = await fetch("/api/categories")
      if (!res.ok) throw new Error("Failed to fetch categories")

      const data = await res.json()
      setCategories(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // ------------------------------------------
  // Sorted categories (by sortOrder)
  // ------------------------------------------

  const sortedCategories = [...categories].sort(
    (a, b) => a.sortOrder - b.sortOrder
  )

  // ------------------------------------------
  // Dialog handlers
  // ------------------------------------------

  function openAddDialog() {
    setEditingCategory(null)
    const nextSortOrder =
      categories.length > 0
        ? Math.max(...categories.map((c) => c.sortOrder)) + 1
        : 0
    setForm({ ...emptyForm, sortOrder: nextSortOrder })
    setDialogOpen(true)
  }

  function openEditDialog(category: Category) {
    setEditingCategory(category)
    setForm({
      nameTr: category.nameTr,
      nameRu: category.nameRu,
      nameEn: category.nameEn,
      icon: category.icon || "",
      sortOrder: category.sortOrder,
      isActive: category.isActive,
    })
    setDialogOpen(true)
  }

  async function handleSave() {
    try {
      setSaving(true)

      const payload = {
        ...form,
        icon: form.icon || null,
      }

      const url = editingCategory
        ? `/api/categories/${editingCategory.id}`
        : "/api/categories"
      const method = editingCategory ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to save category")
      }

      setDialogOpen(false)
      await fetchData()
      alert(
        editingCategory
          ? "Category updated successfully"
          : "Category created successfully"
      )
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save category")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(category: Category) {
    const name =
      locale === "tr"
        ? category.nameTr
        : locale === "en"
          ? category.nameEn
          : category.nameRu
    if (!confirm(`${t(locale, "common.delete")} "${name}"?`)) return

    try {
      const res = await fetch(`/api/categories/${category.id}`, {
        method: "DELETE",
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(
          data.error || "Failed to delete category"
        )
      }
      await fetchData()
      alert("Category deleted successfully")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete category")
    }
  }

  async function handleToggleActive(category: Category) {
    try {
      const res = await fetch(`/api/categories/${category.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !category.isActive }),
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to update category")
      }
      await fetchData()
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to update category")
    }
  }

  // ------------------------------------------
  // Render
  // ------------------------------------------

  if (error) {
    return (
      <div className="flex min-h-[400px] items-center justify-center p-6">
        <div className="rounded-lg border bg-card p-6 text-center shadow">
          <p className="text-destructive">{error}</p>
          <Button className="mt-4" onClick={() => fetchData()}>
            {t(locale, "common.cancel")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 p-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight">
          {t(locale, "categories.title")}
        </h1>
        <Button onClick={openAddDialog}>
          {t(locale, "categories.addCategory")}
        </Button>
      </div>

      {loading ? (
        <TableSkeleton />
      ) : sortedCategories.length === 0 ? (
        <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed">
          <p className="text-muted-foreground">{t(locale, "common.noData")}</p>
        </div>
      ) : (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-24">
                  {t(locale, "categories.sortOrder")}
                </TableHead>
                <TableHead className="w-16">
                  {t(locale, "categories.icon")}
                </TableHead>
                <TableHead>{t(locale, "categories.nameTr")}</TableHead>
                <TableHead>{t(locale, "categories.nameRu")}</TableHead>
                <TableHead>{t(locale, "categories.nameEn")}</TableHead>
                <TableHead className="w-28">
                  {t(locale, "categories.isActive")}
                </TableHead>
                <TableHead className="w-40 text-right">
                  {t(locale, "common.actions")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedCategories.map((category) => (
                <TableRow
                  key={category.id}
                  className={cn(
                    !category.isActive && "opacity-50"
                  )}
                >
                  <TableCell className="font-mono text-sm">
                    {category.sortOrder}
                  </TableCell>
                  <TableCell className="text-xl">
                    {category.icon || "-"}
                  </TableCell>
                  <TableCell>{category.nameTr}</TableCell>
                  <TableCell>{category.nameRu}</TableCell>
                  <TableCell>{category.nameEn}</TableCell>
                  <TableCell>
                    <button
                      onClick={() => handleToggleActive(category)}
                      className="inline-flex items-center"
                      title={
                        category.isActive
                          ? t(locale, "users.active")
                          : t(locale, "users.inactive")
                      }
                    >
                      <Badge
                        className={cn(
                          "cursor-pointer border-none",
                          category.isActive
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                            : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                        )}
                      >
                        {category.isActive
                          ? t(locale, "common.yes")
                          : t(locale, "common.no")}
                      </Badge>
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEditDialog(category)}
                      >
                        {t(locale, "common.edit")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        onClick={() => handleDelete(category)}
                      >
                        {t(locale, "common.delete")}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingCategory
                ? t(locale, "common.edit") +
                  " " +
                  t(locale, "nav.categories").toLowerCase()
                : t(locale, "categories.addCategory")}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Name TR */}
            <div className="grid gap-2">
              <Label htmlFor="catNameTr">
                {t(locale, "categories.nameTr")}
              </Label>
              <Input
                id="catNameTr"
                value={form.nameTr}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nameTr: e.target.value }))
                }
              />
            </div>

            {/* Name RU */}
            <div className="grid gap-2">
              <Label htmlFor="catNameRu">
                {t(locale, "categories.nameRu")}
              </Label>
              <Input
                id="catNameRu"
                value={form.nameRu}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nameRu: e.target.value }))
                }
              />
            </div>

            {/* Name EN */}
            <div className="grid gap-2">
              <Label htmlFor="catNameEn">
                {t(locale, "categories.nameEn")}
              </Label>
              <Input
                id="catNameEn"
                value={form.nameEn}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nameEn: e.target.value }))
                }
              />
            </div>

            {/* Icon */}
            <div className="grid gap-2">
              <Label htmlFor="catIcon">{t(locale, "categories.icon")}</Label>
              <Input
                id="catIcon"
                value={form.icon}
                onChange={(e) =>
                  setForm((f) => ({ ...f, icon: e.target.value }))
                }
                placeholder="e.g. a single emoji like: hammer, wrench ..."
                className="text-xl"
              />
              {form.icon && (
                <p className="text-2xl">{form.icon}</p>
              )}
            </div>

            {/* Sort Order */}
            <div className="grid gap-2">
              <Label htmlFor="catSortOrder">
                {t(locale, "categories.sortOrder")}
              </Label>
              <Input
                id="catSortOrder"
                type="number"
                min="0"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    sortOrder: parseInt(e.target.value) || 0,
                  }))
                }
              />
            </div>

            {/* Is Active */}
            <div className="flex items-center gap-3">
              <input
                id="catIsActive"
                type="checkbox"
                checked={form.isActive}
                onChange={(e) =>
                  setForm((f) => ({ ...f, isActive: e.target.checked }))
                }
                className="h-4 w-4 rounded border-input"
              />
              <Label htmlFor="catIsActive">
                {t(locale, "categories.isActive")}
              </Label>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogOpen(false)}
              disabled={saving}
            >
              {t(locale, "common.cancel")}
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? t(locale, "common.loading") : t(locale, "common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
