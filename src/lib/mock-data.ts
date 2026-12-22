import type {
  AppUser,
  HealthFacilityItem,
  MasterClassItem,
  MasterRoomItem,
  MedicalTreatmentRecord,
  PermissionRecord,
  PunishmentTemplateItem,
  SecuritySettings,
  Student,
  UksVisitRecord,
  ViolationLocationItem,
  ViolationRecord,
  ViolationTypeItem,
} from "@/lib/types";

export const INITIAL_USERS: AppUser[] = [
  {
    id: "usr-1",
    name: "Ust. Arifin",
    username: "keamanan",
    phone: "6281211110001",
    password: "123",
    roles: ["KEAMANAN"],
    assignedRooms: [],
    isActive: true,
  },
  {
    id: "usr-2",
    name: "Ust. Salman (UKS)",
    username: "kesehatan",
    phone: "6281211110002",
    password: "123",
    roles: ["KESEHATAN"],
    assignedRooms: [],
    isActive: true,
  },
  {
    id: "usr-3",
    name: "Ust. Hasyim (Pembina)",
    username: "pembina",
    phone: "6281211110003",
    password: "123",
    roles: ["PEMBINA"],
    assignedRooms: [{ dormitory: "Asrama Al-Farabi", room: "Kamar 03" }],
    isActive: true,
  },
  {
    id: "usr-6",
    name: "Ust. Ridwan (Pembina)",
    username: "pembina2",
    phone: "6281211110006",
    password: "123",
    roles: ["PEMBINA"],
    assignedRooms: [{ dormitory: "Asrama Ibnu Sina", room: "Kamar 07" }],
    isActive: true,
  },
  {
    id: "usr-4",
    name: "Pak Dedi",
    username: "petugas",
    phone: "6281211110004",
    password: "123",
    roles: ["KEAMANAN", "KESEHATAN"],
    assignedRooms: [],
    isActive: true,
  },
  {
    id: "usr-5",
    name: "Ust. Mahmud (Koordinator)",
    username: "admin",
    phone: "6281211110005",
    password: "123",
    roles: ["KEAMANAN", "KESEHATAN", "PEMBINA", "ADMIN"],
    assignedRooms: [],
    isActive: true,
  },
];

const FIRST_NAMES = [
  "Ahmad",
  "Muhammad",
  "Zidan",
  "Fajar",
  "Aulia",
  "Bagas",
  "Rafi",
  "Naufal",
  "Ilham",
  "Farhan",
  "Hafiz",
  "Rizky",
  "Arif",
  "Dimas",
  "Galang",
  "Haikal",
  "Irfan",
  "Kautsar",
  "Luqman",
  "Maulana",
  "Nabil",
  "Qori",
  "Rayhan",
  "Salman",
  "Tariq",
];

const MIDDLE_NAMES = [
  "Fauzan",
  "Rizki",
  "Al-Ghifari",
  "Nugroho",
  "Rahman",
  "Adi",
  "Akbar",
  "Pratama",
  "Hakim",
  "Saputra",
  "Hidayat",
  "Ramadhan",
  "Syafiq",
  "Aziz",
  "Wijaya",
  "Santoso",
  "Kurniawan",
  "Mansur",
  "Firdaus",
  "Zuhdi",
];

const LAST_NAMES = [
  "Pratama",
  "Maulana",
  "Hidayat",
  "Susilo",
  "Hakim",
  "Saputra",
  "Setiawan",
  "Nugraha",
  "Purnomo",
  "Wibowo",
  "Kusuma",
  "Firmansyah",
  "Alamsyah",
  "Utomo",
  "Mubarok",
  "Rosyid",
  "Yusuf",
  "Anshori",
  "Bachtiar",
  "Cahyono",
];

const CLASS_NAMES = [
  "X Putra 1",
  "X Putra 2",
  "X Putra 3",
  "XI IPA 1",
  "XI IPA 2",
  "XI IPS 1",
  "XI IPS 2",
  "XII IPA 1",
  "XII IPA 2",
  "XII IPS 1",
];

const DORMITORIES = [
  "Asrama Al-Farabi",
  "Asrama Ibnu Sina",
  "Asrama Al-Khawarizmi",
  "Asrama Al-Ghazali",
];

