import { Schema, model, Document } from "mongoose";

export interface ICategoryImage {
  url: string;
  public_id: string;
}

export interface ICategory extends Document {
  name: string;
  slug: string;
  image?: ICategoryImage;
  isActive: boolean;
}

const categoryImageSchema = new Schema<ICategoryImage>(
  {
    url: { type: String, required: true, trim: true },
    public_id: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const categorySchema = new Schema<ICategory>(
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
    image: {
      type: categoryImageSchema,
      required: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const CategoryModel = model<ICategory>("Category", categorySchema);