import { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import config from "../config";
import ApiError from "../utils/ApiError";

export const globalErrorHandler: ErrorRequestHandler = (
  error,
  req,
  res,
  next
) => {
  let statusCode = 500;
  let message = "Something went wrong!";
  let errorMessages: Array<{ path: string | number; message: string }> = [];

  if (error instanceof ZodError) {
    statusCode = 400;
    errorMessages = error.issues.map((issue) => ({
      path: issue.path[issue.path.length - 1],
      message: issue.message,
    }));
    message = errorMessages[0]?.message || "Validation failed. Please check your inputs.";
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    console.error("[Prisma Known Error]", error);
    if (error.code === "P2002") {
      statusCode = 409;
      const target = (error.meta?.target as string) || "Record";
      message = `${target} already exists. Please use a unique value.`;
    } else if (error.code === "P2025") {
      statusCode = 404;
      message = "Requested record was not found.";
    } else {
      statusCode = 400;
      message = "Could not process the database request. Please try again.";
    }
    errorMessages = [{ path: "", message }];
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    console.error("[Prisma Validation Error]", error);
    statusCode = 400;
    message = "Invalid request data. Please check your inputs and try again.";
    errorMessages = [{ path: "", message }];
  } else if (
    error instanceof Prisma.PrismaClientInitializationError ||
    error instanceof Prisma.PrismaClientUnknownRequestError ||
    error instanceof Prisma.PrismaClientRustPanicError
  ) {
    console.error("[Prisma Connection/Engine Error]", error);
    statusCode = 500;
    message = "Database service is temporarily unavailable. Please try again shortly.";
    errorMessages = [{ path: "", message }];
  } else if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    errorMessages = error.message ? [{ path: "", message: error.message }] : [];
  } else if (error?.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Your session has expired. Please log in again.";
    errorMessages = [{ path: "", message }];
  } else if (error?.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid authentication session. Please log in again.";
    errorMessages = [{ path: "", message }];
  } else {
    console.error("[Unhandled Server Error]", error);
    statusCode = 500;
    message = "Something went wrong on our end. Please try again.";
    errorMessages = [{ path: "", message }];
  }

  res.status(statusCode).json({
    success: false,
    statusCode,
    message,
    errorMessages,
    stack: config.env === "development" ? error?.stack : undefined,
  });
};

export default globalErrorHandler;
