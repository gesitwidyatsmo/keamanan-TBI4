import { NextResponse, connection } from "next/server";
import { ensureDatabaseSeeded, fetchSnapshotFromDb } from "@/lib/db-sync";

export async function GET() {
  await connection();
  try {
    await ensureDatabaseSeeded();
    const snapshot = await fetchSnapshotFromDb();
    return NextResponse.json({
      source: "database",
      syncedAt: new Date().toISOString(),
      ...snapshot,
    });
  } catch (err) {
    console.error("[api/sync] Database unavailable:", err);
    return NextResponse.json({
      source: "fallback",
      syncedAt: new Date().toISOString(),
      error: "Database MySQL belum terhubung. Menjalankan mode demo lokal.",
    });
  }
}
