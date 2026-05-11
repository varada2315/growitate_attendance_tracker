const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, 'backend', '.env') });

const UserSchema = new mongoose.Schema({
  name: String,
  email: String,
  role: String,
  employee_id: String
});

const User = mongoose.model('User', UserSchema);

const checkDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
    console.log('Connecting to:', uri);
    await mongoose.connect(uri);
    const users = await User.find({});
    console.log('Users count:', users.length);
    console.log('Users:', JSON.stringify(users.map(u => ({ name: u.name, email: u.email, role: u.role, employee_id: u.employee_id })), null, 2));
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
};

checkDB();
