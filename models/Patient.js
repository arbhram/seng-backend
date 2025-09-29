const mongoose = require('mongoose');

const PatientSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  patientId: { 
    type: String, 
    unique: true, 
    required: true 
  },
  dateOfBirth: Date,
  gender: { type: String, enum: ['Male', 'Female', 'Other'] },
  emergencyContact: {
    name: String,
    phone: String,
    relationship: String
  },
  medicalHistory: [{
    condition: String,
    diagnosis: String,
    treatment: String,
    date: Date
  }],
  allergies: [String],
  currentMedications: [String],
  insuranceInfo: {
    provider: String,
    policyNumber: String,
    groupNumber: String
  },
  treatmentHistory: [{
    condition: String,
    diagnosis: String,
    treatment: String,
    doctorName: String,
    treatmentDate: Date,
    followUpRequired: Boolean,
    notes: String
  }],
  disciplinaryRecords: [{
    incident: String,
    date: Date,
    action: String,
    resolved: { type: Boolean, default: false }
  }],
  attendanceTracking: {
    totalAppointments: { type: Number, default: 0 },
    attendedAppointments: { type: Number, default: 0 },
    missedAppointments: { type: Number, default: 0 },
    attendanceRate: { type: Number, default: 100 }
  },
  checkInHistory: [{
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    checkInTime: Date,
    checkInMethod: { type: String, enum: ['online', 'biometric', 'rfid'] },
    location: String
  }],
  waitlistEntries: [{
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Changed to User
    requestedDate: Date,
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: ['waiting', 'notified', 'expired'], default: 'waiting' },
    createdAt: { type: Date, default: Date.now }
  }]
}, { 
  timestamps: true 
});

module.exports = mongoose.model('Patient', PatientSchema);