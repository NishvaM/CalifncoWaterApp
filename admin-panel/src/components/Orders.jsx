
import  { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Platform,
} from "react-native";

import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";

/* -------------------------------------------------------------------------- */
/*                                   THEME                                    */
/* -------------------------------------------------------------------------- */

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  background: "#F6F5F0",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#E3E7DF",
  divider: "#EAE5DA",
  headerMuted: "#C8D8CA",
};

const SHADOW = Platform.select({
  ios: {
    shadowColor: "#0F2D25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  android: {
    elevation: 3,
  },
  default: {},
});

export default function OrderHistoryScreen({ user, onBack }) {
  const currentUid = user?.uid ?? null;

  // Store orders and loading status together.
  // This avoids setting loading synchronously inside useEffect.
  const [ordersState, setOrdersState] = useState(() => ({
    uid: currentUid,
    loading: Boolean(currentUid),
    orders: [],
  }));

  // Show loading when the current user changes and their orders
  // have not been loaded yet.
  const loading =
    Boolean(currentUid) &&
    (ordersState.uid !== currentUid || ordersState.loading);

  // Prevent showing the previous user's orders after a user change.
  const orders =
    ordersState.uid === currentUid
      ? ordersState.orders
      : [];

  /* ------------------------------------------------------------------------ */
  /*                              FETCH ORDERS                                */
  /* ------------------------------------------------------------------------ */

  useEffect(() => {
    if (!currentUid) {
      return;
    }

    let isActive = true;

    const fetchOrders = async () => {
      let orderList = [];
      let fetchError = null;

      try {
        const ordersQuery = query(
          collection(db, "orders"),
          where("userId", "==", currentUid)
        );

        const snapshot = await getDocs(ordersQuery);

        orderList = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        orderList.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;

          return dateB - dateA;
        });
      } catch (error) {
        fetchError = error;

        console.log("Order history error:", error);
      } finally {
        if (isActive) {
          // State update happens after the asynchronous request.
          setOrdersState({
            uid: currentUid,
            loading: false,
            orders: orderList,
          });

          if (fetchError) {
            Alert.alert(
              "Error",
              "Unable to load your orders."
            );
          }
        }
      }
    };

    fetchOrders();

    return () => {
      isActive = false;
    };
  }, [currentUid]);

  /* ------------------------------------------------------------------------ */
  /*                              FORMAT DATE                                 */
  /* ------------------------------------------------------------------------ */

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) {
      return "Date unavailable";
    }

    return timestamp.toDate().toLocaleDateString("en-IN");
  };

  /* ------------------------------------------------------------------------ */
  /*                              STATUS COLOR                                */
  /* ------------------------------------------------------------------------ */

  const getStatusColor = (status) => {
    switch ((status || "pending").toLowerCase()) {
      case "delivered":
        return "#47745B";

      case "cancelled":
        return "#C0392B";

      case "confirmed":
        return "#2874A6";

      default:
        return "#C58B32";
    }
  };

  /* ------------------------------------------------------------------------ */
  /*                              LOADING                                     */
  /* ------------------------------------------------------------------------ */

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={COLORS.primary}
        />

        <Text style={styles.loadingText}>
          Loading your orders...
        </Text>
      </View>
    );
  }

  /* ------------------------------------------------------------------------ */
  /*                              MAIN UI                                     */
  /* ------------------------------------------------------------------------ */

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backText}>
            ← Back
          </Text>
        </TouchableOpacity>

        <Text style={styles.heading}>
          My Orders
        </Text>

        <Text style={styles.subtitle}>
          Your purchase history
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {!currentUid ? (
          <View style={styles.empty}>
            <View style={styles.emptyIconWrapper}>
              <Text style={styles.emptyIcon}>!</Text>
            </View>

            <Text style={styles.emptyTitle}>
              Please Sign In
            </Text>

            <Text style={styles.emptyText}>
              Sign in to view your order history.
            </Text>
          </View>
        ) : orders.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIconWrapper}>
              <Text style={styles.emptyIcon}>0</Text>
            </View>

            <Text style={styles.emptyTitle}>
              No Orders Yet
            </Text>

            <Text style={styles.emptyText}>
              Your orders will appear here after checkout.
            </Text>
          </View>
        ) : (
          <>
            <Text style={styles.countText}>
              {orders.length}{" "}
              {orders.length === 1 ? "order" : "orders"}
            </Text>

            {orders.map((order) => {
              const statusColor = getStatusColor(
                order.status
              );

              return (
                <View
                  key={order.id}
                  style={styles.orderCard}
                >
                  <View style={styles.orderTop}>
                    <Text style={styles.orderId}>
                      Order #{order.id.slice(0, 8)}
                    </Text>

                    <View
                      style={[
                        styles.statusBadge,
                        {
                          borderColor: statusColor,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.statusDot,
                          {
                            backgroundColor: statusColor,
                          },
                        ]}
                      />

                      <Text
                        style={[
                          styles.status,
                          {
                            color: statusColor,
                          },
                        ]}
                      >
                        {(order.status || "Pending").toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.date}>
                    {formatDate(order.createdAt)}
                  </Text>

                  <View style={styles.divider} />

                  {(order.items || []).map((item, index) => (
                    <View
                      key={`${order.id}-${index}`}
                      style={styles.itemRow}
                    >
                      <Text style={styles.itemName}>
                        {item.name || item.title || "Product"}
                      </Text>

                      <Text style={styles.itemQuantity}>
                        Qty: {item.quantity || 1}
                      </Text>
                    </View>
                  ))}

                  <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>
                      Total Amount
                    </Text>

                    <Text style={styles.totalAmount}>
                      ₹
                      {Number(
                        order.total || 0
                      ).toLocaleString("en-IN")}
                    </Text>
                  </View>
                </View>
              );
            })}
          </>
        )}
      </ScrollView>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: COLORS.background,
  },

  loadingText: {
    marginTop: 12,
    color: COLORS.primary,
    fontWeight: "600",
  },

  /* Header */
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingTop: 48,
    paddingBottom: 26,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    ...SHADOW,
  },

  backButton: {
    alignSelf: "flex-start",
    marginBottom: 18,
    paddingVertical: 4,
  },

  backText: {
    color: COLORS.headerMuted,
    fontSize: 15,
    fontWeight: "600",
  },

  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.white,
  },

  subtitle: {
    color: COLORS.headerMuted,
    marginTop: 5,
    fontSize: 13,
  },

  /* Content */
  content: {
    padding: 18,
    paddingBottom: 35,
  },

  countText: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "600",
    marginBottom: 12,
    letterSpacing: 0.3,
  },

  /* Empty state */
  empty: {
    alignItems: "center",
    marginTop: 80,
    paddingHorizontal: 20,
  },

  emptyIconWrapper: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#E5EBDD",
    justifyContent: "center",
    alignItems: "center",
  },

  emptyIcon: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.secondary,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.primary,
    marginTop: 16,
  },

  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
    textAlign: "center",
    lineHeight: 20,
  },

  /* Order card */
  orderCard: {
    backgroundColor: COLORS.white,
    borderRadius: 16,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },

  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  orderId: {
    fontWeight: "800",
    color: COLORS.primary,
    fontSize: 15,
  },

  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: 1,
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
    marginTop: 8,
    fontSize: 12,
  },

  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 14,
  },

  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },

  itemName: {
    color: COLORS.text,
    flex: 1,
    fontSize: 13,
    lineHeight: 18,
  },

  itemQuantity: {
    color: COLORS.muted,
    marginLeft: 10,
    fontSize: 12,
    fontWeight: "600",
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    paddingTop: 13,
    marginTop: 5,
  },

  totalLabel: {
    fontWeight: "700",
    color: COLORS.primary,
    fontSize: 14,
  },

  totalAmount: {
    fontWeight: "900",
    color: COLORS.secondary,
    fontSize: 18,
  },
});
