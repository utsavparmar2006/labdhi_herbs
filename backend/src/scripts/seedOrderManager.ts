import dotenv from 'dotenv';
import path from 'path';
import mongoose from 'mongoose';
import dns from 'dns';
import { User } from '../models/User.model.js';

// Load environment variables
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// Fix DNS for Windows
try {
  dns.setDefaultResultOrder('ipv4first');
  dns.setServers(['8.8.8.8', '1.1.1.1']);
} catch (e) {}

const seedOrderManagerUser = async () => {
  try {
    const mongoUri = process.env.MONGODB_URI;
    if (!mongoUri) {
      throw new Error('MONGODB_URI is not defined in environment variables.');
    }

    console.log('[Seed] Connecting to MongoDB...');
    await mongoose.connect(mongoUri);
    console.log('[Seed] MongoDB Connected successfully.');

    const email = process.env.ORDER_MANAGER_EMAIL || 'orders@labdhiherbs.com';
    const password = process.env.ORDER_MANAGER_PASSWORD || 'Orders@123456';

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      existingUser.name = 'Order Manager';
      existingUser.role = 'order_manager';
      existingUser.status = 'active';
      existingUser.password = password;
      await existingUser.save();

      console.log('----------------------------------------------------');
      console.log('✅ Order Manager account updated!');
      console.log(`📧 Email:    ${email}`);
      console.log(`🔑 Password: ${password}`);
      console.log(`🛡️ Role:     order_manager (Orders Only)`);
      console.log('----------------------------------------------------');
    } else {
      const newUser = await User.create({
        name: 'Order Manager',
        email,
        password,
        phone: '+91 93283 49328',
        role: 'order_manager',
        status: 'active',
      });

      console.log('----------------------------------------------------');
      console.log('🎉 New Order Manager account created in MongoDB!');
      console.log(`📧 Email:    ${email}`);
      console.log(`🔑 Password: ${password}`);
      console.log(`🛡️ Role:     ${newUser.role} (Orders Only)`);
      console.log('----------------------------------------------------');
    }

    await mongoose.disconnect();
    console.log('[Seed] Disconnected from MongoDB.');
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding order manager user:', error);
    process.exit(1);
  }
};

seedOrderManagerUser();
