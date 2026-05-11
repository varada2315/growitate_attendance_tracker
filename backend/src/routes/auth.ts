import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from '../models/User';
import AttendanceLog from '../models/AttendanceLog';
import { format } from 'date-fns';
import { getSheetsClient, ensureUserAndDates } from '../services/googleSheets';

const router = express.Router();

const registerHandler = async (req: any, res: any) => {
  try {
    const { name, email, password, role, employeeId, employee_id, department } = req.body;
    const finalEmployeeId = employeeId || employee_id;

    const existingUser = await User.findOne({ $or: [{ email }, { employee_id: finalEmployeeId }] });
    if (existingUser) {
      return res.status(400).json({ message: 'User with email or employee ID already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash(password, salt);

    const user = new User({
      name,
      email,
      password_hash,
      role: role || 'user',
      employee_id: finalEmployeeId,
      department
    });

    await user.save();
    
    // Auto-add to Google Sheets if user role
    if (user.role === 'user') {
      try {
        const sheets = await getSheetsClient();
        const sid = process.env.GOOGLE_SHEETS_ID;
        if (sid) {
          await ensureUserAndDates(sheets, sid, user);
          console.log(`User ${user.name} auto-added to sheets upon signup`);
        }
      } catch (err) {
        console.error('Failed to auto-add user to sheets on signup:', err);
      }
    }

    // After signup, we also want to return a token just like login
    const payload = { user: { id: user.id, role: user.role } };
    const token = jwt.sign(payload, process.env.JWT_SECRET || 'secret', { expiresIn: '8h' });

    res.status(201).json({ 
      token, 
      user: { id: user.id, name: user.name, email: user.email, role: user.role, employee_id: user.employee_id, department: user.department } 
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

router.post('/register', registerHandler);
router.post('/signup', registerHandler);

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const payload = {
      user: {
        id: user.id,
        role: user.role
      }
    };

    const token = jwt.sign(
      payload,
      process.env.JWT_SECRET || 'secret',
      { expiresIn: '8h' }
    );

    res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, employee_id: user.employee_id, department: user.department } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
