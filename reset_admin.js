const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, 'backend', '.env') });

const UserSchema = new mongoose.Schema({
  name: String,
  email: String,
  password_hash: String,
  role: String,
  employee_id: String
});

const User = mongoose.model('User', UserSchema);

const resetAdmin = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
    await mongoose.connect(uri);
    
    const email = 'admin@growitate.com';
    const password = 'admin123';
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);
    
    let admin = await User.findOne({ email });
    if (admin) {
      admin.password_hash = password_hash;
      await admin.save();
      console.log('Admin password reset to: admin123');
    } else {
      admin = new User({
        name: 'System Admin',
        email,
        password_hash,
        role: 'admin',
        employee_id: 'ADMIN-001',
        department: 'Management'
      });
      await admin.save();
      console.log('Admin user created with password: admin123');
    }
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

resetAdmin();
