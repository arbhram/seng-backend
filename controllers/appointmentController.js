const Appointment = require('../models/Appointment');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const mongoose = require('mongoose');

// Helper function to generate time slots
const generateTimeSlots = () => {
  try {
    const slots = [];
    for (let hour = 9; hour <= 17; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push(timeString);
      }
    }
    return slots;
  } catch (error) {
    console.error('Error generating time slots:', error);
    throw new Error('Failed to generate time slots');
  }
};

// Validation helper functions
const validateRequiredFields = (fields, requiredFields) => {
  const missingFields = requiredFields.filter(field => !fields[field]);
  if (missingFields.length > 0) {
    throw new Error(`Missing required fields: ${missingFields.join(', ')}`);
  }
};

const validateObjectId = (id, fieldName = 'ID') => {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new Error(`Invalid ${fieldName} format`);
  }
};

const validateDate = (dateString, fieldName = 'date') => {
  const date = new Date(dateString);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid ${fieldName} format`);
  }
  return date;
};

const validateTimeSlot = (timeSlot) => {
  const timeRegex = /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(timeSlot)) {
    throw new Error('Invalid time slot format. Use HH:MM format');
  }
};

// Book appointment
const bookAppointment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { doctorId, date, timeSlot, type, reason } = req.body;
    
    // Validate required fields
    try {
      validateRequiredFields({ doctorId, date, timeSlot }, ['doctorId', 'date', 'timeSlot']);
      validateObjectId(doctorId, 'Doctor ID');
      validateObjectId(req.user.id, 'User ID');
      validateDate(date);
      validateTimeSlot(timeSlot);
    } catch (validationError) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }

    // Check if doctor exists and is active
    const doctor = await User.findOne({ 
      _id: doctorId, 
      role: 'doctor', 
      isActive: true 
    }).session(session);
    
    if (!doctor) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ 
        success: false,
        message: 'Doctor not found or inactive' 
      });
    }

    // Validate appointment date (cannot be in the past)
    const appointmentDate = new Date(date);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    if (appointmentDate < today) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Cannot book appointment for past dates' 
      });
    }

    // Check if slot is already booked
    const existingAppointment = await Appointment.findOne({
      doctor: doctorId,
      date: appointmentDate,
      timeSlot: timeSlot,
      status: { $in: ['scheduled', 'completed'] }
    }).session(session);

    if (existingAppointment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'This time slot is already booked' 
      });
    }

    const appointment = await Appointment.create([{
      patient: req.user.id,
      doctor: doctorId,
      date: appointmentDate,
      timeSlot,
      type: type || 'consultation',
      reason: reason || '',
      status: 'scheduled'
    }], { session });

    await appointment[0].populate([
      { path: 'patient', select: 'name email phone' },
      { path: 'doctor', select: 'name email specialization' }
    ]);

    await session.commitTransaction();
    session.endSession();

    res.status(201).json({
      success: true,
      message: 'Appointment booked successfully',
      appointment: appointment[0]
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Book appointment error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        success: false,
        message: 'Validation error',
        error: error.message 
      });
    }
    
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false,
        message: 'Duplicate appointment detected' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: 'Error booking appointment',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Get appointments with date filter
const getAppointments = async (req, res) => {
  try {
    let filter = {};
    
    // Role-based filtering
    if (req.user.role === 'patient') {
      filter.patient = req.user.id;
    } else if (req.user.role === 'doctor') {
      filter.doctor = req.user.id;
    }

    // Add date filter if provided
    if (req.query.date) {
      try {
        validateDate(req.query.date, 'query date');
        const startDate = new Date(req.query.date);
        startDate.setHours(0, 0, 0, 0);
        
        const endDate = new Date(req.query.date);
        endDate.setHours(23, 59, 59, 999);
        
        filter.date = {
          $gte: startDate,
          $lte: endDate
        };
      } catch (validationError) {
        return res.status(400).json({ 
          success: false,
          message: validationError.message 
        });
      }
    }

    // Add status filter if provided
    if (req.query.status) {
      const validStatuses = ['scheduled', 'completed', 'cancelled', 'no-show'];
      if (!validStatuses.includes(req.query.status)) {
        return res.status(400).json({ 
          success: false,
          message: 'Invalid status value. Valid values: scheduled, completed, cancelled, no-show' 
        });
      }
      filter.status = req.query.status;
    }

    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (page < 1 || limit < 1 || limit > 100) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid pagination parameters' 
      });
    }

    const appointments = await Appointment.find(filter)
      .populate('patient', 'name email phone')
      .populate('doctor', 'name email specialization')
      .sort({ date: 1, timeSlot: 1 })
      .skip(skip)
      .limit(limit);

    const total = await Appointment.countDocuments(filter);

    res.json({
      success: true,
      count: appointments.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      appointments
    });
  } catch (error) {
    console.error('Get appointments error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching appointments',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Update appointment
const updateAppointment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    
    // Validate appointment ID
    try {
      validateObjectId(id, 'Appointment ID');
    } catch (validationError) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }

    // Check if appointment exists
    const existingAppointment = await Appointment.findById(id).session(session);
    if (!existingAppointment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ 
        success: false,
        message: 'Appointment not found' 
      });
    }

    // Check permissions
    if (req.user.role === 'patient' && existingAppointment.patient.toString() !== req.user.id) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized to update this appointment' 
      });
    }

    // Prevent updating completed or cancelled appointments
    if (['completed', 'cancelled'].includes(existingAppointment.status)) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Cannot update completed or cancelled appointments' 
      });
    }

    // Prevent updating doctor or patient ID
    const updateData = { ...req.body };
    delete updateData.doctor;
    delete updateData.patient;

    // Validate update data
    if (updateData.date) {
      try {
        validateDate(updateData.date);
        const appointmentDate = new Date(updateData.date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (appointmentDate < today) {
          throw new Error('Cannot reschedule appointment to past date');
        }
      } catch (validationError) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ 
          success: false,
          message: validationError.message 
        });
      }
    }

    if (updateData.timeSlot) {
      try {
        validateTimeSlot(updateData.timeSlot);
      } catch (validationError) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ 
          success: false,
          message: validationError.message 
        });
      }
    }

    // If updating date/time, check for conflicts
    if (updateData.date || updateData.timeSlot) {
      const targetDate = updateData.date ? new Date(updateData.date) : existingAppointment.date;
      const targetTimeSlot = updateData.timeSlot || existingAppointment.timeSlot;

      const conflictingAppointment = await Appointment.findOne({
        doctor: existingAppointment.doctor,
        date: targetDate,
        timeSlot: targetTimeSlot,
        _id: { $ne: id },
        status: { $in: ['scheduled', 'completed'] }
      }).session(session);

      if (conflictingAppointment) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({ 
          success: false,
          message: 'Time slot conflict with another appointment' 
        });
      }
    }

    const appointment = await Appointment.findByIdAndUpdate(
      id,
      updateData,
      { new: true, runValidators: true, session }
    ).populate([
      { path: 'patient', select: 'name email phone' },
      { path: 'doctor', select: 'name email specialization' }
    ]);

    if (!appointment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ 
        success: false,
        message: 'Appointment not found after update' 
      });
    }

    await session.commitTransaction();
    session.endSession();

    res.json({
      success: true,
      message: 'Appointment updated successfully',
      appointment
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Update appointment error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        success: false,
        message: 'Validation error',
        error: error.message 
      });
    }
    
    if (error.code === 11000) {
      return res.status(400).json({ 
        success: false,
        message: 'Duplicate appointment detected' 
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: 'Error updating appointment',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Cancel appointment
const cancelAppointment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { id } = req.params;
    
    // Validate appointment ID
    try {
      validateObjectId(id, 'Appointment ID');
    } catch (validationError) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }

    const appointment = await Appointment.findById(id).session(session);
    if (!appointment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ 
        success: false,
        message: 'Appointment not found' 
      });
    }

    // Check permissions
    if (req.user.role === 'patient' && appointment.patient.toString() !== req.user.id) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized to cancel this appointment' 
      });
    }

    // Prevent cancelling already completed or cancelled appointments
    if (appointment.status === 'completed') {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Cannot cancel completed appointment' 
      });
    }

    if (appointment.status === 'cancelled') {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Appointment is already cancelled' 
      });
    }

    appointment.status = 'cancelled';
    appointment.cancelledAt = new Date();
    appointment.cancelledBy = req.user.id;
    
    await appointment.save({ session });

    await session.commitTransaction();
    session.endSession();

    res.json({ 
      success: true,
      message: 'Appointment cancelled successfully',
      appointment 
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Cancel appointment error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error cancelling appointment',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Get doctors
const getDoctors = async (req, res) => {
  try {
    // Pagination
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    if (page < 1 || limit < 1 || limit > 100) {
      return res.status(400).json({ 
        success: false,
        message: 'Invalid pagination parameters' 
      });
    }

    // Specialty filter
    const specialtyFilter = req.query.specialty ? { 
      specialization: new RegExp(req.query.specialty, 'i') 
    } : {};

    const doctors = await User.find({ 
      role: 'doctor', 
      isActive: true,
      ...specialtyFilter
    })
    .select('name email specialization department phone profile')
    .skip(skip)
    .limit(limit);
    
    const total = await User.countDocuments({ 
      role: 'doctor', 
      isActive: true,
      ...specialtyFilter
    });

    res.json({
      success: true,
      count: doctors.length,
      total,
      page,
      pages: Math.ceil(total / limit),
      doctors
    });
  } catch (error) {
    console.error('Get doctors error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching doctors',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Check-in for appointment
const checkInAppointment = async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { appointmentId, method = 'online', deviceId, location = 'Main Hospital' } = req.body;
    
    // Validate required fields
    try {
      validateRequiredFields({ appointmentId }, ['appointmentId']);
      validateObjectId(appointmentId, 'Appointment ID');
    } catch (validationError) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }

    const appointment = await Appointment.findById(appointmentId)
      .populate('patient', 'name email phone')
      .populate('doctor', 'name email specialization')
      .session(session);
      
    if (!appointment) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ 
        success: false,
        message: 'Appointment not found' 
      });
    }

    // Check if appointment belongs to the user (if patient role)
    if (req.user.role === 'patient' && appointment.patient._id.toString() !== req.user.id) {
      await session.abortTransaction();
      session.endSession();
      return res.status(403).json({ 
        success: false,
        message: 'Unauthorized' 
      });
    }

    // Check if appointment is scheduled
    if (appointment.status !== 'scheduled') {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: `Cannot check in for ${appointment.status} appointment` 
      });
    }

    // Check if already checked in
    if (appointment.checkInStatus && appointment.checkInStatus.isCheckedIn) {
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Already checked in' 
      });
    }
    
    const checkInTime = new Date();
    const appointmentDate = new Date(appointment.date);
    const [hours, minutes] = appointment.timeSlot.split(':');
    appointmentDate.setHours(parseInt(hours), parseInt(minutes), 0, 0);
    
    // Validate check-in time (cannot check in before appointment date)
    if (checkInTime < new Date(appointmentDate.getTime() - 60 * 60000)) { // 1 hour before
      await session.abortTransaction();
      session.endSession();
      return res.status(400).json({ 
        success: false,
        message: 'Cannot check in more than 1 hour before appointment' 
      });
    }
    
    const isLate = checkInTime > new Date(appointmentDate.getTime() + 15 * 60000); // 15 minutes grace period
    
    // Create attendance record
    const attendance = await Attendance.create([{
      patient: appointment.patient._id,
      appointment: appointmentId,
      checkInTime,
      method,
      deviceId,
      location,
      status: isLate ? 'late' : 'present'
    }], { session });
    
    // Update appointment check-in status
    appointment.checkInStatus = {
      isCheckedIn: true,
      checkInTime: checkInTime,
      checkInMethod: method,
      lateArrival: isLate
    };
    
    appointment.status = 'completed';
    await appointment.save({ session });
    
    await session.commitTransaction();
    session.endSession();

    res.json({ 
      success: true,
      message: 'Checked in successfully', 
      appointment,
      attendance: attendance[0],
      isLate 
    });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    
    console.error('Check-in error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({ 
        success: false,
        message: 'Validation error',
        error: error.message 
      });
    }
    
    res.status(500).json({ 
      success: false,
      message: 'Error during check-in',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Get patient attendance stats
const getAttendanceStats = async (req, res) => {
  try {
    const patientId = req.user.role === 'patient' ? req.user.id : req.query.patientId;
    
    if (!patientId) {
      return res.status(400).json({ 
        success: false,
        message: 'Patient ID is required' 
      });
    }

    // Validate patientId format
    try {
      validateObjectId(patientId, 'Patient ID');
    } catch (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError.message
      });
    }

    // Check if patient exists
    const patient = await User.findById(patientId);
    if (!patient || patient.role !== 'patient') {
      return res.status(404).json({ 
        success: false,
        message: 'Patient not found' 
      });
    }

    const stats = await Attendance.aggregate([
      { 
        $match: { 
          patient: new mongoose.Types.ObjectId(patientId) 
        } 
      },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          present: { 
            $sum: { 
              $cond: [{ $eq: ['$status', 'present'] }, 1, 0] 
            } 
          },
          late: { 
            $sum: { 
              $cond: [{ $eq: ['$status', 'late'] }, 1, 0] 
            } 
          },
          absent: { 
            $sum: { 
              $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] 
            } 
          }
        }
      }
    ]);

    const result = stats[0] || { total: 0, present: 0, late: 0, absent: 0 };
    const attendanceRate = result.total > 0 ? 
      ((result.present + result.late) / result.total) * 100 : 0;

    res.json({
      success: true,
      stats: {
        total: result.total,
        present: result.present,
        late: result.late,
        absent: result.absent,
        attendanceRate: Math.round(attendanceRate * 100) / 100 // Keep 2 decimal places
      }
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching attendance stats',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Get booked slots for a doctor on a specific date
const getBookedSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;
    
    if (!doctorId || !date) {
      return res.status(400).json({ 
        success: false,
        message: 'Doctor ID and date are required' 
      });
    }
    
    // Validate inputs
    try {
      validateObjectId(doctorId, 'Doctor ID');
      validateDate(date);
    } catch (validationError) {
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }
    
    // Check if doctor exists
    const doctor = await User.findOne({ _id: doctorId, role: 'doctor', isActive: true });
    if (!doctor) {
      return res.status(404).json({ 
        success: false,
        message: 'Doctor not found or inactive' 
      });
    }
    
    const appointments = await Appointment.find({
      doctor: doctorId,
      date: new Date(date),
      status: { $in: ['scheduled', 'completed'] }
    });
    
    const bookedSlots = appointments.map(appt => appt.timeSlot);
    
    res.json({ 
      success: true,
      doctorId,
      date,
      bookedSlots,
      count: bookedSlots.length 
    });
  } catch (error) {
    console.error('Get booked slots error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching booked slots',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Check if a specific slot is available
const checkSlotAvailability = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date, time } = req.query;
    
    if (!doctorId || !date || !time) {
      return res.status(400).json({ 
        success: false,
        message: 'Doctor ID, date, and time are required' 
      });
    }
    
    // Validate inputs
    try {
      validateObjectId(doctorId, 'Doctor ID');
      validateDate(date);
      validateTimeSlot(time);
    } catch (validationError) {
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }
    
    // Check if doctor exists
    const doctor = await User.findOne({ _id: doctorId, role: 'doctor', isActive: true });
    if (!doctor) {
      return res.status(404).json({ 
        success: false,
        message: 'Doctor not found or inactive' 
      });
    }
    
    const existingAppointment = await Appointment.findOne({
      doctor: doctorId,
      date: new Date(date),
      timeSlot: time,
      status: { $in: ['scheduled', 'completed'] }
    });
    
    res.json({ 
      success: true,
      available: !existingAppointment,
      doctorId,
      date,
      timeSlot: time 
    });
  } catch (error) {
    console.error('Check slot availability error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error checking slot availability',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Get doctor availability
const getDoctorAvailability = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;
    
    if (!doctorId || !date) {
      return res.status(400).json({ 
        success: false,
        message: 'Doctor ID and date are required' 
      });
    }
    
    // Validate inputs
    try {
      validateObjectId(doctorId, 'Doctor ID');
      validateDate(date);
    } catch (validationError) {
      return res.status(400).json({ 
        success: false,
        message: validationError.message 
      });
    }
    
    const doctor = await User.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ 
        success: false,
        message: 'Doctor not found' 
      });
    }
    
    if (doctor.role !== 'doctor' || !doctor.isActive) {
      return res.status(400).json({ 
        success: false,
        message: 'Doctor is not active' 
      });
    }
    
    // Get booked slots for the date
    const appointments = await Appointment.find({
      doctor: doctorId,
      date: new Date(date),
      status: { $in: ['scheduled', 'completed'] }
    });
    
    const bookedSlots = appointments.map(appt => appt.timeSlot);
    
    // Get available time slots
    const availableSlots = generateTimeSlots();
    
    // Filter out booked slots
    const freeSlots = availableSlots.filter(slot => !bookedSlots.includes(slot));
    
    res.json({ 
      success: true,
      doctorId,
      date,
      availableSlots: freeSlots,
      bookedSlots,
      doctorSchedule: doctor.profile?.availability || [],
      totalAvailable: freeSlots.length,
      totalBooked: bookedSlots.length
    });
  } catch (error) {
    console.error('Get doctor availability error:', error);
    res.status(500).json({ 
      success: false,
      message: 'Error fetching doctor availability',
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message 
    });
  }
};

// Error handling middleware (optional - if you want to add it to your app)
const errorHandler = (err, req, res, next) => {
  console.error('Global error handler:', err);

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: 'Invalid ID format'
    });
  }

  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation error',
      error: Object.values(err.errors).map(e => e.message)
    });
  }

  if (err.code === 11000) {
    return res.status(400).json({
      success: false,
      message: 'Duplicate entry detected'
    });
  }

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'production' ? {} : err.message
  });
};

module.exports = { 
  bookAppointment, 
  getAppointments, 
  updateAppointment,
  cancelAppointment,
  getDoctors,
  checkInAppointment,
  getAttendanceStats,
  getBookedSlots,
  checkSlotAvailability,
  getDoctorAvailability,
  errorHandler
};