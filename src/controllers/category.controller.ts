import { Request, Response } from "express";
import { Types } from "mongoose";
import cloudinary from "../config/cloudinary";
import { CategoryModel } from "../models/category.model";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function getParamAsString(param: unknown, fieldName: string): string {
  if (typeof param === "string") return param;
  if (Array.isArray(param) && typeof param[0] === "string") return param[0];
  throw new ApiError(400, `${fieldName} is required`);
}

function isValidObjectId(id: string) {
  return Types.ObjectId.isValid(id);
}

function parseBooleanInput(value: unknown) {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return undefined;

  if (value === "true") return true;
  if (value === "false") return false;

  return undefined;
}

async function uploadBufferToCloudinary(fileBuffer: Buffer, folder: string) {
  return new Promise<any>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder, resource_type: "image" },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(fileBuffer);
  });
}

export const createCategory = asyncHandler(async (req: Request, res: Response) => {
  const { name } = req.body as { name?: string };

  if (!name?.trim()) {
    throw new ApiError(400, "Category name is required");
  }

  const normalizedName = name.trim();
  const slug = slugify(normalizedName);

  const existing = await CategoryModel.findOne({
    $or: [{ name: normalizedName }, { slug }],
  });

  if (existing) {
    throw new ApiError(409, "Category already exists");
  }

  let image: { url: string; public_id: string } | undefined;
  const file = req.file;

  if (file) {
    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/categories"
    );

    image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  const category = await CategoryModel.create({
    name: normalizedName,
    slug,
    image,
    isActive: true,
  });

  return res
    .status(201)
    .json(new ApiResponse("Category created successfully", { category }));
});

export const getAllCategories = asyncHandler(async (_req: Request, res: Response) => {
  const categories = await CategoryModel.find().sort({ createdAt: -1 });

  return res
    .status(200)
    .json(new ApiResponse("Categories fetched successfully", { categories }));
});

export const getCategoryBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = getParamAsString(req.params.slug, "Category slug");

  const category = await CategoryModel.findOne({ slug });
  if (!category) {
    throw new ApiError(404, "Category not found");
  }

  return res
    .status(200)
    .json(new ApiResponse("Category fetched successfully", { category }));
});

export const updateCategory = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Category id");
  const { name } = req.body as { name?: string };
  const isActive = parseBooleanInput((req.body as Record<string, unknown>).isActive);

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid category id");
  }

  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new ApiError(404, "Category not found");
  }

  if (typeof name === "string" && name.trim()) {
    const normalizedName = name.trim();
    const slug = slugify(normalizedName);

    const existing = await CategoryModel.findOne({
      _id: { $ne: category._id },
      $or: [{ name: normalizedName }, { slug }],
    });

    if (existing) {
      throw new ApiError(409, "Category name already exists");
    }

    category.name = normalizedName;
    category.slug = slug;
  }

  if (typeof isActive === "boolean") {
    category.isActive = isActive;
  }

  const file = req.file;
  if (file) {
    if (category.image?.public_id) {
      await cloudinary.uploader.destroy(category.image.public_id);
    }

    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/categories"
    );

    category.image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  await category.save();

  return res
    .status(200)
    .json(new ApiResponse("Category updated successfully", { category }));
});

export const deleteCategory = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Category id");

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid category id");
  }

  const category = await CategoryModel.findById(id);
  if (!category) {
    throw new ApiError(404, "Category not found");
  }

  if (category.image?.public_id) {
    await cloudinary.uploader.destroy(category.image.public_id);
  }

  await CategoryModel.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new ApiResponse("Category deleted successfully"));
});
