import { NextResponse, connection } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded, serializeDbUser } from "@/lib/db-sync";
import { INITIAL_USERS } from "@/lib/mock-data";
import { getSessionUserId } from "@/lib/auth-session";

export async function GET() {
  await connection();
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ user: null });
  }

  try {
    await ensureDatabaseSeeded();
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { roles: true, advisorRooms: true },
    });
    if (!user || !user.isActive) {
      return NextResponse.json({ user: null });
    }
    return NextResponse.json({
      user: serializeDbUser(user),
    });
  } catch {
    const found = INITIAL_USERS.find((u) => u.isActive && u.id === userId);
    return NextResponse.json({
      user: found ? { ...found, password: "" } : null,
    });
  }
}
