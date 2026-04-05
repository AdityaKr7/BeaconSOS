import { db } from './firebase-config.js';
import { collection, addDoc, serverTimestamp, doc, onSnapshot, deleteDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

document.addEventListener('DOMContentLoaded', () => {
    // UI Elements
    const form = document.getElementById('sos-form');
    const btnLocation = document.getElementById('btn-location');
    const locationStatus = document.getElementById('location-status');
    const connectionStatusBadge = document.getElementById('connection-status');
    const connectionText = connectionStatusBadge.querySelector('.status-text');
    
    // State variables
    let userLocation = null;

    // Monitor Network Connectivity Status
    const updateOnlineStatus = () => {
        if (navigator.onLine) {
            connectionStatusBadge.className = 'status-badge status-online';
            connectionText.textContent = 'Online';
        } else {
            connectionStatusBadge.className = 'status-badge status-offline';
            connectionText.textContent = 'Offline - Pinging Queued';
        }
    };

    window.addEventListener('online', updateOnlineStatus);
    window.addEventListener('offline', updateOnlineStatus);
    updateOnlineStatus();

    // Setup Geolocation
    btnLocation.addEventListener('click', () => {
        if (!navigator.geolocation) {
            locationStatus.textContent = 'Geolocation is not supported by your browser.';
            return;
        }
        
        btnLocation.textContent = '⏳ Acquiring...';
        locationStatus.textContent = '';
        btnLocation.disabled = true;

        navigator.geolocation.getCurrentPosition(
            (position) => {
                userLocation = {
                    lat: position.coords.latitude,
                    lng: position.coords.longitude,
                    accuracy: position.coords.accuracy
                };
                locationStatus.textContent = `📍 Lat: ${userLocation.lat.toFixed(4)}, Lng: ${userLocation.lng.toFixed(4)}`;
                locationStatus.style.color = 'var(--accent-green)';
                btnLocation.textContent = '✅ Location Acquired';
            },
            (error) => {
                btnLocation.textContent = '📍 Acquire Precise Location';
                btnLocation.disabled = false;
                switch(error.code) {
                    case error.PERMISSION_DENIED:
                        locationStatus.textContent = "Location access denied. Please enable GPS.";
                        break;
                    case error.POSITION_UNAVAILABLE:
                        locationStatus.textContent = "Location information is unavailable.";
                        break;
                    case error.TIMEOUT:
                        locationStatus.textContent = "The request to get user location timed out.";
                        break;
                    default:
                        locationStatus.textContent = "An unknown error occurred.";
                        break;
                }
                locationStatus.style.color = 'var(--accent-red)';
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    });

    // Form Submission Handling
    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        if (!userLocation) {
            alert('Please acquire your location first so responders know where to find you!');
            return;
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'BROADCASTING...';

        try {
            const currentNeed = document.getElementById('needs').value;
            const currentDetails = document.getElementById('details').value;
            const currentName = document.getElementById('name').value || 'Anonymous';

            const payload = {
                name: currentName,
                need: currentNeed,
                details: currentDetails,
                location: userLocation,
                status: 'pending', // Can be pending, accepted, or resolved
                timestamp: serverTimestamp() // Firestore server timestamp
            };

            // Because Firestore offline persistence is enabled in firebase-config.js,
            // this write will succeed locally immediately and sync when online!
            const docRef = await addDoc(collection(db, "sos_requests"), payload);

            // Hide form and show live tracking view
            form.style.display = 'none';
            document.getElementById('active-request-view').style.display = 'block';

            // Realtime listener for this specific Victim's SOS doc
            let currentStatus = 'pending';
            const unsubscribeStatus = onSnapshot(doc(db, "sos_requests", docRef.id), (snapshot) => {
                const data = snapshot.data();
                if (!data) return; // if document was deleted

                currentStatus = data.status;

                const statusTitle = document.getElementById('status-title');
                const statusSubtitle = document.getElementById('status-subtitle');
                const volunteerCard = document.getElementById('volunteer-card');
                const volunteerName = document.getElementById('volunteer-name');
                const statusLoader = document.getElementById('status-loader');

                if (data.status === 'accepted') {
                    statusTitle.textContent = "Help is on the way!";
                    statusSubtitle.textContent = "A rescue team member has accepted your beacon.";
                    volunteerCard.style.display = 'block';
                    volunteerName.textContent = `Rescue Volunteer: ${data.acceptedBy?.split('@')[0].toUpperCase()}`;
                    statusLoader.style.borderColor = 'var(--text-secondary)';
                    statusLoader.style.borderTopColor = 'var(--accent-green)';
                } else if (data.status === 'resolved') {
                    statusTitle.textContent = "Mission Accomplished";
                    statusSubtitle.textContent = "Your emergency was marked as resolved by the volunteer. Stay safe.";
                    volunteerCard.style.display = 'none';
                    statusLoader.style.display = 'none';
                    document.getElementById('btn-cancel-sos').textContent = "Return Home";
                    unsubscribeStatus();
                }
            });

            // Handle cancellation / resetting
            document.getElementById('btn-cancel-sos').onclick = async () => {
                unsubscribeStatus();
                document.getElementById('btn-cancel-sos').textContent = "Canceling...";
                
                // If it isn't resolved yet, delete the pending/accepted request so volunteers don't waste time
                if (currentStatus !== 'resolved') {
                    try { await deleteDoc(doc(db, "sos_requests", docRef.id)); } catch (err) { console.error(err); }
                }

                // Reset UI
                form.reset();
                form.style.display = 'block';
                document.getElementById('active-request-view').style.display = 'none';
                document.getElementById('volunteer-card').style.display = 'none';
                document.getElementById('btn-cancel-sos').textContent = "Cancel Request / Return";
                document.getElementById('status-loader').style.display = 'block';
                document.getElementById('status-title').textContent = "Broadcasting SOS...";
                document.getElementById('status-subtitle').textContent = "Waiting for emergency responders to accept your request.";
                
                userLocation = null;
                locationStatus.textContent = '';
                btnLocation.textContent = '📍 Acquire Precise Location';
                btnLocation.disabled = false;
            };

            // alert('SOS Broadcasted successfully! Your request has been logged locally and will automatically sync with responders.');
        } catch (error) {
            console.error("Error broadcasting SOS:", error);
            alert('Failed to broadcast. Please try again.');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'BROADCAST SOS';
        }
    });
});
