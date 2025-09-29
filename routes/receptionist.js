// routes/receptionist.js
const express = require('express');
const router = express.Router();
const { auth } = require('../middleware/auth');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');

// Apply auth middleware to all routes
router.use(auth);

// Get today's appointments
router.get('/appointments/today', async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    console.log('Fetching appointments for:', today, 'to', tomorrow); // Debug log

    const appointments = await Appointment.find({
      date: {
        $gte: today,
        $lt: tomorrow
      }
    })
    .populate('patient', 'name phone email')
    .populate('doctor', 'name specialization')
    .sort({ time: 1 });

    console.log('Found appointments:', appointments.length); // Debug log

    res.json({ 
      success: true, 
      appointments: appointments || [] 
    });
  } catch (error) {
    console.error('Error in /appointments/today:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// Generate token for patient
router.post('/generate-token/:appointmentId', async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.appointmentId)
      .populate('patient');

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found' });
    }

    // Generate token (you can use any logic for token generation)
    const token = `T${Date.now().toString().slice(-6)}`;
    
    // Update appointment with token and status
    appointment.token = token;
    appointment.status = 'waiting';
    appointment.checkInTime = new Date();
    
    await appointment.save();

    res.json({ 
      success: true, 
      token, 
      appointment: {
        id: appointment._id,
        patientName: appointment.patient.name,
        doctorName: appointment.doctor.name,
        time: appointment.time,
        token: token
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Update appointment status
router.put('/appointments/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('patient doctor');

    res.json({ success: true, appointment });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Get waiting patients
router.get('/waiting-patients', async (req, res) => {
  try {
    const waitingPatients = await Appointment.find({
      status: 'waiting',
      date: {
        $gte: new Date().setHours(0, 0, 0, 0)
      }
    })
    .populate('patient', 'name phone')
    .populate('doctor', 'name')
    .sort({ checkInTime: 1 });

    res.json({ success: true, patients: waitingPatients });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});
// Add these routes to your backend receptionist.js file

// Get all appointments
router.get('/appointments', async (req, res) => {
  try {
    const appointments = await Appointment.find()
      .populate('patient', 'name phone email address')
      .populate('doctor', 'name specialization')
      .sort({ date: -1, time: -1 });

    res.json({ 
      success: true, 
      appointments: appointments || [] 
    });
  } catch (error) {
    console.error('Error in /appointments:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// Get appointment by ID
router.get('/appointments/:id', async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patient', 'name phone email address')
      .populate('doctor', 'name specialization');

    if (!appointment) {
      return res.status(404).json({ 
        success: false, 
        message: 'Appointment not found' 
      });
    }

    res.json({ 
      success: true, 
      appointment 
    });
  } catch (error) {
    console.error('Error in /appointments/:id:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

// Search appointments
router.get('/appointments/search/:query', async (req, res) => {
  try {
    const query = req.params.query;
    const appointments = await Appointment.find({
      $or: [
        { 'patient.name': { $regex: query, $options: 'i' } },
        { 'patient.email': { $regex: query, $options: 'i' } },
        { 'patient.phone': { $regex: query, $options: 'i' } },
        { 'doctor.name': { $regex: query, $options: 'i' } }
      ]
    })
    .populate('patient', 'name phone email address')
    .populate('doctor', 'name specialization')
    .sort({ date: -1, time: -1 });

    res.json({ 
      success: true, 
      appointments: appointments || [] 
    });
  } catch (error) {
    console.error('Error in search:', error);
    res.status(500).json({ 
      success: false, 
      message: error.message 
    });
  }
});

module.exports = router;