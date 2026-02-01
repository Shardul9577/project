import Trip from '../../../models/trip.model.js';
import mongoose from 'mongoose';

const cache = {
  data: null,
  timestamp: null,
  ttl: 5 * 60 * 1000,
};


function calculateDistance(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return distance;
}

function toRadians(degrees) {
  return degrees * (Math.PI / 180);
}

function isCacheValid() {
  if (!cache.data || !cache.timestamp) {
    return false;
  }
  const now = Date.now();
  return (now - cache.timestamp) < cache.ttl;
}

function invalidateCache() {
  cache.data = null;
  cache.timestamp = null;
}

const tripService = {
  async getAllTrips() {

    if (isCacheValid()) {
      return cache.data;
    }


    const trips = await Trip.find().sort({ createdAt: -1 });
    
    cache.data = trips;
    cache.timestamp = Date.now();
    
    return trips;
  },

  // Delete trip by id
  async deleteTrip(id) {

    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw new Error('Invalid trip ID format');
    }

    const trip = await Trip.findByIdAndDelete(id);

    if (!trip) {
      throw new Error('Trip not found');
    }

    invalidateCache();

    return trip;
  },

  // Search trips by coordinates and radius
  async searchTripsByCoordinates(lat, lng, radius) {

    if (!lat || !lng || !radius) {
      throw new Error('Please provide lat, lng, and radius');
    }


    if (typeof lat !== 'number' || typeof lng !== 'number' || typeof radius !== 'number') {
      throw new Error('lat, lng, and radius must be numbers');
    }


    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      throw new Error('Invalid coordinates. lat must be between -90 and 90, lng must be between -180 and 180');
    }


    const radiusInDegrees = radius / 111;

    const trips = await Trip.find({
      $or: [
        {
          'from_geo.lat': {
            $gte: lat - radiusInDegrees,
            $lte: lat + radiusInDegrees
          },
          'from_geo.lng': {
            $gte: lng - radiusInDegrees,
            $lte: lng + radiusInDegrees
          }
        },
        {
          'to_geo.lat': {
            $gte: lat - radiusInDegrees,
            $lte: lat + radiusInDegrees
          },
          'to_geo.lng': {
            $gte: lng - radiusInDegrees,
            $lte: lng + radiusInDegrees
          }
        }
      ]
    }).sort({ createdAt: -1 });

    const filteredTrips = trips.filter(trip => {
      const fromDistance = calculateDistance(lat, lng, trip.from_geo.lat, trip.from_geo.lng);
      const toDistance = calculateDistance(lat, lng, trip.to_geo.lat, trip.to_geo.lng);
      return fromDistance <= radius || toDistance <= radius;
    });

    return filteredTrips;
  }
};

export default tripService;
