import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { REFERENCE_NOW_ISO } from "@/lib/constants";
import { computeLateMinutes, formatDurationMinutes } from "@/lib/format";
import type { PunishmentStatus } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      actorUserId?: string;
      permissionIds?: string[];
      actualReturnAt?: string;
      punishmentDecision?: string | null;
      punishmentStatus?: PunishmentStatus;
      notes?: string;
    };

    const permissionIds = Array.from(new Set(body.permissionIds ?? [])).filter(
      Boolean
    );
    if (permissionIds.length === 0) {
      return NextResponse.json(
        { error: "Tidak ada data perizinan yang dipilih." },
        { status: 400 }
      );
    }

    const actualReturnIso = body.actualReturnAt ?? REFERENCE_NOW_ISO;
    const actualReturnDate = new Date(actualReturnIso);
    // Unique millisecond marker inside actualReturnAt guarantees exact row
    // ownership if two officers confirm overlapping lists at the same moment.
    const claimMarkerDate = new Date(actualReturnDate.getTime() + (Date.now() % 999));

    const actor = body.actorUserId
      ? await prisma.user.findUnique({
          where: { id: body.actorUserId },
          select: { id: true, name: true },
        })
      : null;

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.permission.findMany({
        where: { id: { in: permissionIds } },
        include: {
          checkedInBy: { select: { name: true } },
        },
      });

      const alreadyProcessed = existing.filter(
        (p) => p.status !== "SEDANG_DI_LUAR"
      );
      const activeRows = existing.filter((p) => p.status === "SEDANG_DI_LUAR");

      const lateRows = activeRows.filter(
        (p) =>
          computeLateMinutes(p.expectedReturnAt.toISOString(), actualReturnIso) >
          0
      );
      const onTimeRows = activeRows.filter(
        (p) =>
          computeLateMinutes(p.expectedReturnAt.toISOString(), actualReturnIso) <=
          0
      );

      if (onTimeRows.length > 0) {
        await tx.permission.updateMany({
          where: {
            id: { in: onTimeRows.map((p) => p.id) },
            status: "SEDANG_DI_LUAR",
          },
          data: {
            status: "KEMBALI_TEPAT_WAKTU",
            actualReturnAt: claimMarkerDate,
            lateMinutes: 0,
            checkedInById: actor?.id ?? null,
            punishmentDecision: null,
            punishmentStatus: "TIDAK_ADA",
            ...(body.notes?.trim() ? { notes: body.notes.trim() } : {}),
          },
        });
      }

      if (lateRows.length > 0) {
        const hasPunishment = Boolean(body.punishmentDecision?.trim());
        const nextPunishStatus: PunishmentStatus = hasPunishment
          ? body.punishmentStatus && body.punishmentStatus !== "TIDAK_ADA"
            ? body.punishmentStatus
            : "BELUM_DIJALANKAN"
          : "TIDAK_ADA";

        // Update individually when small or batch with common fields;
        // lateMinutes varies per row so update per distinct lateMinutes group.
        const byLateMinutes = new Map<number, string[]>();
        for (const row of lateRows) {
          const mins = computeLateMinutes(
            row.expectedReturnAt.toISOString(),
            actualReturnIso
          );
          const list = byLateMinutes.get(mins) ?? [];
          list.push(row.id);
          byLateMinutes.set(mins, list);
        }

        for (const [mins, ids] of byLateMinutes.entries()) {
          await tx.permission.updateMany({
            where: {
              id: { in: ids },
              status: "SEDANG_DI_LUAR",
            },
            data: {
              status: "KEMBALI_TERLAMBAT",
              actualReturnAt: claimMarkerDate,
              lateMinutes: mins,
              checkedInById: actor?.id ?? null,
              ...(hasPunishment
                ? {
                    punishmentDecision: body.punishmentDecision!.trim(),
                    punishmentStatus: nextPunishStatus,
                  }
                : {}),
              ...(body.notes?.trim() ? { notes: body.notes.trim() } : {}),
            },
          });
        }
      }

      const claimed = await tx.permission.findMany({
        where: {
          id: { in: permissionIds },
          actualReturnAt: claimMarkerDate,
        },
      });

      const claimedStudentIds = Array.from(
        new Set(claimed.map((p) => p.studentId))
      );
      if (claimedStudentIds.length > 0) {
        await tx.student.updateMany({
          where: { id: { in: claimedStudentIds } },
          data: { currentStatus: "DI_PONDOK" },
        });
      }

      const claimedLate = claimed.filter(
        (p) => p.status === "KEMBALI_TERLAMBAT"
      );
      const claimedLateStudentIds = Array.from(
        new Set(claimedLate.map((p) => p.studentId))
      );

      if (claimedLateStudentIds.length > 0) {
        await tx.student.updateMany({
          where: { id: { in: claimedLateStudentIds } },
          data: { totalPoints: { increment: 15 } },
        });

        if (body.punishmentDecision?.trim()) {
          const sanctionStatus =
            body.punishmentStatus && body.punishmentStatus !== "TIDAK_ADA"
              ? body.punishmentStatus
              : "BELUM_DIJALANKAN";

          await tx.violation.createMany({
            data: claimedLate.map((p) => ({
              studentId: p.studentId,
              title: `Terlambat kembali dari izin (${formatDurationMinutes(
                p.lateMinutes
              )})`,
              severity: p.lateMinutes >= 120 ? "SEDANG" : "RINGAN",
              points: 15,
              occurredAt: claimMarkerDate,
              location: "Pos Gerbang Utama",
              description: `Izin tujuan ${p.destination}. ${
                body.notes?.trim() ||
                "Dicatat saat konfirmasi sudah datang."
              }`,
              sanction: body.punishmentDecision!.trim(),
              sanctionStatus,
              recordedById: actor?.id ?? null,
            })),
          });
        }
      }

      const skippedBy = Array.from(
        new Set(
          alreadyProcessed
            .map((p) => p.checkedInBy?.name)
            .filter((n): n is string => Boolean(n))
        )
      );

      return {
        processedCount: claimed.length,
        skippedCount: permissionIds.length - claimed.length,
        skippedBy,
      };
    });

    return NextResponse.json({
      ok: true,
      ...result,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[api/permissions/check-in] POST error:", err);
    return NextResponse.json(
      { error: "Gagal mengonfirmasi kedatangan di database." },
      { status: 500 }
    );
  }
}
