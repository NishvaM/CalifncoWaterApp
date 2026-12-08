import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  StatusBar,
  Linking,
} from "react-native";

import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";
import { adjustProductStock } from "../firebase/inventory";
import { FadeInView } from "../components/AnimatedViews";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  formatINR,
  getStatusTheme,
} from "../theme/theme";

export default function OrderHistoryScreen({ user, onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState("");

  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const ordersQuery = query(
      collection(db, "orders"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(
      ordersQuery,
      (snapshot) => {
        const orderList = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        orderList.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
          return dateB - dateA;
        });

        setOrders(orderList);
        setLoading(false);
      },
      (error) => {
        console.log("Order history error:", error);
        Alert.alert("Error", "Unable to load your orders.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";
    return timestamp.toDate().toLocaleDateString("en-IN");
  };

  const getPaymentMethodLabel = (order) => {
    const method = (
      order.paymentMethod ||
      order.paymentMode ||
      ""
    ).toLowerCase();

    if (method === "online_razorpay" || method === "online") {
      return "Online Payment (Razorpay)";
    }
    if (method === "cash_on_delivery" || method === "cod") {
      return "Cash on Delivery";
    }
    if (method === "online_demo" || method === "demo") {
      return "Online Payment (Demo)";
    }
    return method ? method.replace(/_/g, " ") : "Not specified";
  };

  const handleCancelOrder = (order) => {
    if ((order.status || "pending").toLowerCase() !== "pending") {
      Alert.alert("Cannot Cancel", "Only pending orders can be cancelled.");
      return;
    }

    Alert.alert(
      "Cancel Order?",
      `Are you sure you want to cancel Order #${order.id.slice(0, 8)}?`,
      [
        { text: "Keep Order", style: "cancel" },
        {
          text: "Yes, Cancel",
          style: "destructive",
          onPress: async () => {
            try {
              setCancellingId(order.id);
              await updateDoc(doc(db, "orders", order.id), {
                status: "cancelled",
                cancelledBy: "customer",
                cancelledAt: serverTimestamp(),
              });
              await adjustProductStock(order.items || [], 1);
              Alert.alert("Order Cancelled", "Your order has been cancelled.");
            } catch (error) {
              console.log("Customer cancel error:", error);
              Alert.alert(
                "Cancellation Failed",
                "Unable to cancel this order. Please contact support."
              );
            } finally {
              setCancellingId("");
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <StatusBar
          backgroundColor={COLORS.forestDeep}
          barStyle="light-content"
        />
        <ActivityIndicator size="large" color={COLORS.forest} />
        <Text style={styles.loadingText}>Loading your orders...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.75}
        >
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>PURCHASE HISTORY</Text>
        <Text style={styles.heading}>My Orders</Text>
        <Text style={styles.subtitle}>Real-time order tracking &amp; status</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {orders.length === 0 ? (
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrapper}>
              <Text style={styles.emptyIcon}>0</Text>
            </View>
            <Text style={styles.emptyTitle}>No Orders Yet</Text>
            <Text style={styles.emptyText}>
              Your placed orders will appear here with live status updates.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.countText}>
              {orders.length} {orders.length === 1 ? "ORDER" : "ORDERS"}
            </Text>

            {orders.map((order, orderIdx) => {
              const status = (order.status || "pending").toLowerCase();
              const statusTheme = getStatusTheme(status);
              const isPending = status === "pending";
              const isCancelling = cancellingId === order.id;

              return (
                <FadeInView
                  key={order.id}
                  delay={Math.min(orderIdx, 5) * 50}
                  offsetY={12}
                  style={styles.orderCard}
                >
                  <View style={styles.orderTop}>
                    <View>
                      <Text style={styles.orderId}>
                        Order #{order.id.slice(0, 8)}
                      </Text>
                      <Text style={styles.date}>
                        Placed on {formatDate(order.createdAt)}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        { backgroundColor: statusTheme.bg },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: statusTheme.color },
                        ]}
                      />
                      <Text
                        style={[styles.status, { color: statusTheme.color }]}
                      >
                        {status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.metaBox}>
                    <Text style={styles.metaText}>
                      <Text style={styles.metaLabel}>Payment: </Text>
                      {getPaymentMethodLabel(order)} (
                      {(order.paymentStatus || "pending").toUpperCase()})
                    </Text>

                    {!!(order.address || order.deliveryLocation?.address) && (
                      <Text style={styles.metaText} numberOfLines={2}>
                        <Text style={styles.metaLabel}>Delivery: </Text>
                        {order.address || order.deliveryLocation?.address}
                      </Text>
                    )}

                    {order.deliveryLocation?.latitude != null &&
                      order.deliveryLocation?.longitude != null && (
                        <TouchableOpacity
                          onPress={() => {
                            const mapUrl = `https://www.google.com/maps?q=${order.deliveryLocation.latitude},${order.deliveryLocation.longitude}`;
                            Linking.openURL(mapUrl);
                          }}
                          style={styles.mapLinkBtn}
                        >
                          <Text style={styles.mapLinkText}>
                            📍 View Pin on Map ↗
                          </Text>
                        </TouchableOpacity>
                      )}
                  </View>

                  <View style={styles.divider} />

                  {(order.items || []).map((item, index) => (
                    <View key={index} style={styles.itemRow}>
                      <Text style={styles.itemName}>
                        {item.name || item.title || "Product"}
                      </Text>
                      <Text style={styles.itemQuantity}>
                        {item.quantity || 1} × {formatINR(item.price || 0)}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Order Total</Text>
                    <Text style={styles.totalAmount}>
                      {formatINR(order.total || 0)}
                    </Text>
                  </View>

                  {isPending && (
                    <TouchableOpacity
                      style={[
                        styles.cancelButton,
                        isCancelling && { opacity: 0.6 },
                      ]}
                      onPress={() => handleCancelOrder(order)}
                      disabled={isCancelling}
                    >
                      {isCancelling ? (
                        <ActivityIndicator color={COLORS.red} size="small" />
                      ) : (
                        <Text style={styles.cancelButtonText}>
                          Cancel Order
                        </Text>
                      )}
                    </TouchableOpacity>
                  )}
                </FadeInView>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.cream,
  },
  loadingText: {
    marginTop: 12,
    color: COLORS.forest,
    fontWeight: "700",
  },

  /* Header */
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 22,
    paddingTop: HEADER_TOP,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 14,
  },
  backText: {
    color: COLORS.headerMuted,
    fontSize: 15,
    fontWeight: "700",
  },
  eyebrow: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.surface,
  },
  subtitle: {
    color: COLORS.headerMuted,
    marginTop: 4,
    fontSize: 13,
  },

  /* Content */
  content: {
    padding: 18,
    paddingBottom: 35,
  },
  countText: {
    color: COLORS.sage,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 12,
    letterSpacing: 1,
  },

  /* Empty state */
  emptyCard: {
    alignItems: "center",
    marginTop: 32,
    padding: 32,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  emptyIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.sageSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.forest,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.forest,
    marginTop: 16,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
    fontSize: 13.5,
  },

  /* Order card */
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  orderId: {
    fontWeight: "800",
    color: COLORS.forest,
    fontSize: 15.5,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  status: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  date: {
    color: COLORS.muted,
    marginTop: 3,
    fontSize: 12,
  },
  metaBox: {
    backgroundColor: COLORS.creamSoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "#E8E4D8",
    padding: 11,
    marginTop: 12,
    gap: 5,
  },
  metaLabel: {
    fontWeight: "700",
    color: COLORS.forest,
  },
  metaText: {
    color: COLORS.ink,
    fontSize: 12.5,
    lineHeight: 18,
  },
  mapLinkBtn: {
    marginTop: 4,
    alignSelf: "flex-start",
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
  },
  mapLinkText: {
    color: COLORS.forest,
    fontSize: 11.5,
    fontWeight: "800",
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.line,
    marginVertical: 14,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  itemName: {
    color: COLORS.ink,
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    lineHeight: 18,
  },
  itemQuantity: {
    color: COLORS.muted,
    marginLeft: 10,
    fontSize: 12.5,
    fontWeight: "700",
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 13,
    marginTop: 5,
  },
  totalLabel: {
    fontWeight: "700",
    color: COLORS.muted,
    fontSize: 13,
  },
  totalAmount: {
    fontWeight: "900",
    color: COLORS.forest,
    fontSize: 18,
  },
  cancelButton: {
    marginTop: 14,
    backgroundColor: COLORS.redBg,
    borderRadius: RADIUS.sm,
    paddingVertical: 11,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.redBorder,
  },
  cancelButtonText: {
    color: COLORS.red,
    fontWeight: "800",
    fontSize: 13,
  },
});
