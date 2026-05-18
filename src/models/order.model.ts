import { Schema, model, Document, Types } from "mongoose";

interface IOrderItem {
  productId: Types.ObjectId;
  sellerId: Types.ObjectId;
  title: string;
  image: string;
  quantity: number;
  price: number;
  total: number;
}

interface ITrackingStep {
  status: string;
  message: string;
  timestamp: Date;
}

export interface IOrder extends Document {
  userId: Types.ObjectId;
  items: IOrderItem[];
  addressId: Types.ObjectId;
  paymentMethod: "COD" | "ONLINE";
  paymentStatus: "PENDING" | "PAID" | "FAILED" | "REFUNDED";
  orderStatus: string;
  subtotal: number;
  discount: number;
  deliveryCharge: number;
  grandTotal: number;
  trackingSteps: ITrackingStep[];
}

const orderSchema = new Schema<IOrder>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    items: [
      {
        productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
        sellerId: { type: Schema.Types.ObjectId, ref: "Seller", required: true },
        title: { type: String, required: true },
        image: { type: String, required: true },
        quantity: { type: Number, required: true, min: 1 },
        price: { type: Number, required: true, min: 0 },
        total: { type: Number, required: true, min: 0 },
      },
    ],
    addressId: { type: Schema.Types.ObjectId, ref: "Address", required: true },
    paymentMethod: { type: String, enum: ["COD", "ONLINE"], required: true },
    paymentStatus: {
      type: String,
      enum: ["PENDING", "PAID", "FAILED", "REFUNDED"],
      default: "PENDING",
    },
    orderStatus: {
      type: String,
      enum: [
        "PENDING",
        "CONFIRMED",
        "PACKED",
        "SHIPPED",
        "DELIVERED",
        "CANCELLED",
        "RETURN_REQUESTED",
        "RETURNED",
      ],
      default: "PENDING",
    },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    deliveryCharge: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    trackingSteps: [
      {
        status: { type: String, required: true },
        message: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const OrderModel = model<IOrder>("Order", orderSchema);