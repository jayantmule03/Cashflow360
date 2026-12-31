import mongoose from 'mongoose';
const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true, select: false },
  businessId: { type: mongoose.Schema.Types.ObjectId, required: true },
  role: { type: String, enum: ['owner', 'accountant'], default: 'owner' },
}, { timestamps: true });
export default mongoose.model('User', schema);
