"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import { cn } from "@/lib/utils/cn"
import { t, type Locale } from "@/lib/i18n"
import { formatCurrency } from "@/lib/utils/format"
import { formatDate } from "@/lib/utils/format"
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

interface User {
  id: string
  fullNameTr: string
  fullNameRu: string
}

interface Site {
  id: string
  nameTr: string
  nameRu: string
}

interface DebtPayment {
  id: string
  amount: number
  paymentProofUrl?: string | null
  paidAt: string
  createdBy?: string
}

interface Debt {
  id: string
  userId: string
  siteId: string
  amount: number
  paidAmount: number
  status: "ACTIVE" | "PARTIALLY_PAID" | "PAID" | "CANCELLED"
  reasonTr: string
  reasonRu: string
  createdBy?: string
  createdAt: string
  user?: User
  site?: Site
  payments?: DebtPayment[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const STATUS_BADGE_MAP: Record<
  Debt["status"],
  { variant: "destructive" | "warning" | "success" | "secondary"; label: string }
> = {
  ACTIVE: { variant: "destructive", label: "ACTIVE" },
  PARTIALLY_PAID: { variant: "warning", label: "PARTIALLY PAID" },
  PAID: { variant: "success", label: "PAID" },
  CANCELLED: { variant: "secondary", label: "CANCELLED" },
}

function getUserName(user: User | undefined, locale: string): string {
  if (!user) return "—"
  return locale === "tr" ? user.fullNameTr : user.fullNameRu
}

function getSiteName(site: Site | undefined, locale: string): string {
  if (!site) return "—"
  return locale === "tr" ? site.nameTr : site.nameRu
}

// ---------------------------------------------------------------------------
// Skeleton loaders
// ---------------------------------------------------------------------------

function SummaryCardSkeleton() {
  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-36" />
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

export default function DebtsPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data
  const [debts, setDebts] = useState<Debt[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [filterUser, setFilterUser] = useState("")
  const [filterSite, setFilterSite] = useState("")
  const [filterStatus, setFilterStatus] = useState("")

  // Expanded rows (payment history)
  const [expandedRows, setExpandedRows] = useState<Set<string>>(new Set())

  // Add Debt dialog
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [newDebt, setNewDebt] = useState({
    userId: "",
    siteId: "",
    amount: "",
    reasonTr: "",
    reasonRu: "",
  })
  const [submitting, setSubmitting] = useState(false)

  // Add Payment dialog
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false)
  const [paymentDebtId, setPaymentDebtId] = useState<string | null>(null)
  const [paymentAmount, setPaymentAmount] = useState("")
  const [paymentProofUrl, setPaymentProofUrl] = useState("")
  const [paymentSubmitting, setPaymentSubmitting] = useState(false)

  // ---------------------------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [debtsRes, usersRes, sitesRes] = await Promise.all([
        fetch("/api/debts"),
        fetch("/api/users"),
        fetch("/api/sites"),
      ])

      if (!debtsRes.ok) throw new Error("Failed to fetch debts")
      if (!usersRes.ok) throw new Error("Failed to fetch users")
      if (!sitesRes.ok) throw new Error("Failed to fetch sites")

      const [debtsData, usersData, sitesData] = await Promise.all([
        debtsRes.json(),
        usersRes.json(),
        sitesRes.json(),
      ])

      setDebts(Array.isArray(debtsData) ? debtsData : debtsData.data ?? [])
      setUsers(Array.isArray(usersData) ? usersData : usersData.data ?? [])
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

  const filteredDebts = debts.filter((d) => {
    if (filterUser && d.userId !== filterUser) return false
    if (filterSite && d.siteId !== filterSite) return false
    if (filterStatus && d.status !== filterStatus) return false
    return true
  })

  const totalOutstanding = debts
    .filter((d) => d.status === "ACTIVE" || d.status === "PARTIALLY_PAID")
    .reduce((sum, d) => sum + (d.amount - d.paidAmount), 0)

  const totalPaid = debts.reduce((sum, d) => sum + d.paidAmount, 0)

