import { Request, Response } from "express";
import cloudinary from "../config/cloudinary";
import { SellerModel } from "../models/seller.model";
import { UserModel } from "../models/user.model";
import { AuthRequest } from "../middlewares/auth.middleware";
import { asyncHandler } from "../utils/asyncHandler";
import { ApiError } from "../utils/ApiError";
import { ApiResponse } from "../utils/ApiResponse";
import { ROLES } from "../constants/roles";

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

async function generateUniqueSlug(shopName: string, excludeSellerId?: string) {
  const baseSlug = slugify(shopName);
  let slug = baseSlug;
  let count = 1;

  while (true) {
    const existing = await SellerModel.findOne({
      shopSlug: slug,
      ...(excludeSellerId ? { _id: { $ne: excludeSellerId } } : {}),
    });

    if (!existing) break;

    slug = `${baseSlug}-${count}`;
    count++;
  }

  return slug;
}

function isValidEmail(value?: string) {
  if (!value) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function isValidPhone(value?: string) {
  if (!value) return false;
  return /^[0-9]{10}$/.test(value);
}

function isValidPincode(value?: string) {
  if (!value) return false;
  return /^[0-9]{6}$/.test(value);
}

function isValidGST(value?: string) {
  if (!value) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(value);
}

function isValidPAN(value?: string) {
  if (!value) return true;
  return /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(value);
}

function isValidIFSC(value?: string) {
  if (!value) return false;
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(value);
}

function calculateProfileCompletion(seller: any) {
  let score = 0;

  const hasBusiness =
    seller.shopName &&
    seller.shopSlug &&
    seller.businessType &&
    seller.category &&
    seller.businessEmail &&
    seller.businessPhone;

  const hasAddress =
    seller.address?.state &&
    seller.address?.district &&
    seller.address?.taluk &&
    seller.address?.areaOrVillage &&
    seller.address?.doorNo &&
    seller.address?.pincode;

  const hasDocuments =
    seller.documents?.aadhaar &&
    seller.documents?.pan &&
    seller.documents?.shopPhoto;

  const hasBank =
    seller.bank?.accountHolderName &&
    seller.bank?.bankName &&
    seller.bank?.accountNumber &&
    seller.bank?.ifscCode &&
    seller.bank?.settlementPreference;

  const hasBranding =
    seller.branding?.storeDescription ||
    seller.branding?.supportEmail ||
    seller.branding?.supportPhone ||
    seller.documents?.logo ||
    seller.documents?.banner;

  if (hasBusiness) score += 25;
  if (hasAddress) score += 20;
  if (hasDocuments) score += 25;
  if (hasBank) score += 20;
  if (hasBranding) score += 10;

  return Math.min(score, 100);
}

function normalizeCompletedSteps(seller: any) {
  const steps = new Set<number>();

  const businessComplete =
    seller.shopName &&
    seller.shopSlug &&
    seller.businessType &&
    seller.category &&
    seller.businessEmail &&
    seller.businessPhone;

  const addressComplete =
    seller.address?.state &&
    seller.address?.district &&
    seller.address?.taluk &&
    seller.address?.areaOrVillage &&
    seller.address?.doorNo &&
    seller.address?.pincode;

  const documentsComplete =
    seller.documents?.aadhaar &&
    seller.documents?.pan &&
    seller.documents?.shopPhoto &&
    (!seller.gstNumber || seller.documents?.gstCertificate);

  const bankComplete =
    seller.bank?.accountHolderName &&
    seller.bank?.bankName &&
    seller.bank?.accountNumber &&
    seller.bank?.ifscCode &&
    seller.bank?.settlementPreference;

  const brandingComplete =
    seller.branding?.storeDescription ||
    seller.branding?.supportEmail ||
    seller.branding?.supportPhone ||
    seller.documents?.logo ||
    seller.documents?.banner;

  if (businessComplete) steps.add(1);
  if (addressComplete) steps.add(2);
  if (documentsComplete) steps.add(3);
  if (bankComplete) steps.add(4);
  if (brandingComplete) steps.add(5);

  seller.onboardingCompletedSteps = Array.from(steps).sort((a, b) => a - b);
  seller.profileCompletion = calculateProfileCompletion(seller);
}

function serializeSeller(seller: any) {
  return {
    _id: seller._id,
    userId: seller.userId,
    shopName: seller.shopName,
    shopSlug: seller.shopSlug,
    businessType: seller.businessType,
    category: seller.category,
    businessEmail: seller.businessEmail,
    businessPhone: seller.businessPhone,
    gstNumber: seller.gstNumber || null,
    panNumber: seller.panNumber || null,
    tagline: seller.tagline || null,
    address: seller.address || null,
    documents: seller.documents || {},
    bank: seller.bank || null,
    branding: seller.branding || null,
    onboardingStep: seller.onboardingStep,
    onboardingCompletedSteps: seller.onboardingCompletedSteps || [],
    profileCompletion: seller.profileCompletion || 0,
    status: seller.status,
    adminRemark: seller.adminRemark || null,
    submittedAt: seller.submittedAt || null,
    approvedAt: seller.approvedAt || null,
    rejectedAt: seller.rejectedAt || null,
    createdAt: seller.createdAt,
    updatedAt: seller.updatedAt,
  };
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

async function replaceDocumentAsset(
  seller: any,
  key:
    | "logo"
    | "shopPhoto"
    | "aadhaar"
    | "pan"
    | "gstCertificate"
    | "cancelledCheque"
    | "banner",
  file: Express.Multer.File
) {
  if (seller.documents?.[key]?.public_id) {
    await cloudinary.uploader.destroy(seller.documents[key].public_id);
  }

  const result = await uploadBufferToCloudinary(
    file.buffer,
    "shopora-eCommerce/sellers"
  );

  seller.documents = seller.documents || {};
  seller.documents[key] = {
    url: result.secure_url,
    public_id: result.public_id,
  };
}

async function getCurrentUserSeller(req: AuthRequest) {
  if (!req.user) {
    throw new ApiError(401, "Unauthorized");
  }

  const seller = await SellerModel.findOne({ userId: req.user.userId });
  if (!seller) {
    throw new ApiError(404, "Seller onboarding not started");
  }

  return seller;
}

/**
 * POST /api/seller-onboarding/start
 */
export const startSellerOnboarding = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      throw new ApiError(401, "Unauthorized");
    }

    const user = await UserModel.findById(req.user.userId);
    if (!user) {
      throw new ApiError(404, "User not found");
    }

    let seller = await SellerModel.findOne({ userId: user._id });

    if (!seller) {
      const defaultShopName =
        user.name?.trim() ||
        user.email?.split("@")[0]?.trim() ||
        "my-shop";

      const shopSlug = await generateUniqueSlug(defaultShopName);

      seller = await SellerModel.create({
        userId: user._id,
        shopName: defaultShopName,
        shopSlug,
        businessType: "RETAIL",
        category: "",
        businessEmail: user.email?.trim()?.toLowerCase() || "",
        businessPhone: user.phone?.trim() || "",
        documents: {},
        status: "DRAFT",
        onboardingStep: 1,
        onboardingCompletedSteps: [],
        profileCompletion: 0,
      });
    }

    if (user.role !== ROLES.SELLER) {
      user.role = ROLES.SELLER;
      await user.save();
    }

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(201).json(
      new ApiResponse("Seller onboarding started successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);
/**
 * GET /api/seller-onboarding/me
 */
export const getMySellerOnboarding = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await SellerModel.findOne({ userId: req.user?.userId }).populate(
      "userId",
      "name email phone role isActive isVerified avatar"
    );

    if (!seller) {
      throw new ApiError(404, "Seller onboarding not found");
    }

    return res.status(200).json(
      new ApiResponse("Seller onboarding fetched successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PUT /api/seller-onboarding/business
 */
export const saveBusinessDetails = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const {
      shopName,
      businessType,
      category,
      businessEmail,
      businessPhone,
      gstNumber,
      panNumber,
      tagline,
    } = req.body;

    if (!shopName?.trim()) throw new ApiError(400, "Shop name is required");
    if (!businessType?.trim()) throw new ApiError(400, "Business type is required");
    if (!category?.trim()) throw new ApiError(400, "Category is required");
    if (!businessEmail?.trim()) throw new ApiError(400, "Business email is required");
    if (!businessPhone?.trim()) throw new ApiError(400, "Business phone is required");

    const allowedBusinessTypes = ["RETAIL", "WHOLESALE", "BOTH"];
    if (!allowedBusinessTypes.includes(businessType)) {
      throw new ApiError(400, "Invalid business type");
    }

    if (!isValidEmail(businessEmail.trim())) {
      throw new ApiError(400, "Invalid business email");
    }

    if (!isValidPhone(businessPhone.trim())) {
      throw new ApiError(400, "Business phone must be 10 digits");
    }

    const normalizedGST = gstNumber?.trim()?.toUpperCase() || "";
    const normalizedPAN = panNumber?.trim()?.toUpperCase() || "";

    if (normalizedGST && !isValidGST(normalizedGST)) {
      throw new ApiError(400, "Invalid GST number");
    }

    if (normalizedPAN && !isValidPAN(normalizedPAN)) {
      throw new ApiError(400, "Invalid PAN number");
    }

    seller.shopName = shopName.trim();
    seller.shopSlug = await generateUniqueSlug(shopName.trim(), String(seller._id));
    seller.businessType = businessType;
    seller.category = category.trim();
    seller.businessEmail = businessEmail.trim().toLowerCase();
    seller.businessPhone = businessPhone.trim();
    seller.gstNumber = normalizedGST;
    seller.panNumber = normalizedPAN;
    seller.tagline = tagline?.trim() || "";

    if (seller.onboardingStep < 2) seller.onboardingStep = 2;

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Business details saved successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PUT /api/seller-onboarding/address
 */
export const saveAddressDetails = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const {
      state,
      district,
      taluk,
      areaOrVillage,
      doorNo,
      landmark,
      pincode,
      addressType,
      pickupAvailable,
    } = req.body;

    if (!state?.trim()) throw new ApiError(400, "State is required");
    if (!district?.trim()) throw new ApiError(400, "District is required");
    if (!taluk?.trim()) throw new ApiError(400, "Taluk is required");
    if (!areaOrVillage?.trim()) throw new ApiError(400, "Area or Village is required");
    if (!doorNo?.trim()) throw new ApiError(400, "Door No is required");
    if (!pincode?.trim()) throw new ApiError(400, "Pincode is required");

    const allowedAddressTypes = ["SHOP", "WAREHOUSE", "HOME"];
    if (addressType && !allowedAddressTypes.includes(addressType)) {
      throw new ApiError(400, "Invalid address type");
    }

    if (!isValidPincode(pincode.trim())) {
      throw new ApiError(400, "Pincode must be 6 digits");
    }

    seller.address = {
      state: state.trim(),
      district: district.trim(),
      taluk: taluk.trim(),
      areaOrVillage: areaOrVillage.trim(),
      doorNo: doorNo.trim(),
      landmark: landmark?.trim() || "",
      pincode: pincode.trim(),
      addressType: addressType || "SHOP",
      pickupAvailable:
        typeof pickupAvailable === "boolean" ? pickupAvailable : true,
    };

    if (seller.onboardingStep < 3) seller.onboardingStep = 3;

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Address details saved successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PATCH /api/seller-onboarding/documents
 * multipart/form-data
 */
export const uploadSellerDocuments = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const files = req.files as
      | { [fieldname: string]: Express.Multer.File[] }
      | undefined;

    if (!files || Object.keys(files).length === 0) {
      throw new ApiError(400, "At least one document file is required");
    }

    const acceptedKeys = [
      "logo",
      "shopPhoto",
      "aadhaar",
      "pan",
      "gstCertificate",
      "cancelledCheque",
      "banner",
    ] as const;

    for (const key of acceptedKeys) {
      const file = files[key]?.[0];
      if (file) {
        await replaceDocumentAsset(seller, key, file);
      }
    }

    if (seller.onboardingStep < 4) seller.onboardingStep = 4;

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller documents uploaded successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * DELETE /api/seller-onboarding/documents/:key
 */
export const deleteSellerDocument = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const rawKey = req.params.key;
    const key = Array.isArray(rawKey) ? rawKey[0] : rawKey;

    const allowedKeys = [
      "logo",
      "shopPhoto",
      "aadhaar",
      "pan",
      "gstCertificate",
      "cancelledCheque",
      "banner",
    ] as const;

    if (!key || !allowedKeys.includes(key as (typeof allowedKeys)[number])) {
      throw new ApiError(400, "Invalid document key");
    }

    const documentKey = key as keyof typeof seller.documents;
    const asset = seller.documents?.[documentKey];

    if (!asset?.public_id) {
      throw new ApiError(404, "Document not found");
    }

    await cloudinary.uploader.destroy(asset.public_id);

    seller.documents[documentKey] = undefined as any;

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller document deleted successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PUT /api/seller-onboarding/bank
 */
export const saveBankDetails = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const {
      accountHolderName,
      bankName,
      accountNumber,
      confirmAccountNumber,
      ifscCode,
      upiId,
      settlementPreference,
    } = req.body;

    if (!accountHolderName?.trim()) {
      throw new ApiError(400, "Account holder name is required");
    }

    if (!bankName?.trim()) {
      throw new ApiError(400, "Bank name is required");
    }

    if (!accountNumber?.trim()) {
      throw new ApiError(400, "Account number is required");
    }

    if (!confirmAccountNumber?.trim()) {
      throw new ApiError(400, "Confirm account number is required");
    }

    if (accountNumber.trim() !== confirmAccountNumber.trim()) {
      throw new ApiError(400, "Account numbers do not match");
    }

    if (!ifscCode?.trim()) {
      throw new ApiError(400, "IFSC code is required");
    }

    const normalizedIFSC = ifscCode.trim().toUpperCase();
    if (!isValidIFSC(normalizedIFSC)) {
      throw new ApiError(400, "Invalid IFSC code");
    }

    const allowedSettlement = ["DAILY", "WEEKLY"];
    if (
      settlementPreference &&
      !allowedSettlement.includes(settlementPreference)
    ) {
      throw new ApiError(400, "Invalid settlement preference");
    }

    seller.bank = {
      accountHolderName: accountHolderName.trim(),
      bankName: bankName.trim(),
      accountNumber: accountNumber.trim(),
      ifscCode: normalizedIFSC,
      upiId: upiId?.trim()?.toLowerCase() || "",
      settlementPreference: settlementPreference || "WEEKLY",
    };

    if (seller.onboardingStep < 5) seller.onboardingStep = 5;

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Bank details saved successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PUT /api/seller-onboarding/branding
 */
export const saveBrandingDetails = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const {
      storeDescription,
      supportEmail,
      supportPhone,
      returnPolicy,
      shippingPolicy,
    } = req.body;

    if (supportEmail && !isValidEmail(supportEmail.trim())) {
      throw new ApiError(400, "Invalid support email");
    }

    if (supportPhone && !isValidPhone(supportPhone.trim())) {
      throw new ApiError(400, "Support phone must be 10 digits");
    }

    seller.branding = {
      storeDescription: storeDescription?.trim() || "",
      supportEmail: supportEmail?.trim()?.toLowerCase() || "",
      supportPhone: supportPhone?.trim() || "",
      returnPolicy: returnPolicy?.trim() || "",
      shippingPolicy: shippingPolicy?.trim() || "",
    };

    normalizeCompletedSteps(seller);
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Branding details saved successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PATCH /api/seller-onboarding/step
 */
export const updateOnboardingStep = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);
    const { onboardingStep } = req.body;

    if (typeof onboardingStep !== "number" || onboardingStep < 1 || onboardingStep > 6) {
      throw new ApiError(400, "Valid onboardingStep is required");
    }

    seller.onboardingStep = onboardingStep;
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Onboarding step updated successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * POST /api/seller-onboarding/submit
 */
export const submitSellerOnboarding = asyncHandler(
  async (req: AuthRequest, res: Response) => {
    const seller = await getCurrentUserSeller(req);

    const errors: { field: string; message: string }[] = [];

    if (!seller.shopName) {
      errors.push({ field: "shopName", message: "Shop name is required" });
    }
    if (!seller.shopSlug) {
      errors.push({ field: "shopSlug", message: "Shop slug is required" });
    }
    if (!seller.businessType) {
      errors.push({ field: "businessType", message: "Business type is required" });
    }
    if (!seller.category) {
      errors.push({ field: "category", message: "Category is required" });
    }
    if (!seller.businessEmail) {
      errors.push({ field: "businessEmail", message: "Business email is required" });
    }
    if (!seller.businessPhone) {
      errors.push({ field: "businessPhone", message: "Business phone is required" });
    }

    if (!seller.address?.state) {
      errors.push({ field: "state", message: "State is required" });
    }
    if (!seller.address?.district) {
      errors.push({ field: "district", message: "District is required" });
    }
    if (!seller.address?.taluk) {
      errors.push({ field: "taluk", message: "Taluk is required" });
    }
    if (!seller.address?.areaOrVillage) {
      errors.push({ field: "areaOrVillage", message: "Area/Village is required" });
    }
    if (!seller.address?.doorNo) {
      errors.push({ field: "doorNo", message: "Door No is required" });
    }
    if (!seller.address?.pincode) {
      errors.push({ field: "pincode", message: "Pincode is required" });
    }

    if (!seller.documents?.aadhaar) {
      errors.push({ field: "aadhaar", message: "Aadhaar is required" });
    }
    if (!seller.documents?.pan) {
      errors.push({ field: "pan", message: "PAN document is required" });
    }
    if (!seller.documents?.shopPhoto) {
      errors.push({ field: "shopPhoto", message: "Shop photo is required" });
    }

    if (seller.gstNumber && !seller.documents?.gstCertificate) {
      errors.push({
        field: "gstCertificate",
        message: "GST certificate is required when GST number is provided",
      });
    }

    if (!seller.bank?.accountHolderName) {
      errors.push({
        field: "accountHolderName",
        message: "Account holder name is required",
      });
    }
    if (!seller.bank?.bankName) {
      errors.push({ field: "bankName", message: "Bank name is required" });
    }
    if (!seller.bank?.accountNumber) {
      errors.push({ field: "accountNumber", message: "Account number is required" });
    }
    if (!seller.bank?.ifscCode) {
      errors.push({ field: "ifscCode", message: "IFSC code is required" });
    }

    if (errors.length > 0) {
      throw new ApiError(400, "Validation failed", errors);
    }

    seller.status = "PENDING_REVIEW";
    seller.submittedAt = new Date();
    seller.adminRemark = "";

    normalizeCompletedSteps(seller);
    seller.onboardingStep = 6;

    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller onboarding submitted for review successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * =========================
 * ADMIN APIs
 * =========================
 */

/**
 * GET /api/admin/sellers/onboarding
 */
export const getAllSellerOnboarding = asyncHandler(
  async (req: Request, res: Response) => {
    const { status, businessType, category, search } = req.query;

    const filter: any = {};

    if (status) filter.status = status;
    if (businessType) filter.businessType = businessType;
    if (category) filter.category = category;

    if (search) {
      filter.$or = [
        { shopName: { $regex: search, $options: "i" } },
        { shopSlug: { $regex: search, $options: "i" } },
        { businessEmail: { $regex: search, $options: "i" } },
        { businessPhone: { $regex: search, $options: "i" } },
      ];
    }

    const sellers = await SellerModel.find(filter)
      .populate("userId", "name email phone role isActive isVerified")
      .sort({ createdAt: -1 });

    return res.status(200).json(
      new ApiResponse("Seller onboarding list fetched successfully", {
        sellers: sellers.map(serializeSeller),
      })
    );
  }
);

/**
 * GET /api/admin/sellers/onboarding/:id
 */
export const getSellerOnboardingById = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    const seller = await SellerModel.findById(id).populate(
      "userId",
      "name email phone role isActive isVerified avatar"
    );

    if (!seller) {
      throw new ApiError(404, "Seller not found");
    }

    return res.status(200).json(
      new ApiResponse("Seller onboarding fetched successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PATCH /api/admin/sellers/onboarding/:id/approve
 */
export const approveSellerOnboarding = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;

    const seller = await SellerModel.findById(id);
    if (!seller) {
      throw new ApiError(404, "Seller not found");
    }

    seller.status = "APPROVED";
    seller.approvedAt = new Date();
    seller.rejectedAt = undefined;
    seller.adminRemark = "";
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller approved successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PATCH /api/admin/sellers/onboarding/:id/reject
 */
export const rejectSellerOnboarding = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason?.trim()) {
      throw new ApiError(400, "Rejection reason is required");
    }

    const seller = await SellerModel.findById(id);
    if (!seller) {
      throw new ApiError(404, "Seller not found");
    }

    seller.status = "REJECTED";
    seller.rejectedAt = new Date();
    seller.adminRemark = reason.trim();
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller rejected successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);

/**
 * PATCH /api/admin/sellers/onboarding/:id/resubmit
 */
export const requestSellerResubmission = asyncHandler(
  async (req: Request, res: Response) => {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason?.trim()) {
      throw new ApiError(400, "Resubmission reason is required");
    }

    const seller = await SellerModel.findById(id);
    if (!seller) {
      throw new ApiError(404, "Seller not found");
    }

    seller.status = "RESUBMIT_REQUIRED";
    seller.adminRemark = reason.trim();
    await seller.save();

    return res.status(200).json(
      new ApiResponse("Seller marked for resubmission successfully", {
        seller: serializeSeller(seller),
      })
    );
  }
);