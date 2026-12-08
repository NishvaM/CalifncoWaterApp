import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebaseConfig";

/**
 * Adjusts Firestore product stock atomically for each ordered item.
 * deltaSign: -1 to decrement on order placement, +1 to restore on cancellation.
 */
export async function adjustProductStock(items = [], deltaSign = -1) {
  if (!Array.isArray(items) || items.length === 0) return;

  for (const item of items) {
    const productId = item.productId || item.id;
    const qty = Math.max(0, Number(item.quantity || 0));
    if (!productId || qty <= 0) continue;

    try {
      const productRef = doc(db, "products", String(productId));
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(productRef);
        if (!snap.exists()) return;

        const currentStock = Math.max(0, Number(snap.data().stock ?? 0));
        const nextStock = Math.max(0, currentStock + deltaSign * qty);

        tx.update(productRef, {
          stock: nextStock,
          updatedAt: serverTimestamp(),
        });
      });
    } catch (error) {
      // Do not block order placement/cancellation if Firestore rules restrict product writes to admins
      console.log(`Stock sync skipped for ${productId}:`, error?.code || error?.message);
    }
  }
}
