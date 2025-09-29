const Appointment = require('../models/Appointment');
const Token = require('../models/Token');
const Waitlist = require('../models/Waitlist');
const Patient = require('../models/Patient');
const User = require('../models/User');
const mongoose = require('mongoose');

// Generate token for appointment
const generateAppointmentToken = async (req, res) => {
  try {
    const { appointmentId, patientId, doctorId, date, timeSlot } = req.body;

    // Check if appointment exists
    let appointment;
    if (appointmentId) {
      appointment = await Appointment.findById(appointmentId)
        .populate('patient', 'name email')
        .populate('doctor', 'name email');
      
      if (!appointment) {
        return res.status(404).json({ message: 'Appointment not found' });
      }
    }

    // Get patient and doctor info
    const patient = appointment ? appointment.patient : await User.findById(patientId);
    const doctor = appointment ? appointment.doctor : await User.findById(doctorId);

    if (!patient || !doctor) {
      return res.status(404).json({ message: 'Patient or doctor not found' });
    }

    // Generate unique token number (001, 002, etc.)
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todaysTokenCount = await Token.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const tokenNumber = (todaysTokenCount + 1).toString().padStart(3, '0');
    const tokenString = `T${tokenNumber}`;

    // Create token
    const token = await Token.create({
      token: tokenString,
      patient: patient._id,
      doctor: doctor._id,
      appointment: appointmentId,
      date: appointment ? appointment.date : new Date(date),
      timeSlot: appointment ? appointment.timeSlot : timeSlot,
      status: 'generated',
      generatedBy: req.user.id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
    });

    // If this is from an appointment, update appointment status
    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, {
        'checkInStatus.hasToken': true,
        'checkInStatus.token': tokenString,
        'checkInStatus.tokenGeneratedAt': new Date()
      });
    }

    // Populate token with patient and doctor info
    await token.populate([
      { path: 'patient', select: 'name email phone' },
      { path: 'doctor', select: 'name email' },
      { path: 'appointment', select: 'date timeSlot reason' }
    ]);

    res.status(201).json({
      message: 'Token generated successfully',
      token: token
    });

  } catch (error) {
    console.error('Token generation error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Check-in patient with token
const checkInWithToken = async (req, res) => {
  try {
    const { token, method = 'manual', location = 'Reception' } = req.body;

    // Find token
    const tokenDoc = await Token.findOne({ token })
      .populate('patient', 'name email')
      .populate('doctor', 'name email');

    if (!tokenDoc) {
      return res.status(404).json({ message: 'Token not found' });
    }

    if (tokenDoc.status !== 'generated') {
      return res.status(400).json({ message: `Token already ${tokenDoc.status}` });
    }

    // Check if token is expired
    if (tokenDoc.expiresAt < new Date()) {
      tokenDoc.status = 'expired';
      await tokenDoc.save();
      return res.status(400).json({ message: 'Token has expired' });
    }

    // Update token status
    tokenDoc.status = 'checked-in';
    tokenDoc.checkedInAt = new Date();
    tokenDoc.checkInMethod = method;
    tokenDoc.checkInLocation = location;
    await tokenDoc.save();

    // Update appointment status if exists
    if (tokenDoc.appointment) {
      await Appointment.findByIdAndUpdate(tokenDoc.appointment, {
        'checkInStatus.isCheckedIn': true,
        'checkInStatus.checkInTime': new Date(),
        'checkInStatus.checkInMethod': method,
        'checkInStatus.lateArrival': false // You can add logic to check for lateness
      });
    }

    res.json({
      message: 'Patient checked in successfully',
      token: tokenDoc,
      patient: tokenDoc.patient,
      doctor: tokenDoc.doctor
    });

  } catch (error) {
    console.error('Check-in error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Get token status
const getTokenStatus = async (req, res) => {
  try {
    const { token } = req.params;

    const tokenDoc = await Token.findOne({ token })
      .populate('patient', 'name email phone')
      .populate('doctor', 'name email')
      .populate('appointment', 'date timeSlot reason');

    if (!tokenDoc) {
      return res.status(404).json({ message: 'Token not found' });
    }

    res.json({
      token: tokenDoc.token,
      status: tokenDoc.status,
      patient: tokenDoc.patient,
      doctor: tokenDoc.doctor,
      appointment: tokenDoc.appointment,
      generatedAt: tokenDoc.createdAt,
      expiresAt: tokenDoc.expiresAt,
      checkedInAt: tokenDoc.checkedInAt
    });

  } catch (error) {
    console.error('Token status error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Get today's tokens
const getTodayTokens = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const tokens = await Token.find({
      createdAt: { $gte: today, $lt: tomorrow }
    })
    .populate('patient', 'name email phone')
    .populate('doctor', 'name email')
    .populate('appointment', 'date timeSlot reason')
    .sort({ createdAt: 1 });

    res.json({
      date: today,
      totalTokens: tokens.length,
      tokens: tokens
    });

  } catch (error) {
    console.error('Get today tokens error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Cancel token
const cancelToken = async (req, res) => {
  try {
    const { token } = req.params;

    const tokenDoc = await Token.findOne({ token });

    if (!tokenDoc) {
      return res.status(404).json({ message: 'Token not found' });
    }

    if (tokenDoc.status === 'checked-in') {
      return res.status(400).json({ message: 'Cannot cancel already checked-in token' });
    }

    tokenDoc.status = 'cancelled';
    tokenDoc.cancelledAt = new Date();
    tokenDoc.cancelledBy = req.user.id;
    await tokenDoc.save();

    // If this was from an appointment, update appointment status
    if (tokenDoc.appointment) {
      await Appointment.findByIdAndUpdate(tokenDoc.appointment, {
        'checkInStatus.hasToken': false,
        'checkInStatus.token': null,
        'checkInStatus.tokenGeneratedAt': null
      });
    }

    res.json({ message: 'Token cancelled successfully' });

  } catch (error) {
    console.error('Cancel token error:', error);
    res.status(500).json({ message: error.message });
  }
};

// Process waitlist (move next patient from waitlist)
const processWaitlist = async (req, res) => {
  try {
    const { doctorId } = req.body;

    // Find the next patient in waitlist for this doctor
    const nextWaitlistEntry = await Waitlist.findOne({
      doctor: doctorId,
      status: 'waiting'
    }).sort({ position: 1 }).populate('patient doctor');

    if (!nextWaitlistEntry) {
      return res.status(404).json({ message: 'No patients in waitlist' });
    }

    // Generate token for waitlist patient
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const todaysTokenCount = await Token.countDocuments({
      createdAt: { $gte: today, $lt: tomorrow }
    });

    const tokenNumber = (todaysTokenCount + 1).toString().padStart(3, '0');
    const tokenString = `T${tokenNumber}`;

    // Create token for waitlist patient
    const token = await Token.create({
      token: tokenString,
      patient: nextWaitlistEntry.patient._id,
      doctor: nextWaitlistEntry.doctor._id,
      date: nextWaitlistEntry.requestedDate,
      timeSlot: nextWaitlistEntry.timeSlot,
      status: 'generated',
      fromWaitlist: true,
      waitlistEntry: nextWaitlistEntry._id,
      generatedBy: req.user.id,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });

    // Update waitlist entry
    nextWaitlistEntry.status = 'processed';
    nextWaitlistEntry.processedAt = new Date();
    nextWaitlistEntry.assignedToken = tokenString;
    await nextWaitlistEntry.save();

    // Update positions of remaining waitlist entries
    await Waitlist.updateMany(
      {
        doctor: doctorId,
        status: 'waiting',
        position: { $gt: nextWaitlistEntry.position }
      },
      { $inc: { position: -1 } }
    );

    await token.populate([
      { path: 'patient', select: 'name email phone' },
      { path: 'doctor', select: 'name email' }
    ]);

    res.json({
      message: 'Waitlist processed successfully',
      token: token,
      patient: token.patient,
      previousPosition: nextWaitlistEntry.position
    });

  } catch (error) {
    console.error('Process waitlist error:', error);
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  generateAppointmentToken,
  checkInWithToken,
  getTokenStatus,
  getTodayTokens,
  cancelToken,
  processWaitlist
};