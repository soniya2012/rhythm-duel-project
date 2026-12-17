# Trip Genie Installation Guide

## Overview
This guide will walk you through the complete installation and setup process for the Trip Genie Travel Advisor application, including both frontend and backend components.

## System Requirements

### Minimum Requirements
- **Operating System**: Windows 10, macOS 10.14, or Linux (Ubuntu 18.04+)
- **RAM**: 4GB minimum, 8GB recommended
- **Disk Space**: 500MB free space
- **Internet Connection**: Required for initial setup and API dependencies

### Software Prerequisites
Before installing Trip Genie, ensure you have:

1. **Node.js** (version 14.0.0 or higher)
   - Download from: https://nodejs.org/
   - Choose the LTS (Long Term Support) version
   - Includes npm (Node Package Manager) automatically

2. **Text Editor** (optional but recommended)
   - Visual Studio Code: https://code.visualstudio.com/
   - Sublime Text: https://www.sublimetext.com/
   - Atom: https://atom.io/

3. **Web Browser**
   - Chrome, Firefox, Safari, or Edge (latest versions)

## Pre-Installation Verification

### Verify Node.js Installation
Open your terminal/command prompt and run:
```bash
node --version
npm --version
```

Expected output should show version numbers:
```
v16.14.0  (or higher)
8.3.1     (or higher)
```

If you see "command not found" errors, you need to install Node.js first.

## Installation Steps

### Step 1: Download and Extract
1. Download the `trip-advisor-app.zip` file
2. Extract the zip file to your desired location
   - **Windows**: Right-click → "Extract All"
   - **macOS**: Double-click the zip file
   - **Linux**: `unzip trip-advisor-app.zip`

3. Navigate to the extracted folder:
   ```bash
   cd trip-advisor-app
   ```

### Step 2: Install Dependencies
Run the following command to install all required packages:
```bash
npm install
```

**What this does:**
- Downloads and installs Express.js web framework
- Installs security middleware (Helmet, CORS)
- Sets up development tools (Nodemon)
- Configures all project dependencies

**Expected output:**
```
added 95 packages from 89 contributors and audited 95 packages in 8.456s
found 0 vulnerabilities
```

### Step 3: Environment Configuration
The application includes a `.env` file with default settings:
```env
PORT=3000
NODE_ENV=development
```

**Optional modifications:**
- Change `PORT=3000` to use a different port (e.g., `PORT=8080`)
- Keep `NODE_ENV=development` for local testing

### Step 4: Start the Application

#### Method A: Production Mode
```bash
npm start
```

#### Method B: Development Mode (Recommended for testing)
```bash
npm run dev
```

**Development mode benefits:**
- Automatic server restart on file changes
- Enhanced error logging
- Better debugging information

### Step 5: Verify Installation
After starting the server, you should see:
```
🚀 Trip Genie server is running on port 3000
📱 Frontend: http://localhost:3000
🔗 API: http://localhost:3000/api
```

**Test the installation:**
1. Open your web browser
2. Navigate to: `http://localhost:3000`
3. You should see the Trip Genie homepage
4. Test the API: `http://localhost:3000/api/health`

## File Structure Explained

```
trip-advisor-app/
├── index.html              # Main webpage
├── css/
│   └── style.css           # All styling and responsive design
├── js/
│   └── app.js              # Frontend JavaScript functionality
├── server.js               # Backend Node.js server
├── package.json            # Project dependencies and scripts
├── .env                    # Environment configuration
└── README.md               # Detailed documentation
```

## Testing Your Installation

### Frontend Testing
1. **Home Page**: Should display popular destinations
2. **Search**: Try searching for "Paris" or "Tokyo"
3. **Navigation**: Click through different sections (Search, My Plan, Itinerary)
4. **Responsive Design**: Resize browser window to test mobile view

### Backend API Testing
Test these endpoints in your browser:

