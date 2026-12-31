import mongoose from 'mongoose';
const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  businessId: { type: ObjectId, required: true },
  createdBy: { type: ObjectId, ref: 'User', required: true },
  type: { type: String, enum: ['income', 'expense'], required: true },
  category: { type: String, required: true, trim: true },
  amountPaise: { type: Number, required: true, min: 1 }, // integer paise avoids float drift
  description: { type: String, trim: true, maxlength: 200 },
  date: { type: Date, required: true },
  paymentStatus: { type: String, enum: ['completed', 'pending'], default: 'completed' },
}, { timestamps: true });
schema.index({ businessId: 1, date: -1 });
export default mongoose.model('Transaction', schema);
