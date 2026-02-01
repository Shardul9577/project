'use client';

import { useState, useEffect, useRef, Fragment } from 'react';
import dynamic from 'next/dynamic';
import 'leaflet/dist/leaflet.css';
import { useSnackbar } from '../components/SnackbarProvider';
import DeleteDialog from '../components/DeleteDialog';

const API_BASE_URL = 'http://localhost:8000/api/trips';

// Dynamically import Leaflet components to avoid SSR issues
const MapContainer = dynamic(() => import('react-leaflet').then(mod => mod.MapContainer), { ssr: false });
const TileLayer = dynamic(() => import('react-leaflet').then(mod => mod.TileLayer), { ssr: false });
const Marker = dynamic(() => import('react-leaflet').then(mod => mod.Marker), { ssr: false });
const Popup = dynamic(() => import('react-leaflet').then(mod => mod.Popup), { ssr: false });
const Polyline = dynamic(() => import('react-leaflet').then(mod => mod.Polyline), { ssr: false });
const Circle = dynamic(() => import('react-leaflet').then(mod => mod.Circle), { ssr: false });

// Fix for default marker icons in Next.js
if (typeof window !== 'undefined') {
  const L = require('leaflet');
  delete L.Icon.Default.prototype._getIconUrl;
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
  });
}

