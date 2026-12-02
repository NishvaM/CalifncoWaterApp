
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
  query,
  where,
  doc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";

export default function ServiceHistoryScreen({ user, onBack }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

  // Listen for real-time service updates
  useEffect(() => {
    if (!user?.uid) {
      setLoading(false);
      return;
    }

    const serviceQuery = query(
      collection(db, "serviceRequests"),
      where("userId", "==", user.uid)
    );

    const unsubscribe = onSnapshot(
      serviceQuery,
      (snapshot) => {
        const serviceList = snapshot.docs.map((document) => ({
          id: document.id,
          ...document.data(),
        }));

        serviceList.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;

          return dateB - dateA;
        });

        setServices(serviceList);
        setLoading(false);
      },
      (error) => {
        console.log("Service history error:", error);
        Alert.alert("Error", "Unable to load service history.");
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user?.uid]);

  // Customer confirmation popup
  const confirmServiceDone = (service) => {
    Alert.alert(
      "Confirm Service Completion",
      "Have you received the service and confirmed that the work is completed?",
      [
        {
          text: "Not Yet",
          style: "cancel",
        },
        {
          text: "Yes, Service Done",
          onPress: () => updateServiceStatus(service),
        },
      ]
    );
  };

  // Update service as completed by customer
  const updateServiceStatus = async (service) => {
    if (!user?.uid || service.userId !== user.uid) {
      Alert.alert(
        "Error",
        "You cannot update this service request."
      );
      return;
    }

    const currentStatus = (
      service.status || "pending"
    ).toLowerCase();

    if (
      ["completed", "cancelled"].includes(currentStatus)
    ) {
      return;
    }

    try {
      setUpdatingId(service.id);

      await updateDoc(
        doc(db, "serviceRequests", service.id),
        {
          status: "completed",
          completedAt: serverTimestamp(),
          completedBy: "customer",
        }
      );

      Alert.alert(
        "Thank You!",
        "Service marked as completed successfully."
      );

      // onSnapshot automatically updates the service list
    } catch (error) {
      console.log("Service completion error:", error);

      Alert.alert(
        "Update Failed",
        error.code === "permission-denied"
          ? "You don't have permission to update this service. Please check Firestore security rules."
          : "Unable to update service status. Please try again."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const getStatusColor = (status) => {
    switch ((status || "pending").toLowerCase()) {
      case "completed":
        return "#47745B";
      case "cancelled":
        return "#C0392B";
      case "in progress":
        return "#2874A6";
      default:
        return "#C58B32";
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) {
      return "Date unavailable";
    }

    return timestamp.toDate().toLocaleDateString("en-IN");
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>My Services</Text>

        <Text style={styles.subtitle}>
          Track your service bookings
        </Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#173F35" />

          <Text style={styles.loadingText}>
            Loading your services...
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {services.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyIcon}>🔧</Text>

              <Text style={styles.emptyTitle}>
                No Service Bookings
              </Text>

              <Text style={styles.emptyText}>
                Your service bookings will appear here.
              </Text>
            </View>
          ) : (
            services.map((service) => {
              const status = (
                service.status || "pending"
              ).toLowerCase();

              const isCompleted = status === "completed";
              const isCancelled = status === "cancelled";
              const isUpdating = updatingId === service.id;

              return (
                <View key={service.id} style={styles.card}>
                  <View style={styles.topRow}>
                    <Text style={styles.serviceType}>
                      {service.serviceType || "Service Request"}
                    </Text>

                    <Text
                      style={[
                        styles.status,
                        {
                          color: getStatusColor(status),
                        },
                      ]}
                    >
                      {status.toUpperCase()}
                    </Text>
                  </View>

                  <Text style={styles.bookingDate}>
                    Booking Date: {service.date || "Not specified"}
                  </Text>

                  <View style={styles.divider} />

                  <Text style={styles.label}>Customer Name</Text>

                  <Text style={styles.value}>
                    {service.customerName || "Not available"}
                  </Text>

                  <Text style={styles.label}>Phone Number</Text>

                  <Text style={styles.value}>
                    {service.phone || "Not available"}
                  </Text>

                  <Text style={styles.label}>Service Address</Text>

                  <Text style={styles.value}>
                    {service.address || "Not available"}
                  </Text>

                  <Text style={styles.label}>
                    Problem Description
                  </Text>

                  <Text style={styles.description}>
                    {service.description || "No description provided"}
                  </Text>

                  {/* Customer completion button */}
                  {!isCompleted && !isCancelled && (
                    <TouchableOpacity
                      style={[
                        styles.doneButton,
                        isUpdating && styles.disabledButton,
                      ]}
                      disabled={isUpdating}
                      onPress={() => confirmServiceDone(service)}
                    >
                      {isUpdating ? (
                        <ActivityIndicator color="#FFFFFF" />
                      ) : (
                        <Text style={styles.doneButtonText}>
                          ✓ Mark as Completed
                        </Text>
                      )}
                    </TouchableOpacity>
                  )}

                  {/* Completed status */}
                  {isCompleted && (
                    <View style={styles.completedBox}>
                      <Text style={styles.completedText}>
                        ✓ Service Completed
                      </Text>

                      <Text style={styles.completedBy}>
                        Confirmed by: {service.completedBy || "Admin"}
                      </Text>
                    </View>
                  )}

                  {/* Cancelled status */}
                  {isCancelled && (
                    <View style={styles.cancelledBox}>
                      <Text style={styles.cancelledText}>
                        ✕ Service Cancelled
                      </Text>
                    </View>
                  )}

                  <View style={styles.footer}>
                    <Text style={styles.footerText}>
                      Request ID: {service.id.slice(0, 8)}
                    </Text>

                    <Text style={styles.footerText}>
                      Created: {formatDate(service.createdAt)}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F0E5",
  },
  header: {
    backgroundColor: "#173F35",
    padding: 22,
    paddingTop: 48,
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
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    color: "#173F35",
    marginTop: 12,
  },
  empty: {
    alignItems: "center",
    marginTop: 90,
  },
  emptyIcon: {
    fontSize: 45,
  },
  emptyTitle: {
    fontSize: 21,
    fontWeight: "bold",
    color: "#173F35",
    marginTop: 15,
  },
  emptyText: {
    color: "#849187",
    marginTop: 8,
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 17,
    marginBottom: 16,
    elevation: 2,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceType: {
    fontSize: 17,
    fontWeight: "bold",
    color: "#173F35",
    flex: 1,
  },
  status: {
    fontSize: 11,
    fontWeight: "bold",
    marginLeft: 8,
  },
  bookingDate: {
    color: "#849187",
    marginTop: 9,
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: "#EAE5DA",
    marginVertical: 14,
  },
  label: {
    color: "#849187",
    fontSize: 12,
    marginTop: 10,
  },
  value: {
    color: "#24352D",
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
  },
  description: {
    color: "#24352D",
    fontSize: 14,
    marginTop: 5,
    lineHeight: 21,
  },
  doneButton: {
    backgroundColor: "#47745B",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
  },
  doneButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "bold",
  },
  disabledButton: {
    opacity: 0.6,
  },
  completedBox: {
    backgroundColor: "#E8F2E9",
    padding: 13,
    borderRadius: 10,
    marginTop: 18,
  },
  completedText: {
    color: "#47745B",
    fontWeight: "bold",
    textAlign: "center",
  },
  completedBy: {
    color: "#47745B",
    fontSize: 11,
    textAlign: "center",
    marginTop: 5,
  },
  cancelledBox: {
    backgroundColor: "#FBE9E7",
    padding: 13,
    borderRadius: 10,
    marginTop: 18,
  },
  cancelledText: {
    color: "#C0392B",
    fontWeight: "bold",
    textAlign: "center",
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: "#EAE5DA",
    marginTop: 15,
    paddingTop: 12,
  },
  footerText: {
    color: "#849187",
    fontSize: 11,
    marginBottom: 5,
  },
});
