import prisma from "../../config/prisma";
import ApiError from "../../utils/ApiError";
import { deleteUploadFile } from "../../utils/fileHelper";

const createCommunityPost = async (payload: {
  title?: string | null;
  subtitle?: string | null;
  imageUrl: string;
  isActive?: boolean;
  order?: number;
}) => {
  const post = await prisma.communityPost.create({
    data: {
      title: payload.title || null,
      subtitle: payload.subtitle || null,
      imageUrl: payload.imageUrl,
      isActive: payload.isActive ?? true,
      order: payload.order ?? 0,
    },
  });

  return post;
};

const getActiveCommunityPosts = async () => {
  return prisma.communityPost.findMany({
    where: { isActive: true },
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
};

const getAllCommunityPostsAdmin = async () => {
  return prisma.communityPost.findMany({
    orderBy: [{ order: "asc" }, { createdAt: "desc" }],
  });
};

const getCommunityPostById = async (id: string) => {
  const post = await prisma.communityPost.findUnique({ where: { id } });
  if (!post) {
    throw new ApiError(404, "Community post not found");
  }
  return post;
};

const updateCommunityPost = async (
  id: string,
  payload: {
    title?: string | null;
    subtitle?: string | null;
    imageUrl?: string;
    isActive?: boolean;
    order?: number;
  }
) => {
  const existing = await prisma.communityPost.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Community post not found");
  }

  const updated = await prisma.communityPost.update({
    where: { id },
    data: {
      ...(payload.title !== undefined ? { title: payload.title } : {}),
      ...(payload.subtitle !== undefined ? { subtitle: payload.subtitle } : {}),
      ...(payload.imageUrl !== undefined ? { imageUrl: payload.imageUrl } : {}),
      ...(payload.isActive !== undefined ? { isActive: payload.isActive } : {}),
      ...(payload.order !== undefined ? { order: payload.order } : {}),
    },
  });

  // Remove old uploaded image file if replaced
  if (payload.imageUrl && existing.imageUrl && payload.imageUrl !== existing.imageUrl) {
    await deleteUploadFile(existing.imageUrl);
  }

  return updated;
};

const deleteCommunityPost = async (id: string) => {
  const existing = await prisma.communityPost.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Community post not found");
  }

  const deleted = await prisma.communityPost.delete({ where: { id } });

  if (existing.imageUrl) {
    await deleteUploadFile(existing.imageUrl);
  }

  return deleted;
};

export const CommunityService = {
  createCommunityPost,
  getActiveCommunityPosts,
  getAllCommunityPostsAdmin,
  getCommunityPostById,
  updateCommunityPost,
  deleteCommunityPost,
};
