import { z } from "zod";

const nonDataUrlString = z
  .string()
  .min(1, "Image URL is required")
  .refine((val) => !val.trim().toLowerCase().startsWith("data:"), {
    message: "Base64 images cannot be stored in MongoDB. Upload via Multer (/uploads).",
  });

const createCommunityZodSchema = z.object({
  body: z.object({
    title: z.string().optional().nullable(),
    subtitle: z.string().optional().nullable(),
    imageUrl: nonDataUrlString,
    isActive: z.boolean().optional().default(true),
    order: z.number().int().optional().default(0),
  }),
});

const updateCommunityZodSchema = z.object({
  body: z.object({
    title: z.string().optional().nullable(),
    subtitle: z.string().optional().nullable(),
    imageUrl: nonDataUrlString.optional(),
    isActive: z.boolean().optional(),
    order: z.number().int().optional(),
  }),
});

export const CommunityValidation = {
  createCommunityZodSchema,
  updateCommunityZodSchema,
};
