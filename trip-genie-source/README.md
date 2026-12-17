# Trip Genie - Travel Advisor Application

![Trip Genie Logo](https://images.unsplash.com/photo-1488646953014-85cb44e25828?w=600&h=200&fit=crop)

A comprehensive travel advisor application with both frontend and backend functionality, designed to help users discover amazing places, plan their trips, and create personalized itineraries.

## ✨ Features

### Frontend Features
- **Interactive Home Page** with popular destinations
- **Advanced Search** functionality with filters (restaurants, attractions, hotels)
- **Place Details** with reviews, ratings, and booking options
- **My Travel Plan** - Save and manage favorite places
- **Itinerary Generator** - Auto-generate day-by-day travel plans
- **Responsive Design** - Works on desktop, tablet, and mobile
- **Real-time Notifications** for user actions

### Backend Features
- **RESTful API** with comprehensive endpoints
- **Search and Filter** API for places and destinations
- **User Favorites** management system
- **Review System** for places
- **Itinerary Generation** API
- **Rate Limiting** and security middleware
- **CORS** enabled for cross-origin requests
- **Error Handling** and logging

## 🏗️ Tech Stack

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern styling with flexbox and grid
- **Vanilla JavaScript** - No frameworks, pure JS
- **Font Awesome** - Icons
- **Local Storage** - Client-side data persistence

### Backend
- **Node.js** - Runtime environment
- **Express.js** - Web framework
- **CORS** - Cross-origin resource sharing
- **Helmet** - Security middleware
- **Morgan** - HTTP request logger
- **Express Rate Limit** - Rate limiting middleware
- **Body Parser** - Request parsing
- **Dotenv** - Environment variables

## 📋 Prerequisites

Before you begin, ensure you have the following installed on your system:

- **Node.js** (version 14.0.0 or higher)
- **npm** (usually comes with Node.js)
- **Git** (optional, for version control)

You can download Node.js from: https://nodejs.org/

To verify your installation, run:
```bash
node --version
npm --version
```

## 🚀 Installation Guide

### Step 1: Extract the Application

1. Extract the `trip-advisor-app.zip` file to your desired location
2. Navigate to the extracted folder:
   ```bash
   cd trip-advisor-app
   ```

### Step 2: Install Dependencies

Install all required Node.js packages:
```bash
npm install
```

This will install all dependencies listed in `package.json`:
- express
- cors
- body-parser
- helmet
- morgan
- express-rate-limit
- dotenv
- nodemon (dev dependency)

### Step 3: Configure Environment Variables

The application includes a `.env` file with default configuration. You can modify it if needed:

```env
PORT=3000
NODE_ENV=development
```

### Step 4: Start the Application

#### Option A: Production Mode
```bash
npm start
```

#### Option B: Development Mode (with auto-restart)
```bash
npm run dev
```

### Step 5: Access the Application

Once the server starts, you'll see:
```
🚀 Trip Genie server is running on port 3000
📱 Frontend: http://localhost:3000
🔗 API: http://localhost:3000/api
```

Open your web browser and navigate to:
- **Frontend**: http://localhost:3000
- **API Health Check**: http://localhost:3000/api/health

## 📁 Project Structure

```
trip-advisor-app/
├── index.html              # Main HTML file
├── css/
│   └── style.css           # Styling and responsive design
├── js/
│   └── app.js              # Frontend JavaScript logic
├── server.js               # Backend Express server
├── package.json            # Node.js dependencies and scripts
├── .env                    # Environment variables
└── README.md               # This file
```

## 🔌 API Endpoints

### Destinations
- `GET /api/destinations` - Get all destinations
- `GET /api/destinations/:id` - Get specific destination

### Places
- `GET /api/search` - Search places with filters
- `GET /api/places/:id` - Get specific place details
- `POST /api/places/:id/reviews` - Add review to a place

### User Features
- `GET /api/favorites` - Get user favorites
- `POST /api/favorites` - Add place to favorites
- `DELETE /api/favorites/:id` - Remove from favorites

### Itinerary
- `POST /api/itinerary` - Generate travel itinerary

### Utility
- `GET /api/health` - API health check

## 🎯 Usage Guide

### 1. Explore Destinations
- Visit the home page to see popular destinations
- Click on destination cards to view places in that city

### 2. Search for Places
- Use the search bar to find specific locations
- Apply filters (All, Restaurants, Attractions, Hotels)
- Click on place cards to view detailed information

### 3. Manage Your Travel Plan
- Click "Add to My Plan" on any place detail page
- View your saved places in the "My Plan" section
- Remove places as needed

### 4. Generate Itinerary
- Go to the "Itinerary" section
- Select a city and number of days
- Click "Generate Itinerary" for a custom travel plan

## 🔧 Customization

### Adding New Destinations
Edit the `destinations` object in `server.js` to add new cities and places.

### Styling Changes
Modify `css/style.css` to customize the appearance.

### Feature Extensions
- Add user authentication
- Integrate with real booking APIs
- Connect to a database (PostgreSQL, MongoDB)
- Add payment processing
- Implement real-time chat support

## 🐛 Troubleshooting

### Common Issues

1. **Port Already in Use**
   ```
   Error: listen EADDRINUSE :::3000
   ```
   Solution: Change the port in `.env` file or kill the process using port 3000

2. **Node Modules Not Found**
   ```
   Error: Cannot find module 'express'
   ```
   Solution: Run `npm install` to install dependencies

3. **Permission Denied**
   ```
   Error: EACCES: permission denied
   ```
   Solution: Run with appropriate permissions or use a different port (8080, 8000)

### Performance Tips
- For production deployment, use PM2 for process management
- Enable gzip compression for better performance
- Use a reverse proxy like Nginx
- Implement caching strategies

## 🚀 Deployment

### Local Development
Already covered in the installation steps above.

### Production Deployment Options

#### 1. Heroku
```bash
# Install Heroku CLI
# Create Procfile with: web: node server.js
# Deploy to Heroku
```

#### 2. DigitalOcean/AWS/Google Cloud
```bash
# Upload files to server
# Install Node.js and npm
# Run npm install
# Use PM2 for process management
pm2 start server.js --name trip-genie
```

#### 3. Docker
```dockerfile
FROM node:14
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📝 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 📞 Support

For support and questions:
- Create an issue in the repository
- Email: support@tripgenie.com
- Documentation: Check this README file

## 🔄 Version History

- **v1.0.0** - Initial release with core functionality
  - Frontend with search, favorites, and itinerary features
  - Backend API with Express.js
  - Responsive design
  - Local storage integration

## 🎉 Acknowledgments

- Images courtesy of Unsplash
- Icons by Font Awesome
- Built with love for travelers worldwide

---

**Happy Traveling! 🌍✈️**