import mongoose from 'mongoose';
export const connectDatabase = (uri) => mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
