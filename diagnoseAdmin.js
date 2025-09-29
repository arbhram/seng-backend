// diagnoseAdmin.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const User = require('./models/User');

const diagnoseAdmin = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('✅ Connected to MongoDB');

    // Find the admin user
    const admin = await User.findOne({ email: 'admin@pakenham.hospital' });
    if (!admin) {
      console.log('❌ Admin user not found!');
      return;
    }

    console.log('\n📋 Admin User Details:');
    console.log('Name:', admin.name);
    console.log('Email:', admin.email);
    console.log('Role:', admin.role);
    console.log('Password hash length:', admin.password.length);
    console.log('Created at:', admin.createdAt);
    console.log('Is active:', admin.isActive);

    // Test password comparison with bcrypt directly
    console.log('\n🔐 Password Comparison Tests:');
    
    const testPassword = 'admin123';
    console.log('Testing password:', testPassword);
    
    // Test 1: Direct bcrypt comparison
    const directMatch = await bcrypt.compare(testPassword, admin.password);
    console.log('Direct bcrypt.compare result:', directMatch);
    
    // Test 2: Model method comparison
    const methodMatch = await admin.comparePassword(testPassword);
    console.log('Model comparePassword result:', methodMatch);

    // Test 3: Test wrong password
    const wrongMatch = await bcrypt.compare('wrongpassword', admin.password);
    console.log('Wrong password test result:', wrongMatch);

    // Check if password was modified after creation
    console.log('\n🔍 Password Modification Check:');
    console.log('Is password modified (should be false):', admin.isModified('password'));

  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.connection.close();
    console.log('\n🔌 MongoDB connection closed');
  }
};

diagnoseAdmin();