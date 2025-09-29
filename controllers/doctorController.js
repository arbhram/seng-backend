const HealthRecord = require('../models/HealthRecord');
const Appointment = require('../models/Appointment');
const User = require('../models/User');

const createHealthRecord = async (req, res) => {
  try {
    const healthRecord = await HealthRecord.create({
      ...req.body,
      doctor: req.user.id
    });

    await healthRecord.populate([
      { path: 'patient', select: 'name email' },
      { path: 'doctor', select: 'name' }
    ]);

    res.status(201).json(healthRecord);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getPatientRecords = async (req, res) => {
  try {
    const records = await HealthRecord.find({ patient: req.params.patientId })
      .populate('doctor', 'name profile.specialization')
      .sort({ createdAt: -1 });
    res.json(records);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getMyPatients = async (req, res) => {
  try {
    const appointments = await Appointment.find({ doctor: req.user.id })
      .populate('patient', 'name email phone')
      .select('patient')
      .distinct('patient');

    const patients = await User.find({ 
      _id: { $in: appointments },
      role: 'patient' 
    }).select('name email phone profile.medicalHistory');

    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateHealthRecord = async (req, res) => {
  try {
    const record = await HealthRecord.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    ).populate([
      { path: 'patient', select: 'name email' },
      { path: 'doctor', select: 'name' }
    ]);

    res.json(record);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createHealthRecord, getPatientRecords, getMyPatients, updateHealthRecord };