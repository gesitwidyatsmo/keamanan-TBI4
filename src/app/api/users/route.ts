import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import type { AppRole } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      name?: string;
      username?: string;
      phone?: string;
      password?: string;
      roles?: AppRole[];
    };

    const name = body.name?.trim() ?? "";
    const username = body.username?.trim().toLowerCase() ?? "";
    const phone = body.phone?.trim() ?? "";
    const roles = Array.from(new Set(body.roles ?? []));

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

        return tx.user.findUnique({
          where: { id: body.id },
          include: { roles: true },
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
        },
        include: { roles: true },
      });
      return created;
    });

    return NextResponse.json({
      ok: true,
      user: savedUser
        ? {
            id: savedUser.id,
            name: savedUser.name,
            username: savedUser.username,
            phone: savedUser.phone ?? "",
            password: "",
            roles: savedUser.roles.map((r) => r.role),
            isActive: savedUser.isActive,
          }
        : null,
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
