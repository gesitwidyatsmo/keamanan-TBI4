import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/db-sync";
import { INITIAL_USERS } from "@/lib/mock-data";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      quickLoginUserId?: string;
    };

    try {
      await ensureDatabaseSeeded();

      if (body.quickLoginUserId) {
        const user = await prisma.user.findUnique({
          where: { id: body.quickLoginUserId },
          include: { roles: true },
        });
        if (!user || !user.isActive) {
          return NextResponse.json(
            { error: "Akun petugas tidak aktif atau tidak ditemukan." },
            { status: 401 }
          );
        }
        return NextResponse.json({
          source: "database",
          user: {
            id: user.id,
            name: user.name,
            username: user.username,
            phone: user.phone ?? "",
            password: "",
            roles: user.roles.map((r) => r.role),
            isActive: user.isActive,
          },
        });
      }

      const username = body.username?.trim().toLowerCase() ?? "";
      const password = body.password ?? "";
      if (!username || !password) {
        return NextResponse.json(
          { error: "Username dan password wajib diisi." },
          { status: 400 }
        );
      }

      const user = await prisma.user.findUnique({
        where: { username },
        include: { roles: true },
      });

      if (!user || !user.isActive || user.passwordHash !== password) {
        return NextResponse.json(
          { error: "Username atau password tidak sesuai." },
          { status: 401 }
        );
      }

      return NextResponse.json({
        source: "database",
        user: {
          id: user.id,
          name: user.name,
          username: user.username,
          phone: user.phone ?? "",
          password: "",
          roles: user.roles.map((r) => r.role),
          isActive: user.isActive,
        },
      });
    } catch {
      // Fallback to demo users when DB is unavailable
      if (body.quickLoginUserId) {
        const found = INITIAL_USERS.find(
          (u) => u.isActive && u.id === body.quickLoginUserId
        );
        if (!found) {
          return NextResponse.json(
            { error: "Akun tidak ditemukan." },
            { status: 401 }
          );
        }
        return NextResponse.json({
          source: "fallback",
          user: { ...found, password: "" },
        });
      }

      const username = body.username?.trim().toLowerCase() ?? "";
      const password = body.password ?? "";
      const found = INITIAL_USERS.find(
        (u) =>
          u.isActive &&
          u.username.toLowerCase() === username &&
          u.password === password
      );
      if (!found) {
        return NextResponse.json(
          { error: "Username atau password tidak sesuai (password demo: 123)." },
          { status: 401 }
        );
      }
      return NextResponse.json({
        source: "fallback",
        user: { ...found, password: "" },
      });
    }
  } catch {
    return NextResponse.json(
      { error: "Permintaan login tidak valid." },
      { status: 400 }
    );
  }
}
