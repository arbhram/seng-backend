
// const express = require('express');
// const User = require('../models/User');
// const Appointment = require('../models/Appointment');
// const Patient = require('../models/Patient'); // Make sure to import Patient model
// const { auth, roleAuth } = require('../middleware/auth');

// const router = express.Router();

// // Add doctor
// router.post('/doctor', auth, async (req, res) => {
//   try {
//     const doctor = await User.create({ ...req.body, role: 'doctor' });
//     res.status(201).json({ message: 'Doctor added successfully', doctor });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });
// // Add this route to your server
// router.get('/doctors/public', async (req, res) => {
//   try {
//     // Get all active doctors with their details
//     const doctors = await User.find({ 
//       role: 'doctor', 
//       isActive: true 
//     }).select('name specialty qualification experience image');
    
//     res.json(doctors);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // Get all users
// router.get('/users', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     const users = await User.find().select('-password');
//     res.json(users);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // Get all doctors
// router.get('/doctors', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     const doctors = await User.find({ role: 'doctor' }).select('-password');
//     res.json(doctors);
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // Get all patients with their detailed information
// // Get all patients with their detailed information
// router.get('/patients', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     console.log('Fetching all patients...');
    
//     // PROBLEM: This might be using findOne instead of find, or has a filter
//     const patients = await Patient.find() // Make sure this is find(), not findOne()
//       .populate({
//         path: 'user',
//         select: 'name email phone role isActive createdAt',
//         options: { lean: true }
//       })
//       .populate({
//         path: 'waitlistEntries.doctorId',
//         select: 'name specialty',
//         options: { lean: true }
//       })
//       .lean(); // Convert to plain JavaScript objects

//     console.log(`Found ${patients.length} patients`);
    
//     // DEBUG: Check what's actually in the database
//     const allPatients = await Patient.find().lean();
//     console.log('Raw patients from DB:', allPatients.length);
    
//     res.json(patients);
//   } catch (error) {
//     console.error('Error in /admin/patients:', error);
//     res.status(500).json({ 
//       message: 'Internal server error',
//       error: error.message 
//     });
//   }
// });

// // Get simplified patient list
// router.get('/patients/simple', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     console.log('Fetching simple patients...');
    
//     const patients = await Patient.find()
//       .populate({
//         path: 'user',
//         select: 'name email phone role isActive createdAt',
//         options: { lean: true }
//       })
//       .lean();

//     console.log(`Found ${patients.length} patients in simple mode`);
//     res.json(patients);
//   } catch (error) {
//     console.error('Error in /admin/patients/simple:', error);
//     res.status(500).json({ 
//       message: 'Internal server error',
//       error: error.message 
//     });
//   }
// });

// // Get system stats
// router.get('/stats', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     const totalPatients = await User.countDocuments({ role: 'patient' });
//     const totalDoctors = await User.countDocuments({ role: 'doctor' });
//     const totalAppointments = await Appointment.countDocuments();
//     const todayAppointments = await Appointment.countDocuments({
//       date: { $gte: new Date().setHours(0, 0, 0, 0) }
//     });

//     res.json({ totalPatients, totalDoctors, totalAppointments, todayAppointments });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// // Toggle user status
// router.put('/user/:id/toggle', auth, roleAuth(['admin']), async (req, res) => {
//   try {
//     const user = await User.findById(req.params.id);
//     user.isActive = !user.isActive;
//     await user.save();
//     res.json({ message: 'User status updated', user });
//   } catch (error) {
//     res.status(500).json({ message: error.message });
//   }
// });

// module.exports = router;

const express = require('express');
const mongoose = require('mongoose');
const User = require('../models/User');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const { auth, roleAuth } = require('../middleware/auth');

const router = express.Router();

// Generate unique employee ID for receptionists
const generateEmployeeId = async (prefix = 'REC') => {
  const count = await User.countDocuments({ role: 'receptionist' });
  return `${prefix}${(count + 1).toString().padStart(4, '0')}`;
};

// Generate unique employee ID for doctors
const generateDoctorId = async () => {
  return await generateEmployeeId('DOC');
};

// ==================== RECEPTIONIST MANAGEMENT ====================

