import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { serializeDbUser } from "@/lib/db-sync";
import { normalizeAdvisorRooms } from "@/lib/advisor-scope";
import type { AdvisorRoom, AppRole } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      name?: string;
      username?: string;
      phone?: string;
      password?: string;
      roles?: AppRole[];
      assignedRooms?: AdvisorRoom[];
    };

    const name = body.name?.trim() ?? "";
    const username = body.username?.trim().toLowerCase() ?? "";
    const phone = body.phone?.trim() ?? "";
    const roles = Array.from(new Set(body.roles ?? []));
    const assignedRooms = roles.includes("PEMBINA")
      ? normalizeAdvisorRooms(body.assignedRooms)
      : [];

    if (!name || !username || roles.length === 0) {
      return NextResponse.json(
        { error: "Nama, username, dan minimal 1 role wajib diisi." },
        { status: 400 }
      );
    }

    const savedUser = await prisma.$transaction(async (tx) => {
      if (body.id) {
        const existing = await tx.user.findUnique({
          where: { id: body.id },
          select: { id: true, passwordHash: true },
        });
        if (!existing) {
          throw new Error("USER_NOT_FOUND");
        }

        await tx.user.update({
          where: { id: body.id },
          data: {
            name,
            username,
            phone: phone || null,
            ...(body.password ? { passwordHash: body.password } : {}),
          },
        });

        await tx.userRoleAssignment.deleteMany({
          where: { userId: body.id },
        });
        await tx.userRoleAssignment.createMany({
          data: roles.map((role) => ({ userId: body.id!, role })),
        });

        await tx.advisorRoomAssignment.deleteMany({
          where: { userId: body.id },
        });
        if (assignedRooms.length > 0) {
          await tx.advisorRoomAssignment.createMany({
            data: assignedRooms.map((room) => ({
              userId: body.id!,
              dormitory: room.dormitory,
              room: room.room,
            })),
          });
        }

        return tx.user.findUnique({
          where: { id: body.id },
          include: { roles: true, advisorRooms: true },
        });
      }

      const created = await tx.user.create({
        data: {
          name,
          username,
          phone: phone || null,
          passwordHash: body.password || "123",
          isActive: true,
          roles: {
            create: roles.map((role) => ({ role })),
          },
          ...(assignedRooms.length > 0
            ? {
                advisorRooms: {
                  create: assignedRooms.map((room) => ({
                    dormitory: room.dormitory,
                    room: room.room,
                  })),
                },
              }
            : {}),
        },
        include: { roles: true, advisorRooms: true },
      });
      return created;
    });

    return NextResponse.json({
      ok: true,
      user: savedUser ? serializeDbUser(savedUser) : null,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/users] POST error:", err);
    return NextResponse.json(
      { error: "Gagal menyimpan data petugas (username mungkin sudah dipakai)." },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      isActive?: boolean;
    };

    if (!body.id || typeof body.isActive !== "boolean") {
      return NextResponse.json(
        { error: "ID petugas dan status aktif wajib diisi." },
        { status: 400 }
      );
    }

    await prisma.user.update({
      where: { id: body.id },
      data: { isActive: body.isActive },
    });

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/users] PATCH error:", err);
    return NextResponse.json(
      { error: "Gagal mengubah status aktif petugas." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const body = (await request.json()) as { id?: string };
    if (!body.id) {
      return NextResponse.json(
        { error: "ID petugas wajib diisi." },
        { status: 400 }
      );
    }

    await prisma.user.delete({ where: { id: body.id } });

    return NextResponse.json({
      ok: true,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/users] DELETE error:", err);
    return NextResponse.json(
      { error: "Gagal menghapus akun petugas." },
      { status: 500 }
    );
  }
}
