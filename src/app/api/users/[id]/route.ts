import { NextRequest, NextResponse } from "next/server"
import { prisma } from "@/lib/db/prisma"
import { getSessionFromRequest } from "@/lib/auth"
import { logAuditAction } from "@/lib/db/audit"

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params

    const user = await prisma.user.findUnique({
      where: { id: parseInt(id) },
      include: {
        siteAssignments: {
          include: {
            site: true,
          },
        },
      },
    })

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    return NextResponse.json(user)
  } catch (error) {
    console.error("GET /api/users/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSessionFromRequest(req)
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const { id } = await params
    const userId = parseInt(id)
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

    const user = await prisma.$transaction(async (tx) => {
      // Update user fields
      const updatedUser = await tx.user.update({
        where: { id: userId },
        data: {
          ...(fullNameTr !== undefined && { fullNameTr }),
          ...(fullNameRu !== undefined && { fullNameRu }),
          ...(phone !== undefined && { phone: phone || null }),
          ...(telegramId !== undefined && { telegramId: telegramId || null }),
          ...(telegramUsername !== undefined && { telegramUsername: telegramUsername || null }),
          ...(role !== undefined && { role }),
          ...(status !== undefined && { status }),
          ...(notes !== undefined && { notes: notes || null }),
        },
      })

      // Update site assignments if provided
      if (siteIds !== undefined) {
        await tx.userSiteAssignment.deleteMany({
          where: { userId },
        })

        if (siteIds.length > 0) {
          await tx.userSiteAssignment.createMany({
            data: siteIds.map((siteId: number) => ({
              userId,
              siteId,
            })),
          })
        }
      }

      return tx.user.findUnique({
        where: { id: userId },
        include: {
          siteAssignments: {
            include: {
              site: true,
            },
          },
        },
      })
    })

    await logAuditAction(session.id, "UPDATE", "USER", userId, body)

    return NextResponse.json(user)
  } catch (error) {
    console.error("PUT /api/users/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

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
    const userId = parseInt(id)

    await prisma.user.delete({
      where: { id: userId },
    })

    await logAuditAction(session.id, "DELETE", "USER", userId)

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("DELETE /api/users/[id] error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