  const numberOfDebtors = new Set(
    debts
      .filter((d) => d.status === "ACTIVE" || d.status === "PARTIALLY_PAID")
      .map((d) => d.userId)
  ).size

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  function toggleRow(id: string) {
    setExpandedRows((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  async function handleAddDebt() {
    if (!newDebt.userId || !newDebt.siteId || !newDebt.amount) return
    try {
      setSubmitting(true)
      const res = await fetch("/api/debts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: newDebt.userId,
          siteId: newDebt.siteId,
          amount: parseFloat(newDebt.amount),
          reasonTr: newDebt.reasonTr,
          reasonRu: newDebt.reasonRu,
        }),
      })
      if (!res.ok) throw new Error("Failed to add debt")
      setAddDialogOpen(false)
      setNewDebt({ userId: "", siteId: "", amount: "", reasonTr: "", reasonRu: "" })
      await fetchData()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add debt")
    } finally {
      setSubmitting(false)
    }
  }

  function openPaymentDialog(debtId: string) {
    setPaymentDebtId(debtId)
    setPaymentAmount("")
    setPaymentProofUrl("")
    setPaymentDialogOpen(true)
  }

  async function handleAddPayment() {
    if (!paymentDebtId || !paymentAmount) return
    try {
      setPaymentSubmitting(true)
      const res = await fetch(`/api/debts/${paymentDebtId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: parseFloat(paymentAmount),
          paymentProofUrl: paymentProofUrl || undefined,
        }),
      })
      if (!res.ok) throw new Error("Failed to add payment")
      setPaymentDialogOpen(false)
      setPaymentDebtId(null)
      setPaymentAmount("")
      setPaymentProofUrl("")
      await fetchData()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add payment")
    } finally {
      setPaymentSubmitting(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  if (error && !loading && debts.length === 0) {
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
          {t(locale, "debts.title")}
        </h1>
        <Button onClick={() => setAddDialogOpen(true)}>
          {t(locale, "debts.addDebt")}
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <SummaryCardSkeleton key={i} />)
        ) : (
          <>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">
                  {t(locale, "debts.totalDebt")}
                </p>
                <p className="mt-1 text-2xl font-bold text-destructive">
                  {formatCurrency(totalOutstanding)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">
                  {t(locale, "debts.totalPaid")}
                </p>
                <p className="mt-1 text-2xl font-bold text-green-600 dark:text-green-400">
                  {formatCurrency(totalPaid)}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6">
                <p className="text-sm font-medium text-muted-foreground">
                  {locale === "tr"
                    ? "Borclu Sayisi"
                    : locale === "en"
                      ? "Number of Debtors"
                      : "Количество должников"}
                </p>
                <p className="mt-1 text-2xl font-bold">{numberOfDebtors}</p>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      {/* Filter Bar */}
      {!loading && (
        <Card>
          <CardContent className="flex flex-wrap items-end gap-4 p-4">
            {/* User filter */}
            <div className="min-w-[180px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {t(locale, "expenses.spentBy")}
              </Label>
              <NativeSelect
                value={filterUser}
                onChange={(e) => setFilterUser(e.target.value)}
              >
                <option value="">{t(locale, "common.filter")}: {t(locale, "expenses.spentBy")}</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {getUserName(u, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Site filter */}
            <div className="min-w-[180px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {t(locale, "expenses.site")}
              </Label>
              <NativeSelect
                value={filterSite}
                onChange={(e) => setFilterSite(e.target.value)}
              >
                <option value="">{t(locale, "common.filter")}: {t(locale, "expenses.site")}</option>
                {sites.map((s) => (
                  <option key={s.id} value={s.id}>
                    {getSiteName(s, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Status filter */}
            <div className="min-w-[180px] flex-1">
              <Label className="mb-1 block text-xs text-muted-foreground">
                {t(locale, "common.status")}
              </Label>
              <NativeSelect
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
              >
                <option value="">{t(locale, "common.filter")}: {t(locale, "common.status")}</option>
                <option value="ACTIVE">ACTIVE</option>
                <option value="PARTIALLY_PAID">PARTIALLY PAID</option>
                <option value="PAID">PAID</option>
                <option value="CANCELLED">CANCELLED</option>
              </NativeSelect>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Debts Table */}
      {loading ? (
        <TableSkeleton />
      ) : filteredDebts.length === 0 ? (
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
                  <TableHead>{t(locale, "expenses.spentBy")}</TableHead>
                  <TableHead>{t(locale, "expenses.site")}</TableHead>
                  <TableHead className="text-right">{t(locale, "expenses.amount")}</TableHead>
                  <TableHead>{t(locale, "common.status")}</TableHead>
                  <TableHead>{t(locale, "debts.reason")}</TableHead>
                  <TableHead className="text-right">{t(locale, "debts.totalPaid")}</TableHead>
                  <TableHead className="text-right">{t(locale, "debts.remaining")}</TableHead>
                  <TableHead>{locale === "tr" ? "Olusturan" : locale === "en" ? "Created By" : "Создал"}</TableHead>
                  <TableHead>{t(locale, "expenses.date")}</TableHead>
                  <TableHead>{t(locale, "common.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDebts.map((debt, index) => {
                  const statusInfo = STATUS_BADGE_MAP[debt.status]
                  const remaining = debt.amount - debt.paidAmount
                  const isExpanded = expandedRows.has(debt.id)

                  return (
                    <>
                      <TableRow
                        key={debt.id}
                        className={cn(
                          "cursor-pointer",
                          isExpanded && "border-b-0 bg-muted/30"
                        )}
                        onClick={() => toggleRow(debt.id)}
                      >
                        <TableCell className="font-medium">{index + 1}</TableCell>
                        <TableCell>{getUserName(debt.user, locale)}</TableCell>
                        <TableCell>{getSiteName(debt.site, locale)}</TableCell>
                        <TableCell className="text-right font-medium">
                          {formatCurrency(debt.amount)}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusInfo.variant}>{statusInfo.label}</Badge>
                        </TableCell>
                        <TableCell className="max-w-[150px] truncate">
                          {locale === "tr" ? debt.reasonTr : debt.reasonRu}
                        </TableCell>
                        <TableCell className="text-right">
                          {formatCurrency(debt.paidAmount)}
                        </TableCell>
                        <TableCell
                          className={cn(
                            "text-right font-medium",
                            remaining > 0
                              ? "text-destructive"
                              : "text-green-600 dark:text-green-400"
                          )}
                        >
                          {formatCurrency(remaining)}
                        </TableCell>
                        <TableCell>{debt.createdBy ?? "—"}</TableCell>
                        <TableCell className="whitespace-nowrap">
                          {formatDate(debt.createdAt, locale)}
                        </TableCell>
                        <TableCell>
                          {(debt.status === "ACTIVE" ||
                            debt.status === "PARTIALLY_PAID") && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation()
                                openPaymentDialog(debt.id)
                              }}
                            >
                              {locale === "tr"
                                ? "Odeme Ekle"
                                : locale === "en"
                                  ? "Add Payment"
                                  : "Добавить оплату"}
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>

                      {/* Expanded payment history */}
                      {isExpanded && (
                        <TableRow key={`${debt.id}-details`}>
                          <TableCell colSpan={11} className="bg-muted/20 p-4">
                            <div className="space-y-2">
                              <p className="text-sm font-semibold">
                                {t(locale, "debts.paymentHistory")}
                              </p>
                              {!debt.payments || debt.payments.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                  {t(locale, "common.noData")}
                                </p>
                              ) : (
                                <table className="w-full text-sm">
                                  <thead>
                                    <tr className="border-b text-left text-muted-foreground">
                                      <th className="px-2 py-1 font-medium">
                                        {t(locale, "expenses.date")}
                                      </th>
                                      <th className="px-2 py-1 text-right font-medium">
                                        {t(locale, "expenses.amount")}
                                      </th>
                                      <th className="px-2 py-1 font-medium">
                                        {locale === "tr"
                                          ? "Kanit URL"
                                          : locale === "en"
                                            ? "Proof URL"
                                            : "Подтверждение"}
                                      </th>
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {debt.payments.map((p) => (
                                      <tr key={p.id} className="border-b last:border-0">
                                        <td className="px-2 py-1">
                                          {formatDate(p.paidAt, locale)}
                                        </td>
                                        <td className="px-2 py-1 text-right font-medium text-green-600 dark:text-green-400">
                                          {formatCurrency(p.amount)}
                                        </td>
                                        <td className="px-2 py-1">
                                          {p.paymentProofUrl ? (
                                            <a
                                              href={p.paymentProofUrl}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-primary underline"
                                              onClick={(e) => e.stopPropagation()}
                                            >
                                              {locale === "tr"
                                                ? "Goruntule"
                                                : locale === "en"
                                                  ? "View"
                                                  : "Посмотреть"}
                                            </a>
                                          ) : (
                                            "—"
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {/* Add Debt Dialog */}
      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(locale, "debts.addDebt")}</DialogTitle>
            <DialogDescription>
              {locale === "tr"
                ? "Yeni borc kaydı ekleyin"
                : locale === "en"
                  ? "Add a new debt record"
                  : "Добавить новую запись о долге"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            {/* User */}
            <div className="space-y-2">
              <Label>{t(locale, "expenses.spentBy")}</Label>
              <NativeSelect
                value={newDebt.userId}
                onChange={(e) =>
                  setNewDebt((prev) => ({ ...prev, userId: e.target.value }))
                }
              >
                <option value="">{t(locale, "common.filter")}...</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {getUserName(u, locale)}
                  </option>
                ))}
              </NativeSelect>
            </div>

            {/* Site */}
            <div className="space-y-2">
              <Label>{t(locale, "expenses.site")}</Label>
              <NativeSelect
                value={newDebt.siteId}
                onChange={(e) =>
                  setNewDebt((prev) => ({ ...prev, siteId: e.target.value }))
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
              <Label>{t(locale, "debts.debtAmount")}</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={newDebt.amount}
                onChange={(e) =>
                  setNewDebt((prev) => ({ ...prev, amount: e.target.value }))
                }
                placeholder="0"
              />
            </div>

            {/* Reason TR */}
            <div className="space-y-2">
              <Label>
                {t(locale, "debts.reason")} (TR)
              </Label>
              <Input
                value={newDebt.reasonTr}
                onChange={(e) =>
                  setNewDebt((prev) => ({ ...prev, reasonTr: e.target.value }))
                }
              />
            </div>

            {/* Reason RU */}
            <div className="space-y-2">
              <Label>
                {t(locale, "debts.reason")} (RU)
              </Label>
              <Input
                value={newDebt.reasonRu}
                onChange={(e) =>
                  setNewDebt((prev) => ({ ...prev, reasonRu: e.target.value }))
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
              onClick={handleAddDebt}
              disabled={submitting || !newDebt.userId || !newDebt.siteId || !newDebt.amount}
            >
              {submitting ? t(locale, "common.loading") : t(locale, "common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "tr"
                ? "Odeme Ekle"
                : locale === "en"
                  ? "Add Payment"
                  : "Добавить оплату"}
            </DialogTitle>
            <DialogDescription>
              {locale === "tr"
                ? "Bu borca odeme kaydi ekleyin"
                : locale === "en"
                  ? "Record a payment for this debt"
                  : "Записать оплату по этому долгу"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>{t(locale, "expenses.amount")}</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={paymentAmount}
                onChange={(e) => setPaymentAmount(e.target.value)}
                placeholder="0"
              />
            </div>

            <div className="space-y-2">
              <Label>
                {locale === "tr"
                  ? "Kanit URL (opsiyonel)"
                  : locale === "en"
                    ? "Proof URL (optional)"
                    : "URL подтверждения (необязательно)"}
              </Label>
              <Input
                value={paymentProofUrl}
                onChange={(e) => setPaymentProofUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPaymentDialogOpen(false)}
              disabled={paymentSubmitting}
            >
              {t(locale, "common.cancel")}
            </Button>
            <Button
              onClick={handleAddPayment}
              disabled={paymentSubmitting || !paymentAmount}
            >
              {paymentSubmitting ? t(locale, "common.loading") : t(locale, "common.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
