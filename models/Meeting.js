import mongoose from 'mongoose';

const MeetingSchema = new mongoose.Schema(
  {
    startupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Startup',
      required: true,
      index: true,
    },
    founderUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    investorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Investor',
      required: true,
      index: true,
    },
    investorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    date: {
      type: String, // YYYY-MM-DD
      required: true,
      index: true,
    },
    startTime: {
      type: String, // HH:mm (24h)
      required: true,
    },
    endTime: {
      type: String, // HH:mm (24h)
      required: true,
    },
    duration: {
      type: Number,
      default: 30, // in minutes
    },
    agenda: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      enum: ['Pending', 'Accepted', 'Rejected', 'Cancelled', 'Completed'],
      default: 'Pending',
      index: true,
    },
    meetingLink: {
      type: String,
      default: '',
    },
    rejectionReason: {
      type: String,
      default: '',
    },
    cancellationReason: {
      type: String,
      default: '',
    },
  },
  { timestamps: true }
);

// Unique index closes the race where two overlapping requests with the same
// investor, date, and start time both pass the pre-check before either inserts.
MeetingSchema.index({ investorId: 1, date: 1, startTime: 1 }, { unique: true });

export default mongoose.models.Meeting || mongoose.model('Meeting', MeetingSchema);

