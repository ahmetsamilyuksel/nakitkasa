"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import {
  DollarSign,
  TrendingUp,
  Wallet,
  Clock,
  Building2,
  CreditCard,
} from "lucide-react"
import { cn } from "@/lib/utils/cn"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { t, type Locale } from "@/lib/i18n"
import { ExpensePieChart } from "@/components/charts/expense-pie-chart"
import { ExpenseBarChart } from "@/components/charts/expense-bar-chart"
import { MonthlyTrendChart } from "@/components/charts/monthly-trend-chart"
import { HorizontalBarChart } from "@/components/charts/horizontal-bar-chart"

interface KpiData {
  totalExpenses: number
  totalIncome: number
  balance: number
  pendingApprovals: number
  activeSites: number
  totalDebts: number
}

interface CategoryData {
  name: string
  value: number
  color?: string
}

interface BarData {
  name: string
  value: number
}

interface TrendData {
  month: string
  total: number
}

interface RecentExpense {
  id: string
  date: string
  site: string
  spentBy: string
  category: string
  description: string
  amount: number
  status: string
}

interface AnalyticsData {
  kpi: KpiData
  expensesByCategory: CategoryData[]
  expensesBySite: BarData[]
  monthlyTrend: TrendData[]
  expensesByPerson: BarData[]
  recentExpenses: RecentExpense[]
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value)
}

interface KpiCardProps {
  icon: React.ReactNode
  label: string
  value: string
  className?: string
}

function KpiCard({ icon, label, value, className }: KpiCardProps) {
  return (
    <Card className={cn("w-full", className)}>
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            {icon}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-muted-foreground">
              {label}
            </p>
            <p className="truncate text-2xl font-bold tracking-tight">
              {value}
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function KpiSkeleton() {
  return (
    <Card className="w-full">
      <CardContent className="p-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-12 w-12 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32" />
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

function ChartSkeleton() {
  return (
    <Card className="w-full">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
        <Skeleton className="h-[320px] w-full rounded-lg" />
      </CardContent>
    </Card>
  )
}

function TableSkeleton() {
  return (
    <Card className="w-full">
      <CardHeader>
        <Skeleton className="h-5 w-40" />
      </CardHeader>
      <CardContent>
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

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
    case "pending":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
    case "rejected":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400"
  }
}

export default function AdminDashboardPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function fetchAnalytics() {
      try {
        setLoading(true)
        setError(null)
        const response = await fetch("/api/analytics")
        if (!response.ok) {
          throw new Error(`Failed to fetch analytics: ${response.statusText}`)
        }
        const json = await response.json()
        setData(json)
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "An unknown error occurred"
        )
      } finally {
        setLoading(false)
      }
    }

    fetchAnalytics()
  }, [])

  if (error) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="p-6 text-center">
            <p className="text-destructive">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {t(locale, "common.cancel")}
            </button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-8 p-6">
      {/* Page Title */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t(locale, "dashboard.title")}
        </h1>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {loading ? (
          Array.from({ length: 6 }).map((_, i) => <KpiSkeleton key={i} />)
        ) : data ? (
          <>
            <KpiCard
              icon={<DollarSign className="h-6 w-6" />}
              label={t(locale, "dashboard.totalExpenses")}
              value={formatCurrency(data.kpi.totalExpenses)}
            />
            <KpiCard
              icon={<TrendingUp className="h-6 w-6" />}
              label={t(locale, "dashboard.totalIncome")}
              value={formatCurrency(data.kpi.totalIncome)}
            />
            <KpiCard
              icon={<Wallet className="h-6 w-6" />}
              label={t(locale, "dashboard.balance")}
              value={formatCurrency(data.kpi.balance)}
            />
            <KpiCard
              icon={<Clock className="h-6 w-6" />}
              label={t(locale, "dashboard.pendingApprovals")}
              value={String(data.kpi.pendingApprovals)}
            />
            <KpiCard
              icon={<Building2 className="h-6 w-6" />}
              label={t(locale, "dashboard.activeSites")}
              value={String(data.kpi.activeSites)}
            />
            <KpiCard
              icon={<CreditCard className="h-6 w-6" />}
              label={t(locale, "dashboard.totalDebts")}
              value={formatCurrency(data.kpi.totalDebts)}
            />
          </>
        ) : null}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => <ChartSkeleton key={i} />)
        ) : data ? (
          <>
            <ExpensePieChart
              data={data.expensesByCategory}
              title={t(locale, "dashboard.expensesByCategory")}
            />
            <ExpenseBarChart
              data={data.expensesBySite}
              title={t(locale, "dashboard.expensesBySite")}
              color="#3b82f6"
            />
            <MonthlyTrendChart
              data={data.monthlyTrend}
              title={t(locale, "dashboard.monthlyTrend")}
            />
            <HorizontalBarChart
              data={data.expensesByPerson}
              title={t(locale, "dashboard.expensesByPerson")}
              color="#8b5cf6"
            />
          </>
        ) : null}
      </div>

      {/* Recent Expenses Table */}
      {loading ? (
        <TableSkeleton />
      ) : data && data.recentExpenses.length > 0 ? (
        <Card className="w-full">
          <CardHeader>
            <CardTitle className="text-base font-semibold">
              {t(locale, "dashboard.recentExpenses")}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.date")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.site")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.spentBy")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.category")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.description")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 text-right font-medium">
                      {t(locale, "expenses.amount")}
                    </th>
                    <th className="whitespace-nowrap px-4 py-3 font-medium">
                      {t(locale, "expenses.approvalStatus")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentExpenses.map((expense) => (
                    <tr
                      key={expense.id}
                      className="border-b transition-colors hover:bg-muted/50"
                    >
                      <td className="whitespace-nowrap px-4 py-3">
                        {new Date(expense.date).toLocaleDateString(
                          locale === "ru"
                            ? "ru-RU"
                            : locale === "tr"
                              ? "tr-TR"
                              : "en-US"
                        )}
                      </td>
                      <td className="px-4 py-3">{expense.site}</td>
                      <td className="px-4 py-3">{expense.spentBy}</td>
                      <td className="px-4 py-3">{expense.category}</td>
                      <td className="max-w-[200px] truncate px-4 py-3">
                        {expense.description}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-medium">
                        {formatCurrency(expense.amount)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                            getStatusBadgeClass(expense.status)
                          )}
                        >
                          {t(locale, `expenses.${expense.status}`)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
