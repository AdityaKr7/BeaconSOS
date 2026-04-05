import { db, auth } from './firebase-config.js';
import { collection, query, where, onSnapshot, doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";

onAuthStateChanged(auth, (user) => {
    if (!user) {
        window.location.href = "index.html";
    } else {
        const identitySpan = document.getElementById('volunteer-identity');
        if (identitySpan) {
            identitySpan.textContent = `${user.displayName || user.email || 'Volunteer'}`;
        }
    }
});

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Map centered on India/BIT Sindri by default
    const map = L.map('map').setView([23.8340, 86.4429], 13);
    
    // Add CartoDB Dark Matter tiles to match our dark UI
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(map);

    // Try to get user's (volunteer's) location
    map.locate({setView: true, maxZoom: 16});

    const activeTasksCountElement = document.getElementById('active-tasks-count');
    const panel = document.getElementById('volunteer-panel');
    let markers = {}; 

    // Custom Icons setup
    const pendingIcon = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-orange.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
    });

    const acceptedIcon = L.icon({
        iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-green.png',
        iconSize: [25, 41],
        iconAnchor: [12, 41]
    });

    let selectedRequestId = null;

    // 2. Real-time Firebase Listener for incoming SOS requests
    const q = query(collection(db, "sos_requests"), where("status", "in", ["pending", "accepted"]));
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
        let activeCount = 0;
        
        snapshot.docChanges().forEach((change) => {
            const data = change.doc.data();
            const id = change.doc.id;

            if (change.type === "added" || change.type === "modified") {
                if (data.status === 'pending') activeCount++;
                
                // If marker doesn't exist, create it
                if (!markers[id]) {
                    const marker = L.marker([data.location.lat, data.location.lng], { 
                        icon: data.status === 'pending' ? pendingIcon : acceptedIcon 
                    }).addTo(map);

                    marker.on('click', () => {
                        selectedRequestId = id;
                        document.getElementById('panel-name').textContent = data.name;
                        document.getElementById('panel-need').textContent = `Need: ${data.need.toUpperCase()}`;
                        document.getElementById('panel-details').textContent = data.details || 'No additional details provided.';
                        
                        const btnAccept = document.getElementById('btn-accept');
                        const btnResolve = document.getElementById('btn-resolve');
                        
                        const currentUserIdentity = auth.currentUser?.displayName || auth.currentUser?.email || "Unknown Volunteer";

                        if (data.status === 'accepted') {
                            if (data.acceptedBy === currentUserIdentity) {
                                // Task belongs to the active logged-in volunteer
                                btnAccept.style.display = 'none';
                                btnResolve.style.display = 'block';
                            } else {
                                // Task belongs to someone else
                                btnAccept.style.display = 'block';
                                btnResolve.style.display = 'none';
                                btnAccept.textContent = `ASSIGNED TO ${data.acceptedBy?.split('@')[0].toUpperCase()}`;
                                btnAccept.disabled = true;
                                btnAccept.style.background = 'var(--bg-card-hover)';
                            }
                        } else {
                            // Task is pending
                            btnAccept.style.display = 'block';
                            btnResolve.style.display = 'none';
                            btnAccept.textContent = 'ACCEPT DISPATCH';
                            btnAccept.disabled = false;
                            btnAccept.style.background = 'var(--accent-blue)';
                        }
                        
                        panel.style.display = 'block';
                    });

                    markers[id] = marker;
                } else {
                    // Update existing marker icon if status changed
                    markers[id].setIcon(data.status === 'pending' ? pendingIcon : acceptedIcon);
                    // If currently viewing this popup and status changes externally
                    if (selectedRequestId === id) {
                        const btnAccept = document.getElementById('btn-accept');
                        const btnResolve = document.getElementById('btn-resolve');
                        const currentUserIdentity = auth.currentUser?.displayName || auth.currentUser?.email || "Unknown";

                        if (data.status === 'accepted') {
                            if (data.acceptedBy === currentUserIdentity) {
                                btnAccept.style.display = 'none';
                                btnResolve.style.display = 'block';
                            } else {
                                btnAccept.style.display = 'block';
                                btnResolve.style.display = 'none';
                                btnAccept.textContent = `ASSIGNED TO ${data.acceptedBy?.split('@')[0].toUpperCase()}`;
                                btnAccept.disabled = true;
                                btnAccept.style.background = 'var(--bg-card-hover)';
                            }
                        }
                    }
                }
            }
            if (change.type === "removed") {
                if (markers[id]) {
                    map.removeLayer(markers[id]);
                    delete markers[id];
                }
            }
        });

        // Tally all pending markers across the board
        let totalPending = 0;
        snapshot.forEach(doc => { if (doc.data().status === 'pending') totalPending++; });
        activeTasksCountElement.textContent = `${totalPending} Active ${totalPending === 1 ? 'Alert' : 'Alerts'}`;
    }, (error) => {
        console.error("Error listening to Firestore: ", error);
        activeTasksCountElement.textContent = "Reconnecting...";
    });

    // 3. Accept Task Logic
    document.getElementById('btn-accept').addEventListener('click', async () => {
        if (!selectedRequestId) return;
        
        document.getElementById('btn-accept').disabled = true;
        document.getElementById('btn-accept').textContent = 'UPDATING...';

        try {
            const requestRef = doc(db, "sos_requests", selectedRequestId);
            const currentUserIdentity = auth.currentUser?.displayName || auth.currentUser?.email || "Unknown Volunteer";
            
            await updateDoc(requestRef, {
                status: 'accepted',
                acceptedBy: currentUserIdentity
            });
            // Snapshot listener will catch this and turn the marker green.
            alert('Dispatch accepted! Head to the location immediately.');
            // (Panel will automatically re-render the buttons thanks to the snapshot)
        } catch (error) {
            console.error("Error accepting task:", error);
            alert("Failed to accept dispatch. It may have already been accepted by another volunteer.");
            document.getElementById('btn-accept').disabled = false;
        }
    });

    // 4. Resolve Task Logic
    document.getElementById('btn-resolve').addEventListener('click', async () => {
        if (!selectedRequestId) return;
        
        const btnResolve = document.getElementById('btn-resolve');
        btnResolve.disabled = true;
        btnResolve.textContent = 'RESOLVING...';

        try {
            const requestRef = doc(db, "sos_requests", selectedRequestId);
            await updateDoc(requestRef, {
                status: 'resolved'
            });
            alert('Mission Complete! The distress beacon has been deactivated.');
            document.getElementById('volunteer-panel').style.display = 'none';
            selectedRequestId = null;
        } catch (error) {
            console.error("Error resolving task:", error);
            alert("Failed to resolve the dispatch.");
            btnResolve.disabled = false;
        }
    });

    document.getElementById('btn-close').addEventListener('click', () => {
        panel.style.display = 'none';
        selectedRequestId = null;
    });

    document.getElementById('btn-logout')?.addEventListener('click', () => {
        signOut(auth);
    });
});
