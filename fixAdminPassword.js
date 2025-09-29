// fixAdminPassword.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');

const fixAdminPassword = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Find the existing admin
    const admin = await User.findOne({ email: 'admin@pakenham.hospital' });
    if (!admin) {
      console.log('❌ Admin user not found!');
      return;
    }

    console.log('📋 Current password hash:', admin.password);

    // Manually update the password with proper hashing
    const newHashedPassword = await bcrypt.hash('admin123', 12);
    
    // Update the admin's password directly
    admin.password = newHashedPassword;
    await admin.save();

    console.log('✅ Password updated with proper hash!');
    console.log('📋 New password hash:', admin.password);
    console.log('📋 New hash length:', admin.password.length);

    // Verify the new password works
    console.log('\n🔐 Verification:');
    const updatedAdmin = await User.findOne({ email: 'admin@pakenham.hospital' });
    const passwordMatch = await updatedAdmin.comparePassword('admin123');
    console.log('Password "admin123" matches:', passwordMatch);

    if (passwordMatch) {
      console.log('🎉 Admin login should now work!');
      console.log('\n📧 Email: admin@pakenham.hospital');
      console.log('🔑 Password: admin123');
    } else {
      console.log('❌ Something is still wrong');
    }

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
};

fixAdminPassword();