const DESTINATIONS = [
  "Rumah Wali (Kediri)",
  "Rumah Wali (Surabaya)",
  "Rumah Wali (Malang)",
  "Rumah Wali (Sidoarjo)",
  "Rumah Wali (Blitar)",
  "Rumah Wali (Jombang)",
  "Rumah Wali (Tulungagung)",
  "Rumah Wali (Mojokerto)",
  "Rumah Wali (Gresik)",
  "Rumah Wali (Nganjuk)",
];

const GUARDIAN_PREFIXES = ["Bpk.", "Ibu"];

const SEED_STUDENT_OVERRIDES: Record<
  number,
  {
    name: string;
    className: string;
    dormitory: string;
    room: string;
    guardianName: string;
    totalPoints: number;
  }
> = {
  0: {
    name: "Ahmad Fauzan Pratama",
    className: "XI IPA 1",
    dormitory: "Asrama Al-Farabi",
    room: "Kamar 03",
    guardianName: "Bpk. Hendra Pratama",
    totalPoints: 35,
  },
  1: {
    name: "Muhammad Rizki Maulana",
    className: "X Putra 2",
    dormitory: "Asrama Ibnu Sina",
    room: "Kamar 07",
    guardianName: "Ibu Siti Aminah",
    totalPoints: 10,
  },
  2: {
    name: "Zidan Al-Ghifari",
    className: "XII IPS 1",
    dormitory: "Asrama Al-Khawarizmi",
    room: "Kamar 01",
    guardianName: "Bpk. Rahmat Hidayat",
    totalPoints: 5,
  },
  3: {
    name: "Fajar Nugroho",
    className: "XI IPS 2",
    dormitory: "Asrama Al-Farabi",
    room: "Kamar 05",
    guardianName: "Bpk. Bambang Susilo",
    totalPoints: 55,
  },
  4: {
    name: "Aulia Rahman Hakim",
    className: "X Putra 1",
    dormitory: "Asrama Ibnu Sina",
    room: "Kamar 02",
    guardianName: "Ibu Nurhayati",
    totalPoints: 0,
  },
  5: {
    name: "Bagas Adi Saputra",
    className: "XII IPA 2",
    dormitory: "Asrama Al-Khawarizmi",
    room: "Kamar 08",
    guardianName: "Bpk. Joko Widodo",
    totalPoints: 20,
  },
};

const TOTAL_DUMMY_STUDENTS = 1000;

function generateDataset() {
  const students: Student[] = [];
  const permissions: PermissionRecord[] = [];

  for (let i = 0; i < TOTAL_DUMMY_STUDENTS; i += 1) {
    const seq = i + 1;
    const nis = `2026${String(seq).padStart(4, "0")}`;
    const override = SEED_STUDENT_OVERRIDES[i];

    const first = FIRST_NAMES[i % FIRST_NAMES.length];
    const middle = MIDDLE_NAMES[(i * 3 + 1) % MIDDLE_NAMES.length];
    const last = LAST_NAMES[(i * 7 + 2) % LAST_NAMES.length];
    const name = override?.name ?? `${first} ${middle} ${last}`;
    const className = override?.className ?? CLASS_NAMES[i % CLASS_NAMES.length];
    const dormitory =
      override?.dormitory ?? DORMITORIES[Math.floor(i / 25) % DORMITORIES.length];
    const roomNum = ((i % 20) + 1).toString().padStart(2, "0");
    const room = override?.room ?? `Kamar ${roomNum}`;
    const guardianName =
      override?.guardianName ??
      `${GUARDIAN_PREFIXES[i % 2]} ${middle} ${last}`;
    const guardianPhone = `62812${String(3450000 + seq).padStart(8, "0")}`;

    // ~12.5% siswa dibuat melewati batas jam kembali sebagai contoh pantauan terlambat
    const isOverdue = i % 8 === 0;
    const lateMinutes = isOverdue ? (i % 3 === 0 ? 120 : i % 2 === 0 ? 45 : 30) : 0;

    const totalPoints =
      override?.totalPoints ??
      (i % 29 === 0 ? 35 : i % 13 === 0 ? 20 : i % 7 === 0 ? 10 : 0);

    const studentId = `stu-${seq}`;
    students.push({
      id: studentId,
      nis,
      name,
      className,
      dormitory,
      room,
      guardianName,
      guardianPhone,
      qrToken: `TBI4-${nis}`,
      currentStatus: isOverdue ? "TERLAMBAT" : "IZIN_KELUAR",
      totalPoints,
    });

    const expectedReturnAt = isOverdue
      ? lateMinutes === 120
        ? "2026-12-19T08:00:00+07:00"
        : lateMinutes === 45
          ? "2026-12-19T09:15:00+07:00"
          : "2026-12-19T09:30:00+07:00"
      : "2026-12-27T17:00:00+07:00";

    permissions.push({
      id: `prm-${seq}`,
      studentId,
      category: "ACARA",
      reason: "Libur semester",
      destination: DESTINATIONS[i % DESTINATIONS.length],
      exitAt: "2026-12-18T14:00:00+07:00",
      expectedReturnAt,
      actualReturnAt: null,
      status: "SEDANG_DI_LUAR",
      lateMinutes,
      approvedBy:
        i % 3 === 0
          ? "Ust. Arifin (Keamanan)"
          : i % 3 === 1
            ? "Pak Dedi"
            : "Ust. Mahmud (Koordinator)",
      checkedInBy: null,
      punishmentDecision: null,
      punishmentStatus: "TIDAK_ADA",
    });
  }

  return { students, permissions };
}

