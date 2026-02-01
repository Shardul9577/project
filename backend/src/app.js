import express from 'express';
import cors from 'cors';
import tripRoutes from './modules/trip/routes/trip.routes.js';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Server is running',
    status: 'success'
  });
});

app.use('/api/trips', tripRoutes);

export default app;
