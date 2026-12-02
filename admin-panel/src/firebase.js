
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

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

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
