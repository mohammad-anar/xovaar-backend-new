import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { BlogService } from "./blog.service";

const createBlog = catchAsync(async (req: Request, res: Response) => {
  const result = await BlogService.createBlog(req.body);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Blog post published successfully",
    data: result,
  });
});

const getAllPublishedBlogs = catchAsync(async (req: Request, res: Response) => {
  const result = await BlogService.getAllPublishedBlogs(req.query as any);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blogs retrieved successfully",
    meta: result.meta,
    data: result.data,
  });
});

const getAllBlogsAdmin = catchAsync(async (_req: Request, res: Response) => {
  const result = await BlogService.getAllBlogsAdmin();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "All blogs retrieved successfully",
    data: result,
  });
});

const getBlogBySlugOrId = catchAsync(async (req: Request, res: Response) => {
  const result = await BlogService.getBlogBySlugOrId(req.params.slugOrId);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blog retrieved successfully",
    data: result,
  });
});

const updateBlog = catchAsync(async (req: Request, res: Response) => {
  const result = await BlogService.updateBlog(req.params.id, req.body);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blog updated successfully",
    data: result,
  });
});

const deleteBlog = catchAsync(async (req: Request, res: Response) => {
  const result = await BlogService.deleteBlog(req.params.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Blog deleted successfully",
    data: result,
  });
});

const uploadBlogMedia = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "No image or video file uploaded",
      data: null,
    });
  }

  const mediaUrl = `/uploads/${req.file.filename}`;
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Media uploaded successfully",
    data: {
      mediaUrl,
      imageUrl: mediaUrl,
      mimeType: req.file.mimetype,
    },
  });
});

export const BlogController = {
  createBlog,
  getAllPublishedBlogs,
  getAllBlogsAdmin,
  getBlogBySlugOrId,
  updateBlog,
  deleteBlog,
  uploadBlogMedia,
};
