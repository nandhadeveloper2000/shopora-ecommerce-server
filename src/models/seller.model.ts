import {
  Schema,
  model,
  models,
  type Document,
  type Types,
  type Model,
} from "mongoose";

export const SELLER_BUSINESS_TYPES = ["RETAIL", "WHOLESALE", "BOTH"] as const;
export const SELLER_STATUSES = [
  "DRAFT",
  "PENDING_REVIEW",
  "UNDER_VERIFICATION",
  "APPROVED",
  "REJECTED",
  "RESUBMIT_REQUIRED",
  "SUSPENDED",
] as const;

export const SELLER_ADDRESS_TYPES = ["SHOP", "WAREHOUSE", "HOME"] as const;
export const SETTLEMENT_PREFERENCES = ["DAILY", "WEEKLY"] as const;

export type SellerBusinessType = (typeof SELLER_BUSINESS_TYPES)[number];
export type SellerStatus = (typeof SELLER_STATUSES)[number];
export type SellerAddressType = (typeof SELLER_ADDRESS_TYPES)[number];
export type SettlementPreference = (typeof SETTLEMENT_PREFERENCES)[number];

export interface ISellerAddress {
  state: string;
  district: string;
  taluk: string;
  areaOrVillage: string;
  doorNo: string;
  landmark?: string;
  pincode: string;
  addressType: SellerAddressType;
  pickupAvailable: boolean;
}

export interface ISellerFileAsset {
  url: string;
  public_id: string;
}

export interface ISellerDocuments {
  logo?: ISellerFileAsset;
  shopPhoto?: ISellerFileAsset;
  aadhaar?: ISellerFileAsset;
  pan?: ISellerFileAsset;
  gstCertificate?: ISellerFileAsset;
  cancelledCheque?: ISellerFileAsset;
  banner?: ISellerFileAsset;
}

export interface ISellerBank {
  accountHolderName: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  upiId?: string;
  settlementPreference: SettlementPreference;
}

export interface ISellerBranding {
  storeDescription?: string;
  supportEmail?: string;
  supportPhone?: string;
  returnPolicy?: string;
  shippingPolicy?: string;
}

export interface ISeller extends Document {
  userId: Types.ObjectId;
  shopName: string;
  shopSlug: string;
  businessType: SellerBusinessType;
  category: string;
  businessEmail: string;
  businessPhone: string;
  gstNumber?: string;
  panNumber?: string;
  tagline?: string;

  address?: ISellerAddress;
  documents: ISellerDocuments;
  bank?: ISellerBank;
  branding?: ISellerBranding;

  onboardingStep: number;
  onboardingCompletedSteps: number[];
  profileCompletion: number;

  status: SellerStatus;
  adminRemark?: string;

  submittedAt?: Date;
  approvedAt?: Date;
  rejectedAt?: Date;
}

const sellerAddressSchema = new Schema<ISellerAddress>(
  {
    state: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    taluk: { type: String, required: true, trim: true },
    areaOrVillage: { type: String, required: true, trim: true },
    doorNo: { type: String, required: true, trim: true },
    landmark: { type: String, trim: true, default: "" },
    pincode: { type: String, required: true, trim: true },
    addressType: {
      type: String,
      enum: SELLER_ADDRESS_TYPES,
      default: "SHOP",
      required: true,
    },
    pickupAvailable: {
      type: Boolean,
      default: true,
    },
  },
  { _id: false }
);

const sellerFileAssetSchema = new Schema<ISellerFileAsset>(
  {
    url: { type: String, required: true, trim: true },
    public_id: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const sellerDocumentsSchema = new Schema<ISellerDocuments>(
  {
    logo: { type: sellerFileAssetSchema, required: false },
    shopPhoto: { type: sellerFileAssetSchema, required: false },
    aadhaar: { type: sellerFileAssetSchema, required: false },
    pan: { type: sellerFileAssetSchema, required: false },
    gstCertificate: { type: sellerFileAssetSchema, required: false },
    cancelledCheque: { type: sellerFileAssetSchema, required: false },
    banner: { type: sellerFileAssetSchema, required: false },
  },
  { _id: false }
);

const sellerBankSchema = new Schema<ISellerBank>(
  {
    accountHolderName: { type: String, required: true, trim: true },
    bankName: { type: String, required: true, trim: true },
    accountNumber: { type: String, required: true, trim: true },
    ifscCode: { type: String, required: true, trim: true, uppercase: true },
    upiId: { type: String, trim: true, lowercase: true, default: "" },
    settlementPreference: {
      type: String,
      enum: SETTLEMENT_PREFERENCES,
      default: "WEEKLY",
      required: true,
    },
  },
  { _id: false }
);

const sellerBrandingSchema = new Schema<ISellerBranding>(
  {
    storeDescription: { type: String, trim: true, default: "" },
    supportEmail: { type: String, trim: true, lowercase: true, default: "" },
    supportPhone: { type: String, trim: true, default: "" },
    returnPolicy: { type: String, trim: true, default: "" },
    shippingPolicy: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const sellerSchema = new Schema<ISeller>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },

    shopName: {
      type: String,
      required: true,
      trim: true,
      default: "",
    },

    shopSlug: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
      default: "",
    },

    businessType: {
      type: String,
      enum: SELLER_BUSINESS_TYPES,
      required: true,
      default: "RETAIL",
      index: true,
    },

    category: {
      type: String,
      trim: true,
      default: "",
      index: true,
    },

    businessEmail: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      default: "",
    },

    businessPhone: {
      type: String,
      required: true,
      trim: true,
      default: "",
    },

    gstNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    panNumber: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },

    tagline: {
      type: String,
      trim: true,
      default: "",
    },

    address: {
      type: sellerAddressSchema,
      required: false,
    },

    documents: {
      type: sellerDocumentsSchema,
      default: {},
    },

    bank: {
      type: sellerBankSchema,
      required: false,
    },

    branding: {
      type: sellerBrandingSchema,
      required: false,
    },

    onboardingStep: {
      type: Number,
      default: 1,
      min: 1,
    },

    onboardingCompletedSteps: {
      type: [Number],
      default: [],
    },

    profileCompletion: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    status: {
      type: String,
      enum: SELLER_STATUSES,
      default: "DRAFT",
      index: true,
    },

    adminRemark: {
      type: String,
      trim: true,
      default: "",
    },

    submittedAt: {
      type: Date,
      required: false,
    },

    approvedAt: {
      type: Date,
      required: false,
    },

    rejectedAt: {
      type: Date,
      required: false,
    },
  },
  { timestamps: true }
);

sellerSchema.index({ shopName: 1 });
sellerSchema.index({ businessEmail: 1 });
sellerSchema.index({ businessPhone: 1 });
sellerSchema.index({ createdAt: -1 });

export const SellerModel: Model<ISeller> =
  models.Seller || model<ISeller>("Seller", sellerSchema);