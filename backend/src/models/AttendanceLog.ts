import mongoose, { Schema, Document } from 'mongoose';

export interface IAttendanceLog extends Document {
  user_id: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  login_time: Date;
  logout_time?: Date;
  total_active_mins: number;
  status: 'Active' | 'On Break' | 'Logged Out' | 'Absent' | 'On Leave' | 'WO';
}

const AttendanceLogSchema: Schema = new Schema({
  user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true }, // Format: YYYY-MM-DD
  login_time: { type: Date, required: true },
  logout_time: { type: Date },
  total_active_mins: { type: Number, default: 0 },
  status: { 
    type: String, 
    enum: ['Active', 'On Break', 'Logged Out', 'Absent', 'On Leave', 'WO'], 
    default: 'Active' 
  }
});

export default mongoose.model<IAttendanceLog>('AttendanceLog', AttendanceLogSchema);
