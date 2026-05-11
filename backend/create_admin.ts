import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import dotenv from 'dotenv';
import User from './src/models/User';

dotenv.config();

const createAdmin = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
    await mongoose.connect(uri);

    const email = 'admin@growitate.com';
    const existing = await User.findOne({ email });
    if (existing) {
      console.log('Admin already exists');
      process.exit(0);
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash('admin123', salt);

    const admin = new User({
      name: 'System Admin',
      email,
      password_hash,
      role: 'admin',
      employee_id: 'ADMIN-001',
      department: 'Management'
    });

    await admin.save();
    console.log('Admin created successfully!');
    console.log('Email: admin@growitate.com');
    console.log('Password: admin123');
    process.exit(0);
  } catch (error) {
    console.error(error);
    process.exit(1);
  }
};

createAdmin();
