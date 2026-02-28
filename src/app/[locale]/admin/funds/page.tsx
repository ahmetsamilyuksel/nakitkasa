"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { cn } from "@/lib/utils/cn"
import { t, type Locale } from "@/lib/i18n"
import { formatCurrency, formatDate } from "@/lib/utils/format"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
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
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Site {
  id: string
  nameTr: string
  nameRu: string
}

interface SiteFundSummary {
  siteId: string
  siteName?: string
  siteNameTr?: string
  siteNameRu?: string
  currentBalance: number
  totalTopUps: number
  totalExpenses: number
}

type OperationType =
  | "TOP_UP"
  | "EXPENSE_DEDUCTION"
  | "TRANSFER_IN"
  | "TRANSFER_OUT"

interface FundOperation {
  id: string
  siteId: string
  type: OperationType
  amount: number
  description: string
  performedBy?: string
  createdAt: string
  site?: Site
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const OPERATION_BADGE_MAP: Record<
  OperationType,
  { className: string; label: string }
> = {
  TOP_UP: {
    className:
      "border-transparent bg-green-500 text-white dark:bg-green-600",
    label: "TOP UP",
  },
  EXPENSE_DEDUCTION: {
    className:
      "border-transparent bg-red-500 text-white dark:bg-red-600",
    label: "EXPENSE",
  },
  TRANSFER_IN: {
    className:
      "border-transparent bg-blue-500 text-white dark:bg-blue-600",
    label: "TRANSFER IN",
  },
  TRANSFER_OUT: {
    className:
      "border-transparent bg-orange-500 text-white dark:bg-orange-600",
    label: "TRANSFER OUT",
  },
}

function getSiteName(site: Site | undefined, locale: string): string {
  if (!site) return "—"
  return locale === "tr" ? site.nameTr : site.nameRu
}

function getSummaryName(
  summary: SiteFundSummary,
  locale: string
): string {
  if (locale === "tr") return summary.siteNameTr || summary.siteName || "—"
  return summary.siteNameRu || summary.siteName || "—"
}

// ---------------------------------------------------------------------------
// Skeletons
// ---------------------------------------------------------------------------

function BalanceCardSkeleton() {
  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-36" />
          <div className="flex gap-6 pt-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function TableSkeleton() {
  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function FundsPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data
  const [summaries, setSummaries] = useState<SiteFundSummary[]>([])
  const [operations, setOperations] = useState<FundOperation[]>([])
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [filterSite, setFilterSite] = useState("")
  const [filterType, setFilterType] = useState("")

  // Add Fund dialog
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [newFund, setNewFund] = useState({
    siteId: "",
    amount: "",
    operationType: "TOP_UP" as OperationType,
    description: "",
  })
  const [submitting, setSubmitting] = useState(false)

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [summaryRes, opsRes, sitesRes] = await Promise.all([
        fetch("/api/funds/summary"),
        fetch("/api/funds"),
        fetch("/api/sites"),
      ])

      if (!summaryRes.ok) throw new Error("Failed to fetch fund summary")
      if (!opsRes.ok) throw new Error("Failed to fetch fund operations")
      if (!sitesRes.ok) throw new Error("Failed to fetch sites")

      const [summaryData, opsData, sitesData] = await Promise.all([
        summaryRes.json(),
        opsRes.json(),
        sitesRes.json(),
      ])

      setSummaries(
        Array.isArray(summaryData) ? summaryData : summaryData.data ?? []
      )
      setOperations(Array.isArray(opsData) ? opsData : opsData.data ?? [])
      setSites(Array.isArray(sitesData) ? sitesData : sitesData.data ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // ---------------------------------------------------------------------------
  // Computed
  // ---------------------------------------------------------------------------

  const filteredOperations = operations.filter((op) => {
    if (filterSite && op.siteId !== filterSite) return false
    if (filterType && op.type !== filterType) return false
    return true
  })

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  async function handleAddFund() {
    if (!newFund.siteId || !newFund.amount) return
    try {
      setSubmitting(true)
      const res = await fetch("/api/funds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          siteId: newFund.siteId,
          amount: parseFloat(newFund.amount),
          type: newFund.operationType,
          description: newFund.description,
        }),
      })
      if (!res.ok) throw new Error("Failed to add fund operation")
      setAddDialogOpen(false)
      setNewFund({
        siteId: "",
        amount: "",
        operationType: "TOP_UP",
        description: "",
      })
      await fetchData()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add fund")
    } finally {
      setSubmitting(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (error && !loading && operations.length === 0) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <p className="text-destructive">{error}</p>
            <Button onClick={() => fetchData()} className="mt-4">
              {t(locale, "common.cancel")}
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-8 p-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-3xl font-bold tracking-tight">
          {t(locale, "funds.title")}
        </h1>
        <Button onClick={() => setAddDialogOpen(true)}>
          {t(locale, "funds.addFund")}
        </Button>
      </div>

      {/* Per-site balance cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <BalanceCardSkeleton key={i} />
          ))
        ) : summaries.length === 0 ? (
          <Card className="col-span-full">
            <CardContent className="flex min-h-[120px] items-center justify-center p-6">
              <p className="text-muted-foreground">{t(locale, "common.noData")}</p>
            </CardContent>
          </Card>
        ) : (
          summaries.map((s) => (
            <Card
              key={s.siteId}
              className={cn(
                "border-l-4",
                s.currentBalance >= 0
                  ? "border-l-green-500 dark:border-l-green-600"
                  : "border-l-red-500 dark:border-l-red-600"
              )}
            >
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">
                  {getSummaryName(s, locale)}
                </p>
                <p
                  className={cn(
                    "mt-1 text-2xl font-bold",
                    s.currentBalance >= 0
                      ? "text-green-600 dark:text-green-400"
                      : "text-destructive"
                  )}
                >
                  {formatCurrency(s.currentBalance)}
                </p>
                <div className="mt-3 flex gap-6 text-xs text-muted-foreground">
                  <span>
                    {t(locale, "funds.totalTopUp")}:{" "}
                    <span className="font-medium text-foreground">
                      {formatCurrency(s.totalTopUps)}
                    </span>
                  </span>
                  <span>
                    {t(locale, "funds.totalExpenses")}:{" "}
                    <span className="font-medium text-foreground">
                      {formatCurrency(s.totalExpenses)}
                    </span>
                  </span>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* Filter Bar */}
      {!loading && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 p-4">
            {/* Site filter */}
            <div className="min-w-[180px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {t(locale, "expenses.site")}
              </Label>
              <NativeSelect
                value={filterSite}
                onChange={(e) => setFilterSite(e.target.value)}
              >
                <option value="">
                  {t(locale, "common.filter")}: {t(locale, "expenses.site")}
                </option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getSiteName(s, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Type filter */}
            <div className="min-w-[180px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {t(locale, "funds.operationType")}
              </Label>
              <NativeSelect
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
              >
                <option value="">
                  {t(locale, "common.filter")}: {t(locale, "funds.operationType")}
                </option>
                <option value="TOP_UP">TOP UP</option>
                <option value="EXPENSE_DEDUCTION">EXPENSE</option>
                <option value="TRANSFER_IN">TRANSFER IN</option>
                <option value="TRANSFER_OUT">TRANSFER OUT</option>
              </NativeSelect>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Operations History Table */}
      {loading ? (
        <TableSkeleton />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              {t(locale, "funds.operationHistory")}
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {filteredOperations.length === 0 ? (
              <div className="flex min-h-[200px] items-center justify-center p-6">
                <p className="text-muted-foreground">
                  {t(locale, "common.noData")}
                </p>
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t(locale, "expenses.date")}</TableHead>
                    <TableHead>{t(locale, "expenses.site")}</TableHead>
                    <TableHead>{t(locale, "funds.operationType")}</TableHead>
                    <TableHead className="text-right">
                      {t(locale, "expenses.amount")}
                    </TableHead>
                    <TableHead>{t(locale, "expenses.description")}</TableHead>
                    <TableHead>
                      {locale === "tr"
                        ? "Yapan"
                        : locale === "en"
                          ? "Performed By"
                          : "Выполнил"}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOperations.map((op) => {
                    const badgeInfo = OPERATION_BADGE_MAP[op.type] ?? {
                      className: "",
                      label: op.type,
                    }
                    const isIncoming =
                      op.type === "TOP_UP" || op.type === "TRANSFER_IN"

                    return (
                      <TableRow key={op.id}>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(op.createdAt, locale)}
                        </TableCell>
                        <TableCell>
                          {getSiteName(op.site, locale)}
                        </TableCell>
                        <TableCell>
                          <Badge
                            className={cn(
                              "inline-flex items-center rounded-md px-2.5 py-0.5 text-xs font-semibold",
                              badgeInfo.className
                            )}
                          >
                            {badgeInfo.label}
                          </Badge>
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium",
                            isIncoming
                              ? "text-green-600 dark:text-green-400"
                              : "text-destructive"
                          )}
                        >
                          {isIncoming ? "+" : "-"}
                          {formatCurrency(op.amount)}
                        </TableCell>
                        <TableCell className="max-w-[250px] truncate">
                          {op.description || "—"}
                        </TableCell>
                        <TableCell>{op.performedBy ?? "—"}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      )}

      {/* Add Fund Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(locale, "funds.addFund")}</DialogTitle>
            <DialogDescription>
              {locale === "tr"
                ? "Yeni fon islemi ekleyin"
                : locale === "en"
                  ? "Add a new fund operation"
                  : "Добавить новую операцию с фондом"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* Site */}
            <div className="space-y-2">
              <Label>{t(locale, "expenses.site")}</Label>
              <NativeSelect
                value={newFund.siteId}
                onChange={(e) =>
                  setNewFund((prev) => ({ ...prev, siteId: e.target.value }))
                }
              >
                <option value="">{t(locale, "common.filter")}...</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getSiteName(s, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Amount */}
            <div className="space-y-2">
              <Label>{t(locale, "expenses.amount")}</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={newFund.amount}
                onChange={(e) =>
                  setNewFund((prev) => ({ ...prev, amount: e.target.value }))
                }
                placeholder="0"
              />
            </div>

            {/* Operation Type */}
            <div className="space-y-2">
              <Label>{t(locale, "funds.operationType")}</Label>
              <NativeSelect
                value={newFund.operationType}
                onChange={(e) =>
                  setNewFund((prev) => ({
                    ...prev,
                    operationType: e.target.value as OperationType,
                  }))
                }
              >
                <option value="TOP_UP">{t(locale, "funds.topUp")}</option>
                <option value="TRANSFER_IN">
                  {locale === "tr"
                    ? "Transfer Gelen"
                    : locale === "en"
                      ? "Transfer In"
                      : "Перевод входящий"}
                </option>
                <option value="TRANSFER_OUT">
                  {locale === "tr"
                    ? "Transfer Giden"
                    : locale === "en"
                      ? "Transfer Out"
                      : "Перевод исходящий"}
                </option>
              </NativeSelect>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <Label>{t(locale, "expenses.description")}</Label>
              <Input
                value={newFund.description}
                onChange={(e) =>
                  setNewFund((prev) => ({
                    ...prev,
                    description: e.target.value,
                  }))
                }
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setAddDialogOpen(false)}
              disabled={submitting}
            >
              {t(locale, "common.cancel")}
            </Button>
            <Button
              onClick={handleAddFund}
              disabled={submitting || !newFund.siteId || !newFund.amount}
            >
              {submitting ? t(locale, "common.loading") : t(locale, "common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
