import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Наличная Касса | Nakit Kasa Takip",
  description: "Construction Company Cash Tracking System",
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
