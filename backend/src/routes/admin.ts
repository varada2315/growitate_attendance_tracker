import express from 'express';
import { adminAuth } from '../middleware/auth';
import User from '../models/User';
import AttendanceLog from '../models/AttendanceLog';
import BreakLog from '../models/BreakLog';
import LeaveRequest from '../models/LeaveRequest';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, isSunday, subWeeks } from 'date-fns';
import * as xlsx from 'xlsx';
import { syncAllForDay } from '../services/googleSheets';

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

// Admin Dashboard - Live status (GET /api/admin/today)
router.get('/today', adminAuth, async (req, res) => {
  try {
    const today = getTodayString();
    const users = await User.find({ role: 'user' });
    const logs = await AttendanceLog.find({ date: today }).sort({ login_time: -1 });
    const breaks = await BreakLog.find({ attendance_id: { $in: logs.map(l => l._id) } });
    const leaves = await LeaveRequest.find({ date: today, status: 'Approved' });

    const dashboardData = users.map(user => {
      const userLog = logs.find(l => l.user_id.toString() === user.id);
      const userBreaks = userLog ? breaks.filter(b => b.attendance_id.toString() === userLog.id) : [];
      const userLeave = leaves.find(l => l.user_id.toString() === user.id);

      let status = 'absent';
      if (userLeave) status = 'leave';
      if (userLog) status = statusMap[userLog.status] || 'out';
      if (!userLog && !userLeave && isSunday(new Date())) status = 'wo';

      let activeDurationMins = 0;
      if (userLog) {
        activeDurationMins = userLog.total_active_mins;
        if (userLog.status === 'Active') {
          const now = new Date();
          const diffMs = now.getTime() - userLog.login_time.getTime();
          let totalMins = Math.floor(diffMs / 60000);
          const breakMins = userBreaks.reduce((acc, b) => acc + b.duration_mins, 0);
          const ongoingBreak = userBreaks.find(b => !b.break_end);
          if (ongoingBreak) {
             const bDiff = now.getTime() - ongoingBreak.break_start.getTime();
             totalMins -= Math.floor(bDiff / 60000);
          }
          activeDurationMins = totalMins - breakMins;
        }
      }

      return {
        id: user.id,
        name: user.name,
        employee_id: user.employee_id,
        status,
        loginTime: userLog?.login_time ? format(userLog.login_time, 'hh:mm a') : null,
        activeDuration: (activeDurationMins / 60).toFixed(1) + 'h',
        breaks: userBreaks.length,
        department: user.department
      };
    });

    res.json(dashboardData);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Weekly Analytics (GET /api/admin/analytics/weekly)
router.get('/analytics/weekly', adminAuth, async (req, res) => {
  try {
    const { week } = req.query; // 'current' or 'previous'
    let today = new Date();
    if (week === 'previous') today = subWeeks(today, 1);

    const start = startOfWeek(today, { weekStartsOn: 1 }); // Monday
    const end = endOfWeek(today, { weekStartsOn: 1 }); // Sunday
    const daysInterval = eachDayOfInterval({ start, end });

    const users = await User.find({ role: 'user' });
    const logs = await AttendanceLog.find({ 
      date: { $gte: format(start, 'yyyy-MM-dd'), $lte: format(end, 'yyyy-MM-dd') }
    });

    const analytics = users.map(user => {
      const userLogs = logs.filter(l => l.user_id.toString() === user.id);
      
      const days: string[] = [];
      const hours: number[] = [];
      let totalPresent = 0;
      let totalHrs = 0;
      let leaves = 0;

      daysInterval.forEach(date => {
        const dateStr = format(date, 'yyyy-MM-dd');
        const log = userLogs.find(l => l.date === dateStr);
        
        if (isSunday(date)) {
          days.push('WO');
          hours.push(0);
        } else if (log) {
          if (log.status === 'On Leave') {
            days.push('L');
            hours.push(0);
            leaves++;
          } else {
            days.push('P');
            const h = log.total_active_mins / 60;
            hours.push(Number(h.toFixed(1)));
            totalHrs += h;
            totalPresent++;
          }
        } else {
          days.push('A');
          hours.push(0);
        }
      });

      const avgHrs = totalPresent > 0 ? (totalHrs / totalPresent) : 0;

      return {
        id: user.id,
        name: user.name,
        days,
        hours,
        totalPresent,
        totalHrs: totalHrs.toFixed(1),
        avgHrs: avgHrs.toFixed(1),
        leaves
      };
    });

    res.json(analytics);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Get pending leaves
router.get('/leaves', adminAuth, async (req, res) => {
  try {
    const leaves = await LeaveRequest.find().populate('user_id', 'name employee_id').sort({ created_at: -1 });
    const formatted = leaves.map(l => ({
      id: l._id,
      employeeName: (l.user_id as any)?.name,
      date: l.date,
      type: l.type,
      reason: l.reason,
      status: l.status.toLowerCase(),
      adminComment: l.admin_comment
    }));
    res.json(formatted);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Approve Leave
router.post('/leaves/:id/approve', adminAuth, async (req, res) => {
  try {
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });
    leave.status = 'Approved';
    leave.admin_comment = req.body.comment;
    await leave.save();

    // Create log for approved leave
    let log = await AttendanceLog.findOne({ user_id: leave.user_id, date: leave.date });
    if (!log) {
      log = new AttendanceLog({
        user_id: leave.user_id,
        date: leave.date,
        status: 'On Leave',
        login_time: new Date(`${leave.date}T00:00:00Z`),
        total_active_mins: 540 // 9h
      });
      await log.save();
    }

    res.json({ message: 'Leave approved' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Reject Leave
router.post('/leaves/:id/reject', adminAuth, async (req, res) => {
  try {
    const leave = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ message: 'Leave request not found' });
    leave.status = 'Rejected';
    leave.admin_comment = req.body.comment;
    await leave.save();
    res.json({ message: 'Leave rejected' });
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Export Data
router.get('/export', adminAuth, async (req, res) => {
  try {
    const { type, from, to } = req.query;
    let start = new Date();
    let end = new Date();

    if (type === 'week') {
      start = startOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 });
      end = endOfWeek(start, { weekStartsOn: 1 });
    } else if (type === 'month') {
      // simplified
      start = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);
      end = new Date(new Date().getFullYear(), new Date().getMonth(), 0);
    } else if (from && to) {
      start = new Date(from as string);
      end = new Date(to as string);
    }

    const users = await User.find({ role: 'user' });
    const logs = await AttendanceLog.find({ 
       date: { $gte: format(start, 'yyyy-MM-dd'), $lte: format(end, 'yyyy-MM-dd') }
    });

    const wb = xlsx.utils.book_new();
    const data = users.map(u => {
      const userLogs = logs.filter(l => l.user_id.toString() === u.id);
      return {
        'BDE Name': u.name,
        'Employee ID': u.employee_id,
        'Days Present': userLogs.filter(l => l.status !== 'On Leave').length,
        'Total Hours': (userLogs.reduce((s, l) => s + l.total_active_mins, 0) / 60).toFixed(1)
      };
    });
    
    const ws = xlsx.utils.json_to_sheet(data);
    xlsx.utils.book_append_sheet(wb, ws, 'Attendance');
    const buffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });
    res.setHeader('Content-Disposition', 'attachment; filename="attendance.xlsx"');
    res.send(buffer);
  } catch (error) {
    res.status(500).json({ message: 'Server error' });
  }
});

// Manual Sync to Google Sheets
router.post('/sync-sheets', adminAuth, async (req, res) => {
  try {
    const today = getTodayString();
    await syncAllForDay(today);
    res.json({ message: 'Google Sheets sync completed successfully' });
  } catch (error) {
    console.error('Manual sync error:', error);
    res.status(500).json({ message: 'Sync failed' });
  }
});

export default router;
