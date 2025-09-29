// const mongoose = require('mongoose');

// const appointmentSchema = new mongoose.Schema({
//   patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
//   doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
//   date: { type: Date, required: true },
//   timeSlot: { type: String, required: true }, // Changed from 'time' to 'timeSlot' for consistency
//   type: { type: String, enum: ['consultation', 'follow-up', 'emergency'], default: 'consultation' },
//   status: { type: String, enum: ['scheduled', 'completed', 'cancelled', 'no-show'], default: 'scheduled' },
//   reason: String, // Changed from 'symptoms' to 'reason' for consistency
//   notes: String,
//   prescription: String,
//   diagnosis: String,
//   checkInStatus: {
//     isCheckedIn: { type: Boolean, default: false },
//     checkInTime: Date,
//     checkInMethod: { type: String, enum: ['online', 'biometric', 'rfid'] },
//     lateArrival: { type: Boolean, default: false }
//   },
//   attendanceAlert: {
//     sent: { type: Boolean, default: false },
//     sentAt: Date,
//     type: { type: String, enum: ['reminder', 'missed', 'follow-up'] }
//   },
//   waitlistPosition: Number,
//   coursePrerequisites: [{
//     course: String,
//     completed: Boolean,
//     completionDate: Date
//   }]
// }, { timestamps: true });

// module.exports = mongoose.model('Appointment', appointmentSchema);


const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  patient: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  doctor: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  date: { 
    type: Date, 
    required: true 
  },
  timeSlot: { 
    type: String, 
    required: true 
  },
  type: { 
    type: String, 
    enum: ['consultation', 'follow-up', 'emergency', 'check-up'], 
    default: 'consultation' 
  },
  status: { 
    type: String, 
    enum: ['scheduled', 'completed', 'cancelled', 'no-show'], 
    default: 'scheduled' 
  },
  reason: String,
  notes: String,
  prescription: String,
  diagnosis: String,
  checkInStatus: {
    isCheckedIn: { type: Boolean, default: false },
    checkInTime: Date,
    checkInMethod: { type: String, enum: ['online', 'biometric', 'rfid'] },
    lateArrival: { type: Boolean, default: false }
  }
}, { 
  timestamps: true 
});

// Indexes for better performance
appointmentSchema.index({ doctor: 1, date: 1 });
appointmentSchema.index({ patient: 1, date: 1 });
appointmentSchema.index({ status: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);