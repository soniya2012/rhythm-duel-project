// Trip Genie Application JavaScript

// Sample data for different cities
const destinations = {
    paris: {
        name: "Paris, France",
        places: [
            {
                id: 1,
                name: "Eiffel Tower",
                type: "attraction",
                rating: 4.8,
                price: "€25",
                image: "https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?w=300&h=200&fit=crop",
                description: "Iconic iron lattice tower on the Champ de Mars in Paris, France. It is named after the engineer Gustave Eiffel, whose company designed and built the tower."
            },
            {
                id: 2,
                name: "Le Comptoir du Relais",
                type: "restaurant",
                rating: 4.6,
                price: "€€€",
                image: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=300&h=200&fit=crop",
                description: "Traditional French bistro in Saint-Germain-des-Prés offering classic dishes and excellent wine selection."
            },
            {
                id: 3,
                name: "Louvre Museum",
                type: "attraction",
                rating: 4.7,
                price: "€17",
                image: "https://images.unsplash.com/photo-1541336032412-2048a678540d?w=300&h=200&fit=crop",
                description: "The world's largest art museum and a historic monument in Paris, France. Home to the Mona Lisa and thousands of other masterpieces."
            },
            {
                id: 4,
                name: "Hotel des Invalides",
                type: "hotel",
                rating: 4.5,
                price: "€200/night",
                image: "https://images.unsplash.com/photo-1551882547-ff40c63fe5fa?w=300&h=200&fit=crop",
                description: "Historic luxury hotel near Les Invalides with elegant rooms and exceptional service."
            }
        ]
    },
    tokyo: {
        name: "Tokyo, Japan",
        places: [
            {
                id: 5,
                name: "Senso-ji Temple",
                type: "attraction",
                rating: 4.7,
                price: "Free",
                image: "https://images.unsplash.com/photo-1545569341-9eb8b30979d9?w=300&h=200&fit=crop",
                description: "Ancient Buddhist temple located in Asakusa, Tokyo. Tokyo's oldest temple and one of its most significant."
            },
            {
                id: 6,
                name: "Jiro Sushi",
                type: "restaurant",
                rating: 4.9,
                price: "¥¥¥¥",
                image: "https://images.unsplash.com/photo-1579584425555-c3ce17fd4351?w=300&h=200&fit=crop",
                description: "World-renowned sushi restaurant run by Jiro Ono, featured in the documentary 'Jiro Dreams of Sushi'."
            },
            {
                id: 7,
                name: "Tokyo Skytree",
                type: "attraction",
                rating: 4.6,
                price: "¥2100",
                image: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=300&h=200&fit=crop",
                description: "Broadcasting and observation tower in Sumida, Tokyo. The tallest structure in Japan and second tallest in the world."
            }
        ]
    },
    nyc: {
        name: "New York, USA",
        places: [
            {
                id: 8,
                name: "Statue of Liberty",
                type: "attraction",
                rating: 4.5,
                price: "$23",
                image: "https://images.unsplash.com/photo-1485871981521-5b1fd3805b6d?w=300&h=200&fit=crop",
                description: "Neoclassical sculpture on Liberty Island in New York Harbor. A symbol of freedom and democracy."
            },
            {
                id: 9,
                name: "Katz's Delicatessen",
                type: "restaurant",
                rating: 4.4,
                price: "$$$",
                image: "https://images.unsplash.com/photo-1565299624946-b28f40a0ca4b?w=300&h=200&fit=crop",
                description: "Famous Jewish delicatessen on the Lower East Side, known for its pastrami sandwiches since 1888."
            },
            {
                id: 10,
                name: "Central Park",
                type: "attraction",
                rating: 4.8,
                price: "Free",
                image: "https://images.unsplash.com/photo-1496442226666-8d4d0e62e6e9?w=300&h=200&fit=crop",
                description: "Urban park in Manhattan, New York City, located between the Upper West Side and Upper East Side."
            }
        ]
    }
};

// Application state
let currentSection = 'home';
let favorites = JSON.parse(localStorage.getItem('tripGenieFavorites')) || [];
let currentSearchResults = [];

// DOM elements
const sections = document.querySelectorAll('.section');
const navLinks = document.querySelectorAll('.nav-link');

// Initialize application
document.addEventListener('DOMContentLoaded', function() {
    showSection('home');
    updateFavoritesDisplay();

    // Add event listeners to navigation
    navLinks.forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const sectionId = this.getAttribute('href').substring(1);
            showSection(sectionId);
        });
    });
});

// Navigation functions
function showSection(sectionId) {
    sections.forEach(section => {
        section.classList.remove('active');
    });

    navLinks.forEach(link => {
        link.classList.remove('active');
    });

    document.getElementById(sectionId).classList.add('active');
    document.querySelector(`[href="#${sectionId}"]`).classList.add('active');
    currentSection = sectionId;
}

