import slugify from "slugify";
import prisma from "../../config/prisma";
import ApiError from "../../utils/ApiError";
import { deleteUploadFile } from "../../utils/fileHelper";
import { CacheService } from "../../middlewares/cache";

const generateUniqueSlug = async (title: string, excludeId?: string): Promise<string> => {
  let slug = slugify(title, { lower: true, strict: true, trim: true }) || `post-${Date.now()}`;
  const existing = await prisma.blog.findFirst({
    where: {
      slug,
      ...(excludeId ? { NOT: { id: excludeId } } : {}),
    },
  });

  if (existing) {
    slug = `${slug}-${Date.now().toString().slice(-4)}`;
  }
  return slug;
};

const createBlog = async (payload: {
  title: string;
  shortDescription: string;
  coverImage: string;
  content: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  tags?: string[];
  isPublished?: boolean;
  authorName?: string;
}) => {
  const slug = await generateUniqueSlug(payload.title);

  const blog = await prisma.blog.create({
    data: {
      title: payload.title.trim(),
      slug,
      shortDescription: payload.shortDescription.trim(),
      coverImage: payload.coverImage.trim(),
      content: payload.content,
      metaTitle: payload.metaTitle?.trim() || null,
      metaDescription: payload.metaDescription?.trim() || null,
      tags: Array.isArray(payload.tags) ? payload.tags.map((t) => t.trim()).filter(Boolean) : [],
      isPublished: payload.isPublished ?? true,
      authorName: payload.authorName?.trim() || "XOVAAR Editorial",
    },
  });

  return blog;
};

const getAllPublishedBlogs = async (filters: {
  search?: string;
  tag?: string;
  page?: string;
  limit?: string;
}) => {
  const where: any = { isPublished: true };

  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: "insensitive" } },
      { shortDescription: { contains: filters.search, mode: "insensitive" } },
    ];
  }

  if (filters.tag && filters.tag !== "All") {
    where.tags = { has: filters.tag };
  }

  const limit = filters.limit ? parseInt(filters.limit, 10) : 24;
  const page = filters.page ? parseInt(filters.page, 10) : 1;
  const skip = (page - 1) * limit;

  const [blogs, total] = await Promise.all([
    prisma.blog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take: limit,
      select: {
        id: true,
        title: true,
        slug: true,
        shortDescription: true,
        coverImage: true,
        tags: true,
        authorName: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.blog.count({ where }),
  ]);

  return {
    meta: {
      page,
      limit,
      total,
      totalPage: Math.ceil(total / limit),
    },
    data: blogs,
  };
};

const getAllBlogsAdmin = async () => {
  return prisma.blog.findMany({
    orderBy: { createdAt: "desc" },
  });
};

const getBlogBySlugOrId = async (slugOrId: string) => {
  const cacheKey = `xovaar:blog:${slugOrId}`;
  const cached = await CacheService.get(cacheKey);
  if (cached) {
    return cached;
  }

  let blog = await prisma.blog.findUnique({
    where: { slug: slugOrId },
  });

  if (!blog && /^[0-9a-fA-F]{24}$/.test(slugOrId)) {
    blog = await prisma.blog.findUnique({
      where: { id: slugOrId },
    });
  }

  if (!blog || !blog.isPublished) {
    throw new ApiError(404, "Blog post not found");
  }

  await CacheService.set(cacheKey, blog, 600);
  return blog;
};

const updateBlog = async (
  id: string,
  payload: {
    title?: string;
    shortDescription?: string;
    coverImage?: string;
    content?: string;
    metaTitle?: string | null;
    metaDescription?: string | null;
    tags?: string[];
    isPublished?: boolean;
    authorName?: string;
  }
) => {
  const existing = await prisma.blog.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Blog post not found");
  }

  const updateData: any = {
    ...(payload.title !== undefined ? { title: payload.title.trim() } : {}),
    ...(payload.shortDescription !== undefined
      ? { shortDescription: payload.shortDescription.trim() }
      : {}),
    ...(payload.coverImage !== undefined ? { coverImage: payload.coverImage.trim() } : {}),
    ...(payload.content !== undefined ? { content: payload.content } : {}),
    ...(payload.metaTitle !== undefined ? { metaTitle: payload.metaTitle?.trim() || null } : {}),
    ...(payload.metaDescription !== undefined
      ? { metaDescription: payload.metaDescription?.trim() || null }
      : {}),
    ...(payload.tags !== undefined
      ? { tags: payload.tags.map((t) => t.trim()).filter(Boolean) }
      : {}),
    ...(payload.isPublished !== undefined ? { isPublished: payload.isPublished } : {}),
    ...(payload.authorName !== undefined ? { authorName: payload.authorName.trim() } : {}),
  };

  if (payload.title && payload.title.trim() !== existing.title) {
    updateData.slug = await generateUniqueSlug(payload.title, id);
  }

  const updated = await prisma.blog.update({
    where: { id },
    data: updateData,
  });

  if (payload.coverImage && existing.coverImage && payload.coverImage !== existing.coverImage) {
    await deleteUploadFile(existing.coverImage);
  }

  await CacheService.invalidate([
    `blog:${id}`,
    `blog:${existing.slug}`,
    ...(updated?.slug ? [`blog:${updated.slug}`] : []),
  ]);

  return updated;
};

const deleteBlog = async (id: string) => {
  const existing = await prisma.blog.findUnique({ where: { id } });
  if (!existing) {
    throw new ApiError(404, "Blog post not found");
  }

  const deleted = await prisma.blog.delete({ where: { id } });

  if (existing.coverImage) {
    await deleteUploadFile(existing.coverImage);
  }

  await CacheService.invalidate([`blog:${id}`, `blog:${existing.slug}`]);

  return deleted;
};

export const BlogService = {
  createBlog,
  getAllPublishedBlogs,
  getAllBlogsAdmin,
  getBlogBySlugOrId,
  updateBlog,
  deleteBlog,
};
