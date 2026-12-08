import express from "express";
import { BlogController } from "./blog.controller";
import { BlogValidation } from "./blog.validation";
import validateRequest from "../../middlewares/validateRequest";
import { authGuard } from "../../middlewares/authGuard";
import { uploadSingleMedia } from "../../middlewares/multer";
import { cacheMiddleware, invalidateCache } from "../../middlewares/cache";
import { UserRole } from "@prisma/client";

const router = express.Router();

router.get("/", cacheMiddleware(300), BlogController.getAllPublishedBlogs);
router.get(
  "/admin/all",
  authGuard(UserRole.ADMIN),
  cacheMiddleware(120),
  BlogController.getAllBlogsAdmin
);
router.get("/:slugOrId", cacheMiddleware(600), BlogController.getBlogBySlugOrId);

router.post(
  "/upload-media",
  authGuard(UserRole.ADMIN),
  uploadSingleMedia("file"),
  BlogController.uploadBlogMedia
);

router.post(
  "/",
  authGuard(UserRole.ADMIN),
  invalidateCache(["blog"]),
  validateRequest(BlogValidation.createBlogZodSchema),
  BlogController.createBlog
);

router.patch(
  "/:id",
  authGuard(UserRole.ADMIN),
  invalidateCache(["blog"]),
  validateRequest(BlogValidation.updateBlogZodSchema),
  BlogController.updateBlog
);

router.delete(
  "/:id",
  authGuard(UserRole.ADMIN),
  invalidateCache(["blog"]),
  BlogController.deleteBlog
);

export default router;
