import { Request, Response } from "express";
import { Types } from "mongoose";
import cloudinary from "../config/cloudinary";
import { CategoryModel } from "../models/category.model";
import { SubcategoryModel } from "../models/subcategory.model";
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

export const createSubcategory = asyncHandler(async (req: Request, res: Response) => {
  const { categoryId, name } = req.body as {
    categoryId?: string;
    name?: string;
  };

  if (!categoryId || !isValidObjectId(categoryId)) {
    throw new ApiError(400, "Valid categoryId is required");
  }

  if (!name?.trim()) {
    throw new ApiError(400, "Subcategory name is required");
  }

  const category = await CategoryModel.findById(categoryId);
  if (!category) {
    throw new ApiError(404, "Parent category not found");
  }

  const normalizedName = name.trim();
  const slug = slugify(normalizedName);

  const existing = await SubcategoryModel.findOne({
    $or: [{ name: normalizedName }, { slug }],
  });

  if (existing) {
    throw new ApiError(409, "Subcategory already exists");
  }

  let image: { url: string; public_id: string } | undefined;
  const file = req.file;

  if (file) {
    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/subcategories"
    );

    image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  const subcategory = await SubcategoryModel.create({
    categoryId,
    name: normalizedName,
    slug,
    image,
    isActive: true,
  });

  return res
    .status(201)
    .json(new ApiResponse("Subcategory created successfully", { subcategory }));
});

export const getAllSubcategories = asyncHandler(async (_req: Request, res: Response) => {
  const subcategories = await SubcategoryModel.find()
    .populate("categoryId", "name slug")
    .sort({ createdAt: -1 });

  return res
    .status(200)
    .json(new ApiResponse("Subcategories fetched successfully", { subcategories }));
});

export const getSubcategoryBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = getParamAsString(req.params.slug, "Subcategory slug");

  const subcategory = await SubcategoryModel.findOne({ slug }).populate(
    "categoryId",
    "name slug"
  );

  if (!subcategory) {
    throw new ApiError(404, "Subcategory not found");
  }

  return res
    .status(200)
    .json(new ApiResponse("Subcategory fetched successfully", { subcategory }));
});

export const updateSubcategory = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Subcategory id");
  const { categoryId, name } = req.body as {
    categoryId?: string;
    name?: string;
  };
  const isActive = parseBooleanInput((req.body as Record<string, unknown>).isActive);

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid subcategory id");
  }

  const subcategory = await SubcategoryModel.findById(id);
  if (!subcategory) {
    throw new ApiError(404, "Subcategory not found");
  }

  if (typeof categoryId === "string") {
    if (!isValidObjectId(categoryId)) {
      throw new ApiError(400, "Invalid categoryId");
    }

    const category = await CategoryModel.findById(categoryId);
    if (!category) {
      throw new ApiError(404, "Parent category not found");
    }

    subcategory.categoryId = new Types.ObjectId(categoryId);
  }

  if (typeof name === "string" && name.trim()) {
    const normalizedName = name.trim();
    const slug = slugify(normalizedName);

    const existing = await SubcategoryModel.findOne({
      _id: { $ne: subcategory._id },
      $or: [{ name: normalizedName }, { slug }],
    });

    if (existing) {
      throw new ApiError(409, "Subcategory name already exists");
    }

    subcategory.name = normalizedName;
    subcategory.slug = slug;
  }

  if (typeof isActive === "boolean") {
    subcategory.isActive = isActive;
  }

  const file = req.file;
  if (file) {
    if (subcategory.image?.public_id) {
      await cloudinary.uploader.destroy(subcategory.image.public_id);
    }

    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/subcategories"
    );

    subcategory.image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  await subcategory.save();

  return res
    .status(200)
    .json(new ApiResponse("Subcategory updated successfully", { subcategory }));
});

export const deleteSubcategory = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Subcategory id");

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid subcategory id");
  }

  const subcategory = await SubcategoryModel.findById(id);
  if (!subcategory) {
    throw new ApiError(404, "Subcategory not found");
  }

  if (subcategory.image?.public_id) {
    await cloudinary.uploader.destroy(subcategory.image.public_id);
  }

  await SubcategoryModel.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new ApiResponse("Subcategory deleted successfully"));
});
