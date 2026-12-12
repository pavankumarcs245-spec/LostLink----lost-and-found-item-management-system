import mongoose from 'mongoose';
import { PRODUCT_CATEGORIES } from './Product.js';

const claimSchema = new mongoose.Schema(
  {
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: {
      type: String,
      required: [true, 'Please describe how you can verify ownership or return'],
      trim: true,
      maxlength: 500,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

const reportSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: [true, 'Report type (lost or found) is required'],
      enum: ['lost', 'found'],
    },
    title: {
      type: String,
      required: [true, 'Item title is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'Item description is required'],
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: PRODUCT_CATEGORIES,
    },
    location: {
      type: String,
      required: [true, 'Last seen / found location is required'],
      trim: true,
      maxlength: 140,
    },
    dateOccurred: {
      type: Date,
      required: [true, 'Date lost or found is required'],
    },
    image: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['open', 'claimed', 'recovered'],
      default: 'open',
    },
    reward: {
      type: Number,
      min: 0,
      default: 0,
    },
    identifyingDetails: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    contactPreference: {
      type: String,
      enum: ['platform', 'email', 'phone'],
      default: 'platform',
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recoveredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recoveredAt: {
      type: Date,
      default: null,
    },
    recoveryNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    adminNote: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    claims: [claimSchema],
  },
  { timestamps: true }
);

reportSchema.index({ title: 'text', description: 'text', location: 'text' });

const Report = mongoose.model('Report', reportSchema);
export default Report;
