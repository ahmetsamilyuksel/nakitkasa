import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function GET(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { searchParams } = new URL(req.url)
    const search = searchParams.get("search")
    const status = searchParams.get("status")
    const role = searchParams.get("role")
    const siteId = searchParams.get("siteId")

    const where: any = {}

    if (search) {
      where.OR = [
        { fullNameTr: { contains: search, mode: "insensitive" } },
        { fullNameRu: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { telegramUsername: { contains: search, mode: "insensitive" } },
      ]
    }

    if (status) {
      where.status = status
    }

    if (role) {
      where.role = role
    }

    if (siteId) {
      where.siteAssignments = {
        some: { siteId: parseInt(siteId) },
      }
    }

    const users = await prisma.user.findMany({
      where,
      include: {
        siteAssignments: {
          include: {
            site: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    })

    return NextResponse.json(users)
  } catch (error) {
    console.error("GET /api/users error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const body = await req.json()
    const {
      fullNameTr,
      fullNameRu,
      phone,
      telegramId,
      telegramUsername,
      role,
      status,
      notes,
      siteIds,
    } = body

    const user = await prisma.user.create({
      data: {
        fullNameTr,
        fullNameRu,
        phone: phone || null,
        telegramId: telegramId || null,
        telegramUsername: telegramUsername || null,
        role,
        status: status || "ACTIVE",
        notes: notes || null,
        siteAssignments: {
          create: (siteIds || []).map((siteId: number) => ({
            siteId,
          })),
        },
      },
      include: {
        siteAssignments: {
          include: {
            site: true,
          },
        },
      },
    })

    await logAuditAction(session.id, "CREATE", "USER", user.id, {
      fullNameTr,
      role,
      siteIds,
    })

    return NextResponse.json(user, { status: 201 })
  } catch (error) {
    console.error("POST /api/users error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
