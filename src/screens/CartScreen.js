import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
} from "react-native";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  softGreen: "#E5EBDD",
  red: "#B64B4B",
  line: "#EDE6D6",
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
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <View style={styles.header}>
        <Text style={styles.title}>My Cart</Text>
        <Text style={styles.subtitle}>
          {cart.length} different products
        </Text>
      </View>

      {cart.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIconWrap}>
            <Text style={styles.emptyIcon}>🛒</Text>
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyText}>
            Add products to get started.
          </Text>

          <TouchableOpacity
            activeOpacity={0.85}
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
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {cart.map((item) => (
              <View key={item.id} style={styles.card}>
                <View style={styles.productInfo}>
                  <Text style={styles.productName} numberOfLines={2}>
                    {item.name}
                  </Text>
                  <Text style={styles.price}>
                    ₹{Number(item.price).toLocaleString("en-IN")}
                  </Text>

                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => onRemove(item.id)}
                  >
                    <Text style={styles.remove}>Remove</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.quantity}>
                  <TouchableOpacity
                    activeOpacity={0.8}
                    style={styles.quantityButton}
                    onPress={() => onDecrease(item.id)}
                  >
                    <Text style={styles.quantityText}>−</Text>
                  </TouchableOpacity>

                  <Text style={styles.count}>{item.quantity}</Text>

                  <TouchableOpacity
                    activeOpacity={0.8}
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
              activeOpacity={0.85}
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

  // HEADER
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingTop: 56,
    paddingBottom: 28,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  title: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  subtitle: {
    color: "#D9E5D9",
    marginTop: 6,
    fontSize: 13,
    letterSpacing: 0.5,
  },

  // LIST
  list: {
    flex: 1,
  },
  listContent: {
    padding: 18,
    paddingBottom: 8,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  productInfo: {
    flex: 1,
    paddingRight: 12,
  },
  productName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "700",
    lineHeight: 20,
  },
  price: {
    color: COLORS.secondary,
    fontWeight: "800",
    fontSize: 15,
    marginTop: 6,
  },
  removeButton: {
    alignSelf: "flex-start",
    marginTop: 10,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 6,
    backgroundColor: "#FBEFEE",
  },
  remove: {
    color: COLORS.red,
    fontSize: 11.5,
    fontWeight: "700",
  },

  // QUANTITY
  quantity: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.softGreen,
    borderRadius: 12,
    padding: 4,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: COLORS.white,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityText: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "700",
  },
  count: {
    color: COLORS.primary,
    fontWeight: "800",
    fontSize: 15,
    minWidth: 32,
    textAlign: "center",
  },

  // SUMMARY
  summary: {
    backgroundColor: COLORS.white,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 14,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 16,
    marginBottom: 18,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  totalLabel: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  total: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: "900",
  },
  checkoutButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 14.5,
    letterSpacing: 0.4,
  },
  continueButton: {
    alignItems: "center",
    padding: 14,
  },
  continueText: {
    color: COLORS.secondary,
    fontWeight: "700",
    fontSize: 13.5,
  },

  // EMPTY STATE
  empty: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 30,
  },
  emptyIconWrap: {
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: COLORS.softGreen,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 46,
  },
  emptyTitle: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 22,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
    fontSize: 14,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 12,
    marginTop: 26,
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 4,
  },
});