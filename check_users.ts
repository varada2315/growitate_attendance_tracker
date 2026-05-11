import mongoose from 'mongoose';
import User from './backend/src/models/User';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, 'backend', '.env') });

const checkDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
    console.log('Connecting to:', uri);
    await mongoose.connect(uri);
    const users = await User.find({});
    console.log('Users count:', users.length);
    console.log('Users:', JSON.stringify(users, null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

checkDB();
