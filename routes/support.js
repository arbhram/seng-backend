const express = require('express');
const { createTicket, getTickets } = require('../controllers/supportController');
const { auth } = require('../middleware/auth');
const router = express.Router();

router.post('/tickets', auth, createTicket);
router.get('/tickets', auth, getTickets);

module.exports = router;