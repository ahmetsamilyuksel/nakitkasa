import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const adminId = searchParams.get("adminId")
    const entityType = searchParams.get("entityType")
    const page = parseInt(searchParams.get("page") || "1")
    const limit = parseInt(searchParams.get("limit") || "50")

    const where: any = {}

    if (adminId) {
      where.adminId = parseInt(adminId)
    }

    if (entityType) {
      where.entityType = entityType
    }

    const skip = (page - 1) * limit

    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          admin: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ])

    return NextResponse.json({ data, total, page, limit })
  } catch (error) {
    console.error("GET /api/audit-log error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
