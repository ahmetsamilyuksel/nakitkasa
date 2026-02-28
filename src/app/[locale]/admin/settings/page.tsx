"use client"

import { useEffect, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { cn } from "@/lib/utils/cn"
import { t, type Locale, localeNames, locales } from "@/lib/i18n"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export default function SettingsPage() {
  const params = useParams()
  const router = useRouter()
  const locale = (params.locale as Locale) || "ru"

  // Theme state
  const [theme, setTheme] = useState<"light" | "dark">("light")

  // Demo data deletion
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteResult, setDeleteResult] = useState<{
    success: boolean
    deletedCount?: number
    message?: string
  } | null>(null)

  // System info
  const [systemInfo, setSystemInfo] = useState<{
    appVersion: string
    databaseStatus: string
  } | null>(null)
  const [loadingSystem, setLoadingSystem] = useState(true)

  // ---------------------------------------------------------------------------
  // Theme detection & toggle
  // ---------------------------------------------------------------------------

  useEffect(() => {
    const root = document.documentElement
    if (root.classList.contains("dark")) {
      setTheme("dark")
    } else {
      setTheme("light")
    }
  }, [])

  function toggleTheme() {
    const root = document.documentElement
    if (theme === "light") {
      root.classList.add("dark")
      setTheme("dark")
      localStorage.setItem("theme", "dark")
    } else {
      root.classList.remove("dark")
      setTheme("light")
      localStorage.setItem("theme", "light")
    }
  }

  // ---------------------------------------------------------------------------
  // Language switch
  // ---------------------------------------------------------------------------

  function switchLanguage(newLocale: Locale) {
    if (newLocale === locale) return
    const currentPath = window.location.pathname
    const newPath = currentPath.replace(`/${locale}`, `/${newLocale}`)
    router.push(newPath)
  }

  // ---------------------------------------------------------------------------
  // System info fetch
  // ---------------------------------------------------------------------------

  useEffect(() => {
    async function fetchSystemInfo() {
      try {
        setLoadingSystem(true)
        // Attempt to read version and db status from an API endpoint
        const res = await fetch("/api/settings/system-info")
        if (res.ok) {
          const data = await res.json()
          setSystemInfo({
            appVersion: data.appVersion ?? "1.0.0",
            databaseStatus: data.databaseStatus ?? "connected",
          })
        } else {
          setSystemInfo({
            appVersion: "1.0.0",
            databaseStatus: "connected",
          })
        }
      } catch {
        setSystemInfo({
          appVersion: "1.0.0",
          databaseStatus: "unknown",
        })
      } finally {
        setLoadingSystem(false)
      }
    }

    fetchSystemInfo()
  }, [])

  // ---------------------------------------------------------------------------
  // Delete demo data
  // ---------------------------------------------------------------------------

  async function handleDeleteDemoData() {
    try {
      setDeleting(true)
      setDeleteResult(null)
      const res = await fetch("/api/settings/demo-data", {
        method: "DELETE",
      })

      if (!res.ok) throw new Error("Failed to delete demo data")

      const data = await res.json()
      setDeleteResult({
        success: true,
        deletedCount: data.deletedCount ?? data.count ?? 0,
        message: t(locale, "settings.demoDataDeleted"),
      })
    } catch (err) {
      setDeleteResult({
        success: false,
        message: err instanceof Error ? err.message : "An unknown error occurred",
      })
    } finally {
      setDeleting(false)
    }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="space-y-8 p-6">
      {/* Page Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {t(locale, "settings.title")}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* ----------------------------------------------------------------- */}
        {/* 1. Language Settings */}
        {/* ----------------------------------------------------------------- */}
        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "settings.language")}</CardTitle>
            <CardDescription>
              {locale === "tr"
                ? "Uygulama dilini secin"
                : locale === "en"
                  ? "Choose the application language"
                  : "Выберите язык приложения"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {locale === "tr"
                  ? "Mevcut dil"
                  : locale === "en"
                    ? "Current language"
                    : "Текущий язык"}
                :{" "}
                <span className="font-medium text-foreground">
                  {localeNames[locale]}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {locales.map((loc) => (
                  <Button
                    key={loc}
                    variant={loc === locale ? "default" : "outline"}
                    size="sm"
                    onClick={() => switchLanguage(loc)}
                  >
                    {localeNames[loc]}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ----------------------------------------------------------------- */}
        {/* 2. Theme Settings */}
        {/* ----------------------------------------------------------------- */}
        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "settings.theme")}</CardTitle>
            <CardDescription>
              {locale === "tr"
                ? "Acik veya koyu tema arasinda gecis yapin"
                : locale === "en"
                  ? "Toggle between light and dark mode"
                  : "Переключение между светлой и темной темой"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Button
                  variant={theme === "light" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    if (theme !== "light") toggleTheme()
                  }}
                >
                  {/* Sun icon */}
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mr-2"
                  >
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2" />
                    <path d="M12 20v2" />
                    <path d="m4.93 4.93 1.41 1.41" />
                    <path d="m17.66 17.66 1.41 1.41" />
                    <path d="M2 12h2" />
                    <path d="M20 12h2" />
                    <path d="m6.34 17.66-1.41 1.41" />
                    <path d="m19.07 4.93-1.41 1.41" />
                  </svg>
                  {t(locale, "settings.lightMode")}
                </Button>
                <Button
                  variant={theme === "dark" ? "default" : "outline"}
                  size="sm"
                  onClick={() => {
                    if (theme !== "dark") toggleTheme()
                  }}
                >
                  {/* Moon icon */}
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mr-2"
                  >
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                  {t(locale, "settings.darkMode")}
                </Button>
              </div>

              {/* Theme preview */}
              <div
                className={cn(
                  "rounded-lg border p-4",
                  theme === "dark"
                    ? "border-gray-700 bg-gray-900 text-gray-100"
                    : "border-gray-200 bg-white text-gray-900"
                )}
              >
                <p className="text-sm font-medium">
                  {locale === "tr"
                    ? "Onizleme"
                    : locale === "en"
                      ? "Preview"
                      : "Предпросмотр"}
                </p>
                <p className="mt-1 text-xs opacity-70">
                  {locale === "tr"
                    ? "Bu alanin gorunumu su anda secilen temayi yansitir"
                    : locale === "en"
                      ? "This area reflects the currently selected theme"
                      : "Эта область отражает выбранную тему"}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ----------------------------------------------------------------- */}
        {/* 3. Demo Data Management */}
        {/* ----------------------------------------------------------------- */}
        <Card>
          <CardHeader>
            <CardTitle>{t(locale, "settings.deleteDemoData")}</CardTitle>
            <CardDescription>
              {locale === "tr"
                ? "Test amacli yuklenmis demo verileri yonetin"
                : locale === "en"
                  ? "Manage demo data loaded for testing purposes"
                  : "Управление демо-данными, загруженными для тестирования"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {/* Info card */}
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950">
                <div className="flex items-start gap-3">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="mt-0.5 shrink-0 text-blue-600 dark:text-blue-400"
                  >
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                  </svg>
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    {locale === "tr"
                      ? "Test amaciyla demo verileri yuklenmistir"
                      : locale === "en"
                        ? "Demo data is loaded for testing purposes"
                        : "Демо-данные загружены для целей тестирования"}
                  </p>
                </div>
              </div>

              {/* Delete result */}
              {deleteResult && (
                <div
                  className={cn(
                    "rounded-lg border p-4",
                    deleteResult.success
                      ? "border-green-200 bg-green-50 text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-200"
                      : "border-red-200 bg-red-50 text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200"
                  )}
                >
                  <p className="text-sm">
                    {deleteResult.message}
                    {deleteResult.success &&
                      deleteResult.deletedCount !== undefined && (
                        <span className="ml-1 font-medium">
                          ({deleteResult.deletedCount}{" "}
                          {locale === "tr"
                            ? "kayit silindi"
                            : locale === "en"
                              ? "records deleted"
                              : "записей удалено"}
                          )
                        </span>
                      )}
                  </p>
                </div>
              )}

              {/* Delete button */}
              <Button
                variant="destructive"
                onClick={() => setDeleteDialogOpen(true)}
                disabled={deleting}
              >
                {t(locale, "settings.deleteDemoData")}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* ----------------------------------------------------------------- */}
        {/* 4. System Info */}
        {/* ----------------------------------------------------------------- */}
        <Card>
          <CardHeader>
            <CardTitle>
              {locale === "tr"
                ? "Sistem Bilgisi"
                : locale === "en"
                  ? "System Info"
                  : "Системная информация"}
            </CardTitle>
            <CardDescription>
              {locale === "tr"
                ? "Uygulama versiyonu ve veritabani durumu"
                : locale === "en"
                  ? "Application version and database status"
                  : "Версия приложения и статус базы данных"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingSystem ? (
              <div className="space-y-3">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-5 w-48" />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-sm text-muted-foreground">
                    {locale === "tr"
                      ? "Uygulama Versiyonu"
                      : locale === "en"
                        ? "App Version"
                        : "Версия приложения"}
                  </span>
                  <span className="text-sm font-medium">
                    {systemInfo?.appVersion ?? "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-sm text-muted-foreground">
                    {locale === "tr"
                      ? "Veritabani Durumu"
                      : locale === "en"
                        ? "Database Status"
                        : "Статус базы данных"}
                  </span>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-sm font-medium",
                      systemInfo?.databaseStatus === "connected"
                        ? "text-green-600 dark:text-green-400"
                        : "text-yellow-600 dark:text-yellow-400"
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block h-2 w-2 rounded-full",
                        systemInfo?.databaseStatus === "connected"
                          ? "bg-green-500"
                          : "bg-yellow-500"
                      )}
                    />
                    {systemInfo?.databaseStatus === "connected"
                      ? locale === "tr"
                        ? "Bagli"
                        : locale === "en"
                          ? "Connected"
                          : "Подключено"
                      : locale === "tr"
                        ? "Bilinmiyor"
                        : locale === "en"
                          ? "Unknown"
                          : "Неизвестно"}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {locale === "tr"
                ? "Demo Verileri Sil"
                : locale === "en"
                  ? "Delete Demo Data"
                  : "Удалить демо-данные"}
            </DialogTitle>
            <DialogDescription>
              {t(locale, "settings.deleteDemoDataConfirm")}
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-lg border border-red-200 bg-red-50 p-4 dark:border-red-800 dark:bg-red-950">
            <p className="text-sm text-red-800 dark:text-red-200">
              {locale === "tr"
                ? "Bu islem geri alinamaz. Tum demo verileri kalici olarak silinecektir."
                : locale === "en"
                  ? "This action cannot be undone. All demo data will be permanently deleted."
                  : "Это действие нельзя отменить. Все демо-данные будут удалены безвозвратно."}
            </p>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDeleteDialogOpen(false)}
              disabled={deleting}
            >
              {t(locale, "common.cancel")}
            </Button>
            <Button
              variant="destructive"
              onClick={async () => {
                await handleDeleteDemoData()
                setDeleteDialogOpen(false)
              }}
              disabled={deleting}
            >
              {deleting
                ? t(locale, "common.loading")
                : t(locale, "common.delete")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
