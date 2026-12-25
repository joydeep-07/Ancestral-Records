import mongoose from 'mongoose';

const otpSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    otpHash: {
      type: String,
      required: true,
    },
    attempts: {
      type: Number,
      default: 0,
      min: 0,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'otps',
    timestamps: false,
  }
);

export const Otp = mongoose.model('Otp', otpSchema);
