const mongoose = require('mongoose');

const healthRecordSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  vitals: {
    bloodPressure: String,
    temperature: Number,
    heartRate: Number,
    weight: Number,
    height: Number
  },
  symptoms: [String],
  diagnosis: String,
  treatment: String,
  medications: [{
    name: String,
    dosage: String,
    frequency: String,
    duration: String
  }],
  labResults: String,
  notes: String,
  nextVisit: Date
}, { timestamps: true });

module.exports = mongoose.model('HealthRecord', healthRecordSchema);