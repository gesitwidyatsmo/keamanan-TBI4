export interface UploadedPhotoResult {
  url: string;
  publicId: string | null;
  storageMode: "cloudinary" | "local-preview";
  message?: string;
}

/**
 * Compress an image file on the client using canvas so Cloudinary free-tier
 * storage & bandwidth stay minimal (~100-200 KB per violation photo).
 */
export async function compressImageFile(
  file: File,
  maxWidth = 1280,
  quality = 0.78
): Promise<{ blob: Blob; dataUrl: string }> {
  const objectUrl = URL.createObjectURL(file);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("Gagal membaca file gambar."));
      element.src = objectUrl;
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas tidak didukung di browser ini.");
    }

    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (result) => {
          if (result) resolve(result);
          else reject(new Error("Gagal mengompres gambar."));
        },
        "image/jpeg",
        quality
      );
    });

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { blob, dataUrl };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Upload compressed violation photo to Cloudinary via `/api/upload/cloudinary`.
 * Falls back cleanly to a compressed local Data URL preview when Cloudinary
 * credentials are not configured in `.env` yet.
 */
export async function uploadViolationPhoto(
  file: File
): Promise<UploadedPhotoResult> {
  const { blob, dataUrl } = await compressImageFile(file);

  const formData = new FormData();
  const compressedFile = new File(
    [blob],
    file.name.replace(/\.[^.]+$/, "") + ".jpg",
    { type: "image/jpeg" }
  );
  formData.append("file", compressedFile);

  try {
    const response = await fetch("/api/upload/cloudinary", {
      method: "POST",
      body: formData,
    });

    const payload = (await response.json()) as {
      configured?: boolean;
      url?: string;
      publicId?: string | null;
      error?: string;
    };

    if (response.ok && payload.url) {
      return {
        url: payload.url,
        publicId: payload.publicId ?? null,
        storageMode: "cloudinary",
        message: "Foto berhasil diunggah ke Cloudinary.",
      };
    }

    if (payload.configured === false) {
      return {
        url: dataUrl,
        publicId: null,
        storageMode: "local-preview",
        message:
          "Preview lokal aktif (isi CLOUDINARY_* di .env agar otomatis tersimpan ke Cloudinary).",
      };
    }

    throw new Error(payload.error || "Upload foto ke Cloudinary gagal.");
  } catch (err) {
    if (err instanceof TypeError) {
      return {
        url: dataUrl,
        publicId: null,
        storageMode: "local-preview",
        message: "Mode offline: foto disimpan sementara sebagai preview lokal.",
      };
    }
    throw err;
  }
}