// Add receptionist (Admin only)
// In your routes/admin.js - Update the receptionist route
router.post('/receptionist', auth, roleAuth(['admin']), async (req, res) => {
  try {
    console.log('Received request to add receptionist:', req.body);
    
    const { name, email, password, phone, address } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return res.status(400).json({ 
        message: 'Name, email, and password are required fields' 
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ 
        message: 'User with this email already exists' 
      });
    }

    // Generate employee ID
    const count = await User.countDocuments({ role: 'receptionist' });
    const employeeId = `REC${(count + 1).toString().padStart(4, '0')}`;

    // Create new receptionist
    const receptionist = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: password,
      phone: phone?.trim(),
      address: address?.trim(),
      role: 'receptionist',
      employeeId,
      isActive: true
    });

    await receptionist.save();

    // Prepare response data without password
    const receptionistData = {
      _id: receptionist._id,
      name: receptionist.name,
      email: receptionist.email,
      phone: receptionist.phone,
      address: receptionist.address,
      role: receptionist.role,
      employeeId: receptionist.employeeId,
      isActive: receptionist.isActive,
      createdAt: receptionist.createdAt,
      updatedAt: receptionist.updatedAt
    };

    console.log('Receptionist created successfully:', receptionistData);

    res.status(201).json({
      message: 'Receptionist added successfully',
      receptionist: receptionistData
    });

  } catch (error) {
    console.error('Error adding receptionist:', error);
    
    if (error.code === 11000) {
      return res.status(400).json({ 
        message: 'Email already exists in the system' 
      });
    }
    
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        message: 'Validation error', 
        errors: errors 
      });
    }

    res.status(500).json({ 
      message: 'Internal server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Get all receptionists (Admin only)
router.get('/receptionists', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const receptionists = await User.find({ role: 'receptionist' })
      .select('-password')
      .sort({ createdAt: -1 });

    res.json(receptionists);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get receptionist by ID (Admin only)
router.get('/receptionist/:id', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const receptionist = await User.findOne({ 
      _id: req.params.id, 
      role: 'receptionist' 
    }).select('-password');

    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    res.json(receptionist);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update receptionist (Admin only)
router.put('/receptionist/:id', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const { password, ...updateData } = req.body;

    // Don't allow role change through this endpoint
    if (updateData.role) {
      delete updateData.role;
    }

    const receptionist = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'receptionist' },
      updateData,
      { new: true, runValidators: true }
    ).select('-password');

    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    res.json({
      message: 'Receptionist updated successfully',
      receptionist
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email already exists' });
    }
    res.status(500).json({ message: error.message });
  }
});

// Delete receptionist (Admin only)
router.delete('/receptionist/:id', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const receptionist = await User.findOneAndDelete({
      _id: req.params.id,
      role: 'receptionist'
    });

    if (!receptionist) {
      return res.status(404).json({ message: 'Receptionist not found' });
    }

    res.json({ message: 'Receptionist deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== DOCTOR MANAGEMENT ====================

// Add doctor (Admin only)
router.post('/doctor', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const { name, email, password, phone, address, specialization, experience } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }

    const employeeId = await generateDoctorId();
    const doctor = new User({
      name,
      email,
      password,
      phone,
      address,
      role: 'doctor',
      employeeId,
      isActive: true,
      profile: {
        specialization,
        experience
      }
    });

    await doctor.save();

    const doctorData = doctor.toObject();
    delete doctorData.password;

    res.status(201).json({
      message: 'Doctor added successfully',
      doctor: doctorData
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ message: 'Email already exists' });
    }
    res.status(500).json({ message: error.message });
  }
});

