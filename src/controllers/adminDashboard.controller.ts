import { Request, Response } from "express";
import { ROLES } from "../constants/roles";
import { BrandModel } from "../models/brand.model";
import { CategoryModel } from "../models/category.model";
import { ProductModelModel } from "../models/model.model";
import { SELLER_STATUSES, SellerModel } from "../models/seller.model";
import { SubcategoryModel } from "../models/subcategory.model";
import { UserModel } from "../models/user.model";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiResponse } from "../utils/ApiResponse";

function serializeCategory(category: any) {
  return {
    _id: String(category._id),
    name: category.name,
    slug: category.slug,
    image: category.image || null,
    isActive: category.isActive,
    createdAt: category.createdAt || null,
    updatedAt: category.updatedAt || null,
  };
}

function serializeBrand(brand: any) {
  return {
    _id: String(brand._id),
    name: brand.name,
    slug: brand.slug,
    logo: brand.logo || null,
    isActive: brand.isActive,
    createdAt: brand.createdAt || null,
    updatedAt: brand.updatedAt || null,
  };
}

function serializeRelatedReference(reference: any) {
  if (!reference || typeof reference !== "object") {
    return typeof reference === "string" ? reference : "";
  }

  return {
    _id: String(reference._id),
    name: reference.name,
    slug: reference.slug,
  };
}

function serializeSubcategory(subcategory: any) {
  return {
    _id: String(subcategory._id),
    categoryId: serializeRelatedReference(subcategory.categoryId),
    name: subcategory.name,
    slug: subcategory.slug,
    image: subcategory.image || null,
    isActive: subcategory.isActive,
    createdAt: subcategory.createdAt || null,
    updatedAt: subcategory.updatedAt || null,
  };
}

function serializeModel(modelDoc: any) {
  return {
    _id: String(modelDoc._id),
    categoryId: serializeRelatedReference(modelDoc.categoryId),
    subcategoryId: serializeRelatedReference(modelDoc.subcategoryId),
    brandId: serializeRelatedReference(modelDoc.brandId),
    name: modelDoc.name,
    slug: modelDoc.slug,
    image: modelDoc.image || null,
    isActive: modelDoc.isActive,
    createdAt: modelDoc.createdAt || null,
    updatedAt: modelDoc.updatedAt || null,
  };
}

function serializeSellerSummary(seller: any) {
  return {
    _id: String(seller._id),
    shopName: seller.shopName,
    businessEmail: seller.businessEmail,
    status: seller.status,
    profileCompletion: seller.profileCompletion || 0,
    createdAt: seller.createdAt || null,
    updatedAt: seller.updatedAt || null,
  };
}

export const getAdminDashboardSummary = asyncHandler(
  async (_req: Request, res: Response) => {
    const [
      categoriesCount,
      brandsCount,
      subcategoriesCount,
      modelsCount,
      totalSellersCount,
      approvedSellersCount,
      pendingSellerApprovalsCount,
      totalCustomersCount,
      sellerStatusGrouped,
      categoryOptions,
      brandOptions,
      subcategoryOptions,
      recentSellers,
      recentCategories,
      recentBrands,
      recentSubcategories,
      recentModels,
    ] = await Promise.all([
      CategoryModel.countDocuments(),
      BrandModel.countDocuments(),
      SubcategoryModel.countDocuments(),
      ProductModelModel.countDocuments(),
      SellerModel.countDocuments(),
      SellerModel.countDocuments({ status: "APPROVED" }),
      SellerModel.countDocuments({
        status: {
          $in: ["PENDING_REVIEW", "UNDER_VERIFICATION", "RESUBMIT_REQUIRED"],
        },
      }),
      UserModel.countDocuments({ role: ROLES.CUSTOMER }),
      SellerModel.aggregate([
        {
          $group: {
            _id: "$status",
            count: { $sum: 1 },
          },
        },
      ]),
      CategoryModel.find().sort({ name: 1 }),
      BrandModel.find().sort({ name: 1 }),
      SubcategoryModel.find().populate("categoryId", "name slug").sort({ name: 1 }),
      SellerModel.find().sort({ updatedAt: -1 }).limit(5),
      CategoryModel.find().sort({ createdAt: -1 }).limit(4),
      BrandModel.find().sort({ createdAt: -1 }).limit(4),
      SubcategoryModel.find()
        .populate("categoryId", "name slug")
        .sort({ createdAt: -1 })
        .limit(4),
      ProductModelModel.find()
        .populate("categoryId", "name slug")
        .populate("subcategoryId", "name slug")
        .populate("brandId", "name slug")
        .sort({ createdAt: -1 })
        .limit(4),
    ]);

    const sellerStatusCountMap = new Map<string, number>(
      sellerStatusGrouped.map((entry) => [entry._id, entry.count])
    );

    return res.status(200).json(
      new ApiResponse("Admin dashboard summary fetched successfully", {
        summary: {
          overview: {
            categories: categoriesCount,
            brands: brandsCount,
            subcategories: subcategoriesCount,
            models: modelsCount,
            totalSellers: totalSellersCount,
            approvedSellers: approvedSellersCount,
            pendingSellerApprovals: pendingSellerApprovalsCount,
            totalCustomers: totalCustomersCount,
          },
          sellerStatusBreakdown: SELLER_STATUSES.map((status) => ({
            status,
            count: sellerStatusCountMap.get(status) ?? 0,
          })),
          recentSellers: recentSellers.map(serializeSellerSummary),
          recentCatalog: {
            categories: recentCategories.map(serializeCategory),
            brands: recentBrands.map(serializeBrand),
            subcategories: recentSubcategories.map(serializeSubcategory),
            models: recentModels.map(serializeModel),
          },
        },
        catalogData: {
          categories: categoryOptions.map(serializeCategory),
          brands: brandOptions.map(serializeBrand),
          subcategories: subcategoryOptions.map(serializeSubcategory),
        },
      })
    );
  }
);
