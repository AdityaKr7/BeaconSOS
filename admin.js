import { db, auth } from './firebase-config.js';
import { collection, onSnapshot, doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";
import { onAuthStateChanged, signOut, getIdTokenResult } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";

onAuthStateChanged(auth, async (user) => {
    if (!user) {
        window.location.href = "index.html";
        return;
    }

    try {
        const tokenResult = await getIdTokenResult(user, true);
        if (!tokenResult.claims.admin) {
            await signOut(auth);
            alert("Access denied. Admin account required.");
            window.location.href = "index.html";
        }
    } catch (error) {
        console.error("Admin auth verification failed:", error);
        await signOut(auth);
        window.location.href = "index.html";
    }
});

document.addEventListener('DOMContentLoaded', () => {
    // 1. Initialize Global Map
    const map = L.map('admin-map').setView([23.8340, 86.4429], 10);
    
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
    }).addTo(map);

    const heatLayer = L.heatLayer([], {
        radius: 25, 
        blur: 15, 
        maxZoom: 14,
        gradient: {0.4: '#ff9900', 0.6: '#ff6600', 1.0: '#ff3366'}
    }).addTo(map);

    const elPending = document.getElementById('count-pending');
    const elAssigned = document.getElementById('count-assigned');
    const elTotal = document.getElementById('count-total');
    const tbody = document.getElementById('master-tracker-body');

    // 2. Real-time Firebase Listener
    const unsubscribe = onSnapshot(collection(db, "sos_requests"), (snapshot) => {
        let stats = { pending: 0, accepted: 0, total: 0 };
        let heatPoints = [];
        let rawDocs = [];

        snapshot.forEach((docSnap) => {
            const data = docSnap.data();
            data.id = docSnap.id;
            rawDocs.push(data);
            
            stats.total++;
            
            if (data.status === 'pending') {
                stats.pending++;
                heatPoints.push([data.location?.lat, data.location?.lng, 1.0]);
            } else if (data.status === 'accepted') {
                stats.accepted++;
                heatPoints.push([data.location?.lat, data.location?.lng, 0.5]);
            }
        });

        // Update UI Stats
        elPending.textContent = stats.pending;
        elAssigned.textContent = stats.accepted;
        elTotal.textContent = stats.total;
        heatLayer.setLatLngs(heatPoints);

        // Update Detailed Data Table
        rawDocs.sort((a, b) => {
            const tA = a.timestamp?.seconds || 0;
            const tB = b.timestamp?.seconds || 0;
            return tB - tA; // descending
        });

        tbody.innerHTML = '';
        if (rawDocs.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 2rem; color: var(--text-secondary);">No SOS requests found in the database.</td></tr>';
        }

        rawDocs.forEach(d => {
            const tr = document.createElement('tr');
            tr.style.cursor = 'pointer';
            tr.setAttribute('data-lat', d.location?.lat);
            tr.setAttribute('data-lng', d.location?.lng);
            
            let statusBadge = `<span style="background:var(--accent-red); color:white; padding:0.2rem 0.6rem; border-radius:4px; font-size:0.75rem; font-weight:700;">PENDING</span>`;
            if (d.status === 'accepted') statusBadge = `<span style="background:var(--accent-blue); color:white; padding:0.2rem 0.6rem; border-radius:4px; font-size:0.75rem; font-weight:700;">ACCEPTED</span>`;
            if (d.status === 'resolved') statusBadge = `<span style="background:var(--accent-green); color:white; padding:0.2rem 0.6rem; border-radius:4px; font-size:0.75rem; font-weight:700;">RESOLVED</span>`;

            let actionHtml = '';
            if (d.status !== 'resolved') {
                actionHtml = `<button class="btn btn-outline force-resolve-btn" data-id="${d.id}" style="padding: 0.4rem 0.8rem; font-size: 0.75rem; border-color: var(--accent-green); color: var(--accent-green);">FORCE RESOLVE</button>`;
            } else {
                actionHtml = `<span style="color:var(--text-secondary); font-size:0.8rem; font-weight:600;">CLOSED</span>`;
            }

            tr.innerHTML = `
                <td>${statusBadge}</td>
                <td style="text-transform: capitalize; font-weight:600; color:var(--text-primary);">${d.need || 'N/A'}</td>
                <td style="color:var(--text-primary);">${d.name || 'Anonymous'}</td>
                <td>
                    <div style="font-size:0.8rem; color:var(--text-secondary);">
                      <code style="color:var(--accent-blue); background:rgba(0,0,0,0.3); padding:0.1rem 0.3rem; border-radius:4px; font-family:monospace;">Lat ${d.location?.lat?.toFixed(4)}, Lng ${d.location?.lng?.toFixed(4)}</code>
                      <div style="margin-top:0.3rem; line-height:1.3;">${d.details ? d.details : '<span style="opacity:0.5">-</span>'}</div>
                    </div>
                </td>
                <td style="color:var(--text-secondary);">${d.acceptedBy ? `<span style="color:var(--text-primary);">${d.acceptedBy}</span>` : 'Unassigned'}</td>
                <td>${actionHtml}</td>
            `;
            tbody.appendChild(tr);
        });

    }, (error) => {
        console.error("Error listening to Global Firestore: ", error);
        elPending.textContent = "ERR";
    });

    // 3. Admin Actions via Event Delegation
    let highlightMarker = null;

    tbody.addEventListener('click', async (e) => {
        // Handle "Force Resolve" button click
        if (e.target.classList.contains('force-resolve-btn')) {
            const reqId = e.target.getAttribute('data-id');
            if (confirm("Are you sure you want to forcefully override and permanently resolve this distress signal? This removes it from all volunteer maps.")) {
                e.target.textContent = "CLOSING...";
                e.target.style.opacity = "0.5";
                
                try {
                    await updateDoc(doc(db, "sos_requests", reqId), { status: 'resolved' });
                } catch (err) {
                    console.error(err);
                    alert("HQ System Failure: Insufficient privileges or network error.");
                    e.target.textContent = "FORCE RESOLVE";
                    e.target.style.opacity = "1";
                }
            }
            return; // Don't trigger the row click
        }

        // Handle Row Click to Pan Map and add Pin
        const tr = e.target.closest('tr');
        if (tr) {
            const lat = parseFloat(tr.getAttribute('data-lat'));
            const lng = parseFloat(tr.getAttribute('data-lng'));
            
            if (!isNaN(lat) && !isNaN(lng)) {
                if (highlightMarker) {
                    map.removeLayer(highlightMarker);
                }
                
                // Add a visually distinct orange pin for focused requests in the Admin map
                const customIcon = L.icon({
                    iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-gold.png',
                    iconSize: [25, 41],
                    iconAnchor: [12, 41]
                });

                highlightMarker = L.marker([lat, lng], {icon: customIcon}).addTo(map);
                
                // Smoothly fly the admin's viewport to the exact coordinates
                map.flyTo([lat, lng], 15, { animate: true, duration: 1.5 });
            }
        }
    });

    document.getElementById('btn-logout')?.addEventListener('click', () => {
        signOut(auth);
    });
});
