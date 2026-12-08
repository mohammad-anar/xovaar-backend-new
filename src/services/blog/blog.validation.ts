import { z } from "zod";

const nonDataUrlString = z
  .string()
  .min(1, "Cover image URL is required")
  .refine((val) => !val.trim().toLowerCase().startsWith("data:"), {
    message: "Base64 images cannot be stored in MongoDB. Upload via Multer (/uploads).",
  });

const createBlogZodSchema = z.object({
  body: z.object({
    title: z.string({ required_error: "Blog title is required" }).min(3, "Title must be at least 3 characters"),
    shortDescription: z
      .string({ required_error: "Short description is required" })
      .min(10, "Short description must be at least 10 characters"),
    coverImage: nonDataUrlString,
    content: z.string({ required_error: "Blog content HTML is required" }).min(10, "Blog content is required"),
    metaTitle: z.string().optional().nullable(),
    metaDescription: z.string().optional().nullable(),
    tags: z.array(z.string()).optional().default([]),
    isPublished: z.boolean().optional().default(true),
    authorName: z.string().optional().default("XOVAAR Editorial"),
  }),
});

const updateBlogZodSchema = z.object({
  body: z.object({
    title: z.string().min(3).optional(),
    shortDescription: z.string().min(10).optional(),
    coverImage: nonDataUrlString.optional(),
    content: z.string().min(10).optional(),
    metaTitle: z.string().optional().nullable(),
    metaDescription: z.string().optional().nullable(),
    tags: z.array(z.string()).optional(),
    isPublished: z.boolean().optional(),
    authorName: z.string().optional(),
  }),
});

export const BlogValidation = {
  createBlogZodSchema,
  updateBlogZodSchema,
};
