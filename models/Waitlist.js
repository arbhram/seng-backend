const mongoose = require('mongoose');

const WaitlistSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
  requestedDate: { type: Date, required: true },
  timeSlot: String,
  priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
  status: { type: String, enum: ['waiting', 'notified', 'booked', 'expired'], default: 'waiting' },
  position: Number,
  reason: String,
  notificationSent: { type: Boolean, default: false },
  notificationDate: Date,
  expiryDate: Date,
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Waitlist', WaitlistSchema);