1. **Health Check**: `http://localhost:3000/api/health`
2. **Destinations**: `http://localhost:3000/api/destinations`
3. **Search**: `http://localhost:3000/api/search?q=paris`

Expected JSON responses indicate successful backend operation.

## Troubleshooting Common Issues

### Issue 1: "Port already in use"
**Error message:**
```
Error: listen EADDRINUSE :::3000
```

**Solutions:**
1. **Option A**: Change port in `.env` file:
   ```env
   PORT=8080
   ```

2. **Option B**: Kill existing process:
   - **Windows**: `netstat -ano | findstr :3000` then `taskkill /F /PID [PID]`
   - **macOS/Linux**: `lsof -ti:3000 | xargs kill -9`

### Issue 2: "Module not found"
**Error message:**
```
Error: Cannot find module 'express'
```

**Solution:**
```bash
# Delete node_modules and package-lock.json
rm -rf node_modules package-lock.json
# Reinstall dependencies
npm install
```

### Issue 3: Permission denied
**Error message:**
```
Error: EACCES: permission denied
```

**Solutions:**
1. **Run with different port**: Change to port 8080 or higher
2. **Fix npm permissions** (macOS/Linux):
   ```bash
   sudo npm install -g npm
   ```

### Issue 4: Browser shows "Cannot connect"
**Possible causes:**
- Server not started
- Wrong URL (check port number)
- Firewall blocking connection

**Solutions:**
1. Verify server is running (check terminal output)
2. Try different browsers
3. Check firewall settings

## Advanced Configuration

### Custom Port Configuration
To run on a different port:
1. Edit `.env` file:
   ```env
   PORT=8080
   ```
2. Restart server
3. Access at: `http://localhost:8080`

### Development vs Production
- **Development**: Use `npm run dev` for auto-restart
- **Production**: Use `npm start` for stable operation

### Adding SSL/HTTPS (Advanced)
For secure connections, you'll need:
1. SSL certificates
2. Modified server configuration
3. HTTPS redirect setup

## Performance Optimization

### For Better Performance:
1. **Close other applications** to free up system resources
2. **Use modern browsers** (Chrome, Firefox latest versions)
3. **Clear browser cache** if experiencing issues
4. **Restart server** periodically during development

### Memory Usage:
- Normal usage: ~50-100MB RAM
- High traffic: ~200-500MB RAM

## Security Considerations

### Default Security Features:
- **Helmet**: Adds security headers
- **CORS**: Enables cross-origin requests
- **Rate Limiting**: Prevents API abuse
- **Input Validation**: Basic request validation

### Additional Security (Production):
- Use HTTPS
- Implement user authentication
- Add request logging
- Use environment variables for secrets

## Next Steps After Installation

### Immediate Actions:
1. **Explore the interface**: Test all features
2. **Check API endpoints**: Verify backend functionality
3. **Review code**: Understand the application structure

### Customization Options:
1. **Add new destinations**: Edit `server.js`
2. **Modify styling**: Update `css/style.css`
3. **Extend functionality**: Add new features to `js/app.js`

### Integration Possibilities:
- Connect to real booking APIs
- Add payment processing
- Integrate with mapping services
- Add user authentication system

## Getting Help

### If You Need Assistance:
1. **Check README.md**: Detailed documentation in the zip file
2. **Review error messages**: Often contain helpful information
3. **Check browser console**: Press F12 to see JavaScript errors
4. **Restart everything**: Sometimes solves mysterious issues

### Common Success Indicators:
✅ No error messages in terminal
✅ Browser loads the homepage
✅ API endpoints return JSON data
✅ Navigation works between sections
✅ Search functionality operates

## Congratulations!
If you've successfully completed these steps, you now have a fully functional Travel Advisor application running locally. The app includes both a modern web interface and a robust backend API, ready for further customization and development.

**Ready to explore? Visit http://localhost:3000 and start planning your next adventure!** 🌍✈️