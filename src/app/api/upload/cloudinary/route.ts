import crypto from "node:crypto";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || "";
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || "";
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || "";
  const folder =
    process.env.CLOUDINARY_UPLOAD_FOLDER?.trim() || "keamanan-tbi4/pelanggaran";

  return {
    cloudName,
    apiKey,
    apiSecret,
    folder,
    configured: Boolean(cloudName && apiKey && apiSecret),
  };
}

export async function GET() {
  const { configured, folder } = getCloudinaryConfig();
  return NextResponse.json({ configured, folder });
}

export async function POST(request: Request) {
  const cfg = getCloudinaryConfig();
  if (!cfg.configured) {
    return NextResponse.json(
      {
        configured: false,
        error:
          "Kredensial Cloudinary belum diisi di .env (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET).",
      },
      { status: 503 }
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File foto tidak ditemukan." },
        { status: 400 }
      );
    }

    if (!file.type.startsWith("image/")) {
      return NextResponse.json(
        { error: "File harus berupa gambar (JPG, PNG, atau WebP)." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "Ukuran foto melebihi batas 5 MB." },
        { status: 400 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const paramsToSign = `folder=${cfg.folder}&timestamp=${timestamp}${cfg.apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(paramsToSign)
      .digest("hex");

    const uploadBody = new FormData();
    uploadBody.append("file", file);
    uploadBody.append("api_key", cfg.apiKey);
    uploadBody.append("timestamp", timestamp);
    uploadBody.append("folder", cfg.folder);
    uploadBody.append("signature", signature);

    const cloudinaryRes = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
      {
        method: "POST",
        body: uploadBody,
      }
    );

    const payload = (await cloudinaryRes.json()) as {
      secure_url?: string;
      public_id?: string;
      error?: { message?: string };
    };

    if (!cloudinaryRes.ok || !payload.secure_url) {
      return NextResponse.json(
        {
          configured: true,
          error:
            payload.error?.message || "Gagal mengunggah foto ke Cloudinary.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      configured: true,
      url: payload.secure_url,
      publicId: payload.public_id ?? null,
    });
  } catch {
    return NextResponse.json(
      { error: "Terjadi kesalahan saat memproses upload foto." },
      { status: 500 }
    );
  }
}
