const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(helmet());
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Serve static files
app.use(express.static(path.join(__dirname)));

// Sample data - In production, this would come from a database
const destinations = {
  paris: {
    id: 'paris',
    name: 'Paris, France',
    description: 'The City of Light and Love',
    rating: 4.8,
    image: 'https://images.unsplash.com/photo-1502602898536-47ad22581b52?w=300&h=200&fit=crop',
    places: [
      {
        id: 1,
        name: 'Eiffel Tower',
        type: 'attraction',
        rating: 4.8,
        price: '€25',
        coordinates: { lat: 48.8584, lng: 2.2945 },
        image: 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=300&h=200&fit=crop',
        description: 'Iconic iron lattice tower on the Champ de Mars in Paris, France.',
        reviews: [
          { user: 'Alice M.', rating: 5, comment: 'Absolutely breathtaking! A must-see in Paris.' },
          { user: 'John D.', rating: 4, comment: 'Beautiful, but very crowded during peak hours.' }
        ]
      },
      {
        id: 2,
        name: 'Le Comptoir du Relais',
        type: 'restaurant',
        rating: 4.6,
        price: '€€€',
        coordinates: { lat: 48.8534, lng: 2.3379 },
        image: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=300&h=200&fit=crop',
        description: 'Traditional French bistro in Saint-Germain-des-Prés.',
        reviews: [
          { user: 'Marie L.', rating: 5, comment: 'Authentic French cuisine at its finest!' },
          { user: 'Robert K.', rating: 4, comment: 'Great food, but reservations are essential.' }
        ]
      },
      {
        id: 3,
        name: 'Louvre Museum',
        type: 'attraction',
        rating: 4.7,
        price: '€17',
        coordinates: { lat: 48.8606, lng: 2.3376 },
        image: 'https://images.unsplash.com/photo-1541336032412-2048a678540d?w=300&h=200&fit=crop',
        description: 'The world\'s largest art museum and a historic monument.',
        reviews: [
          { user: 'Sarah W.', rating: 5, comment: 'Incredible collection! Plan to spend the whole day.' },
          { user: 'Michael B.', rating: 4, comment: 'Amazing art, but very crowded near Mona Lisa.' }
        ]
      }
    ]
  },
  tokyo: {
    id: 'tokyo',
    name: 'Tokyo, Japan',
    description: 'Modern metropolis meets tradition',
    rating: 4.7,
    image: 'https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=300&h=200&fit=crop',
    places: [
      {
        id: 4,
        name: 'Senso-ji Temple',
        type: 'attraction',
        rating: 4.7,
        price: 'Free',
        coordinates: { lat: 35.7148, lng: 139.7967 },
        image: 'https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=300&h=200&fit=crop',
        description: 'Ancient Buddhist temple located in Asakusa, Tokyo.',
        reviews: [
          { user: 'Yuki T.', rating: 5, comment: 'Beautiful traditional architecture and peaceful atmosphere.' },
          { user: 'David L.', rating: 4, comment: 'Great cultural experience, visit early to avoid crowds.' }
        ]
      },
      {
        id: 5,
        name: 'Jiro Sushi',
        type: 'restaurant',
        rating: 4.9,
        price: '¥¥¥¥',
        coordinates: { lat: 35.6687, lng: 139.7630 },
        image: 'https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=300&h=200&fit=crop',
        description: 'World-renowned sushi restaurant run by Jiro Ono.',
        reviews: [
          { user: 'Emma S.', rating: 5, comment: 'Once in a lifetime experience! Worth every penny.' },
          { user: 'Tom H.', rating: 5, comment: 'Incredible craftsmanship and flavors.' }
        ]
      }
    ]
  },
  nyc: {
    id: 'nyc',
    name: 'New York, USA',
    description: 'The city that never sleeps',
    rating: 4.6,
    image: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&h=200&fit=crop',
    places: [
      {
        id: 6,
        name: 'Statue of Liberty',
        type: 'attraction',
        rating: 4.5,
        price: '$23',
        coordinates: { lat: 40.6892, lng: -74.0445 },
        image: 'https://images.unsplash.com/photo-1485871981521-5b1fd3805b6d?w=300&h=200&fit=crop',
        description: 'Neoclassical sculpture on Liberty Island in New York Harbor.',
        reviews: [
          { user: 'Lisa M.', rating: 5, comment: 'Symbol of freedom and democracy. Very moving experience.' },
          { user: 'Carlos R.', rating: 4, comment: 'Great views of the city, but the ferry ride can be long.' }
        ]
      },
      {
        id: 7,
        name: 'Central Park',
        type: 'attraction',
        rating: 4.8,
        price: 'Free',
        coordinates: { lat: 40.7829, lng: -73.9654 },
        image: 'https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&h=200&fit=crop',
        description: 'Urban park in Manhattan, New York City.',
        reviews: [
          { user: 'Jennifer K.', rating: 5, comment: 'Beautiful oasis in the middle of the city.' },
          { user: 'Mark T.', rating: 4, comment: 'Perfect for jogging, picnics, and relaxation.' }
        ]
      }
    ]
  }
};

