import { NextResponse, connection } from "next/server";
import ExcelJS from "exceljs";

export async function GET() {
  await connection();

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Keamanan & Kesehatan TBI4";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Data Santri", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "NIS", key: "nis", width: 16 },
    { header: "Nama Santri", key: "name", width: 28 },
    { header: "Kelas", key: "className", width: 16 },
    { header: "Asrama", key: "dormitory", width: 22 },
    { header: "Kamar", key: "room", width: 14 },
    { header: "Nama Wali", key: "guardianName", width: 24 },
    { header: "No HP Wali", key: "guardianPhone", width: 18 },
    { header: "Token QR (Opsional)", key: "qrToken", width: 20 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F766E" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFCBD5E1" } },
      bottom: { style: "thin", color: { argb: "FFCBD5E1" } },
      left: { style: "thin", color: { argb: "FFCBD5E1" } },
      right: { style: "thin", color: { argb: "FFCBD5E1" } },
    };
  });

  const sampleRows = [
    {
      nis: "20269001",
      name: "Ahmad Zaki Mubarok",
      className: "X Putra 1",
      dormitory: "Asrama Al-Farabi",
      room: "Kamar 01",
      guardianName: "Bpk. Slamet Riyadi",
      guardianPhone: "6281234567890",
      qrToken: "TBI4-20269001",
    },
    {
      nis: "20269002",
      name: "Muhammad Ilham Saputra",
      className: "XI IPA 1",
      dormitory: "Asrama Ibnu Sina",
      room: "Kamar 04",
      guardianName: "Ibu Siti Rahmawati",
      guardianPhone: "081298765432",
      qrToken: "",
    },
  ];

  sampleRows.forEach((row) => {
    const added = sheet.addRow(row);
    added.eachCell((cell) => {
      cell.numFmt = "@";
      cell.alignment = { vertical: "middle" };
    });
  });

  // Format NIS & phone columns as text so Excel doesn't drop leading zeros
  sheet.getColumn("nis").numFmt = "@";
  sheet.getColumn("guardianPhone").numFmt = "@";
  sheet.getColumn("qrToken").numFmt = "@";

  const guideSheet = workbook.addWorksheet("Panduan Pengisian");
  guideSheet.columns = [
    { header: "Kolom", key: "col", width: 24 },
    { header: "Wajib?", key: "required", width: 12 },
    { header: "Keterangan & Contoh", key: "desc", width: 64 },
  ];
  guideSheet.getRow(1).font = { bold: true };
  guideSheet.addRows([
    {
      col: "NIS",
      required: "Wajib",
      desc: "Nomor Induk Santri unik (contoh: 20269001). Jika NIS sudah ada, bisa pilih mode Update atau Lewati saat import.",
    },
    {
      col: "Nama Santri",
      required: "Wajib",
      desc: "Nama lengkap santri (contoh: Ahmad Zaki Mubarok).",
    },
    {
      col: "Kelas",
      required: "Wajib",
      desc: "Nama kelas (contoh: X Putra 1, XI IPA 1). Kelas baru otomatis terdaftar di Master Kelas.",
    },
    {
      col: "Asrama",
      required: "Wajib",
      desc: "Nama asrama (contoh: Asrama Al-Farabi).",
    },
    {
      col: "Kamar",
      required: "Wajib",
      desc: "Nama atau nomor kamar (contoh: Kamar 01). Pasangan Asrama + Kamar baru otomatis terdaftar di Master Kamar.",
    },
    {
      col: "Nama Wali",
      required: "Opsional",
      desc: "Nama orang tua / wali santri (contoh: Bpk. Slamet Riyadi).",
    },
    {
      col: "No HP Wali",
      required: "Opsional",
      desc: "Nomor WhatsApp wali. Format 08... otomatis dikonversi menjadi 628...",
    },
    {
      col: "Token QR (Opsional)",
      required: "Opsional",
      desc: "Kosongkan jika ingin dibuat otomatis menjadi TBI4-<NIS>.",
    },
  ]);

  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="template-import-santri-tbi4.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}
