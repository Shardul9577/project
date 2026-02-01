import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import User from '../models/user.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storeUsersData = async () => {
  try {
    const existingUsersCount = await User.countDocuments();
    
    if (existingUsersCount > 0) {
      return {
        success: true,
        message: `Users data already exists in the database (${existingUsersCount} users found). Skipping seed.`,
        insertedCount: 0,
        skipped: true
      };
    }

    const usersFilePath = path.join(__dirname, '../data/user.json');
    const usersData = fs.readFileSync(usersFilePath, 'utf8');
    const users = JSON.parse(usersData);

    if (!Array.isArray(users)) {
      throw new Error('Users data must be an array');
    }

    const usersToInsert = users.map(user => ({
      name: user.name,
      phone: user.phone,
      email: user.email.toLowerCase().trim() 
    }));

    const result = await User.insertMany(usersToInsert);
    
    return {
      success: true,
      message: `Successfully stored ${result.length} users in the database.`,
      insertedCount: result.length,
      skipped: false
    };
  } catch (error) {
    if (error.code === 11000) {
      return {
        success: false,
        message: 'Some users already exist in the database (duplicate email)',
        error: error.message
      };
    }
    

    if (error.name === 'ValidationError') {
      return {
        success: false,
        message: 'Validation error while storing users',
        error: error.message
      };
    }


    return {
      success: false,
      message: 'Error storing users data',
      error: error.message
    };
  }
};

export { storeUsersData };
