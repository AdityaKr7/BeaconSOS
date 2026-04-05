import { initializeApp } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-app.js";
import { 
  getFirestore, 
  enableIndexedDbPersistence 
} from "https://www.gstatic.com/firebasejs/10.9.0/firebase-firestore.js";

// TODO: Replace the config below with your actual Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBZ2uRR6n-VoznysTReXbb6WcDzT6rNvMQ",
  authDomain: "beaconsos-856ca.firebaseapp.com",
  projectId: "beaconsos-856ca",
  storageBucket: "beaconsos-856ca.firebasestorage.app",
  messagingSenderId: "249792335924",
  appId: "1:249792335924:web:1c2e9489d200bc300c7a61",
  measurementId: "G-CM2M0BEZ91"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
import { getAuth } from "https://www.gstatic.com/firebasejs/10.9.0/firebase-auth.js";
const auth = getAuth(app);

// Enable offline persistence for the Offline-First capability
enableIndexedDbPersistence(db).catch((err) => {
  if (err.code == 'failed-precondition') {
    console.error("Multiple tabs open, persistence can only be enabled in one tab at a a time.");
  } else if (err.code == 'unimplemented') {
    console.error("The current browser doesn't support all of the features required to enable persistence");
  } else {
    console.error("Error enabling offline persistence: ", err);
  }
});

export { db, auth, app };
