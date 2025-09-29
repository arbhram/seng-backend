const Ticket = require('../models/Ticket');

const createTicket = async (req, res) => {
  try {
    const patient = await Patient.findOne({ user: req.user._id });
    const ticket = await Ticket.create({
      patient: patient._id,
      ...req.body
    });
    res.status(201).json(ticket);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getTickets = async (req, res) => {
  try {
    const patient = await Patient.findOne({ user: req.user._id });
    const tickets = await Ticket.find({ patient: patient._id })
      .sort({ createdAt: -1 });
    res.json(tickets);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = { createTicket, getTickets };