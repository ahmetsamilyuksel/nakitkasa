"use client"

import Link from "next/link"
import {
  LayoutDashboard,
  Receipt,
  Users,
  Building2,
  Banknote,
  Wallet,
  Tags,
  Settings,
  FileText,
  Construction,
} from "lucide-react"
import { cn } from "@/lib/utils/cn"
import { t } from "@/lib/i18n"

interface SidebarProps {
  locale: string
  currentPath: string
  collapsed: boolean
}

const navItems = [
  { key: "dashboard", icon: LayoutDashboard, path: "dashboard" },
  { key: "expenses", icon: Receipt, path: "expenses" },
  { key: "users", icon: Users, path: "users" },
  { key: "sites", icon: Building2, path: "sites" },
  { key: "debts", icon: Banknote, path: "debts" },
  { key: "funds", icon: Wallet, path: "funds" },
  { key: "categories", icon: Tags, path: "categories" },
  { key: "settings", icon: Settings, path: "settings" },
  { key: "auditLog", icon: FileText, path: "audit-log" },
] as const

export function Sidebar({ locale, currentPath, collapsed }: SidebarProps) {
  return (
    <div className="flex h-full flex-col">
      {/* App title */}
      <div className="flex h-16 items-center gap-3 border-b border-gray-200 px-4 dark:border-gray-700">
        <Construction className="h-6 w-6 flex-shrink-0 text-blue-600 dark:text-blue-400" />
        {!collapsed && (
          <span className="truncate text-lg font-bold text-gray-900 dark:text-white">
            {"Наличная Касса"}
          </span>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-4">
        {navItems.map((item) => {
          const href = `/${locale}/admin/${item.path}`
          const isActive =
            currentPath === href || currentPath.startsWith(href + "/")
          const Icon = item.icon
          const label = t(locale as "tr" | "ru" | "en", `nav.${item.key}`)

          return (
            <Link
              key={item.key}
              href={href}
              title={collapsed ? label : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700/50",
                collapsed && "justify-center px-2"
              )}
            >
              <Icon className="h-5 w-5 flex-shrink-0" />
              {!collapsed && <span className="truncate">{label}</span>}
            </Link>
          )
        })}
      </nav>
    </div>
  )
}
