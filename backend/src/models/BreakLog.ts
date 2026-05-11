import mongoose, { Schema, Document } from 'mongoose';

export interface IBreakLog extends Document {
  attendance_id: mongoose.Types.ObjectId;
  break_start: Date;
  break_end?: Date;
  duration_mins: number;
}

const BreakLogSchema: Schema = new Schema({
  attendance_id: { type: Schema.Types.ObjectId, ref: 'AttendanceLog', required: true },
  break_start: { type: Date, required: true },
  break_end: { type: Date },
  duration_mins: { type: Number, default: 0 }
});

export default mongoose.model<IBreakLog>('BreakLog', BreakLogSchema);