const GENERATED = generateDataset();

export const INITIAL_STUDENTS: Student[] = GENERATED.students;
export const INITIAL_PERMISSIONS: PermissionRecord[] = GENERATED.permissions;

export const INITIAL_VIOLATIONS: ViolationRecord[] = [
  {
    id: "vio-1",
    studentId: "stu-4",
    title: "Keluar lingkungan pondok tanpa surat izin",
    severity: "BERAT",
    points: 35,
    occurredAt: "2026-12-17T21:15:00+07:00",
    location: "Gerbang Belakang",
    description:
      "Kedapatan keluar membeli makanan di luar pagar setelah jam malam tanpa melapor ke pos keamanan.",
    recordedBy: "Pak Dedi (Keamanan)",
    sanction: "Piket kebersihan halaman 5 hari + pemanggilan pembina",
    sanctionStatus: "SEDANG_BERJALAN",
    photoUrl: null,
  },
  {
    id: "vio-2",
    studentId: "stu-4",
    title: "Terlambat kembali dari izin (1 jam 45 menit)",
    severity: "SEDANG",
    points: 20,
    occurredAt: "2026-12-16T18:45:00+07:00",
    location: "Pos Gerbang Utama",
    description: "Melewati batas waktu kembali pukul 17.00 WIB.",
    recordedBy: "Pak Dedi (Keamanan)",
    sanction: "Piket kebersihan masjid 3 hari & hafalan surat pendek",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
  {
    id: "vio-3",
    studentId: "stu-1",
    title: "Membawa ponsel tanpa izin pengasuh",
    severity: "BERAT",
    points: 30,
    occurredAt: "2026-12-12T22:00:00+07:00",
    location: "Asrama Al-Farabi Kamar 03",
    description: "Ditemukan saat razia rutin malam hari.",
    recordedBy: "Ust. Arifin (Keamanan)",
    sanction: "Penyitaan sementara 1 bulan + SP 1",
    sanctionStatus: "SEDANG_BERJALAN",
    photoUrl: null,
  },
  {
    id: "vio-4",
    studentId: "stu-1",
    title: "Tidak mengikuti sholat subuh berjamaah",
    severity: "RINGAN",
    points: 5,
    occurredAt: "2026-12-10T04:50:00+07:00",
    location: "Masjid Utama",
    description: "Masih tidur di kamar saat pengecekan absensi subuh.",
    recordedBy: "Bag. Ibadah & Keamanan",
    sanction: "Teguran lisan & membersihkan teras masjid",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
  {
    id: "vio-5",
    studentId: "stu-6",
    title: "Tidak memakai seragam lengkap saat apel pagi",
    severity: "RINGAN",
    points: 10,
    occurredAt: "2026-12-14T07:05:00+07:00",
    location: "Lapangan Utama",
    description: "Tidak memakai peci dan sabuk sesuai ketentuan.",
    recordedBy: "Ust. Arifin (Keamanan)",
    sanction: "Berdiri baris terpisah & merapikan atribut",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
  {
    id: "vio-6",
    studentId: "stu-6",
    title: "Terlambat kembali ke asrama setelah jam belajar",
    severity: "RINGAN",
    points: 10,
    occurredAt: "2026-12-11T21:30:00+07:00",
    location: "Asrama Al-Khawarizmi",
    description: "Masuk asrama melewati pukul 21.00 WIB.",
    recordedBy: "Pak Dedi (Keamanan)",
    sanction: "Teguran & piket ruang belajar",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
  {
    id: "vio-7",
    studentId: "stu-2",
    title: "Gaduh di asrama setelah jam istirahat",
    severity: "RINGAN",
    points: 10,
    occurredAt: "2026-12-15T22:40:00+07:00",
    location: "Asrama Ibnu Sina Kamar 07",
    description: "Masih berkumpul dan berbicara keras melewati pukul 22.30.",
    recordedBy: "Ust. Hasyim (Pembina)",
    sanction: "Teguran lisan & piket koridor",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
  {
    id: "vio-8",
    studentId: "stu-3",
    title: "Terlambat masuk kelas pagi",
    severity: "RINGAN",
    points: 5,
    occurredAt: "2026-12-13T07:15:00+07:00",
    location: "Gerbang Sekolah",
    description: "Datang terlambat 15 menit tanpa keterangan.",
    recordedBy: "Petugas Piket",
    sanction: "Membersihkan papan tulis & teguran",
    sanctionStatus: "SELESAI",
    photoUrl: null,
  },
];

export const INITIAL_UKS_VISITS: UksVisitRecord[] = [
  {
    id: "uks-1",
    studentId: "stu-5",
    enteredAt: "2026-12-19T08:15:00+07:00",
    exitedAt: null,
    illnessNote: "Demam 38.2°C dan pusing sejak shubuh",
    status: "SEDANG_SAKIT",
    notes: "Sudah diberi paracetamol & istirahat di ranjang 02 UKS.",
    recordedBy: "Ust. Salman (UKS)",
  },
  {
    id: "uks-2",
    studentId: "stu-4",
    enteredAt: "2026-12-19T09:00:00+07:00",
    exitedAt: null,
    illnessNote: "Nyeri lambung / maag sebelum pelajaran jam kedua",
    status: "SEDANG_SAKIT",
    notes: "Minum antasida dan teh hangat, observasi hingga siang.",
    recordedBy: "Ust. Salman (UKS)",
  },
  {
    id: "uks-3",
    studentId: "stu-2",
    enteredAt: "2026-12-17T13:30:00+07:00",
    exitedAt: "2026-12-17T17:00:00+07:00",
    illnessNote: "Kelelahan setelah kegiatan olahraga",
    status: "SEMBUH",
    notes: "Kondisi membaik, kembali ke kamar.",
    recordedBy: "Pak Dedi",
  },
];

export const INITIAL_MEDICAL_TREATMENTS: MedicalTreatmentRecord[] = [
  {
    id: "med-1",
    studentId: "stu-3",
    treatedAt: "2026-12-18T20:30:00+07:00",
    facility: "RSUD / IGD Terdekat",
    complaint: "Demam tinggi mendadak 39°C disertai menggigil",
    treatment:
      "Cek darah, infus cairan & obat penurun panas (dirawat jalan di rumah wali)",
    companion: "Orang tua & Ust. Hasyim",
    followUp: "Kontrol ulang 2 hari lagi atau jika demam tidak turun.",
    recordedBy: "Ust. Salman (UKS)",
  },
  {
    id: "med-2",
    studentId: "stu-6",
    treatedAt: "2026-12-19T08:00:00+07:00",
    facility: "Klinik Pratama Medika",
    complaint: "Sakit gigi geraham kanan sejak 2 hari lalu",
    treatment: "Pembersihan gigi & resep antibiotik + pereda nyeri",
    companion: "Pak Dedi (Keamanan)",
    followUp: "Kontrol penambalan minggu depan.",
    recordedBy: "Ust. Salman (UKS)",
  },
  {
    id: "med-3",
    studentId: "stu-5",
    treatedAt: "2026-12-05T10:15:00+07:00",
    facility: "Puskesmas Kecamatan",
    complaint: "Batuk pilek dan radang tenggorokan",
    treatment: "Obat sirup batuk, vitamin C, dan istirahat 2 hari",
    companion: "Ust. Salman (UKS)",
    followUp: "Sembuh.",
    recordedBy: "Ust. Salman (UKS)",
  },
];

export const STANDARD_PUNISHMENTS = [
  "Teguran Lisan & Pembinaan",
  "Piket Kebersihan Masjid / Halaman (1 Hari)",
  "Piket Kebersihan Lingkungan (3 Hari)",
  "Hafalan / Tugas Tambahan dari Keamanan",
  "Panggilan Pembina / Wali Asrama",
  "Panggilan Orang Tua & Surat Peringatan (SP)",
];

export const COMPANION_PRESETS = [
  "Petugas UKS",
  "Petugas Keamanan",
  "Pembina Kamar",
  "Orang Tua / Wali Santri",
  "Driver Pondok",
];

export const INITIAL_SECURITY_SETTINGS: SecuritySettings = {
  sp1Points: 20,
  sp2Points: 35,
  sp3Points: 50,
};

export const INITIAL_MASTER_CLASSES: MasterClassItem[] = CLASS_NAMES.map(
  (name, idx) => ({
    id: `cls-${idx + 1}`,
    name,
    isActive: true,
  })
);

export const INITIAL_MASTER_ROOMS: MasterRoomItem[] = (() => {
  const seen = new Set<string>();
  const rooms: MasterRoomItem[] = [];
  let seq = 1;
  for (const s of GENERATED.students) {
    const key = `${s.dormitory}::${s.room}`;
    if (seen.has(key)) continue;
    seen.add(key);
    rooms.push({
      id: `rm-${seq}`,
      dormitory: s.dormitory,
      room: s.room,
      isActive: true,
    });
    seq += 1;
  }
  return rooms.sort((a, b) => {
    const d = a.dormitory.localeCompare(b.dormitory);
    if (d !== 0) return d;
    return a.room.localeCompare(b.room);
  });
})();

export const INITIAL_PUNISHMENT_TEMPLATES: PunishmentTemplateItem[] =
  STANDARD_PUNISHMENTS.map((title, idx) => ({
    id: `pun-${idx + 1}`,
    title,
    description: "",
    isDefault: idx === 1,
    isActive: true,
  }));

export const INITIAL_VIOLATION_TYPES: ViolationTypeItem[] = [
  {
    id: "vtype-1",
    title: "Tidak mengikuti sholat subuh berjamaah",
    severity: "RINGAN",
    points: 5,
    defaultSanction: "Teguran Lisan & Pembinaan",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-2",
    title: "Terlambat masuk kelas pagi",
    severity: "RINGAN",
    points: 5,
    defaultSanction: "Teguran Lisan & Pembinaan",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-3",
    title: "Tidak memakai seragam lengkap saat apel pagi",
    severity: "RINGAN",
    points: 10,
    defaultSanction: "Piket Kebersihan Masjid / Halaman (1 Hari)",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-4",
    title: "Terlambat kembali ke asrama setelah jam belajar",
    severity: "RINGAN",
    points: 10,
    defaultSanction: "Piket Kebersihan Masjid / Halaman (1 Hari)",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-5",
    title: "Gaduh di asrama setelah jam istirahat",
    severity: "RINGAN",
    points: 10,
    defaultSanction: "Teguran Lisan & Pembinaan",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-6",
    title: "Terlambat kembali dari izin",
    severity: "SEDANG",
    points: 20,
    defaultSanction: "Piket Kebersihan Lingkungan (3 Hari)",
    recommendParentCall: false,
    isActive: true,
  },
  {
    id: "vtype-7",
    title: "Keluar lingkungan pondok tanpa surat izin",
    severity: "BERAT",
    points: 35,
    defaultSanction: "Panggilan Pembina / Wali Asrama",
    recommendParentCall: true,
    isActive: true,
  },
  {
    id: "vtype-8",
    title: "Membawa ponsel tanpa izin pengasuh",
    severity: "BERAT",
    points: 35,
    defaultSanction: "Panggilan Orang Tua & Surat Peringatan (SP)",
    recommendParentCall: true,
    isActive: true,
  },
];

export const INITIAL_VIOLATION_LOCATIONS: ViolationLocationItem[] = [
  "Pos Gerbang Utama",
  "Gerbang Belakang",
  "Asrama",
  "Masjid Utama",
  "Area Sekolah",
  "Lapangan Utama",
  "Kantin",
  "Area Pondok",
].map((name, idx) => ({
  id: `loc-${idx + 1}`,
  name,
  isActive: true,
}));

export const INITIAL_HEALTH_FACILITIES: HealthFacilityItem[] = [
  "Klinik Pratama Medika",
  "Puskesmas Kecamatan",
  "RSUD / IGD Terdekat",
  "UKS Pondok",
  "Dokter Praktik Umum",
].map((name, idx) => ({
  id: `fac-${idx + 1}`,
  name,
  isActive: true,
}));
