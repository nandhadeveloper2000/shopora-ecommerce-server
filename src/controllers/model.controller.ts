import { Request, Response } from "express";
import { Types } from "mongoose";
import cloudinary from "../config/cloudinary";
import { CategoryModel } from "../models/category.model";
import { SubcategoryModel } from "../models/subcategory.model";
import { BrandModel } from "../models/brand.model";
import { ProductModelModel } from "../models/model.model";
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
      {
        folder,
        resource_type: "image",
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(fileBuffer);
  });
}

/**
 * POST /api/models
 */
export const createModel = asyncHandler(async (req: Request, res: Response) => {
  const { categoryId, subcategoryId, brandId, name } = req.body as {
    categoryId?: string;
    subcategoryId?: string;
    brandId?: string;
    name?: string;
  };

  if (!categoryId || !isValidObjectId(categoryId)) {
    throw new ApiError(400, "Valid categoryId is required");
  }

  if (!subcategoryId || !isValidObjectId(subcategoryId)) {
    throw new ApiError(400, "Valid subcategoryId is required");
  }

  if (!brandId || !isValidObjectId(brandId)) {
    throw new ApiError(400, "Valid brandId is required");
  }

  if (!name?.trim()) {
    throw new ApiError(400, "Model name is required");
  }

  const category = await CategoryModel.findById(categoryId);
  if (!category) {
    throw new ApiError(404, "Category not found");
  }

  const subcategory = await SubcategoryModel.findById(subcategoryId);
  if (!subcategory) {
    throw new ApiError(404, "Subcategory not found");
  }

  const brand = await BrandModel.findById(brandId);
  if (!brand) {
    throw new ApiError(404, "Brand not found");
  }

  if (String(subcategory.categoryId) !== categoryId) {
    throw new ApiError(400, "Subcategory does not belong to selected category");
  }

  const normalizedName = name.trim();
  const slug = slugify(normalizedName);

  const existing = await ProductModelModel.findOne({
    categoryId,
    subcategoryId,
    brandId,
    name: normalizedName,
  });

  if (existing) {
    throw new ApiError(409, "Model already exists for this brand");
  }

  let image: { url: string; public_id: string } | undefined;
  const file = req.file;

  if (file) {
    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/models"
    );

    image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  const modelDoc = await ProductModelModel.create({
    categoryId,
    subcategoryId,
    brandId,
    name: normalizedName,
    slug,
    image,
    isActive: true,
  });

  return res.status(201).json(
    new ApiResponse("Model created successfully", {
      model: modelDoc,
    })
  );
});

/**
 * GET /api/models
 */
export const getAllModels = asyncHandler(async (_req: Request, res: Response) => {
  const models = await ProductModelModel.find()
    .populate("categoryId", "name slug")
    .populate("subcategoryId", "name slug")
    .populate("brandId", "name slug")
    .sort({ createdAt: -1 });

  return res.status(200).json(
    new ApiResponse("Models fetched successfully", {
      models,
    })
  );
});

/**
 * GET /api/models/:slug
 */
export const getModelBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = getParamAsString(req.params.slug, "Model slug");

  const modelDoc = await ProductModelModel.findOne({ slug })
    .populate("categoryId", "name slug")
    .populate("subcategoryId", "name slug")
    .populate("brandId", "name slug");

  if (!modelDoc) {
    throw new ApiError(404, "Model not found");
  }

  return res.status(200).json(
    new ApiResponse("Model fetched successfully", {
      model: modelDoc,
    })
  );
});

/**
 * PUT /api/models/:id
 */
export const updateModel = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Model id");

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid model id");
  }

  const modelDoc = await ProductModelModel.findById(id);
  if (!modelDoc) {
    throw new ApiError(404, "Model not found");
  }

  const { categoryId, subcategoryId, brandId, name } = req.body as {
    categoryId?: string;
    subcategoryId?: string;
    brandId?: string;
    name?: string;
  };
  const isActive = parseBooleanInput((req.body as Record<string, unknown>).isActive);

  let nextCategoryId = String(modelDoc.categoryId);
  let nextSubcategoryId = String(modelDoc.subcategoryId);
  let nextBrandId = String(modelDoc.brandId);

  if (typeof categoryId === "string") {
    if (!isValidObjectId(categoryId)) {
      throw new ApiError(400, "Invalid categoryId");
    }

    const category = await CategoryModel.findById(categoryId);
    if (!category) {
      throw new ApiError(404, "Category not found");
    }

    modelDoc.categoryId = new Types.ObjectId(categoryId);
    nextCategoryId = categoryId;
  }

  if (typeof subcategoryId === "string") {
    if (!isValidObjectId(subcategoryId)) {
      throw new ApiError(400, "Invalid subcategoryId");
    }

    const subcategory = await SubcategoryModel.findById(subcategoryId);
    if (!subcategory) {
      throw new ApiError(404, "Subcategory not found");
    }

    modelDoc.subcategoryId = new Types.ObjectId(subcategoryId);
    nextSubcategoryId = subcategoryId;
  }

  if (typeof brandId === "string") {
    if (!isValidObjectId(brandId)) {
      throw new ApiError(400, "Invalid brandId");
    }

    const brand = await BrandModel.findById(brandId);
    if (!brand) {
      throw new ApiError(404, "Brand not found");
    }

    modelDoc.brandId = new Types.ObjectId(brandId);
    nextBrandId = brandId;
  }

  const finalSubcategory = await SubcategoryModel.findById(nextSubcategoryId);
  if (!finalSubcategory) {
    throw new ApiError(404, "Subcategory not found");
  }

  if (String(finalSubcategory.categoryId) !== nextCategoryId) {
    throw new ApiError(400, "Selected subcategory does not belong to category");
  }

  if (typeof name === "string" && name.trim()) {
    const normalizedName = name.trim();

    const existing = await ProductModelModel.findOne({
      _id: { $ne: modelDoc._id },
      categoryId: nextCategoryId,
      subcategoryId: nextSubcategoryId,
      brandId: nextBrandId,
      name: normalizedName,
    });

    if (existing) {
      throw new ApiError(409, "Model already exists for this brand");
    }

    modelDoc.name = normalizedName;
    modelDoc.slug = slugify(normalizedName);
  }

  if (typeof isActive === "boolean") {
    modelDoc.isActive = isActive;
  }

  const file = req.file;
  if (file) {
    if (modelDoc.image?.public_id) {
      await cloudinary.uploader.destroy(modelDoc.image.public_id);
    }

    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/models"
    );

    modelDoc.image = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  await modelDoc.save();

  return res.status(200).json(
    new ApiResponse("Model updated successfully", {
      model: modelDoc,
    })
  );
});

/**
 * DELETE /api/models/:id
 */
export const deleteModel = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Model id");

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid model id");
  }

  const modelDoc = await ProductModelModel.findById(id);
  if (!modelDoc) {
    throw new ApiError(404, "Model not found");
  }

  if (modelDoc.image?.public_id) {
    await cloudinary.uploader.destroy(modelDoc.image.public_id);
  }

  await ProductModelModel.findByIdAndDelete(id);

  return res.status(200).json(
    new ApiResponse("Model deleted successfully")
  );
});
