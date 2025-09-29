const express = require('express');
const router = express.Router();
const {
  bookAppointment,
  getAppointments,
  updateAppointment,
  cancelAppointment,
  getDoctors,
  checkInAppointment,
  getAttendanceStats,
  getBookedSlots,
  checkSlotAvailability,
  getDoctorAvailability
} = require('../controllers/appointmentController');
const {auth} = require('../middleware/auth');

// Apply auth middleware to all routes
router.use(auth);

// Appointment routes
router.post('/', bookAppointment);
router.get('/', getAppointments);
router.put('/:id', updateAppointment);
router.delete('/:id', cancelAppointment);

// Doctor routes
router.get('/doctors', getDoctors);

// Check-in routes
router.post('/checkin', checkInAppointment);

// Stats routes
router.get('/attendance-stats', getAttendanceStats);

// Availability routes
router.get('/booked-slots/:doctorId', getBookedSlots);
router.get('/check-slot/:doctorId', checkSlotAvailability);
router.get('/availability/:doctorId', getDoctorAvailability);

module.exports = router;