// Component to update map bounds when trips change
// This component must be rendered inside MapContainer
function MapUpdater({ trips, searchCenter, searchRadius }) {
  if (typeof window === 'undefined') return null;
  
  const { useMap } = require('react-leaflet');
  const L = require('leaflet');
  const map = useMap();

  useEffect(() => {
    if (!map || !L) return;
    
    // Wait a bit for map to be fully initialized
    const timer = setTimeout(() => {
      if (trips.length === 0) return;

      const bounds = L.latLngBounds();

      trips.forEach(trip => {
        bounds.extend([trip.from_geo.lat, trip.from_geo.lng]);
        bounds.extend([trip.to_geo.lat, trip.to_geo.lng]);
      });

      if (searchCenter && searchRadius) {
        // Add search circle bounds
        const radiusInDegrees = searchRadius / 111;
        bounds.extend([searchCenter.lat + radiusInDegrees, searchCenter.lng + radiusInDegrees]);
        bounds.extend([searchCenter.lat - radiusInDegrees, searchCenter.lng - radiusInDegrees]);
      }

      try {
        map.fitBounds(bounds, { padding: [50, 50] });
      } catch (err) {
        console.error('Error fitting bounds:', err);
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [map, trips, searchCenter, searchRadius]);

  return null;
}

// Circle Selection Component
function CircleSelector({ isActive, onCircleComplete, editCenter, editRadius }) {
  if (typeof window === 'undefined') return null;
  
  const { useMap } = require('react-leaflet');
  const L = require('leaflet');
  const map = useMap();
  const isDrawingRef = useRef(false);
  const circleCenterRef = useRef(null);
  const tempCircleRef = useRef(null);
  const tempMarkerRef = useRef(null);
  const isDraggingRef = useRef(false);
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!map || !L) return;

    if (!isActive) {
      // Clean up when deactivated
      if (tempCircleRef.current) {
        map.removeLayer(tempCircleRef.current);
        tempCircleRef.current = null;
      }
      if (tempMarkerRef.current) {
        map.removeLayer(tempMarkerRef.current);
        tempMarkerRef.current = null;
      }
      map.getContainer().style.cursor = '';
      isDrawingRef.current = false;
      circleCenterRef.current = null;
      isDraggingRef.current = false;
      isInitializedRef.current = false;
      return;
    }

    // Initialize with existing circle if editing
    if (isActive && !isInitializedRef.current && editCenter && editRadius) {
      const center = L.latLng(editCenter.lat, editCenter.lng);
      circleCenterRef.current = center;
      isDrawingRef.current = true;
      
      // Create marker at existing center
      const marker = L.marker(center, {
        icon: L.divIcon({
          className: 'circle-center-marker',
          html: '<div style="width: 16px; height: 16px; background: #3b82f6; border: 3px solid white; border-radius: 50%; box-shadow: 0 2px 8px rgba(0,0,0,0.4);"></div>',
          iconSize: [16, 16],
          iconAnchor: [8, 8]
        }),
        zIndexOffset: 1000
      }).addTo(map);
      tempMarkerRef.current = marker;
      
      // Create circle with existing radius
      const circle = L.circle(center, {
        radius: editRadius * 1000, // Convert km to meters
        color: '#3b82f6',
        fillColor: '#3b82f6',
        fillOpacity: 0.2,
        weight: 3,
        dashArray: '10, 5',
        zIndexOffset: 999
      }).addTo(map);
      tempCircleRef.current = circle;
      
      isInitializedRef.current = true;
    }

    const completeCircle = () => {
      if (circleCenterRef.current && tempCircleRef.current) {
        const radius = tempCircleRef.current.getRadius() / 1000; // Convert to km
        
        onCircleComplete({
          lat: circleCenterRef.current.lat,
          lng: circleCenterRef.current.lng
        }, radius);
        
        // Clean up temporary elements
        if (tempCircleRef.current) {
          map.removeLayer(tempCircleRef.current);
          tempCircleRef.current = null;
        }
        if (tempMarkerRef.current) {
          map.removeLayer(tempMarkerRef.current);
          tempMarkerRef.current = null;
        }
        
        isDrawingRef.current = false;
        circleCenterRef.current = null;
        isDraggingRef.current = false;
        isInitializedRef.current = false;
      }
    };

    const handleMapClick = (e) => {
      if (!isActive) return;
      
      e.originalEvent?.stopPropagation();
      e.originalEvent?.preventDefault();
      
      if (!isDrawingRef.current) {
        // Start drawing - set center
        const center = e.latlng;
        circleCenterRef.current = center;
        isDrawingRef.current = true;
        
        // Create temporary marker at center
        const marker = L.marker(center, {
          icon: L.divIcon({
            className: 'circle-center-marker',
            html: '<div style="width: 16px; height: 16px; background: #3b82f6; border: 3px solid white; border-radius: 50%; box-shadow: 0 2px 8px rgba(0,0,0,0.4);"></div>',
            iconSize: [16, 16],
            iconAnchor: [8, 8]
          }),
          zIndexOffset: 1000
        }).addTo(map);
        tempMarkerRef.current = marker;
        
        // Create initial circle with small radius
        const circle = L.circle(center, {
          radius: 500, // Start with 500 meters
          color: '#3b82f6',
          fillColor: '#3b82f6',
          fillOpacity: 0.2,
          weight: 3,
          dashArray: '10, 5',
          zIndexOffset: 999
        }).addTo(map);
        tempCircleRef.current = circle;
      } else {

        if (!isDraggingRef.current) {
          completeCircle();
        }
      }
    };

    const handleDoubleClick = (e) => {
      if (!isActive || !isDrawingRef.current) return;
      e.originalEvent?.stopPropagation();
      e.originalEvent?.preventDefault();
      completeCircle();
    };

    const handleMapMove = (e) => {
      if (isDrawingRef.current && circleCenterRef.current) {
        isDraggingRef.current = true;
        const currentPos = e.latlng;
        const radius = map.distance(circleCenterRef.current, currentPos); 
        
        if (tempCircleRef.current) {
          tempCircleRef.current.setRadius(Math.max(radius, 50));
        }
      }
    };

    const handleMapMouseUp = () => {
      isDraggingRef.current = false;
    };


    map.getContainer().style.cursor = 'crosshair';
    

    if (isActive) {
      map.doubleClickZoom.disable();
    }
    

    map.on('click', handleMapClick);
    map.on('dblclick', handleDoubleClick);
    map.on('mousemove', handleMapMove);
    map.on('mouseup', handleMapMouseUp);

    return () => {
      map.off('click', handleMapClick);
      map.off('dblclick', handleDoubleClick);
      map.off('mousemove', handleMapMove);
      map.off('mouseup', handleMapMouseUp);
      map.getContainer().style.cursor = '';
      

      if (map.doubleClickZoom) {
        map.doubleClickZoom.enable();
      }
      

      if (tempCircleRef.current) {
        map.removeLayer(tempCircleRef.current);
        tempCircleRef.current = null;
      }
      if (tempMarkerRef.current) {
        map.removeLayer(tempMarkerRef.current);
        tempMarkerRef.current = null;
      }
      isDrawingRef.current = false;
      circleCenterRef.current = null;
      isDraggingRef.current = false;
      isInitializedRef.current = false;
    };
  }, [map, isActive, onCircleComplete, editCenter, editRadius]);

  return null;
}

// Map Component
function TripMap({ trips, searchCenter, searchRadius, isCircleSelectionActive, onCircleComplete, editCenter, editRadius }) {
  const [mounted, setMounted] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || typeof window === 'undefined') {
    return (
      <div className="w-full h-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
        <p className="text-gray-600 dark:text-gray-400">Loading map...</p>
      </div>
    );
  }

  const L = require('leaflet');

  // Create custom icons
  const fromIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  const toIcon = L.icon({
    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });

  // Default center (can be calculated from trips)
  const defaultCenter = trips.length > 0 
    ? [trips[0].from_geo.lat, trips[0].from_geo.lng]
    : [40.7128, -74.0060]; // Default to NYC

  return (
    <MapContainer
      center={defaultCenter}
      zoom={trips.length > 0 ? 10 : 2}
      style={{ height: '100%', width: '100%', zIndex: 0 }}
      scrollWheelZoom={true}
      whenReady={() => setMapReady(true)}
    >
      {mapReady && (
        <>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          
          {/* Search radius circle */}
          {searchCenter && searchRadius && (
            <Circle
              center={[searchCenter.lat, searchCenter.lng]}
              radius={searchRadius * 1000} // Convert km to meters
              pathOptions={{ color: 'blue', fillColor: 'blue', fillOpacity: 0.1 }}
            />
          )}

          {/* Trip markers and routes */}
          {trips.map((trip) => (
            <Fragment key={trip._id || trip.id}>
              {/* From marker */}
              <Marker position={[trip.from_geo.lat, trip.from_geo.lng]} icon={fromIcon}>
                <Popup>
                  <div className="text-sm">
                    <strong>From:</strong> {trip.from}<br />
                    <strong>Vehicle:</strong> {trip.vehicle_type}<br />
                    <strong>User:</strong> {trip.user}
                  </div>
                </Popup>
              </Marker>

              {/* To marker */}
              <Marker position={[trip.to_geo.lat, trip.to_geo.lng]} icon={toIcon}>
                <Popup>
                  <div className="text-sm">
                    <strong>To:</strong> {trip.to}<br />
                    <strong>Vehicle:</strong> {trip.vehicle_type}<br />
                    <strong>User:</strong> {trip.user}
                  </div>
                </Popup>
              </Marker>

              {/* Route line */}
              <Polyline
                positions={[
                  [trip.from_geo.lat, trip.from_geo.lng],
                  [trip.to_geo.lat, trip.to_geo.lng]
                ]}
                pathOptions={{ color: 'green', weight: 3, opacity: 0.7 }}
              />
            </Fragment>
          ))}

          {/* Update map bounds when trips change */}
          <MapUpdater trips={trips} searchCenter={searchCenter} searchRadius={searchRadius} />
          
          {/* Circle Selection Component */}
          {isCircleSelectionActive !== undefined && (
            <CircleSelector
              isActive={isCircleSelectionActive}
              onCircleComplete={onCircleComplete}
              editCenter={editCenter}
              editRadius={editRadius}
            />
          )}
        </>
      )}
    </MapContainer>
  );
}

