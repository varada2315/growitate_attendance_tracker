import { syncAttendanceToSheet } from './src/services/googleSheets';
import * as dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import User from './src/models/User';
import AttendanceLog from './src/models/AttendanceLog';

dotenv.config({ path: path.join(__dirname, '.env') });

async function testSync() {
  await mongoose.connect(process.env.MONGODB_URI!);
  
  const user = await User.findOne({ name: 'varada' });
  if (!user) {
    console.log('User varada not found');
    process.exit(1);
  }

  const log = await AttendanceLog.findOne({ user_id: user._id });
  if (!log) {
    console.log('No attendance log found for varada');
    // Create a dummy log for testing
    const dummyLog = {
        user_id: user._id,
        status: 'Active',
        login_time: new Date(),
    };
    console.log('Trying with dummy log...');
    await syncAttendanceToSheet(dummyLog, user);
  } else {
    console.log('Syncing existing log...');
    await syncAttendanceToSheet(log, user);
  }
  
  await mongoose.disconnect();
}

testSync();