// Search functionality
function searchLocation() {
    const searchTerm = document.getElementById('location-search').value.toLowerCase();
    if (searchTerm.includes('paris')) {
        loadDestination('paris');
    } else if (searchTerm.includes('tokyo')) {
        loadDestination('tokyo');
    } else if (searchTerm.includes('new york') || searchTerm.includes('nyc')) {
        loadDestination('nyc');
    } else {
        // Generic search - show all results
        const allPlaces = [];
        Object.values(destinations).forEach(dest => {
            allPlaces.push(...dest.places);
        });
        displaySearchResults(allPlaces);
        showSection('search');
    }
}

function loadDestination(cityKey) {
    const city = destinations[cityKey];
    if (city) {
        displaySearchResults(city.places);
        showSection('search');
    }
}

function displaySearchResults(places) {
    currentSearchResults = places;
    const resultsContainer = document.getElementById('search-results');

    if (places.length === 0) {
        resultsContainer.innerHTML = '<p class="empty-state">No results found. Try searching for Paris, Tokyo, or New York.</p>';
        return;
    }

    resultsContainer.innerHTML = places.map(place => `
        <div class="place-card" onclick="showPlaceDetail(${place.id})">
            <img src="${place.image}" alt="${place.name}">
            <div class="card-content">
                <h4>${place.name}</h4>
                <p>${place.description.substring(0, 100)}...</p>
                <div class="rating">
                    <span class="stars">${'★'.repeat(Math.floor(place.rating))}${'☆'.repeat(5 - Math.floor(place.rating))}</span>
                    <span>${place.rating}</span>
                </div>
                <div class="price">${place.price}</div>
            </div>
        </div>
    `).join('');
}

// Filter functionality
function filterResults(type) {
    const filterBtns = document.querySelectorAll('.filter-btn');
    filterBtns.forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');

    let filteredResults;
    if (type === 'all') {
        filteredResults = currentSearchResults;
    } else {
        filteredResults = currentSearchResults.filter(place => place.type === type);
    }

    displaySearchResults(filteredResults);
}

// Place detail modal
function showPlaceDetail(placeId) {
    const place = findPlaceById(placeId);
    if (!place) return;

    const modal = document.getElementById('detail-modal');
    const modalBody = document.getElementById('modal-body');

    const isFavorite = favorites.some(fav => fav.id === place.id);

    modalBody.innerHTML = `
        <div class="place-detail">
            <img src="${place.image}" alt="${place.name}">
            <h3>${place.name}</h3>
            <div class="rating">
                <span class="stars">${'★'.repeat(Math.floor(place.rating))}${'☆'.repeat(5 - Math.floor(place.rating))}</span>
                <span>${place.rating}</span>
            </div>
            <div class="description">
                <p>${place.description}</p>
                <p><strong>Type:</strong> ${place.type.charAt(0).toUpperCase() + place.type.slice(1)}</p>
                <p><strong>Price:</strong> ${place.price}</p>
            </div>
            <div class="action-buttons">
                <button class="btn ${isFavorite ? 'btn-success' : 'btn-primary'}" onclick="${isFavorite ? 'removeFromFavorites' : 'addToFavorites'}(${place.id})">
                    <i class="fas ${isFavorite ? 'fa-check' : 'fa-heart'}"></i> 
                    ${isFavorite ? 'Added to Plan' : 'Add to My Plan'}
                </button>
                <button class="btn btn-primary" onclick="bookPlace(${place.id})">
                    <i class="fas fa-calendar"></i> Book Now
                </button>
            </div>
        </div>
    `;

    modal.style.display = 'block';
}

function closeModal() {
    document.getElementById('detail-modal').style.display = 'none';
}

// Close modal when clicking outside
window.onclick = function(event) {
    const modal = document.getElementById('detail-modal');
    if (event.target === modal) {
        modal.style.display = 'none';
    }
}

// Favorites functionality
function addToFavorites(placeId) {
    const place = findPlaceById(placeId);
    if (place && !favorites.some(fav => fav.id === place.id)) {
        favorites.push(place);
        localStorage.setItem('tripGenieFavorites', JSON.stringify(favorites));
        updateFavoritesDisplay();
        showPlaceDetail(placeId); // Refresh modal

        // Show success message
        showNotification('Added to your travel plan!', 'success');
    }
}

function removeFromFavorites(placeId) {
    favorites = favorites.filter(fav => fav.id !== placeId);
    localStorage.setItem('tripGenieFavorites', JSON.stringify(favorites));
    updateFavoritesDisplay();
    closeModal();

    // Show success message
    showNotification('Removed from your travel plan!', 'info');
}

