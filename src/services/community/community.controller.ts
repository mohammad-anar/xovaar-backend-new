import { Request, Response } from "express";
import catchAsync from "../../utils/catchAsync";
import sendResponse from "../../utils/sendResponse";
import { CommunityService } from "./community.service";

const createCommunityPost = catchAsync(async (req: Request, res: Response) => {
  const result = await CommunityService.createCommunityPost(req.body);
  sendResponse(res, {
    statusCode: 201,
    success: true,
    message: "Community post created successfully",
    data: result,
  });
});

const getActiveCommunityPosts = catchAsync(async (_req: Request, res: Response) => {
  const result = await CommunityService.getActiveCommunityPosts();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Active community posts retrieved successfully",
    data: result,
  });
});

const getAllCommunityPostsAdmin = catchAsync(async (_req: Request, res: Response) => {
  const result = await CommunityService.getAllCommunityPostsAdmin();
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "All community posts retrieved successfully",
    data: result,
  });
});

const getCommunityPostById = catchAsync(async (req: Request, res: Response) => {
  const result = await CommunityService.getCommunityPostById(req.params.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Community post retrieved successfully",
    data: result,
  });
});

const updateCommunityPost = catchAsync(async (req: Request, res: Response) => {
  const result = await CommunityService.updateCommunityPost(req.params.id, req.body);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Community post updated successfully",
    data: result,
  });
});

const deleteCommunityPost = catchAsync(async (req: Request, res: Response) => {
  const result = await CommunityService.deleteCommunityPost(req.params.id);
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Community post deleted successfully",
    data: result,
  });
});

const uploadCommunityImage = catchAsync(async (req: Request, res: Response) => {
  if (!req.file) {
    return sendResponse(res, {
      statusCode: 400,
      success: false,
      message: "No image file uploaded",
      data: null,
    });
  }

  const imageUrl = `/uploads/${req.file.filename}`;
  sendResponse(res, {
    statusCode: 200,
    success: true,
    message: "Community image uploaded successfully",
    data: { imageUrl },
  });
});

export const CommunityController = {
  createCommunityPost,
  getActiveCommunityPosts,
  getAllCommunityPostsAdmin,
  getCommunityPostById,
  updateCommunityPost,
  deleteCommunityPost,
  uploadCommunityImage,
};
