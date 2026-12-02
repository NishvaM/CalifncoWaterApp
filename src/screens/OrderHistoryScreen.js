
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
} from "react-native";

import {
  collection,
  getDocs,
  query,
  where,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";

export default function OrderHistoryScreen({ user, onBack }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchOrders = async () => {
      try {
        const ordersQuery = query(
          collection(db, "orders"),
          where("userId", "==", user.uid)
        );

        const snapshot = await getDocs(ordersQuery);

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
      } catch (error) {
        console.log("Order history error:", error);
        Alert.alert("Error", "Unable to load your orders.");
      } finally {
        setLoading(false);
      }
    };

    if (user?.uid) {
      fetchOrders();
    } else {
      setLoading(false);
    }
  }, [user?.uid]);

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";
    return timestamp.toDate().toLocaleDateString("en-IN");
  };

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

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#173F35" />
        <Text style={styles.loadingText}>Loading your orders...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>My Orders</Text>
        <Text style={styles.subtitle}>Your purchase history</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {orders.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>No Orders Yet</Text>
            <Text style={styles.emptyText}>
              Your orders will appear here after checkout.
            </Text>
          </View>
        ) : (
          orders.map((order) => (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderTop}>
                <Text style={styles.orderId}>
                  Order #{order.id.slice(0, 8)}
                </Text>

                <Text
                  style={[
                    styles.status,
                    { color: getStatusColor(order.status) },
                  ]}
                >
                  {(order.status || "Pending").toUpperCase()}
                </Text>
              </View>

              <Text style={styles.date}>
                {formatDate(order.createdAt)}
              </Text>

              <View style={styles.divider} />

              {(order.items || []).map((item, index) => (
                <View key={index} style={styles.itemRow}>
                  <Text style={styles.itemName}>
                    {item.name || item.title || "Product"}
                  </Text>
                  <Text style={styles.itemQuantity}>
                    Qty: {item.quantity || 1}
                  </Text>
                </View>
              ))}

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total Amount</Text>
                <Text style={styles.totalAmount}>
                  ₹{Number(order.total || 0).toLocaleString("en-IN")}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F0E5",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F5F0E5",
  },
  loadingText: {
    marginTop: 12,
    color: "#173F35",
  },
  header: {
    backgroundColor: "#173F35",
    padding: 22,
    paddingTop: 45,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  backText: {
    color: "#D9CDB8",
    fontSize: 16,
    marginBottom: 18,
  },
  heading: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  subtitle: {
    color: "#D9CDB8",
    marginTop: 5,
  },
  content: {
    padding: 18,
    paddingBottom: 35,
  },
  empty: {
    alignItems: "center",
    marginTop: 80,
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#173F35",
  },
  emptyText: {
    color: "#849187",
    marginTop: 8,
    textAlign: "center",
  },
  orderCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 17,
    marginBottom: 16,
    elevation: 2,
  },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderId: {
    fontWeight: "bold",
    color: "#173F35",
    fontSize: 15,
  },
  status: {
    fontSize: 11,
    fontWeight: "bold",
  },
  date: {
    color: "#849187",
    marginTop: 8,
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: "#EAE5DA",
    marginVertical: 13,
  },
  itemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  itemName: {
    color: "#24352D",
    flex: 1,
  },
  itemQuantity: {
    color: "#849187",
    marginLeft: 10,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#EAE5DA",
    paddingTop: 12,
    marginTop: 5,
  },
  totalLabel: {
    fontWeight: "bold",
    color: "#173F35",
  },
  totalAmount: {
    fontWeight: "bold",
    color: "#173F35",
    fontSize: 17,
  },
});
