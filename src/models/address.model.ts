import { Schema, model, Document, Types } from "mongoose";

export interface IAddress extends Document {
  userId: Types.ObjectId;
  fullName: string;
  phone: string;
  pincode: string;
  city: string;
  state: string;
  country: string;
  addressLine1: string;
  addressLine2?: string;
  landmark?: string;
  type?: "HOME" | "WORK" | "OTHER";
  isDefault: boolean;
}

const addressSchema = new Schema<IAddress>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    pincode: { type: String, required: true },
    city: { type: String, required: true },
    state: { type: String, required: true },
    country: { type: String, required: true, default: "India" },
    addressLine1: { type: String, required: true },
    addressLine2: { type: String },
    landmark: { type: String },
    type: { type: String, enum: ["HOME", "WORK", "OTHER"], default: "HOME" },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
);

export const AddressModel = model<IAddress>("Address", addressSchema);