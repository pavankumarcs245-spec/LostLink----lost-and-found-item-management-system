import mongoose from 'mongoose';

const contactMessageSchema = new mongoose.Schema(
  {
    report: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Report',
      required: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      maxlength: 140,
    },
    message: {
      type: String,
      required: [true, 'Message body is required'],
      trim: true,
      maxlength: 1000,
    },
    reply: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    repliedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'replied'],
      default: 'open',
    },
  },
  { timestamps: true }
);

contactMessageSchema.index({ report: 1, createdAt: -1 });
contactMessageSchema.index({ sender: 1, createdAt: -1 });
contactMessageSchema.index({ recipient: 1, createdAt: -1 });

const ContactMessage = mongoose.model('ContactMessage', contactMessageSchema);
export default ContactMessage;
