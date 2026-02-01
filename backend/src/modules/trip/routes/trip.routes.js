import express from 'express';
import tripController from '../controllers/trip.controller.js';

const router = express.Router();

// Get all trips
router.get('/', tripController.getAllTrips);

// Delete trip by id
router.delete('/:id', tripController.deleteTrip);

// Search trips by coordinates and radius
router.post('/search', tripController.searchTripsByCoordinates);

export default router;
