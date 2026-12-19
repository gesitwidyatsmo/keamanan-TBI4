import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded, serializeDbUser } from "@/lib/db-sync";
import { INITIAL_USERS } from "@/lib/mock-data";
import {
  createSessionToken,
  getSessionCookieOptions,
} from "@/lib/auth-session";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      username?: string;
      password?: string;
      quickLoginUserId?: string;
    };

    const isDemoAllowed =
      process.env.NODE_ENV !== "production" ||
      process.env.NEXT_PUBLIC_DEMO_MODE === "true";

    if (body.quickLoginUserId && !isDemoAllowed) {
      return NextResponse.json(
        { error: "Masuk cepat demo dinonaktifkan pada mode produksi." },
        { status: 403 }
      );
    }

    try {
      await ensureDatabaseSeeded();

      if (body.quickLoginUserId) {
        const user = await prisma.user.findUnique({
          where: { id: body.quickLoginUserId },
          include: { roles: true, advisorRooms: true },
        });
        if (!user || !user.isActive) {
          return NextResponse.json(
            { error: "Akun petugas tidak aktif atau tidak ditemukan." },
            { status: 401 }
          );
        }
        const res = NextResponse.json({
          source: "database",
          user: serializeDbUser(user),
        });
        res.cookies.set({
          ...getSessionCookieOptions(request),
          value: createSessionToken(user.id),
        });
        return res;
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
        include: { roles: true, advisorRooms: true },
      });

      if (!user || !user.isActive || user.passwordHash !== password) {
        return NextResponse.json(
          { error: "Username atau password tidak sesuai." },
          { status: 401 }
        );
      }

      const res = NextResponse.json({
        source: "database",
        user: serializeDbUser(user),
      });
      res.cookies.set({
        ...getSessionCookieOptions(request),
        value: createSessionToken(user.id),
      });
      return res;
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
        const res = NextResponse.json({
          source: "fallback",
          user: { ...found, password: "" },
        });
        res.cookies.set({
          ...getSessionCookieOptions(request),
          value: createSessionToken(found.id),
        });
        return res;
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
      const res = NextResponse.json({
        source: "fallback",
        user: { ...found, password: "" },
      });
      res.cookies.set({
        ...getSessionCookieOptions(request),
        value: createSessionToken(found.id),
      });
      return res;
    }
  } catch {
    return NextResponse.json(
      { error: "Permintaan login tidak valid." },
      { status: 400 }
    );
  }
}
