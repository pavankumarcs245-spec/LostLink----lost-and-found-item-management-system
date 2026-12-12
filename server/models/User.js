import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const paymentMethodSchema = new mongoose.Schema(
  {
    label: {
      type: String,
      required: [true, 'Payment method label is required'],
      trim: true,
      maxlength: 60,
    },
    brand: {
      type: String,
      required: true,
      enum: ['Visa', 'Mastercard', 'RuPay', 'Amex', 'UPI', 'Other'],
      default: 'Visa',
    },
    last4: {
      type: String,
      required: true,
      trim: true,
      maxlength: 12,
    },
    expiryMonth: {
      type: String,
      trim: true,
      default: '',
    },
    expiryYear: {
      type: String,
      trim: true,
      default: '',
    },
    cardHolderName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    tokenHash: {
      type: String,
      required: true,
      select: false,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },
    phone: {
      type: String,
      trim: true,
      default: '',
      maxlength: [20, 'Phone number cannot exceed 20 characters'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    role: {
      type: String,
      enum: ['member', 'admin'],
      default: 'member',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    campusLocation: {
      type: String,
      trim: true,
      default: 'Main Campus',
      maxlength: 100,
    },
    bio: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    department: {
      type: String,
      trim: true,
      default: '',
      maxlength: 100,
    },
    settings: {
      emailNotifications: { type: Boolean, default: true },
      recoveryAlerts: { type: Boolean, default: true },
      showPhoneOnReports: { type: Boolean, default: false },
      compactCards: { type: Boolean, default: false },
    },
    paymentMethods: [paymentMethodSchema],
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

userSchema.methods.matchPassword = async function matchPassword(enteredPassword) {
  return bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);
export default User;
