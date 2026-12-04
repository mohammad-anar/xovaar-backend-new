import fs from "fs";
import path from "path";

const UPLOADS_DIR = path.join(process.cwd(), "uploads");

/**
 * Safely deletes a local file in /uploads when it is replaced or removed.
 */
export const deleteUploadFile = async (fileUrl?: string | null): Promise<void> => {
  if (!fileUrl || !fileUrl.startsWith("/uploads/")) return;

  const filename = path.basename(fileUrl);
  if (!filename) return;

  const fullPath = path.join(UPLOADS_DIR, filename);
  try {
    if (fs.existsSync(fullPath)) {
      await fs.promises.unlink(fullPath);
    }
  } catch (err) {
    console.error(`Failed to delete old upload file ${fullPath}:`, err);
  }
};
