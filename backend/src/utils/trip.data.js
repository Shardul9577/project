import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Trip from '../models/trip.model.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const storeTripsData = async () => {
  try {
    const existingTripsCount = await Trip.countDocuments();
    
    if (existingTripsCount > 0) {
      return {
        success: true,
        message: `Trips data already exists in the database (${existingTripsCount} trips found). Skipping seed.`,
        insertedCount: 0,
        skipped: true
      };
    }

    const tripsFilePath = path.join(__dirname, '../data/trips.json');
    const tripsData = fs.readFileSync(tripsFilePath, 'utf8');
    const trips = JSON.parse(tripsData);

    if (!Array.isArray(trips)) {
      throw new Error('Trips data must be an array');
    }


    const tripsToInsert = trips.map(trip => ({
      from: trip.from,
      to: trip.to,
      from_geo: {
        lat: trip.from_geo.lat,
        lng: trip.from_geo.lng
      },
      to_geo: {
        lat: trip.to_geo.lat,
        lng: trip.to_geo.lng
      },
      vehicle_type: trip.vehicle_type,
      date: new Date(trip.date),
      user: trip.user,
      comment: trip.comment || '' 
    }));

    const result = await Trip.insertMany(tripsToInsert);
    
    return {
      success: true,
      message: `Successfully stored ${result.length} trips in the database.`,
      insertedCount: result.length,
      skipped: false
    };
  } catch (error) {
    if (error.code === 11000) {
      return {
        success: false,
        message: 'Some trips already exist in the database',
        error: error.message
      };
    }
    
    if (error.name === 'ValidationError') {
      return {
        success: false,
        message: 'Validation error while storing trips',
        error: error.message
      };
    }


    return {
      success: false,
      message: 'Error storing trips data',
      error: error.message
    };
  }
};

export { storeTripsData };
