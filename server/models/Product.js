import mongoose from 'mongoose';

export const PRODUCT_CATEGORIES = [
  'Stationery',
  'Books',
  'Electronics',
  'Bags',
  'Clothing',
  'Accessories',
  'ID & Keys',
  'Sports Gear',
  'Other',
];

const productSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Product title is required'],
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      maxlength: 2000,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: PRODUCT_CATEGORIES,
    },
    price: {
      type: Number,
      required: [true, 'Price is required'],
      min: [0, 'Price cannot be negative'],
    },
    condition: {
      type: String,
      enum: ['New', 'Like New', 'Good', 'Fair', 'Unclaimed Recovery'],
      default: 'Good',
    },
    stock: {
      type: Number,
      required: true,
      min: [0, 'Stock cannot be negative'],
      default: 1,
    },
    image: {
      type: String,
      default: '',
    },
    location: {
      type: String,
      trim: true,
      default: 'Campus Hub',
      maxlength: 100,
    },
    status: {
      type: String,
      enum: ['available', 'sold', 'archived'],
      default: 'available',
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

productSchema.index({ title: 'text', description: 'text', location: 'text' });

const Product = mongoose.model('Product', productSchema);
export default Product;
