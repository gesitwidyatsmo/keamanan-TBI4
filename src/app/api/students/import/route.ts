import { NextResponse } from "next/server";
import ExcelJS from "exceljs";
import { prisma } from "@/lib/prisma";
import {
  buildDefaultQrToken,
  normalizeGuardianPhone,
} from "@/lib/student-helpers";

interface ParsedStudentRow {
  rowNumber: number;
  nis: string;
  name: string;
  className: string;
  dormitory: string;
  room: string;
  guardianName: string;
  guardianPhone: string;
  qrToken: string;
}

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "string" || typeof val === "number" || typeof val === "boolean") {
    return String(val).trim();
  }
  if (val instanceof Date) {
    return val.toISOString();
  }
  if (typeof val === "object") {
    if ("text" in val && typeof val.text === "string") {
      return val.text.trim();
    }
    if ("richText" in val && Array.isArray(val.richText)) {
      return val.richText.map((t) => t.text).join("").trim();
    }
    if ("result" in val && val.result !== undefined) {
      return String(val.result).trim();
    }
  }
  return "";
}

function normalizeHeader(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function mapHeaderField(
  normalized: string
): keyof Omit<ParsedStudentRow, "rowNumber"> | null {
  if (normalized === "nis" || normalized === "nomorinduk") return "nis";
  if (
    normalized === "namasantri" ||
    normalized === "namalengkap" ||
    normalized === "nama" ||
    normalized === "namasiswa"
  ) {
    return "name";
  }
  if (normalized === "kelas" || normalized === "classname") return "className";
  if (normalized === "asrama" || normalized === "dormitory") return "dormitory";
  if (normalized === "kamar" || normalized === "room") return "room";
  if (
    normalized === "namawali" ||
    normalized === "wali" ||
    normalized === "orangtua" ||
    normalized === "guardianname"
  ) {
    return "guardianName";
  }
  if (
    normalized === "nohpwali" ||
    normalized === "hpwali" ||
    normalized === "nowa" ||
    normalized === "nohp" ||
    normalized === "teleponwali" ||
    normalized === "guardianphone"
  ) {
    return "guardianPhone";
  }
  if (
    normalized === "tokenqropsional" ||
    normalized === "tokenqr" ||
    normalized === "qrtoken"
  ) {
    return "qrToken";
  }
  return null;
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const mode = formData.get("mode") === "upsert" ? "upsert" : "skip";
    const previewOnly = formData.get("preview") === "true";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File Excel (.xlsx) tidak ditemukan." },
        { status: 400 }
      );
    }

    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith(".xlsx")) {
      return NextResponse.json(
        { error: "Format file harus .xlsx (Excel Workbook)." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(arrayBuffer);

    const sheet =
      workbook.getWorksheet("Data Santri") ?? workbook.worksheets[0];
    if (!sheet || sheet.rowCount < 2) {
      return NextResponse.json(
        { error: "Sheet Excel kosong atau tidak memiliki baris data." },
        { status: 400 }
      );
    }

    const headerRow = sheet.getRow(1);
    const colMap = new Map<number, keyof Omit<ParsedStudentRow, "rowNumber">>();
    headerRow.eachCell((cell, colNumber) => {
      const mapped = mapHeaderField(normalizeHeader(cellToString(cell.value)));
      if (mapped) colMap.set(colNumber, mapped);
    });

    const requiredFields: Array<keyof Omit<ParsedStudentRow, "rowNumber">> = [
      "nis",
      "name",
      "className",
      "dormitory",
      "room",
    ];
    const mappedValues = new Set(colMap.values());
    const missingHeaders = requiredFields.filter((f) => !mappedValues.has(f));
    if (missingHeaders.length > 0) {
      return NextResponse.json(
        {
          error:
            "Header kolom wajib tidak lengkap. Pastikan kolom NIS, Nama Santri, Kelas, Asrama, dan Kamar sesuai template.",
        },
        { status: 400 }
      );
    }

    const parsedRows: ParsedStudentRow[] = [];
    const errors: Array<{ row: number; reason: string }> = [];
    const seenNisInFile = new Set<string>();

    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;

      const draft: Omit<ParsedStudentRow, "rowNumber"> = {
        nis: "",
        name: "",
        className: "",
        dormitory: "",
        room: "",
        guardianName: "",
        guardianPhone: "",
        qrToken: "",
      };

      colMap.forEach((field, colNum) => {
        draft[field] = cellToString(row.getCell(colNum).value);
      });

      const isCompletelyEmpty =
        !draft.nis &&
        !draft.name &&
        !draft.className &&
        !draft.dormitory &&
        !draft.room;
      if (isCompletelyEmpty) return;

      if (
        !draft.nis ||
        !draft.name ||
        !draft.className ||
        !draft.dormitory ||
        !draft.room
      ) {
        errors.push({
          row: rowNumber,
          reason: "NIS, Nama Santri, Kelas, Asrama, atau Kamar masih kosong.",
        });
        return;
      }

      if (seenNisInFile.has(draft.nis)) {
        errors.push({
          row: rowNumber,
          reason: `NIS ${draft.nis} duplikat di dalam file Excel.`,
        });
        return;
      }
      seenNisInFile.add(draft.nis);

      parsedRows.push({
        rowNumber,
        nis: draft.nis,
        name: draft.name,
        className: draft.className,
        dormitory: draft.dormitory,
        room: draft.room,
        guardianName: draft.guardianName || "-",
        guardianPhone: normalizeGuardianPhone(draft.guardianPhone),
        qrToken: draft.qrToken || buildDefaultQrToken(draft.nis),
      });
    });

    if (previewOnly) {
      return NextResponse.json({
        ok: true,
        preview: true,
        validCount: parsedRows.length,
        errorCount: errors.length,
        sampleRows: parsedRows.slice(0, 5),
        errors: errors.slice(0, 10),
      });
    }

    if (parsedRows.length === 0) {
      return NextResponse.json(
        {
          error:
            errors[0]?.reason ||
            "Tidak ada baris santri valid yang siap diimport.",
          errors,
        },
        { status: 400 }
      );
    }

    try {
      const result = await prisma.$transaction(async (tx) => {
        const uniqueClasses = Array.from(
          new Set(parsedRows.map((r) => r.className))
        );
        const uniqueRoomsMap = new Map<
          string,
          { dormitory: string; room: string }
        >();
        for (const r of parsedRows) {
          uniqueRoomsMap.set(`${r.dormitory}::${r.room}`, {
            dormitory: r.dormitory,
            room: r.room,
          });
        }

        if (uniqueClasses.length > 0) {
          await tx.masterClass.createMany({
            data: uniqueClasses.map((name) => ({ name, isActive: true })),
            skipDuplicates: true,
          });
        }

        if (uniqueRoomsMap.size > 0) {
          await tx.masterRoom.createMany({
            data: Array.from(uniqueRoomsMap.values()).map((r) => ({
              dormitory: r.dormitory,
              room: r.room,
              isActive: true,
            })),
            skipDuplicates: true,
          });
        }

        const existingStudents = await tx.student.findMany({
          where: { nis: { in: parsedRows.map((r) => r.nis) } },
          select: { id: true, nis: true },
        });
        const existingNisSet = new Set(existingStudents.map((s) => s.nis));

        const toCreate = parsedRows.filter((r) => !existingNisSet.has(r.nis));
        const toUpdate = parsedRows.filter((r) => existingNisSet.has(r.nis));

        if (toCreate.length > 0) {
          await tx.student.createMany({
            data: toCreate.map((r) => ({
              nis: r.nis,
              name: r.name,
              className: r.className,
              dormitory: r.dormitory,
              room: r.room,
              guardianName: r.guardianName,
              guardianPhone: r.guardianPhone,
              qrToken: r.qrToken,
              isActive: true,
            })),
            skipDuplicates: true,
          });
        }

        let updatedCount = 0;
        if (mode === "upsert" && toUpdate.length > 0) {
          for (const r of toUpdate) {
            await tx.student.update({
              where: { nis: r.nis },
              data: {
                name: r.name,
                className: r.className,
                dormitory: r.dormitory,
                room: r.room,
                guardianName: r.guardianName,
                guardianPhone: r.guardianPhone,
                qrToken: r.qrToken,
                isActive: true,
              },
            });
            updatedCount += 1;
          }
        }

        return {
          createdCount: toCreate.length,
          updatedCount,
          skippedCount: mode === "skip" ? toUpdate.length : 0,
        };
      });

      return NextResponse.json({
        ok: true,
        source: "database",
        ...result,
        errorCount: errors.length,
        errors: errors.slice(0, 10),
        syncedAt: new Date().toISOString(),
      });
    } catch (dbErr) {
      console.warn(
        "[api/students/import] Database unavailable, returning parsed fallback rows:",
        dbErr
      );
      return NextResponse.json({
        ok: true,
        source: "fallback",
        rows: parsedRows,
        errorCount: errors.length,
        errors: errors.slice(0, 10),
      });
    }
  } catch (err) {
    console.error("[api/students/import] POST error:", err);
    return NextResponse.json(
      { error: "Gagal membaca file Excel. Pastikan file .xlsx tidak rusak." },
      { status: 500 }
    );
  }
}