// Get all doctors (Admin only)
router.get('/doctors', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const doctors = await User.find({ role: 'doctor' })
      .select('-password')
      .sort({ createdAt: -1 });

    res.json(doctors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Public doctors endpoint (no auth required)
router.get('/doctors/public', async (req, res) => {
  try {
    const doctors = await User.find({ 
      role: 'doctor', 
      isActive: true 
    }).select('name employeeId profile specialization experience phone');

    res.json(doctors);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== PATIENT MANAGEMENT ====================

// Get all patients with detailed information (Admin only)
router.get('/patients', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const patients = await Patient.find()
      .populate({
        path: 'user',
        select: 'name email phone role isActive createdAt',
        match: { role: 'patient' }
      })
      .populate({
        path: 'waitlistEntries.doctorId',
        select: 'name specialization',
        model: 'User'
      })
      .sort({ createdAt: -1 });

    // Filter out patients where user is null (shouldn't happen but just in case)
    const validPatients = patients.filter(patient => patient.user !== null);

    res.json(validPatients);
  } catch (error) {
    console.error('Error in /admin/patients:', error);
    res.status(500).json({ 
      message: 'Internal server error',
      error: error.message 
    });
  }
});

// Get simplified patient list (Admin only)
router.get('/patients/simple', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const patients = await Patient.find()
      .populate({
        path: 'user',
        select: 'name email phone role isActive createdAt',
        match: { role: 'patient' }
      })
      .sort({ createdAt: -1 });

    const validPatients = patients.filter(patient => patient.user !== null);
    res.json(validPatients);
  } catch (error) {
    res.status(500).json({ 
      message: 'Internal server error',
      error: error.message 
    });
  }
});

// Get patient by ID (Admin only)
router.get('/patient/:id', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const patient = await Patient.findById(req.params.id)
      .populate({
        path: 'user',
        select: 'name email phone address createdAt'
      })
      .populate({
        path: 'appointments',
        select: 'date time status doctorId',
        populate: {
          path: 'doctorId',
          select: 'name specialization'
        }
      });

    if (!patient) {
      return res.status(404).json({ message: 'Patient not found' });
    }

    res.json(patient);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== USER MANAGEMENT ====================

// Get all users (Admin only)
router.get('/users', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const { role, isActive } = req.query;
    let filter = {};

    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive === 'true';

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 });

    res.json(users);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user by ID (Admin only)
router.get('/user/:id', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Toggle user status (Admin only)
router.put('/user/:id/toggle-status', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    user.isActive = !user.isActive;
    await user.save();

    const userData = user.toObject();
    delete userData.password;

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user: userData
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update user role (Admin only)
router.put('/user/:id/role', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const { role } = req.body;
    const allowedRoles = ['patient', 'doctor', 'receptionist', 'admin'];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    ).select('-password');

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({
      message: 'User role updated successfully',
      user
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// ==================== SYSTEM STATISTICS ====================

// Get system stats (Admin only)
router.get('/stats', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const [
      totalPatients,
      totalDoctors,
      totalReceptionists,
      totalAdmins,
      totalAppointments,
      todayAppointments,
      activeAppointments,
      totalWaitlist
    ] = await Promise.all([
      User.countDocuments({ role: 'patient' }),
      User.countDocuments({ role: 'doctor', isActive: true }),
      User.countDocuments({ role: 'receptionist', isActive: true }),
      User.countDocuments({ role: 'admin' }),
      Appointment.countDocuments(),
      Appointment.countDocuments({
        date: { 
          $gte: new Date(new Date().setHours(0, 0, 0, 0)),
          $lt: new Date(new Date().setHours(23, 59, 59, 999))
        }
      }),
      Appointment.countDocuments({ status: 'scheduled' }),
      Patient.aggregate([
        { $project: { waitlistCount: { $size: '$waitlistEntries' } } },
        { $group: { _id: null, total: { $sum: '$waitlistCount' } } }
      ])
    ]);

    const totalWaitlistCount = totalWaitlist.length > 0 ? totalWaitlist[0].total : 0;

    res.json({
      users: {
        totalPatients,
        totalDoctors,
        totalReceptionists,
        totalAdmins,
        totalUsers: totalPatients + totalDoctors + totalReceptionists + totalAdmins
      },
      appointments: {
        totalAppointments,
        todayAppointments,
        activeAppointments
      },
      waitlist: {
        totalWaitlist: totalWaitlistCount
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get dashboard overview (Admin only)
router.get('/dashboard', auth, roleAuth(['admin']), async (req, res) => {
  try {
    // Recent activities (last 7 days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const recentUsers = await User.find({
      createdAt: { $gte: sevenDaysAgo }
    }).select('name role createdAt').sort({ createdAt: -1 }).limit(10);

    const recentAppointments = await Appointment.find({
      createdAt: { $gte: sevenDaysAgo }
    })
    .populate('patientId', 'name')
    .populate('doctorId', 'name')
    .sort({ createdAt: -1 })
    .limit(10);

    const stats = await getSystemStats();

    res.json({
      stats,
      recentUsers,
      recentAppointments,
      lastUpdated: new Date()
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Helper function for system stats
async function getSystemStats() {
  const [
    totalPatients,
    totalDoctors,
    totalReceptionists,
    totalAppointments,
    todayAppointments,
    pendingAppointments
  ] = await Promise.all([
    User.countDocuments({ role: 'patient' }),
    User.countDocuments({ role: 'doctor', isActive: true }),
    User.countDocuments({ role: 'receptionist', isActive: true }),
    Appointment.countDocuments(),
    Appointment.countDocuments({
      date: { 
        $gte: new Date(new Date().setHours(0, 0, 0, 0)),
        $lt: new Date(new Date().setHours(23, 59, 59, 999))
      }
    }),
    Appointment.countDocuments({ status: 'pending' })
  ]);

  return {
    totalPatients,
    totalDoctors,
    totalReceptionists,
    totalAppointments,
    todayAppointments,
    pendingAppointments
  };
}

// ==================== APPOINTMENT MANAGEMENT ====================

// Get all appointments (Admin only)
router.get('/appointments', auth, roleAuth(['admin']), async (req, res) => {
  try {
    const { status, date, doctorId } = req.query;
    let filter = {};

    if (status) filter.status = status;
    if (date) {
      const startDate = new Date(date);
      const endDate = new Date(date);
      endDate.setDate(endDate.getDate() + 1);
      filter.date = { $gte: startDate, $lt: endDate };
    }
    if (doctorId) filter.doctorId = doctorId;

    const appointments = await Appointment.find(filter)
      .populate('patientId', 'name phone')
      .populate('doctorId', 'name specialization')
      .sort({ date: 1, time: 1 });

    res.json(appointments);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;