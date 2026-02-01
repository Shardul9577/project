import mongoose from 'mongoose';

const tripSchema = new mongoose.Schema({
  from: {
    type: String,
    required: true,
    trim: true
  },
  to: {
    type: String,
    required: true,
    trim: true
  },
  from_geo: {
    lat: {
      type: Number,
      required: true
    },
    lng: {
      type: Number,
      required: true
    }
  },
  to_geo: {
    lat: {
      type: Number,
      required: true
    },
    lng: {
      type: Number,
      required: true
    }
  },
  vehicle_type: {
    type: String,
    required: true,
    trim: true
  },
  date: {
    type: Date,
    required: true
  },
  user: {
    type: String,
    required: true,
    trim: true
  },
  comment: {
    type: String,
    trim: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});


tripSchema.virtual('id').get(function() {
  return this._id.toHexString();
});

const Trip = mongoose.model('Trip', tripSchema);

export default Trip;
