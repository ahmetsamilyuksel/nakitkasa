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

interface Site {
  id: number
  nameTr: string
  nameRu: string
}

interface SiteAssignment {
  siteId: number
  site: Site
}

interface User {
  id: number
  fullNameTr: string
  fullNameRu: string
  phone: string | null
  telegramId: string | null
  telegramUsername: string | null
  role: "WORKER" | "FOREMAN" | "MANAGER"
  status: "ACTIVE" | "INACTIVE"
  notes: string | null
  siteAssignments: SiteAssignment[]
}

interface UserFormData {
  fullNameTr: string
  fullNameRu: string
  phone: string
  telegramId: string
  telegramUsername: string
  role: "WORKER" | "FOREMAN" | "MANAGER"
  status: "ACTIVE" | "INACTIVE"
  notes: string
  siteIds: number[]
}

const emptyForm: UserFormData = {
  fullNameTr: "",
  fullNameRu: "",
  phone: "",
  telegramId: "",
  telegramUsername: "",
  role: "WORKER",
  status: "ACTIVE",
  notes: "",
  siteIds: [],
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function roleBadgeClass(role: string): string {
  switch (role) {
    case "WORKER":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
    case "FOREMAN":
      return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400"
    case "MANAGER":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400"
    default:
      return ""
  }
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "ACTIVE":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
    case "INACTIVE":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
    default:
      return ""
  }
}

function roleLabel(role: string, locale: Locale): string {
  switch (role) {
    case "WORKER":
      return t(locale, "users.worker")
    case "FOREMAN":
      return t(locale, "users.foreman")
    case "MANAGER":
      return t(locale, "users.manager")
    default:
      return role
  }
}

function statusLabel(status: string, locale: Locale): string {
  switch (status) {
    case "ACTIVE":
      return t(locale, "users.active")
    case "INACTIVE":
      return t(locale, "users.inactive")
    default:
      return status
  }
}

// ---------------------------------------------------------------------------
// Loading skeleton
// ---------------------------------------------------------------------------

function TableSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4">
        <Skeleton className="h-9 w-64" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="h-9 w-32" />
        <Skeleton className="ml-auto h-9 w-40" />
      </div>
      <div className="rounded-md border">
        <Skeleton className="h-10 w-full" />
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function AdminUsersPage() {
  const params = useParams()
  const locale = (params.locale as Locale) || "ru"

  // Data state
  const [users, setUsers] = useState<User[]>([])
  const [sites, setSites] = useState<Site[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filter state
  const [search, setSearch] = useState("")
  const [roleFilter, setRoleFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<User | null>(null)
  const [form, setForm] = useState<UserFormData>(emptyForm)
  const [saving, setSaving] = useState(false)

  // ------------------------------------------
  // Fetch data
  // ------------------------------------------

  const fetchData = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const [usersRes, sitesRes] = await Promise.all([
        fetch("/api/users"),
        fetch("/api/sites"),
      ])

      if (!usersRes.ok) throw new Error("Failed to fetch users")
      if (!sitesRes.ok) throw new Error("Failed to fetch sites")

      const [usersData, sitesData] = await Promise.all([
        usersRes.json(),
        sitesRes.json(),
      ])

      setUsers(usersData)
      setSites(sitesData)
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
  // Filtered users
  // ------------------------------------------

  const filteredUsers = users.filter((user) => {
    const searchLower = search.toLowerCase()
    const matchesSearch =
      !search ||
      user.fullNameTr.toLowerCase().includes(searchLower) ||
      user.fullNameRu.toLowerCase().includes(searchLower) ||
      (user.phone && user.phone.toLowerCase().includes(searchLower)) ||
      (user.telegramUsername &&
        user.telegramUsername.toLowerCase().includes(searchLower))

    const matchesRole = !roleFilter || user.role === roleFilter
    const matchesStatus = !statusFilter || user.status === statusFilter

    return matchesSearch && matchesRole && matchesStatus
  })

  // ------------------------------------------
  // Dialog handlers
  // ------------------------------------------

  function openAddDialog() {
    setEditingUser(null)
    setForm(emptyForm)
    setDialogOpen(true)
  }

  function openEditDialog(user: User) {
    setEditingUser(user)
    setForm({
      fullNameTr: user.fullNameTr,
      fullNameRu: user.fullNameRu,
      phone: user.phone || "",
      telegramId: user.telegramId || "",
      telegramUsername: user.telegramUsername || "",
      role: user.role,
      status: user.status,
      notes: user.notes || "",
      siteIds: user.siteAssignments.map((a) => a.siteId),
    })
    setDialogOpen(true)
  }

  async function handleSave() {
    try {
      setSaving(true)

      const payload = {
        ...form,
        siteIds: form.siteIds,
      }

      const url = editingUser ? `/api/users/${editingUser.id}` : "/api/users"
      const method = editingUser ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to save user")
      }

      setDialogOpen(false)
      await fetchData()
      alert(editingUser ? "User updated successfully" : "User created successfully")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to save user")
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(user: User) {
    const name = locale === "tr" ? user.fullNameTr : user.fullNameRu
    if (!confirm(`${t(locale, "common.delete")} "${name}"?`)) return

    try {
      const res = await fetch(`/api/users/${user.id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        throw new Error(data.error || "Failed to delete user")
      }
      await fetchData()
      alert("User deleted successfully")
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to delete user")
    }
  }

  function handleSiteToggle(siteId: number) {
    setForm((prev) => ({
      ...prev,
      siteIds: prev.siteIds.includes(siteId)
        ? prev.siteIds.filter((id) => id !== siteId)
        : [...prev.siteIds, siteId],
    }))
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
          {t(locale, "users.title")}
        </h1>
        <Button onClick={openAddDialog}>{t(locale, "users.addUser")}</Button>
      </div>

      {loading ? (
        <TableSkeleton />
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
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">{t(locale, "users.role")} - {t(locale, "common.filter")}</option>
              <option value="WORKER">{t(locale, "users.worker")}</option>
              <option value="FOREMAN">{t(locale, "users.foreman")}</option>
              <option value="MANAGER">{t(locale, "users.manager")}</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="">{t(locale, "common.status")} - {t(locale, "common.filter")}</option>
              <option value="ACTIVE">{t(locale, "users.active")}</option>
              <option value="INACTIVE">{t(locale, "users.inactive")}</option>
            </select>
          </div>

          {/* Table */}
          {filteredUsers.length === 0 ? (
            <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-dashed">
              <p className="text-muted-foreground">{t(locale, "common.noData")}</p>
            </div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-12">#</TableHead>
                    <TableHead>{locale === "tr" ? t(locale, "users.fullNameTr") : t(locale, "users.fullNameRu")}</TableHead>
                    <TableHead>{t(locale, "users.phone")}</TableHead>
                    <TableHead>{t(locale, "users.telegramId")}</TableHead>
                    <TableHead>{t(locale, "users.role")}</TableHead>
                    <TableHead>{t(locale, "common.status")}</TableHead>
                    <TableHead>{t(locale, "users.assignedSites")}</TableHead>
                    <TableHead className="text-right">{t(locale, "common.actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((user, index) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{index + 1}</TableCell>
                      <TableCell className="font-medium">
                        {locale === "tr" ? user.fullNameTr : user.fullNameRu}
                      </TableCell>
                      <TableCell>{user.phone || "-"}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {user.telegramId || "-"}
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            "pointer-events-none border-none",
                            roleBadgeClass(user.role)
                          )}
                        >
                          {roleLabel(user.role, locale)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          className={cn(
                            "pointer-events-none border-none",
                            statusBadgeClass(user.status)
                          )}
                        >
                          {statusLabel(user.status, locale)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {user.siteAssignments.length === 0 ? (
                            <span className="text-muted-foreground">-</span>
                          ) : (
                            user.siteAssignments.map((a) => (
                              <Badge
                                key={a.siteId}
                                variant="secondary"
                                className="text-xs"
                              >
                                {locale === "tr"
                                  ? a.site.nameTr
                                  : a.site.nameRu}
                              </Badge>
                            ))
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEditDialog(user)}
                          >
                            {t(locale, "common.edit")}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => handleDelete(user)}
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
        </>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingUser
                ? t(locale, "common.edit") + " " + t(locale, "nav.users").toLowerCase()
                : t(locale, "users.addUser")}
            </DialogTitle>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Full Name TR */}
            <div className="grid gap-2">
              <Label htmlFor="fullNameTr">{t(locale, "users.fullNameTr")}</Label>
              <Input
                id="fullNameTr"
                value={form.fullNameTr}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fullNameTr: e.target.value }))
                }
                placeholder="Ahmet Yilmaz"
              />
            </div>

            {/* Full Name RU */}
            <div className="grid gap-2">
              <Label htmlFor="fullNameRu">{t(locale, "users.fullNameRu")}</Label>
              <Input
                id="fullNameRu"
                value={form.fullNameRu}
                onChange={(e) =>
                  setForm((f) => ({ ...f, fullNameRu: e.target.value }))
                }
                placeholder="Ахмет Йылмаз"
              />
            </div>

            {/* Phone */}
            <div className="grid gap-2">
              <Label htmlFor="phone">{t(locale, "users.phone")}</Label>
              <Input
                id="phone"
                type="tel"
                value={form.phone}
                onChange={(e) =>
                  setForm((f) => ({ ...f, phone: e.target.value }))
                }
                placeholder="+7 (999) 123-45-67"
              />
            </div>

            {/* Telegram ID */}
            <div className="grid gap-2">
              <Label htmlFor="telegramId">{t(locale, "users.telegramId")}</Label>
              <Input
                id="telegramId"
                value={form.telegramId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, telegramId: e.target.value }))
                }
                placeholder="123456789"
              />
            </div>

            {/* Telegram Username */}
            <div className="grid gap-2">
              <Label htmlFor="telegramUsername">Telegram Username</Label>
              <Input
                id="telegramUsername"
                value={form.telegramUsername}
                onChange={(e) =>
                  setForm((f) => ({ ...f, telegramUsername: e.target.value }))
                }
                placeholder="@username"
              />
            </div>

            {/* Role */}
            <div className="grid gap-2">
              <Label htmlFor="role">{t(locale, "users.role")}</Label>
              <select
                id="role"
                value={form.role}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    role: e.target.value as UserFormData["role"],
                  }))
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="WORKER">{t(locale, "users.worker")}</option>
                <option value="FOREMAN">{t(locale, "users.foreman")}</option>
                <option value="MANAGER">{t(locale, "users.manager")}</option>
              </select>
            </div>

            {/* Status */}
            <div className="grid gap-2">
              <Label htmlFor="status">{t(locale, "common.status")}</Label>
              <select
                id="status"
                value={form.status}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    status: e.target.value as UserFormData["status"],
                  }))
                }
                className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="ACTIVE">{t(locale, "users.active")}</option>
                <option value="INACTIVE">{t(locale, "users.inactive")}</option>
              </select>
            </div>

            {/* Notes */}
            <div className="grid gap-2">
              <Label htmlFor="notes">{t(locale, "expenses.notes")}</Label>
              <textarea
                id="notes"
                value={form.notes}
                onChange={(e) =>
                  setForm((f) => ({ ...f, notes: e.target.value }))
                }
                rows={3}
                className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
              />
            </div>

            {/* Site Assignments (multi-select checkboxes) */}
            <div className="grid gap-2">
              <Label>{t(locale, "users.assignedSites")}</Label>
              {sites.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t(locale, "common.noData")}
                </p>
              ) : (
                <div className="max-h-40 space-y-2 overflow-y-auto rounded-md border p-3">
                  {sites.map((site) => (
                    <label
                      key={site.id}
                      className="flex items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={form.siteIds.includes(site.id)}
                        onChange={() => handleSiteToggle(site.id)}
                        className="h-4 w-4 rounded border-input"
                      />
                      <span>
                        {locale === "tr" ? site.nameTr : site.nameRu}
                      </span>
                    </label>
                  ))}
                </div>
              )}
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
