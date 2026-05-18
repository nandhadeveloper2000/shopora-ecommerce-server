import { Schema, model, Document, Types } from "mongoose";

interface IProductImage {
  url: string;
  public_id: string;
}

interface IProductVariant {
  name: string;
  value: string;
}

interface IProductSpec {
  key: string;
  value: string;
}

export interface IProduct extends Document {
  sellerId: Types.ObjectId;
  title: string;
  slug: string;
  shortDescription?: string;
  description: string;
  categoryId: Types.ObjectId;
  subcategoryId?: Types.ObjectId;
  brandId?: Types.ObjectId;
  images: IProductImage[];
  price: number;
  salePrice?: number;
  stock: number;
  sku: string;
  variants: IProductVariant[];
  specifications: IProductSpec[];
  tags: string[];
  ratingAverage: number;
  totalReviews: number;
  isActive: boolean;
  isFeatured: boolean;
}

const productSchema = new Schema<IProduct>(
  {
    sellerId: { type: Schema.Types.ObjectId, ref: "Seller", required: true },
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    shortDescription: { type: String, trim: true },
    description: { type: String, required: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    subcategoryId: { type: Schema.Types.ObjectId, ref: "Subcategory" },
    brandId: { type: Schema.Types.ObjectId, ref: "Brand" },
    images: [
      {
        url: { type: String, required: true },
        public_id: { type: String, required: true },
      },
    ],
    price: { type: Number, required: true, min: 0 },
    salePrice: { type: Number, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    sku: { type: String, required: true, unique: true, trim: true },
    variants: [
      {
        name: { type: String, required: true },
        value: { type: String, required: true },
      },
    ],
    specifications: [
      {
        key: { type: String, required: true },
        value: { type: String, required: true },
      },
    ],
    tags: [{ type: String }],
    ratingAverage: { type: Number, default: 0 },
    totalReviews: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const ProductModel = model<IProduct>("Product", productSchema);