
import {
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";
import products from "./products.js";

export const uploadProducts = async () => {
  try {
    if (!Array.isArray(products) || products.length === 0) {
      console.log("No products found to upload.");
      return false;
    }

    for (const product of products) {
      if (!product.id) {
        console.log("Product is missing an ID:", product);
        continue;
      }

      await setDoc(
        doc(db, "products", String(product.id)),
        {
          ...product,
          updatedAt: serverTimestamp(),
          available: true,
        },
        { merge: true }
      );
    }

    console.log(
      `Successfully updated ${products.length} products in Firestore!`
    );

    return true;
  } catch (error) {
    console.error("Product upload error:", error);
    return false;
  }
};
