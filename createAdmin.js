// recreateAdminCompletely.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');

const createAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Delete ALL existing admin users
    const deleted = await User.deleteMany({ email: 'admin@pakenham.hospital' });
    console.log('Deleted existing admin users:', deleted.deletedCount, 'records');

    // Create a completely new admin using the User model constructor
    const admin = new User({
      name: 'System Administrator',
      email: 'admin@pakenham.hospital',
      password: 'admin123', // This will be hashed by the pre-save middleware
      role: 'admin',
      phone: '+61-3-9999-0000',
      address: 'Pakenham Hospital, 1 Hospital Lane, Pakenham VIC 3810',
      isActive: true
    });

    // Save the admin (this should trigger the pre-save middleware)
    await admin.save();
    console.log('✅ New admin created successfully!');

    // Verify the password works
    console.log('\n🔐 Verification:');
    const savedAdmin = await User.findOne({ email: 'admin@pakenham.hospital' });
    
    console.log('Stored password hash:', savedAdmin.password);
    console.log('Hash length:', savedAdmin.password.length);
    
    const passwordMatch = await savedAdmin.comparePassword('admin123');
    console.log('Password "admin123" matches:', passwordMatch);

    if (passwordMatch) {
      console.log('🎉 Admin login should now work!');
    } else {
      console.log('❌ The pre-save middleware might not be working');
      
      // Manual fallback: update with proper hash
      const manualHash = await bcrypt.hash('admin123', 12);
      savedAdmin.password = manualHash;
      await savedAdmin.save();
      console.log('✅ Manually updated password hash');
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
};

createAdmin();