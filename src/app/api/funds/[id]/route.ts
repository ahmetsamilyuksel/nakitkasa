import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const fundId = parseInt(id)

    await prisma.siteFund.delete({
      where: { id: fundId },
    })

    await logAuditAction(session.id, "DELETE", "SITE_FUND", fundId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/funds/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
