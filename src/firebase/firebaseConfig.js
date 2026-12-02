
import { initializeApp } from "firebase/app";
import {
  initializeAuth,
  getReactNativePersistence,
} from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAcRlSCy9VKmS_FvyprzW_3nlIrrGttMYo",
  authDomain: "califncowaterapp.firebaseapp.com",
  projectId: "califncowaterapp",
  storageBucket: "califncowaterapp.firebasestorage.app",
  messagingSenderId: "638336421198",
  appId: "1:638336421198:web:da8172a4fcc677f41ee21f",
  measurementId: "G-4RQ9JG2FCJ"
};

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});

export const db = getFirestore(app);
