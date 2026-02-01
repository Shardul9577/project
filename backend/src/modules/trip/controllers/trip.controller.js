import tripService from '../services/trip.service.js';

const tripController = {
  // Get all trips
  async getAllTrips(req, res) {
    try {
      const trips = await tripService.getAllTrips();
      res.status(200).json({
        status: 'success',
        data: trips
      });
    } catch (error) {
      res.status(500).json({
        status: 'error',
        message: 'Failed to fetch trips',
        error: error.message
      });
    }
  },

  // Delete trip by id
  async deleteTrip(req, res) {
    try {
      const { id } = req.params;
      const trip = await tripService.deleteTrip(id);
      
      res.status(200).json({
        status: 'success',
        message: 'Trip deleted successfully',
        data: trip
      });
    } catch (error) {
      if (error.message === 'Invalid trip ID format') {
        return res.status(400).json({
          status: 'error',
          message: error.message
        });
      }
      if (error.message === 'Trip not found') {
        return res.status(404).json({
          status: 'error',
          message: error.message
        });
      }
      res.status(500).json({
        status: 'error',
        message: 'Failed to delete trip',
        error: error.message
      });
    }
  },

  // Search trips by coordinates and radius
  async searchTripsByCoordinates(req, res) {
    try {
      const { lat, lng, radius } = req.body;
      const trips = await tripService.searchTripsByCoordinates(lat, lng, radius);
      
      res.status(200).json({
        status: 'success',
        data: trips,
        count: trips.length
      });
    } catch (error) {
      if (error.message.includes('Please provide') || 
          error.message.includes('must be numbers') || 
          error.message.includes('Invalid coordinates')) {
        return res.status(400).json({
          status: 'error',
          message: error.message
        });
      }
      res.status(500).json({
        status: 'error',
        message: 'Failed to search trips',
        error: error.message
      });
    }
  }
};

export default tripController;
