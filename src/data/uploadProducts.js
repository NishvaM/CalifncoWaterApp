
import { collection, doc, setDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import products from "./products.js";

export const uploadProducts = async () => {
  try {
    for (const product of products) {
      await setDoc(doc(db, "products", product.id), {
        ...product,
        createdAt: new Date(),
        available: true,
      });
    }

    console.log("All 50 products uploaded successfully!");
    return true;
  } catch (error) {
    console.log("Product upload error:", error.message);
    return false;
  }
};
