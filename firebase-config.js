// firebase-config.js

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getDatabase,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  push,
  child,
  serverTimestamp,
  onDisconnect
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyBONSQrksGAIgTuqI8bNWcw2mHshnV5FqY",
  authDomain: "find-the-imposter-4f0cd.firebaseapp.com",
  databaseURL: "https://find-the-imposter-4f0cd-default-rtdb.firebaseio.com", 
  projectId: "find-the-imposter-4f0cd",
  storageBucket: "find-the-imposter-4f0cd.firebasestorage.app",
  messagingSenderId: "619830069",
  appId: "1:619830069:web:1ff9aab42facbb3ab10a7c",
  measurementId: "G-QFB4F2Z75F"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

export {
  db,
  ref,
  set,
  get,
  update,
  remove,
  onValue,
  push,
  child,
  serverTimestamp,
  onDisconnect
};