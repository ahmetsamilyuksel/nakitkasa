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
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { formatCurrency, formatDate } from "@/lib/utils/format"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SiteData {
  id: number
  nameTr: string
  nameRu: string
  address: string | null
  clientName: string | null
  budget: string | number | null
  status: "ACTIVE" | "COMPLETED" | "PAUSED"
  startDate: string | null
  endDate: string | null
  notes: string | null
  assignedUsersCount: number
  totalExpenses: number
  _count?: { userAssignments: number }
}

interface SiteFormData {
  nameTr: string
  nameRu: string
  address: string
  clientName: string
  budget: string
  status: "ACTIVE" | "COMPLETED" | "PAUSED"
  startDate: string
  endDate: string
  notes: string
}

const emptyForm: SiteFormData = {
  nameTr: "",
  nameRu: "",
  address: "",
  clientName: "",
  budget: "",
  status: "ACTIVE",
  startDate: "",
  endDate: "",
  notes: "",
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
    case "COMPLETED":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
    case "PAUSED":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
    default:
      return ""
  }
}

function statusLabel(status: string, locale: Locale): string {
  switch (status) {
    case "ACTIVE":
      return t(locale, "sites.active")
    case "COMPLETED":
      return t(locale, "sites.completed")
    case "PAUSED":
      return t(locale, "sites.paused")
    default:
      return status
  }
}

function parseBudget(val: string | number | null | undefined): number {
  if (val === null || val === undefined) return 0
  return typeof val === "number" ? val : parseFloat(val) || 0
}

