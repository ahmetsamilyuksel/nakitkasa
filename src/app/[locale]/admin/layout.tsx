import { redirect } from "next/navigation"
import { getSession } from "@/lib/auth"
import { AdminLayout } from "@/components/admin/admin-layout"

export default async function AdminRootLayout({
  children,
  params,
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const session = await getSession()

  if (!session) {
    redirect(`/${locale}/auth/login`)
  }

  return (
    <AdminLayout admin={session} locale={locale}>
      {children}
    </AdminLayout>
  )
}
