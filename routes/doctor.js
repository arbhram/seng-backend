const express = require('express');
const { createHealthRecord, getPatientRecords, getMyPatients, updateHealthRecord } = require('../controllers/doctorController');
const { auth, roleAuth } = require('../middleware/auth');

const router = express.Router();

router.post('/health-record', auth, roleAuth(['doctor'],['admin']), createHealthRecord);
router.get('/patient/:patientId/records', auth, roleAuth(['doctor'],['admin']), getPatientRecords);
router.get('/my-patients', auth, roleAuth(['doctor'],['admin']), getMyPatients);
router.put('/health-record/:id', auth, roleAuth(['doctor'],['admin'],['patient']), updateHealthRecord);
// In your backend routes


module.exports = router;