function toDateInputValue(dateStr: string | null): string {
  if (!dateStr) return ""
  try {
    return new Date(dateStr).toISOString().split("T")[0]
  } catch {
    return ""
  }
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function CardSkeleton() {
  return (
    <Card className="w-full">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-1 h-4 w-20" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton className="mt-2 h-2 w-full rounded-full" />
      </CardContent>
      <CardFooter>
        <Skeleton className="h-8 w-20" />
        <Skeleton className="ml-2 h-8 w-20" />
      </CardFooter>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function AdminSitesPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data state
  const [sites, setSites] = useState<SiteData[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filter state
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("")

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingSite, setEditingSite] = useState<SiteData | null>(null)
  const [form, setForm] = useState<SiteFormData>(emptyForm)
  const [saving, setSaving] = useState(false)

  // ------------------------------------------
  // Fetch data
  // ------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const res = await fetch("/api/sites")
      if (!res.ok) throw new Error("Failed to fetch sites")

      const data = await res.json()
      setSites(data)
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
  // Filtered sites
  // ------------------------------------------

  const filteredSites = sites.filter((site) => {
    const searchLower = search.toLowerCase()
    const matchesSearch =
      !search ||
      site.nameTr.toLowerCase().includes(searchLower) ||
      site.nameRu.toLowerCase().includes(searchLower) ||
      (site.address && site.address.toLowerCase().includes(searchLower)) ||
      (site.clientName && site.clientName.toLowerCase().includes(searchLower))

    const matchesStatus = !statusFilter || site.status === statusFilter

    return matchesSearch && matchesStatus
  })

  // ------------------------------------------
  // Dialog handlers
  // ------------------------------------------

  function openAddDialog() {
    setEditingSite(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEditDialog(site: SiteData) {
    setEditingSite(site)
    setForm({
      nameTr: site.nameTr,
      nameRu: site.nameRu,
      address: site.address || "",
      clientName: site.clientName || "",
      budget: parseBudget(site.budget).toString(),
      status: site.status,
      startDate: toDateInputValue(site.startDate),
      endDate: toDateInputValue(site.endDate),
      notes: site.notes || "",
    })
    setDialogOpen(true)
  }

  async function handleSave() {
    try {
      setSaving(true)

      const payload = {
        ...form,
        budget: form.budget ? parseFloat(form.budget) : null,
        startDate: form.startDate || null,
        endDate: form.endDate || null,
      }

      const url = editingSite ? `/api/sites/${editingSite.id}` : "/api/sites"
      const method = editingSite ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to save site")
      }

      setDialogOpen(false)
      await fetchData()
      alert(editingSite ? "Site updated successfully" : "Site created successfully")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save site")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(site: SiteData) {
    const name = locale === "tr" ? site.nameTr : site.nameRu
    if (!confirm(`${t(locale, "common.delete")} "${name}"?`)) return

    try {
      const res = await fetch(`/api/sites/${site.id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to delete site")
      }
      await fetchData()
      alert("Site deleted successfully")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete site")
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
          {t(locale, "sites.title")}
        </h1>
        <Button onClick={openAddDialog}>{t(locale, "sites.addSite")}</Button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      ) : (
        <>
          {/* Filter bar */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              placeholder={t(locale, "common.search") + "..."}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="max-w-xs"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">{t(locale, "common.status")} - {t(locale, "common.filter")}</option>
              <option value="ACTIVE">{t(locale, "sites.active")}</option>
              <option value="COMPLETED">{t(locale, "sites.completed")}</option>
              <option value="PAUSED">{t(locale, "sites.paused")}</option>
            </select>
          </div>

          {/* Cards grid */}
          {filteredSites.length === 0 ? (
            <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed">
              <p className="text-muted-foreground">{t(locale, "common.noData")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredSites.map((site) => {
                const budget = parseBudget(site.budget)
                const expenses = site.totalExpenses || 0
                const utilization = budget > 0 ? Math.min((expenses / budget) * 100, 100) : 0
                const name = locale === "tr" ? site.nameTr : site.nameRu

                return (
                  <Card key={site.id} className="flex flex-col">
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between gap-2">
                        <CardTitle className="text-lg leading-tight">
                          {name}
                        </CardTitle>
                        <Badge
                          className={cn(
                            "shrink-0 border-none",
                            statusBadgeClass(site.status)
                          )}
                        >
                          {statusLabel(site.status, locale)}
                        </Badge>
                      </div>
                      {site.clientName && (
                        <p className="text-sm text-muted-foreground">
                          {t(locale, "sites.clientName")}: {site.clientName}
                        </p>
                      )}
                    </CardHeader>

                    <CardContent className="flex-1 space-y-3 text-sm">
                      {/* Address */}
                      {site.address && (
                        <div className="flex items-start gap-2">
                          <span className="shrink-0 text-muted-foreground">
                            {t(locale, "sites.address")}:
                          </span>
                          <span>{site.address}</span>
                        </div>
                      )}

                      {/* Budget */}
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          {t(locale, "sites.budget")}:
                        </span>
                        <span className="font-semibold">
                          {budget > 0 ? formatCurrency(budget) : "-"}
                        </span>
                      </div>

                      {/* Total Expenses */}
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          {t(locale, "sites.totalExpenses")}:
                        </span>
                        <span className="font-semibold">
                          {formatCurrency(expenses)}
                        </span>
                      </div>

                      {/* Budget utilization progress bar */}
                      {budget > 0 && (
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-muted-foreground">
                              {t(locale, "sites.budgetUtilization")}
                            </span>
                            <span className="font-medium">
                              {utilization.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all",
                                utilization > 90
                                  ? "bg-red-500 dark:bg-red-600"
                                  : utilization > 70
                                    ? "bg-yellow-500 dark:bg-yellow-600"
                                    : "bg-green-500 dark:bg-green-600"
                              )}
                              style={{ width: `${utilization}%` }}
                            />
                          </div>
                        </div>
                      )}

                      {/* Dates */}
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>
                          {site.startDate
                            ? formatDate(site.startDate, locale)
                            : "-"}
                        </span>
                        <span>~</span>
                        <span>
                          {site.endDate
                            ? formatDate(site.endDate, locale)
                            : "-"}
                        </span>
                      </div>

                      {/* Assigned users count */}
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">
                          {t(locale, "nav.users")}:
                        </span>
                        <Badge variant="secondary" className="text-xs">
                          {site.assignedUsersCount ?? site._count?.userAssignments ?? 0}
                        </Badge>
                      </div>
                    </CardContent>

                    <CardFooter className="gap-2 border-t pt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => openEditDialog(site)}
                      >
                        {t(locale, "common.edit")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDelete(site)}
                      >
                        {t(locale, "common.delete")}
                      </Button>
                    </CardFooter>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingSite
                ? t(locale, "common.edit") +
                  " " +
                  t(locale, "nav.sites").toLowerCase()
                : t(locale, "sites.addSite")}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Name TR */}
            <div className="grid gap-2">
              <Label htmlFor="nameTr">{t(locale, "sites.nameTr")}</Label>
              <Input
                id="nameTr"
                value={form.nameTr}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nameTr: e.target.value }))
                }
              />
            </div>

            {/* Name RU */}
            <div className="grid gap-2">
              <Label htmlFor="nameRu">{t(locale, "sites.nameRu")}</Label>
              <Input
                id="nameRu"
                value={form.nameRu}
                onChange={(e) =>
                  setForm((f) => ({ ...f, nameRu: e.target.value }))
                }
              />
            </div>

            {/* Address */}
            <div className="grid gap-2">
              <Label htmlFor="address">{t(locale, "sites.address")}</Label>
              <Input
                id="address"
                value={form.address}
                onChange={(e) =>
                  setForm((f) => ({ ...f, address: e.target.value }))
                }
              />
            </div>

            {/* Client Name */}
            <div className="grid gap-2">
              <Label htmlFor="clientName">{t(locale, "sites.clientName")}</Label>
              <Input
                id="clientName"
                value={form.clientName}
                onChange={(e) =>
                  setForm((f) => ({ ...f, clientName: e.target.value }))
                }
              />
            </div>

            {/* Budget */}
            <div className="grid gap-2">
              <Label htmlFor="budget">{t(locale, "sites.budget")}</Label>
              <Input
                id="budget"
                type="number"
                min="0"
                step="0.01"
                value={form.budget}
                onChange={(e) =>
                  setForm((f) => ({ ...f, budget: e.target.value }))
                }
              />
            </div>

            {/* Status */}
            <div className="grid gap-2">
              <Label htmlFor="siteStatus">{t(locale, "common.status")}</Label>
              <select
                id="siteStatus"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as SiteFormData["status"],
                  }))
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="ACTIVE">{t(locale, "sites.active")}</option>
                <option value="COMPLETED">{t(locale, "sites.completed")}</option>
                <option value="PAUSED">{t(locale, "sites.paused")}</option>
              </select>
            </div>

            {/* Start Date */}
            <div className="grid gap-2">
              <Label htmlFor="startDate">{t(locale, "sites.startDate")}</Label>
              <Input
                id="startDate"
                type="date"
                value={form.startDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, startDate: e.target.value }))
                }
              />
            </div>

            {/* End Date */}
            <div className="grid gap-2">
              <Label htmlFor="endDate">{t(locale, "sites.endDate")}</Label>
              <Input
                id="endDate"
                type="date"
                value={form.endDate}
                onChange={(e) =>
                  setForm((f) => ({ ...f, endDate: e.target.value }))
                }
              />
            </div>

            {/* Notes */}
            <div className="grid gap-2">
              <Label htmlFor="siteNotes">{t(locale, "expenses.notes")}</Label>
              <textarea
                id="siteNotes"
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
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
