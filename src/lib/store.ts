"use client"
import { create } from "zustand"
import { persist } from "zustand/middleware"
import type { Locale } from "./i18n"

interface AppState {
  locale: Locale
  theme: "light" | "dark"
  sidebarOpen: boolean
  setLocale: (locale: Locale) => void
  setTheme: (theme: "light" | "dark") => void
  toggleSidebar: () => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      locale: "ru",
      theme: "light",
      sidebarOpen: true,
      setLocale: (locale) => set({ locale }),
      setTheme: (theme) => set({ theme }),
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
    }),
    { name: "nakitkasa-store" }
  )
)