// API Routes

// Get all destinations
app.get('/api/destinations', (req, res) => {
  const destinationsList = Object.values(destinations).map(dest => ({
    id: dest.id,
    name: dest.name,
    description: dest.description,
    rating: dest.rating,
    image: dest.image,
    placesCount: dest.places.length
  }));
  res.json({ success: true, data: destinationsList });
});

// Get specific destination
app.get('/api/destinations/:id', (req, res) => {
  const destination = destinations[req.params.id];
  if (!destination) {
    return res.status(404).json({ success: false, message: 'Destination not found' });
  }
  res.json({ success: true, data: destination });
});

// Search places
app.get('/api/search', (req, res) => {
  const { q, type, destination } = req.query;
  let results = [];

  // Get places from specific destination or all destinations
  if (destination && destinations[destination]) {
    results = destinations[destination].places;
  } else {
    // Search all destinations
    Object.values(destinations).forEach(dest => {
      results = results.concat(dest.places);
    });
  }

  // Filter by search query
  if (q) {
    results = results.filter(place => 
      place.name.toLowerCase().includes(q.toLowerCase()) ||
      place.description.toLowerCase().includes(q.toLowerCase())
    );
  }

  // Filter by type
  if (type && type !== 'all') {
    results = results.filter(place => place.type === type);
  }

  res.json({ success: true, data: results, count: results.length });
});

// Get specific place
app.get('/api/places/:id', (req, res) => {
  const placeId = parseInt(req.params.id);
  let place = null;

  // Find place across all destinations
  Object.values(destinations).forEach(dest => {
    const foundPlace = dest.places.find(p => p.id === placeId);
    if (foundPlace) place = foundPlace;
  });

  if (!place) {
    return res.status(404).json({ success: false, message: 'Place not found' });
  }

  res.json({ success: true, data: place });
});

// Add review to a place
app.post('/api/places/:id/reviews', (req, res) => {
  const placeId = parseInt(req.params.id);
  const { user, rating, comment } = req.body;

  if (!user || !rating || !comment) {
    return res.status(400).json({ success: false, message: 'Missing required fields' });
  }

  if (rating < 1 || rating > 5) {
    return res.status(400).json({ success: false, message: 'Rating must be between 1 and 5' });
  }

  // Find and update place
  let place = null;
  Object.values(destinations).forEach(dest => {
    const foundPlace = dest.places.find(p => p.id === placeId);
    if (foundPlace) {
      place = foundPlace;
      if (!place.reviews) place.reviews = [];
      place.reviews.push({ user, rating, comment, date: new Date().toISOString() });
    }
  });

  if (!place) {
    return res.status(404).json({ success: false, message: 'Place not found' });
  }

  res.json({ success: true, message: 'Review added successfully', data: place });
});

// Generate itinerary
app.post('/api/itinerary', (req, res) => {
  const { destination, days } = req.body;

  if (!destination || !days) {
    return res.status(400).json({ success: false, message: 'Missing destination or days' });
  }

  const dest = destinations[destination];
  if (!dest) {
    return res.status(404).json({ success: false, message: 'Destination not found' });
  }

  // Generate a simple itinerary based on available places
  const itinerary = [];
  const places = dest.places;

  for (let day = 1; day <= Math.min(days, 7); day++) {
    const dayPlaces = places.slice(0, Math.min(3, places.length));
    itinerary.push({
      day,
      activities: dayPlaces.map(place => ({
        time: '10:00 AM',
        name: place.name,
        type: place.type,
        description: place.description,
        price: place.price
      }))
    });
  }

  res.json({ success: true, data: itinerary });
});

// User favorites (simplified - in production, this would use user authentication)
let userFavorites = [];

app.get('/api/favorites', (req, res) => {
  res.json({ success: true, data: userFavorites });
});

app.post('/api/favorites', (req, res) => {
  const { placeId } = req.body;

  if (!placeId) {
    return res.status(400).json({ success: false, message: 'Place ID required' });
  }

  // Find the place
  let place = null;
  Object.values(destinations).forEach(dest => {
    const foundPlace = dest.places.find(p => p.id === placeId);
    if (foundPlace) place = foundPlace;
  });

  if (!place) {
    return res.status(404).json({ success: false, message: 'Place not found' });
  }

  // Add to favorites if not already there
  if (!userFavorites.find(fav => fav.id === placeId)) {
    userFavorites.push(place);
  }

  res.json({ success: true, message: 'Added to favorites', data: userFavorites });
});

app.delete('/api/favorites/:id', (req, res) => {
  const placeId = parseInt(req.params.id);
  userFavorites = userFavorites.filter(fav => fav.id !== placeId);
  res.json({ success: true, message: 'Removed from favorites', data: userFavorites });
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ success: true, message: 'Trip Genie API is running!', timestamp: new Date().toISOString() });
});

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ success: false, message: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 Trip Genie server is running on port ${PORT}`);
  console.log(`📱 Frontend: http://localhost:${PORT}`);
  console.log(`🔗 API: http://localhost:${PORT}/api`);
});

module.exports = app;