export default function TripsPage() {
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchParams, setSearchParams] = useState({
    lat: '',
    lng: '',
    radius: ''
  });
  const [isSearching, setIsSearching] = useState(false);
  const [searchCenter, setSearchCenter] = useState(null);
  const [searchRadius, setSearchRadius] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState({ isOpen: false, tripId: null, tripInfo: null });
  const [isCircleSelectionActive, setIsCircleSelectionActive] = useState(false);
  const { enqueueSnackbar } = useSnackbar();

  // Fetch all trips
  const fetchTrips = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(API_BASE_URL);
      const data = await response.json();
      
      if (data.status === 'success') {
        setTrips(data.data);
      } else {
        setError('Failed to fetch trips');
      }
    } catch (err) {
      setError('Error fetching trips: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Open delete dialog
  const handleDeleteClick = (tripId) => {
    const trip = trips.find(t => t._id === tripId);
    setDeleteDialog({
      isOpen: true,
      tripId,
      tripInfo: trip ? { from: trip.from, to: trip.to } : null
    });
  };

  // Close delete dialog
  const handleDeleteClose = () => {
    setDeleteDialog({ isOpen: false, tripId: null, tripInfo: null });
  };

  // Confirm delete
  const handleDeleteConfirm = async () => {
    const tripId = deleteDialog.tripId;
    handleDeleteClose();

    try {
      const response = await fetch(`${API_BASE_URL}/${tripId}`, {
        method: 'DELETE'
      });
      const data = await response.json();

      if (data.status === 'success') {
        // Remove the trip from the list
        setTrips(trips.filter(trip => trip._id !== tripId));
        enqueueSnackbar('Trip deleted successfully', { variant: 'success' });
      } else {
        enqueueSnackbar('Failed to delete trip: ' + (data.message || 'Unknown error'), { variant: 'error' });
      }
    } catch (err) {
      enqueueSnackbar('Error deleting trip: ' + err.message, { variant: 'error' });
    }
  };

  // Search trips by coordinates
  const handleSearch = async (e) => {
    e.preventDefault();
    
    const lat = parseFloat(searchParams.lat);
    const lng = parseFloat(searchParams.lng);
    const radius = parseFloat(searchParams.radius);

    // Validation
    if (isNaN(lat) || isNaN(lng) || isNaN(radius)) {
      enqueueSnackbar('Please enter valid numbers for latitude, longitude, and radius', { variant: 'error' });
      return;
    }

    if (lat < -90 || lat > 90) {
      enqueueSnackbar('Latitude must be between -90 and 90', { variant: 'error' });
      return;
    }

    if (lng < -180 || lng > 180) {
      enqueueSnackbar('Longitude must be between -180 and 180', { variant: 'error' });
      return;
    }

    if (radius <= 0) {
      enqueueSnackbar('Radius must be a positive number', { variant: 'error' });
      return;
    }

    try {
      setIsSearching(true);
      setError(null);
      const response = await fetch(`${API_BASE_URL}/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ lat, lng, radius })
      });
      const data = await response.json();

      if (data.status === 'success') {
        setTrips(data.data);
        setSearchCenter({ lat, lng });
        setSearchRadius(radius);
        enqueueSnackbar(`Found ${data.data.length} trip${data.data.length !== 1 ? 's' : ''}`, { variant: 'success' });
      } else {
        const errorMsg = data.message || 'Failed to search trips';
        setError(errorMsg);
        enqueueSnackbar(errorMsg, { variant: 'error' });
      }
    } catch (err) {
      const errorMsg = 'Error searching trips: ' + err.message;
      setError(errorMsg);
      enqueueSnackbar(errorMsg, { variant: 'error' });
    } finally {
      setIsSearching(false);
    }
  };

  // Reset search and fetch all trips
  const handleReset = () => {
    setSearchParams({ lat: '', lng: '', radius: '' });
    setSearchCenter(null);
    setSearchRadius(null);
    setIsCircleSelectionActive(false);
    fetchTrips();
  };

  // Handle circle selection completion
  const handleCircleComplete = async (center, radius) => {
    setIsCircleSelectionActive(false);
    
    // Update search params
    setSearchParams({
      lat: center.lat.toString(),
      lng: center.lng.toString(),
      radius: radius.toFixed(2)
    });

    // Search trips within the circle
    try {
      setIsSearching(true);
      setError(null);
      const response = await fetch(`${API_BASE_URL}/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ lat: center.lat, lng: center.lng, radius })
      });
      const data = await response.json();

      if (data.status === 'success') {
        setTrips(data.data);
        setSearchCenter(center);
        setSearchRadius(radius);
        enqueueSnackbar(`Found ${data.data.length} trip${data.data.length !== 1 ? 's' : ''} within ${radius.toFixed(2)} km`, { variant: 'success' });
      } else {
        const errorMsg = data.message || 'Failed to search trips';
        setError(errorMsg);
        enqueueSnackbar(errorMsg, { variant: 'error' });
      }
    } catch (err) {
      const errorMsg = 'Error searching trips: ' + err.message;
      setError(errorMsg);
      enqueueSnackbar(errorMsg, { variant: 'error' });
    } finally {
      setIsSearching(false);
    }
  };

  // Toggle circle selection mode
  const toggleCircleSelection = () => {
    setIsCircleSelectionActive(!isCircleSelectionActive);
    if (isCircleSelectionActive) {
      enqueueSnackbar('Circle selection disabled', { variant: 'info' });
    } else {
      enqueueSnackbar('Click on the map to set center, then move mouse to adjust radius. Click again to confirm.', { variant: 'info', autoHideDuration: 6000 });
    }
  };

  // Delete circle (clear search)
  const handleDeleteCircle = () => {
    setSearchCenter(null);
    setSearchRadius(null);
    setSearchParams({ lat: '', lng: '', radius: '' });
    setIsCircleSelectionActive(false);
    fetchTrips();
    enqueueSnackbar('Circle removed. Showing all trips.', { variant: 'info' });
  };

  // Edit circle (re-enter selection mode with current values)
  const handleEditCircle = () => {
    if (searchCenter && searchRadius) {
      setIsCircleSelectionActive(true);
      enqueueSnackbar('Click on the map to set new center, then move mouse to adjust radius. Click again to confirm.', { variant: 'info', autoHideDuration: 6000 });
    }
  };

  // Load trips on component mount
  useEffect(() => {
    fetchTrips();
  }, []);

  // Format date
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-gray-50 dark:bg-gray-900">
      {/* Header */}
      <div className="bg-white dark:bg-gray-800 shadow-md px-6 py-4 flex-shrink-0">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          Trips Map & List
        </h1>
      </div>

      {/* Main Content - Split Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Half - Map */}
        <div className="w-1/2 h-full border-r border-gray-300 dark:border-gray-700 relative">
          <TripMap 
            trips={trips} 
            searchCenter={searchCenter} 
            searchRadius={searchRadius}
            isCircleSelectionActive={isCircleSelectionActive}
            onCircleComplete={handleCircleComplete}
            editCenter={searchCenter}
            editRadius={searchRadius}
          />
          
          {/* Circle Selection Controls - Top Right */}
          <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2 items-end">
            {/* Circle Selection Toggle Button */}
            <button
              onClick={toggleCircleSelection}
              className={`px-4 py-2 rounded-lg shadow-lg font-medium transition-colors ${
                isCircleSelectionActive
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 border border-gray-300 dark:border-gray-600'
              }`}
              title={isCircleSelectionActive ? 'Disable circle selection' : 'Enable circle selection'}
            >
              {isCircleSelectionActive ? (
                <>
                  <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Cancel
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 inline-block mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" />
                  </svg>
                  Select Circle
                </>
              )}
            </button>

            {/* Circle Edit/Delete Controls - Show when circle exists */}
            {searchCenter && searchRadius && !isCircleSelectionActive && (
              <div className="flex gap-2">
                <button
                  onClick={handleEditCircle}
                  className="px-3 py-2 bg-yellow-600 text-white rounded-lg shadow-lg hover:bg-yellow-700 focus:outline-none focus:ring-2 focus:ring-yellow-500 transition-colors"
                  title="Edit circle"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
                <button
                  onClick={handleDeleteCircle}
                  className="px-3 py-2 bg-red-600 text-white rounded-lg shadow-lg hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors"
                  title="Delete circle"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Half - List and Search */}
        <div className="w-1/2 overflow-y-auto bg-gray-50 dark:bg-gray-900 p-4 md:p-6">
          {/* Search Form */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 mb-6">
            <h2 className="text-xl font-semibold mb-4 text-gray-900 dark:text-white">
              Search Trips by Location
            </h2>
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="lat" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Latitude
                  </label>
                  <input
                    type="number"
                    id="lat"
                    step="any"
                    value={searchParams.lat}
                    onChange={(e) => setSearchParams({ ...searchParams, lat: e.target.value })}
                    placeholder="e.g., 40.7128"
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="lng" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Longitude
                  </label>
                  <input
                    type="number"
                    id="lng"
                    step="any"
                    value={searchParams.lng}
                    onChange={(e) => setSearchParams({ ...searchParams, lng: e.target.value })}
                    placeholder="e.g., -74.0060"
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  />
                </div>
                <div>
                  <label htmlFor="radius" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Radius (km)
                  </label>
                  <input
                    type="number"
                    id="radius"
                    step="any"
                    value={searchParams.radius}
                    onChange={(e) => setSearchParams({ ...searchParams, radius: e.target.value })}
                    placeholder="e.g., 10"
                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent dark:bg-gray-700 dark:text-white"
                  />
                </div>
              </div>
              <div className="flex gap-4">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {isSearching ? 'Searching...' : 'Search'}
                </button>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-6 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors"
                >
                  Reset
                </button>
              </div>
            </form>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-100 dark:bg-red-900 border border-red-400 dark:border-red-700 text-red-700 dark:text-red-200 px-4 py-3 rounded-lg mb-6">
              {error}
            </div>
          )}

          {/* Loading State */}
          {loading && (
            <div className="text-center py-12">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
              <p className="mt-4 text-gray-600 dark:text-gray-400">Loading trips...</p>
            </div>
          )}

          {/* Trips List */}
          {!loading && (
            <>
              {trips.length === 0 ? (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-8 text-center">
                  <p className="text-gray-600 dark:text-gray-400 text-lg">
                    No trips found. {searchParams.lat || searchParams.lng || searchParams.radius 
                      ? 'Try adjusting your search parameters.' 
                      : 'Create a trip to get started.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 text-gray-600 dark:text-gray-400">
                    Showing {trips.length} trip{trips.length !== 1 ? 's' : ''}
                  </div>
                  <div className="space-y-4">
                    {trips.map((trip) => (
                      <div
                        key={trip._id}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 hover:shadow-xl transition-shadow"
                      >
                        <div className="flex justify-between items-start mb-4">
                          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                            {trip.from} → {trip.to}
                          </h3>
                          <button
                            onClick={() => handleDeleteClick(trip._id)}
                            className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-500 rounded p-1 transition-colors"
                            title="Delete trip"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              className="h-5 w-5"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                            >
                              <path
                                fillRule="evenodd"
                                d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>

                        <div className="space-y-2 text-sm text-gray-600 dark:text-gray-400">
                          <div className="flex items-center">
                            <span className="font-semibold mr-2">Vehicle:</span>
                            <span className="px-2 py-1 bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 rounded text-xs font-medium">
                              {trip.vehicle_type}
                            </span>
                          </div>
                          <div>
                            <span className="font-semibold">Date:</span> {formatDate(trip.date)}
                          </div>
                          <div>
                            <span className="font-semibold">User:</span> {trip.user}
                          </div>
                          <div className="pt-2 border-t border-gray-200 dark:border-gray-700">
                            <span className="font-semibold">From Location:</span>
                            <div className="text-xs mt-1">
                              Lat: {trip.from_geo.lat.toFixed(6)}, Lng: {trip.from_geo.lng.toFixed(6)}
                            </div>
                          </div>
                          <div className="pb-2 border-b border-gray-200 dark:border-gray-700">
                            <span className="font-semibold">To Location:</span>
                            <div className="text-xs mt-1">
                              Lat: {trip.to_geo.lat.toFixed(6)}, Lng: {trip.to_geo.lng.toFixed(6)}
                            </div>
                          </div>
                          {trip.comment && (
                            <div className="pt-2">
                              <span className="font-semibold">Comment:</span>
                              <p className="mt-1 text-gray-700 dark:text-gray-300 italic">
                                {trip.comment}
                              </p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>

      {/* Delete Confirmation Dialog */}
      <DeleteDialog
        isOpen={deleteDialog.isOpen}
        onClose={handleDeleteClose}
        onConfirm={handleDeleteConfirm}
        tripInfo={deleteDialog.tripInfo}
      />
    </div>
  );
}
