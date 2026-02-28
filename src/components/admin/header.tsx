"use client"

import { useState, useRef, useEffect } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  Menu,
  Sun,
  Moon,
  Globe,
  ChevronDown,
  LogOut,
  User,
} from "lucide-react"
import { cn } from "@/lib/utils/cn"
import { useAppStore } from "@/lib/store"
import type { AdminSession } from "@/lib/auth"
import { locales, localeNames, type Locale } from "@/lib/i18n"

interface HeaderProps {
  admin: AdminSession
  locale: string
}

export function Header({ admin, locale }: HeaderProps) {
  const { theme, setTheme, toggleSidebar, setLocale } = useAppStore()
  const pathname = usePathname()
  const router = useRouter()

  const [langOpen, setLangOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const langRef = useRef<HTMLDivElement>(null)
  const userRef = useRef<HTMLDivElement>(null)

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (langRef.current && !langRef.current.contains(event.target as Node)) {
        setLangOpen(false)
      }
      if (userRef.current && !userRef.current.contains(event.target as Node)) {
        setUserOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleLocaleChange = (newLocale: Locale) => {
    setLocale(newLocale)
    setLangOpen(false)
    // Replace the locale segment in the current path
    const segments = pathname.split("/")
    if (segments.length >= 2) {
      segments[1] = newLocale
    }
    router.push(segments.join("/"))
  }

  const handleThemeToggle = () => {
    setTheme(theme === "dark" ? "light" : "dark")
  }

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" })
    } catch {
      // proceed to redirect even if the request fails
    }
    router.push(`/${locale}/auth/login`)
  }

  // Build breadcrumb from pathname
  const buildBreadcrumb = () => {
    const segments = pathname.split("/").filter(Boolean)
    // Remove locale and "admin" prefix segments
    const meaningful = segments.slice(2)
    if (meaningful.length === 0) return null
    return meaningful
      .map((seg) =>
        seg
          .replace(/-/g, " ")
          .replace(/\b\w/g, (c) => c.toUpperCase())
      )
      .join(" / ")
  }

  const breadcrumb = buildBreadcrumb()

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-gray-200 bg-white px-4 dark:border-gray-700 dark:bg-gray-800">
      {/* Left side */}
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          className="rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
          aria-label="Toggle sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        {breadcrumb && (
          <span className="hidden text-sm font-medium text-gray-600 dark:text-gray-300 sm:inline">
            {breadcrumb}
          </span>
        )}
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2">
        {/* Language switcher */}
        <div ref={langRef} className="relative">
          <button
            onClick={() => setLangOpen(!langOpen)}
            className="flex items-center gap-1 rounded-lg px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            <Globe className="h-4 w-4" />
            <span className="hidden sm:inline">{locale.toUpperCase()}</span>
            <ChevronDown className="h-3 w-3" />
          </button>

          {langOpen && (
            <div className="absolute right-0 mt-1 w-40 rounded-lg border border-gray-200 bg-white py-1 shadow-lg dark:border-gray-600 dark:bg-gray-700">
              {locales.map((loc) => (
                <button
                  key={loc}
                  onClick={() => handleLocaleChange(loc)}
                  className={cn(
                    "flex w-full items-center gap-2 px-4 py-2 text-left text-sm transition-colors",
                    loc === locale
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300"
                      : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-600"
                  )}
                >
                  <span className="w-6 font-medium">{loc.toUpperCase()}</span>
                  <span>{localeNames[loc]}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Theme toggle */}
        <button
          onClick={handleThemeToggle}
          className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
          aria-label="Toggle theme"
        >
          {theme === "dark" ? (
            <Sun className="h-5 w-5" />
          ) : (
            <Moon className="h-5 w-5" />
          )}
        </button>

        {/* User dropdown */}
        <div ref={userRef} className="relative">
          <button
            onClick={() => setUserOpen(!userOpen)}
            className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900">
              <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            </div>
            <span className="hidden sm:inline">{admin.name}</span>
            <ChevronDown className="h-3 w-3" />
          </button>

          {userOpen && (
            <div className="absolute right-0 mt-1 w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg dark:border-gray-600 dark:bg-gray-700">
              <div className="border-b border-gray-200 px-4 py-3 dark:border-gray-600">
                <p className="text-sm font-medium text-gray-900 dark:text-white">
                  {admin.name}
                </p>
                <p className="truncate text-xs text-gray-500 dark:text-gray-400">
                  {admin.email}
                </p>
                <p className="mt-1 text-xs text-gray-400 dark:text-gray-500">
                  {admin.role}
                </p>
              </div>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/30"
              >
                <LogOut className="h-4 w-4" />
                <span>
                  {locale === "ru"
                    ? "Выйти"
                    : locale === "tr"
                      ? "Cikis Yap"
                      : "Log Out"}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
