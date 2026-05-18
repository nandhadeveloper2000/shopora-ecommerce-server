import { Schema, model, Document, Types } from "mongoose";

export interface ISubcategoryImage {
  url: string;
  public_id: string;
}

export interface ISubcategory extends Document {
  categoryId: Types.ObjectId;
  name: string;
  slug: string;
  image?: ISubcategoryImage;
  isActive: boolean;
}

const subcategoryImageSchema = new Schema<ISubcategoryImage>(
  {
    url: { type: String, required: true, trim: true },
    public_id: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const subcategorySchema = new Schema<ISubcategory>(
  {
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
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
      type: subcategoryImageSchema,
      required: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const SubcategoryModel = model<ISubcategory>("Subcategory", subcategorySchema);