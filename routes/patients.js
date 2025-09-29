const express = require('express');
const { getPatientProfile, updatePatientProfile } = require('../controllers/patientController');
const { auth } = require('../middleware/auth');
const router = express.Router();

router.get('/profile', auth, getPatientProfile);
router.put('/profile', auth, updatePatientProfile);

module.exports = router;