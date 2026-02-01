import { fileURLToPath } from 'url';
import connectDB from '../utils/connect.db.js';
import { storeUsersData } from '../utils/user.data.js';
import { storeTripsData } from '../utils/trip.data.js';
import mongoose from 'mongoose';

const seedDatabase = async () => {
  try {
    await connectDB();

    const usersResult = await storeUsersData();
    if (usersResult.success) {
      console.log(`${usersResult.message}`);
    } else {
      console.error(`Error: ${usersResult.message}`);
      if (usersResult.error) {
        console.error(`Details: ${usersResult.error}`);
      }
    }

    const tripsResult = await storeTripsData();
    if (tripsResult.success) {
      console.log(`${tripsResult.message}`);
      if (tripsResult.insertedCount > 0) {
        console.log('Tip: If the backend is already running, restart it to clear the trip cache: docker compose restart backend');
      }
    } else {
      console.error(`Error: ${tripsResult.message}`);
      if (tripsResult.error) {
        console.error(`Details: ${tripsResult.error}`);
      }
    }

    await mongoose.connection.close();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error during seeding:', error);
    process.exit(1);
  }
};

// Run seed if this file is executed directly
const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  seedDatabase();
}

export default seedDatabase;
