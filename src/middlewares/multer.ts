import multer from "multer";
import path from "path";
import fs from "fs";
import ApiError from "../utils/ApiError";

// Ensure uploads directory exists
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;
    cb(null, uniqueName);
  },
});

const fileFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedTypes = /jpeg|jpg|png|webp|svg/;
  const ext = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mime = allowedTypes.test(file.mimetype);

  if (ext && mime) {
    cb(null, true);
  } else {
    cb(new ApiError(400, "Only image files (jpeg, jpg, png, webp, svg) are allowed!"));
  }
};

export const upload = multer({
  storage,
  limits: {
    fileSize: 110 * 1024 * 1024, // 110MB max
  },
  fileFilter,
});

const mediaFilter = (
  req: any,
  file: Express.Multer.File,
  cb: multer.FileFilterCallback
) => {
  const allowedTypes = /jpeg|jpg|png|webp|svg|mp4|webm|mov/;
  const ext = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mime = /image\/(jpeg|jpg|png|webp|svg\+xml)|video\/(mp4|webm|quicktime)/.test(
    file.mimetype.toLowerCase()
  );

  if (ext && mime) {
    cb(null, true);
  } else {
    cb(new ApiError(400, "Only image (jpg, png, webp, svg) or video (mp4, webm, mov) files are allowed!"));
  }
};

export const uploadMedia = multer({
  storage,
  limits: {
    fileSize: 110 * 1024 * 1024, // 110MB max
  },
  fileFilter: mediaFilter,
});

export const uploadSingle = (fieldName: string) => upload.single(fieldName);
export const uploadSingleMedia = (fieldName: string) => uploadMedia.single(fieldName);
export const uploadMultiple = (fieldName: string, maxCount: number = 5) => upload.array(fieldName, maxCount);

export default upload;
