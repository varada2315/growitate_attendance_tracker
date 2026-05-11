import express from 'express';
import { auth, AuthRequest } from '../middleware/auth';
import LeaveRequest from '../models/LeaveRequest';

const router = express.Router();

// Apply for leave (POST /api/leaves)
router.post('/', auth, async (req: AuthRequest, res) => {
  try {
    const { date, type, reason } = req.body;
    const leave = new LeaveRequest({
      user_id: req.user?.id,
      date,
      type,
      reason,
      status: 'Pending'
    });
    await leave.save();
    res.status(201).json({ message: 'Leave request submitted', leave });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get my leave requests (GET /api/leaves/me)
router.get('/me', auth, async (req: AuthRequest, res) => {
  try {
    const leaves = await LeaveRequest.find({ user_id: req.user?.id }).sort({ created_at: -1 });
    res.json(leaves);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
