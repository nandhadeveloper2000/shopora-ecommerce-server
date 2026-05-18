import { Request, Response } from "express";
import { Types } from "mongoose";
import cloudinary from "../config/cloudinary";
import { BrandModel } from "../models/brand.model";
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

export const createBrand = asyncHandler(async (req: Request, res: Response) => {
  const { name } = req.body as { name?: string };

  if (!name?.trim()) {
    throw new ApiError(400, "Brand name is required");
  }

  const normalizedName = name.trim();
  const slug = slugify(normalizedName);

  const existing = await BrandModel.findOne({
    $or: [{ name: normalizedName }, { slug }],
  });

  if (existing) {
    throw new ApiError(409, "Brand already exists");
  }

  let logo: { url: string; public_id: string } | undefined;
  const file = req.file;

  if (file) {
    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/brands"
    );

    logo = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  const brand = await BrandModel.create({
    name: normalizedName,
    slug,
    logo,
    isActive: true,
  });

  return res
    .status(201)
    .json(new ApiResponse("Brand created successfully", { brand }));
});

export const getAllBrands = asyncHandler(async (_req: Request, res: Response) => {
  const brands = await BrandModel.find().sort({ createdAt: -1 });

  return res
    .status(200)
    .json(new ApiResponse("Brands fetched successfully", { brands }));
});

export const getBrandBySlug = asyncHandler(async (req: Request, res: Response) => {
  const slug = getParamAsString(req.params.slug, "Brand slug");

  const brand = await BrandModel.findOne({ slug });
  if (!brand) {
    throw new ApiError(404, "Brand not found");
  }

  return res
    .status(200)
    .json(new ApiResponse("Brand fetched successfully", { brand }));
});

export const updateBrand = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Brand id");
  const { name } = req.body as { name?: string };
  const isActive = parseBooleanInput((req.body as Record<string, unknown>).isActive);

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid brand id");
  }

  const brand = await BrandModel.findById(id);
  if (!brand) {
    throw new ApiError(404, "Brand not found");
  }

  if (typeof name === "string" && name.trim()) {
    const normalizedName = name.trim();
    const slug = slugify(normalizedName);

    const existing = await BrandModel.findOne({
      _id: { $ne: brand._id },
      $or: [{ name: normalizedName }, { slug }],
    });

    if (existing) {
      throw new ApiError(409, "Brand name already exists");
    }

    brand.name = normalizedName;
    brand.slug = slug;
  }

  if (typeof isActive === "boolean") {
    brand.isActive = isActive;
  }

  const file = req.file;
  if (file) {
    if (brand.logo?.public_id) {
      await cloudinary.uploader.destroy(brand.logo.public_id);
    }

    const result = await uploadBufferToCloudinary(
      file.buffer,
      "shopora-eCommerce/brands"
    );

    brand.logo = {
      url: result.secure_url,
      public_id: result.public_id,
    };
  }

  await brand.save();

  return res
    .status(200)
    .json(new ApiResponse("Brand updated successfully", { brand }));
});

export const deleteBrand = asyncHandler(async (req: Request, res: Response) => {
  const id = getParamAsString(req.params.id, "Brand id");

  if (!isValidObjectId(id)) {
    throw new ApiError(400, "Invalid brand id");
  }

  const brand = await BrandModel.findById(id);
  if (!brand) {
    throw new ApiError(404, "Brand not found");
  }

  if (brand.logo?.public_id) {
    await cloudinary.uploader.destroy(brand.logo.public_id);
  }

  await BrandModel.findByIdAndDelete(id);

  return res
    .status(200)
    .json(new ApiResponse("Brand deleted successfully"));
});
