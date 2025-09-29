const mongoose = require('mongoose');

const tokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
    unique: true
  },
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
  appointment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  },
  date: {
    type: Date,
    required: true
  },
  timeSlot: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['generated', 'checked-in', 'cancelled', 'expired', 'no-show'],
    default: 'generated'
  },
  generatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  checkedInAt: Date,
  checkInMethod: {
    type: String,
    enum: ['manual', 'qr-code', 'biometric', 'rfid']
  },
  checkInLocation: String,
  cancelledAt: Date,
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  fromWaitlist: {
    type: Boolean,
    default: false
  },
  waitlistEntry: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Waitlist'
  },
  expiresAt: {
    type: Date,
    required: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
tokenSchema.index({ token: 1 });
tokenSchema.index({ patient: 1 });
tokenSchema.index({ doctor: 1 });
tokenSchema.index({ status: 1 });
tokenSchema.index({ createdAt: 1 });
tokenSchema.index({ expiresAt: 1 });

// Pre-save middleware to ensure token uniqueness
tokenSchema.pre('save', async function(next) {
  if (this.isNew) {
    const existingToken = await mongoose.model('Token').findOne({ token: this.token });
    if (existingToken) {
      const error = new Error('Token already exists');
      return next(error);
    }
  }
  next();
});

module.exports = mongoose.model('Token', tokenSchema);