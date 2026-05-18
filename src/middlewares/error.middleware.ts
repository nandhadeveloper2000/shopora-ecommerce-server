// src/middlewares/error.middleware.ts
import { Request, Response, NextFunction } from "express";
import mongoose from "mongoose";

type AppError = Error & {
  statusCode?: number;
  code?: number;
  errors?: Array<{ path?: string; message?: string }>;
};

export function errorHandler(
  err: AppError,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  console.error("ERROR =>", err);

  // Default error
  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";
  let errors: any[] = [];

  // Mongoose CastError (invalid ObjectId)
  if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  }

  // Mongoose ValidationError
  else if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(err.errors).map((e) => ({
      path: e.path,
      message: e.message,
    }));
  }

  // Mongo duplicate key error
  else if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys((err as any).keyValue || {})[0];
    message = duplicateField
      ? `${duplicateField} already exists`
      : "Duplicate field value entered";
  }

  // JWT errors
  else if (err.name === "JsonWebTokenError") {
    statusCode = 401;
    message = "Invalid token";
  } else if (err.name === "TokenExpiredError") {
    statusCode = 401;
    message = "Token expired";
  }

  // Custom manual validation errors
  else if (err.errors && Array.isArray(err.errors)) {
    statusCode = err.statusCode || 400;
    message = err.message || "Validation failed";
    errors = err.errors;
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(errors.length > 0 && { errors }),
    stack: process.env.NODE_ENV === "development" ? err.stack : undefined,
  });
}