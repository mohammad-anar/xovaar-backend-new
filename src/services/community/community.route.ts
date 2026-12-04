import express from "express";
import { CommunityController } from "./community.controller";
import { CommunityValidation } from "./community.validation";
import validateRequest from "../../middlewares/validateRequest";
import { authGuard } from "../../middlewares/authGuard";
import { uploadSingle } from "../../middlewares/multer";
import { cacheMiddleware, invalidateCache } from "../../middlewares/cache";
import { UserRole } from "@prisma/client";

const router = express.Router();

router.get("/", cacheMiddleware(300), CommunityController.getActiveCommunityPosts);
router.get(
  "/admin/all",
  authGuard(UserRole.ADMIN),
  cacheMiddleware(120),
  CommunityController.getAllCommunityPostsAdmin
);
router.get("/:id", cacheMiddleware(300), CommunityController.getCommunityPostById);

router.post(
  "/upload-image",
  authGuard(UserRole.ADMIN),
  uploadSingle("image"),
  CommunityController.uploadCommunityImage
);

router.post(
  "/",
  authGuard(UserRole.ADMIN),
  invalidateCache(["xovaar-community"]),
  validateRequest(CommunityValidation.createCommunityZodSchema),
  CommunityController.createCommunityPost
);

router.patch(
  "/:id",
  authGuard(UserRole.ADMIN),
  invalidateCache(["xovaar-community"]),
  validateRequest(CommunityValidation.updateCommunityZodSchema),
  CommunityController.updateCommunityPost
);

router.delete(
  "/:id",
  authGuard(UserRole.ADMIN),
  invalidateCache(["xovaar-community"]),
  CommunityController.deleteCommunityPost
);

export default router;
