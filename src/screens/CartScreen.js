
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
};

export default function CartScreen({
  cart,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
  onContinueShopping,
}) {
  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>My Cart</Text>
        <Text style={styles.subtitle}>
          {cart.length} different products
        </Text>
      </View>

      {cart.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>🛒</Text>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyText}>
            Add products to get started.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onContinueShopping}
          >
            <Text style={styles.buttonText}>Explore Products</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.list}
            showsVerticalScrollIndicator={false}
          >
            {cart.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.productInfo}>
                  <Text style={styles.productName}>{item.name}</Text>
                  <Text style={styles.price}>
                    ₹{Number(item.price).toLocaleString("en-IN")}
                  </Text>

                  <TouchableOpacity onPress={() => onRemove(item.id)}>
                    <Text style={styles.remove}>Remove</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.quantity}>
                  <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => onDecrease(item.id)}
                  >
                    <Text style={styles.quantityText}>−</Text>
                  </TouchableOpacity>

                  <Text style={styles.count}>{item.quantity}</Text>

                  <TouchableOpacity
                    style={styles.quantityButton}
                    onPress={() => onIncrease(item.id)}
                  >
                    <Text style={styles.quantityText}>+</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </ScrollView>

          <View style={styles.summary}>
            <View style={styles.totalRow}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.total}>
                ₹{total.toLocaleString("en-IN")}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.checkoutButton}
              onPress={onCheckout}
            >
              <Text style={styles.buttonText}>
                Proceed to Checkout →
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.continueButton}
              onPress={onContinueShopping}
            >
              <Text style={styles.continueText}>
                Continue Shopping
              </Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 24,
    paddingTop: 48,
  },
  title: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
  },
  subtitle: {
    color: "#D9E5D9",
    marginTop: 5,
  },
  list: {
    flex: 1,
    padding: 18,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  productInfo: {
    flex: 1,
    paddingRight: 8,
  },
  productName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
  },
  price: {
    color: COLORS.secondary,
    fontWeight: "800",
    marginTop: 6,
  },
  remove: {
    color: "#B64B4B",
    marginTop: 9,
    fontSize: 12,
  },
  quantity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: "#E5EBDD",
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "700",
  },
  count: {
    color: COLORS.text,
    fontWeight: "800",
    fontSize: 15,
  },
  summary: {
    backgroundColor: COLORS.white,
    padding: 20,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 18,
  },
  totalLabel: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "700",
  },
  total: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "900",
  },
  checkoutButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 11,
    alignItems: "center",
  },
  buttonText: {
    color: COLORS.white,
    fontWeight: "800",
  },
  continueButton: {
    alignItems: "center",
    padding: 14,
  },
  continueText: {
    color: COLORS.secondary,
    fontWeight: "700",
  },
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  emptyIcon: {
    fontSize: 55,
  },
  emptyTitle: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 15,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10,
    marginTop: 22,
  },
});
