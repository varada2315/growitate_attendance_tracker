import mongoose, { Schema, Document } from 'mongoose';

export interface ILeaveRequest extends Document {
  user_id: mongoose.Types.ObjectId;
  date: string; // YYYY-MM-DD
  type: 'Sick' | 'Casual' | 'WFH';
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  admin_comment?: string;
  created_at: Date;
}

const LeaveRequestSchema: Schema = new Schema({
  user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true },
  type: { type: String, enum: ['Sick', 'Casual', 'WFH'], required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  admin_comment: { type: String },
  created_at: { type: Date, default: Date.now }
});

export default mongoose.model<ILeaveRequest>('LeaveRequest', LeaveRequestSchema);
