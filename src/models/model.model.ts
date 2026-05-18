import { Schema, model, Document, Types } from "mongoose";

export interface IModelImage {
  url: string;
  public_id: string;
}

export interface IProductModel extends Document {
  categoryId: Types.ObjectId;
  subcategoryId: Types.ObjectId;
  brandId: Types.ObjectId;
  name: string;
  slug: string;
  image?: IModelImage;
  isActive: boolean;
}

const modelImageSchema = new Schema<IModelImage>(
  {
    url: { type: String, required: true, trim: true },
    public_id: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productModelSchema = new Schema<IProductModel>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      required: true,
      index: true,
    },
    subcategoryId: {
      type: Schema.Types.ObjectId,
      ref: "Subcategory",
      required: true,
      index: true,
    },
    brandId: {
      type: Schema.Types.ObjectId,
      ref: "Brand",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      index: true,
    },
    image: {
      type: modelImageSchema,
      required: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

productModelSchema.index(
  { categoryId: 1, subcategoryId: 1, brandId: 1, name: 1 },
  { unique: true }
);

export const ProductModelModel = model<IProductModel>(
  "ProductModel",
  productModelSchema
);