# BeaconSOS 🚨🌍

<p align="center">
  <strong>A real-time, offline-first disaster response coordination platform.</strong>
</p>

## Overview
BeaconSOS bridges the critical gap between stranded individuals, on-ground volunteers, and HQ coordinators during catastrophic events. Built with an offline-first architecture, the platform queues distress signals when cellular networks fail and automatically blasts them to dispatchers the second connectivity is restored.

## Features ✨
- **Offline SOS Pinging:** Progressive Web App (PWA) Service Worker caching queues requests when offline.
- **Role-Based Access Control (RBAC):** Firebase Authentication gates Operational (Volunteer) and Coordination (Admin) dashboards.
- **Smart Dispatch:** Volunteers can lock onto a task, updating the global database to eliminate duplication of effort (other volunteers see "ASSIGNED").
- **Live Victim Tracking:** Victims receive real-time updates directly on their device tracking the active status and the name of the assigned volunteer.
- **HQ Admin Dashboard:** Centralized God-Mode tracker featuring a Leaflet.js thermal heatmap detailing disaster congestion zones, chronological task sorting, and manual override capabilities.
- **Dark Mode Glassmorphism:** A premium, high-contrast aesthetic that is easy on the eyes during prolonged emergency use.

## Tech Stack 🛠️
- **Frontend:** Vanilla HTML5, CSS3 (Custom Variables & Glassmorphism UI), JavaScript (ES6+).
- **Mapping Engine:** Leaflet.js with CartoDB Dark Matter tiles, Leaflet.heat for congestion mapping.
- **Backend/Database:** Firebase Authentication & Cloud Firestore.
- **Offline Support:** PWA Manifest & Service Workers caching strategy.

## Live Demo 🌐
This platform is fully deployed and accessible online via GitHub Pages.

**[🌍 View Live Platform Here](https://adityakr7.github.io/BeaconSOS/)**

## License 📜
This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
