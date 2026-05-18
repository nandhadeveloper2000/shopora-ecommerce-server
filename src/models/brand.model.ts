import { Schema, model, Document } from "mongoose";

export interface IBrandLogo {
  url: string;
  public_id: string;
}

export interface IBrand extends Document {
  name: string;
  slug: string;
  logo?: IBrandLogo;
  isActive: boolean;
}

const brandLogoSchema = new Schema<IBrandLogo>(
  {
    url: { type: String, required: true, trim: true },
    public_id: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const brandSchema = new Schema<IBrand>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
    },
    logo: {
      type: brandLogoSchema,
      required: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const BrandModel = model<IBrand>("Brand", brandSchema);