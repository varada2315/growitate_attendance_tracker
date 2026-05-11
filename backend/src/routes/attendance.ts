import express from 'express';
import { auth, AuthRequest } from '../middleware/auth';
import AttendanceLog from '../models/AttendanceLog';
import BreakLog from '../models/BreakLog';
import User from '../models/User';
import { format } from 'date-fns';
import { syncAttendanceToSheet } from '../services/googleSheets';

const router = express.Router();

const getTodayString = () => format(new Date(), 'yyyy-MM-dd');

const statusMap: Record<string, string> = {
  'Active': 'active',
  'On Break': 'break',
  'Logged Out': 'out',
  'Absent': 'absent',
  'On Leave': 'leave',
  'WO': 'wo'
};

// Login (Punch In)
router.post('/login', auth, async (req: AuthRequest, res) => {
  try {
    const today = getTodayString();
    let log = await AttendanceLog.findOne({ user_id: req.user?.id, date: today });
    
    if (log) {
      if (log.status === 'Logged Out') {
        log.status = 'Active';
        log.logout_time = undefined;
        // Optionally update login_time if we want the latest login to be the "start"
        // log.login_time = new Date(); 
        await log.save();
        return res.json({ message: 'Session resumed', log });
      }
      return res.json({ message: 'Already logged in', log });
    }

    log = new AttendanceLog({
      user_id: req.user?.id,
      date: today,
      login_time: new Date(),
      status: 'Active'
    });

    await log.save();

    // Sync to Google Sheets in background
    User.findById(req.user?.id).then(user => {
      if (user) syncAttendanceToSheet(log, user);
    });

    res.status(201).json({ message: 'Logged in successfully', log });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get today's attendance status
router.get('/today', auth, async (req: AuthRequest, res) => {
  try {
    const today = getTodayString();
    const log = await AttendanceLog.findOne({ user_id: req.user?.id, date: today });
    
    if (!log) {
      return res.json({ log: null });
    }

    const breaks = await BreakLog.find({ attendance_id: log._id });

    // Calculate active duration in minutes (if currently active)
    let activeDurationMins = log.total_active_mins;
    if (log.status === 'Active') {
      const now = new Date();
      const diffMs = now.getTime() - log.login_time.getTime();
      let totalMins = Math.floor(diffMs / 60000);
      const breakMins = breaks.reduce((acc, b) => acc + b.duration_mins, 0);
      
      const ongoingBreak = breaks.find(b => !b.break_end);
      if (ongoingBreak) {
         const bDiff = now.getTime() - ongoingBreak.break_start.getTime();
         totalMins -= Math.floor(bDiff / 60000);
      }
      activeDurationMins = totalMins - breakMins;
    }

    res.json({ 
      log: { ...log.toObject(), status: statusMap[log.status] || 'out' }, 
      breaks, 
      activeDurationMins 
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get my attendance history (format for dashboard)
router.get('/me', auth, async (req: AuthRequest, res) => {
  try {
    const logs = await AttendanceLog.find({ user_id: req.user?.id }).sort({ date: -1 }).limit(30);
    const breaks = await BreakLog.find({ attendance_id: { $in: logs.map(l => l._id) } });

    const formatted = logs.map(log => {
      const userBreaks = breaks.filter(b => b.attendance_id.toString() === log.id);
      return {
        date: log.date,
        login: log.login_time ? format(log.login_time, 'hh:mm a') : '—',
        logout: log.logout_time ? format(log.logout_time, 'hh:mm a') : '—',
        breaks: userBreaks.length,
        activeHrs: (log.total_active_mins / 60).toFixed(1),
        status: log.status === 'On Leave' ? 'L' : log.status === 'Logged Out' ? 'P' : 'Active'
      };
    });

    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Start break
router.post('/break/start', auth, async (req: AuthRequest, res) => {
  try {
    const today = getTodayString();
    const log = await AttendanceLog.findOne({ user_id: req.user?.id, date: today });
    
    if (!log) return res.status(400).json({ message: 'No active session' });
    if (log.status === 'On Break') return res.status(400).json({ message: 'Already on break' });

    const newBreak = new BreakLog({
      attendance_id: log._id,
      break_start: new Date()
    });
    await newBreak.save();

    log.status = 'On Break';
    await log.save();

    res.json({ message: 'Break started', break: newBreak });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// End break
router.post('/break/end', auth, async (req: AuthRequest, res) => {
  try {
    const today = getTodayString();
    const log = await AttendanceLog.findOne({ user_id: req.user?.id, date: today });
    
    if (!log) return res.status(400).json({ message: 'No active session' });
    if (log.status !== 'On Break') return res.status(400).json({ message: 'Not on break' });

    const activeBreak = await BreakLog.findOne({ attendance_id: log._id, break_end: null });
    if (!activeBreak) return res.status(400).json({ message: 'No active break found' });

    activeBreak.break_end = new Date();
    const diffMs = activeBreak.break_end.getTime() - activeBreak.break_start.getTime();
    activeBreak.duration_mins = Math.floor(diffMs / 60000);
    await activeBreak.save();

    log.status = 'Active';
    await log.save();

    res.json({ message: 'Break ended', break: activeBreak });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Logout
router.post('/logout', auth, async (req: AuthRequest, res) => {
  try {
    const today = getTodayString();
    const log = await AttendanceLog.findOne({ user_id: req.user?.id, date: today });
    
    if (!log) return res.status(400).json({ message: 'No active session' });

    if (log.status === 'On Break') {
      const activeBreak = await BreakLog.findOne({ attendance_id: log._id, break_end: null });
      if (activeBreak) {
        activeBreak.break_end = new Date();
        activeBreak.duration_mins = Math.floor((activeBreak.break_end.getTime() - activeBreak.break_start.getTime()) / 60000);
        await activeBreak.save();
      }
    }

    log.logout_time = new Date();
    log.status = 'Logged Out';

    const breaks = await BreakLog.find({ attendance_id: log._id });
    const breakMins = breaks.reduce((acc, b) => acc + b.duration_mins, 0);
    const totalMs = log.logout_time.getTime() - log.login_time.getTime();
    log.total_active_mins = Math.floor(totalMs / 60000) - breakMins;
    
    await log.save();

    // Sync to Google Sheets in background
    User.findById(req.user?.id).then(user => {
      if (user) syncAttendanceToSheet(log, user);
    });

    res.json({ message: 'Logged out successfully', log });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

export default router;