function updateFavoritesDisplay() {
    const container = document.getElementById('favorites-container');

    if (favorites.length === 0) {
        container.innerHTML = '<p class="empty-state">No places saved yet. Start exploring and add your favorites!</p>';
        return;
    }

    container.innerHTML = favorites.map(place => `
        <div class="favorite-item">
            <img src="${place.image}" alt="${place.name}">
            <div class="favorite-info">
                <h4>${place.name}</h4>
                <p>${place.description.substring(0, 80)}...</p>
                <div class="rating">
                    <span class="stars">${'★'.repeat(Math.floor(place.rating))}</span>
                    <span>${place.rating}</span>
                </div>
            </div>
            <button class="remove-favorite" onclick="removeFromFavorites(${place.id})">
                <i class="fas fa-trash"></i> Remove
            </button>
        </div>
    `).join('');
}

// Itinerary generator
function generateItinerary() {
    const city = document.getElementById('itinerary-city').value;
    const days = parseInt(document.getElementById('itinerary-days').value);
    const resultContainer = document.getElementById('generated-itinerary');

    const cityData = destinations[city];
    if (!cityData) return;

    const itineraries = {
        paris: {
            1: [
                { time: "9:00 AM", activity: "Visit Eiffel Tower", description: "Start your day at Paris's most iconic landmark" },
                { time: "11:30 AM", activity: "Seine River Cruise", description: "Enjoy a scenic boat ride along the Seine" },
                { time: "1:00 PM", activity: "Lunch at Le Comptoir du Relais", description: "Traditional French cuisine" },
                { time: "3:00 PM", activity: "Louvre Museum", description: "Explore world-famous art collections" },
                { time: "6:00 PM", activity: "Stroll through Tuileries Garden", description: "Relax in beautiful gardens" }
            ]
        },
        tokyo: {
            1: [
                { time: "8:00 AM", activity: "Visit Senso-ji Temple", description: "Start with Tokyo's oldest temple" },
                { time: "10:00 AM", activity: "Explore Asakusa District", description: "Traditional shopping and culture" },
                { time: "12:00 PM", activity: "Sushi lunch at Jiro", description: "World-renowned sushi experience" },
                { time: "2:30 PM", activity: "Tokyo Skytree", description: "Panoramic city views" },
                { time: "5:00 PM", activity: "Shibuya Crossing", description: "Experience the world's busiest intersection" }
            ]
        },
        nyc: {
            1: [
                { time: "9:00 AM", activity: "Statue of Liberty", description: "Ferry to Liberty Island" },
                { time: "12:00 PM", activity: "Lunch at Katz's Delicatessen", description: "Famous pastrami sandwiches" },
                { time: "2:00 PM", activity: "Central Park", description: "Walk through America's most famous park" },
                { time: "4:00 PM", activity: "Metropolitan Museum of Art", description: "World-class art collection" },
                { time: "7:00 PM", activity: "Times Square", description: "Experience the neon lights and energy" }
            ]
        }
    };

    let html = '';
    for (let day = 1; day <= days; day++) {
        const dayItinerary = itineraries[city][1]; // Using day 1 template for all days
        html += `
            <div class="day-itinerary">
                <h4>Day ${day} - ${cityData.name}</h4>
                ${dayItinerary.map(item => `
                    <div class="activity">
                        <strong>${item.time}:</strong> ${item.activity}
                        <br><small>${item.description}</small>
                    </div>
                `).join('')}
            </div>
        `;
    }

    resultContainer.innerHTML = html;
}

// Utility functions
function findPlaceById(id) {
    for (const city of Object.values(destinations)) {
        const place = city.places.find(p => p.id === id);
        if (place) return place;
    }
    return null;
}

function bookPlace(placeId) {
    const place = findPlaceById(placeId);
    showNotification(`Booking functionality would redirect to booking page for ${place.name}`, 'info');
    closeModal();
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.style.cssText = `
        position: fixed;
        top: 100px;
        right: 20px;
        background: ${type === 'success' ? '#28a745' : '#17a2b8'};
        color: white;
        padding: 1rem 1.5rem;
        border-radius: 5px;
        box-shadow: 0 4px 15px rgba(0,0,0,0.2);
        z-index: 3000;
        opacity: 0;
        transform: translateX(100%);
        transition: all 0.3s ease;
    `;
    notification.textContent = message;

    document.body.appendChild(notification);

    // Animate in
    setTimeout(() => {
        notification.style.opacity = '1';
        notification.style.transform = 'translateX(0)';
    }, 100);

    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.opacity = '0';
        notification.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(notification);
        }, 300);
    }, 3000);
}

// Handle Enter key in search
document.getElementById('location-search').addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        searchLocation();
    }
});