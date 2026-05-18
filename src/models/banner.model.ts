import { Schema, model, Document } from "mongoose";

export interface IBanner extends Document {
  title: string;
  image: {
    url: string;
    public_id: string;
  };
  link?: string;
  position?: string;
  isActive: boolean;
}

const bannerSchema = new Schema<IBanner>(
  {
    title: { type: String, required: true, trim: true },
    image: {
      url: { type: String, required: true },
      public_id: { type: String, required: true },
    },
    link: { type: String },
    position: { type: String },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const BannerModel = model<IBanner>("Banner", bannerSchema);