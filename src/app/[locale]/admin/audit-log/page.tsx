"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { cn } from "@/lib/utils/cn"
import { t, type Locale } from "@/lib/i18n"
import { formatDateTime } from "@/lib/utils/format"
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
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { NativeSelect } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface AuditLogEntry {
  id: string
  admin: string
  action: string
  entityType: string
  entityId: string
  details: Record<string, unknown> | string | null
  createdAt: string
}

interface PaginatedResponse {
  data: AuditLogEntry[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function truncateJson(value: unknown, maxLength: number = 60): string {
  if (value === null || value === undefined) return "—"
  const str = typeof value === "string" ? value : JSON.stringify(value)
  if (str.length <= maxLength) return str
  return str.slice(0, maxLength) + "..."
}

function formatJson(value: unknown): string {
  if (value === null || value === undefined) return "—"
  if (typeof value === "string") {
    try {
      return JSON.stringify(JSON.parse(value), null, 2)
    } catch {
      return value
    }
  }
  return JSON.stringify(value, null, 2)
}

// ---------------------------------------------------------------------------
// Skeletons
// ---------------------------------------------------------------------------

function TableSkeleton() {
  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="space-y-3">
          <Skeleton className="h-10 w-full" />
          {Array.from({ length: 8 }).map((_, i) => (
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

export default function AuditLogPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data
  const [entries, setEntries] = useState<AuditLogEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Pagination
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const pageSize = 20

  // Filters
  const [filterAdmin, setFilterAdmin] = useState("")
  const [filterEntityType, setFilterEntityType] = useState("")
  const [filterDateFrom, setFilterDateFrom] = useState("")
  const [filterDateTo, setFilterDateTo] = useState("")

  // Detail dialog
  const [detailDialogOpen, setDetailDialogOpen] = useState(false)
  const [selectedEntry, setSelectedEntry] = useState<AuditLogEntry | null>(null)

  // Unique values for filter options
  const [adminOptions, setAdminOptions] = useState<string[]>([])
  const [entityTypeOptions, setEntityTypeOptions] = useState<string[]>([])

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const searchParams = new URLSearchParams()
      searchParams.set("page", String(page))
      searchParams.set("pageSize", String(pageSize))
      if (filterAdmin) searchParams.set("admin", filterAdmin)
      if (filterEntityType) searchParams.set("entityType", filterEntityType)
      if (filterDateFrom) searchParams.set("dateFrom", filterDateFrom)
      if (filterDateTo) searchParams.set("dateTo", filterDateTo)

      const res = await fetch(`/api/audit-log?${searchParams.toString()}`)

      if (!res.ok) throw new Error("Failed to fetch audit logs")

      const json = await res.json()

      // Handle both paginated and array responses
      if (Array.isArray(json)) {
        setEntries(json)
        setTotal(json.length)
        setTotalPages(1)
      } else {
        const paginated = json as PaginatedResponse
        setEntries(paginated.data ?? [])
        setTotal(paginated.total ?? 0)
        setTotalPages(paginated.totalPages ?? 1)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "An unknown error occurred")
    } finally {
      setLoading(false)
    }
  }, [page, filterAdmin, filterEntityType, filterDateFrom, filterDateTo])

  // Fetch filter options on mount
  useEffect(() => {
    async function fetchFilterOptions() {
      try {
        const res = await fetch("/api/audit-log?pageSize=1000")
        if (!res.ok) return

        const json = await res.json()
        const data: AuditLogEntry[] = Array.isArray(json)
          ? json
          : json.data ?? []

        const admins = [...new Set(data.map((e) => e.admin).filter(Boolean))]
        const entityTypes = [
          ...new Set(data.map((e) => e.entityType).filter(Boolean)),
        ]

        setAdminOptions(admins)
        setEntityTypeOptions(entityTypes)
      } catch {
        // Silently fail for filter options
      }
    }

    fetchFilterOptions()
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function openDetailDialog(entry: AuditLogEntry) {
    setSelectedEntry(entry)
    setDetailDialogOpen(true)
  }

  function handleFilterApply() {
    setPage(1)
    // fetchData is triggered by the page/filter dependencies in useEffect
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (error && !loading && entries.length === 0) {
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
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t(locale, "nav.auditLog")}
        </h1>
        {!loading && (
          <p className="mt-1 text-sm text-muted-foreground">
            {total}{" "}
            {locale === "tr"
              ? "kayit bulundu"
              : locale === "en"
                ? "records found"
                : "записей найдено"}
          </p>
        )}
      </div>

      {/* Filter Bar */}
      {!loading && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 p-4">
            {/* Admin filter */}
            <div className="min-w-[160px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {locale === "tr" ? "Admin" : locale === "en" ? "Admin" : "Администратор"}
              </Label>
              <NativeSelect
                value={filterAdmin}
                onChange={(e) => {
                  setFilterAdmin(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">
                  {t(locale, "common.filter")}:{" "}
                  {locale === "tr" ? "Admin" : locale === "en" ? "Admin" : "Админ"}
                </option>
                {adminOptions.map((admin) => (
                  <option key={admin} value={admin}>
                    {admin}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Entity Type filter */}
            <div className="min-w-[160px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {locale === "tr"
                  ? "Varlik Turu"
                  : locale === "en"
                    ? "Entity Type"
                    : "Тип сущности"}
              </Label>
              <NativeSelect
                value={filterEntityType}
                onChange={(e) => {
                  setFilterEntityType(e.target.value)
                  setPage(1)
                }}
              >
                <option value="">
                  {t(locale, "common.filter")}:{" "}
                  {locale === "tr"
                    ? "Varlik Turu"
                    : locale === "en"
                      ? "Entity Type"
                      : "Тип"}
                </option>
                {entityTypeOptions.map((et) => (
                  <option key={et} value={et}>
                    {et}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Date from */}
            <div className="min-w-[160px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {locale === "tr"
                  ? "Baslangic Tarihi"
                  : locale === "en"
                    ? "Date From"
                    : "Дата от"}
              </Label>
              <Input
                type="date"
                value={filterDateFrom}
                onChange={(e) => {
                  setFilterDateFrom(e.target.value)
                  setPage(1)
                }}
              />
            </div>

            {/* Date to */}
            <div className="min-w-[160px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {locale === "tr"
                  ? "Bitis Tarihi"
                  : locale === "en"
                    ? "Date To"
                    : "Дата до"}
              </Label>
              <Input
                type="date"
                value={filterDateTo}
                onChange={(e) => {
                  setFilterDateTo(e.target.value)
                  setPage(1)
                }}
              />
            </div>
          </CardContent>
        </Card>
      )}

      {/* Audit Log Table */}
      {loading ? (
        <TableSkeleton />
      ) : entries.length === 0 ? (
        <Card>
          <CardContent className="flex min-h-[200px] items-center justify-center p-6">
            <p className="text-muted-foreground">{t(locale, "common.noData")}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-12">#</TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Tarih/Saat"
                      : locale === "en"
                        ? "Date/Time"
                        : "Дата/Время"}
                  </TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Admin"
                      : locale === "en"
                        ? "Admin"
                        : "Администратор"}
                  </TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Islem"
                      : locale === "en"
                        ? "Action"
                        : "Действие"}
                  </TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Varlik Turu"
                      : locale === "en"
                        ? "Entity Type"
                        : "Тип сущности"}
                  </TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Varlik ID"
                      : locale === "en"
                        ? "Entity ID"
                        : "ID сущности"}
                  </TableHead>
                  <TableHead>
                    {locale === "tr"
                      ? "Detaylar"
                      : locale === "en"
                        ? "Details"
                        : "Детали"}
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {entries.map((entry, index) => (
                  <TableRow key={entry.id}>
                    <TableCell className="font-medium">
                      {(page - 1) * pageSize + index + 1}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {formatDateTime(entry.createdAt, locale)}
                    </TableCell>
                    <TableCell>{entry.admin || "—"}</TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-md bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {entry.action}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="inline-flex rounded-md bg-secondary px-2 py-0.5 text-xs font-medium">
                        {entry.entityType}
                      </span>
                    </TableCell>
                    <TableCell className="max-w-[120px] truncate font-mono text-xs">
                      {entry.entityId || "—"}
                    </TableCell>
                    <TableCell>
                      <button
                        className="max-w-[200px] truncate text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
                        onClick={() => openDetailDialog(entry)}
                        title={
                          locale === "tr"
                            ? "Detaylari goruntule"
                            : locale === "en"
                              ? "View details"
                              : "Посмотреть детали"
                        }
                      >
                        {truncateJson(entry.details)}
                      </button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Pagination */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            {locale === "tr" ? "Onceki" : locale === "en" ? "Previous" : "Назад"}
          </Button>
          <span className="text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            {locale === "tr" ? "Sonraki" : locale === "en" ? "Next" : "Далее"}
          </Button>
        </div>
      )}

      {/* Detail Dialog */}
      <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "tr"
                ? "Denetim Kaydi Detaylari"
                : locale === "en"
                  ? "Audit Log Details"
                  : "Детали записи аудита"}
            </DialogTitle>
            <DialogDescription>
              {selectedEntry
                ? `${selectedEntry.action} - ${selectedEntry.entityType} (${selectedEntry.entityId || "—"})`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {selectedEntry && (
            <div className="space-y-4 py-2">
              {/* Meta info */}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-muted-foreground">
                    {locale === "tr"
                      ? "Admin"
                      : locale === "en"
                        ? "Admin"
                        : "Администратор"}
                    :
                  </span>
                  <p className="font-medium">{selectedEntry.admin || "—"}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {locale === "tr"
                      ? "Tarih"
                      : locale === "en"
                        ? "Date"
                        : "Дата"}
                    :
                  </span>
                  <p className="font-medium">
                    {formatDateTime(selectedEntry.createdAt, locale)}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {locale === "tr"
                      ? "Islem"
                      : locale === "en"
                        ? "Action"
                        : "Действие"}
                    :
                  </span>
                  <p className="font-medium">{selectedEntry.action}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">
                    {locale === "tr"
                      ? "Varlik Turu"
                      : locale === "en"
                        ? "Entity Type"
                        : "Тип сущности"}
                    :
                  </span>
                  <p className="font-medium">{selectedEntry.entityType}</p>
                </div>
              </div>

              {/* JSON details */}
              <div>
                <p className="mb-2 text-sm font-medium text-muted-foreground">
                  {locale === "tr"
                    ? "Detaylar (JSON)"
                    : locale === "en"
                      ? "Details (JSON)"
                      : "Детали (JSON)"}
                </p>
                <pre className="max-h-[300px] overflow-auto rounded-lg border bg-muted/50 p-4 text-xs">
                  {formatJson(selectedEntry.details)}
                </pre>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
