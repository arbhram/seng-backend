const mongoose = require('mongoose');

const AttendanceSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
  checkInTime: Date,
  checkOutTime: Date,
  method: { type: String, enum: ['online', 'biometric', 'rfid'], required: true },
  location: String,
  deviceId: String,
  status: { type: String, enum: ['present', 'late', 'absent'], default: 'present' },
  notes: String,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Attendance', AttendanceSchema);