import mongoose from 'mongoose';
import { migrateExistingPhoneEncryption } from '../utils/crypto';

const connectDB = async (): Promise<void> => {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/gym_system';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 60000,
      connectTimeoutMS: 45000,
      family: 4,
    });
    console.log('✅ MongoDB Connected:', uri.replace(/\/\/([^:]+):([^@]+)@/, '//***:***@'));
    migrateExistingPhoneEncryption().catch(e => console.error('[Migration] Failed:', e));
  } catch (err: any) {
    console.error('❌ MongoDB Connection Error:', err.message);
    console.log('🔄 Retrying MongoDB connection in 5 seconds...');
    setTimeout(() => {
      connectDB();
    }, 5000);
  }
};

export default connectDB;
