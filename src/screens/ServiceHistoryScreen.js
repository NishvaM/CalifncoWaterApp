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

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#E4E0D3",
  divider: "#EAE5DA",
  headerMuted: "#D9CDB8",
  completedBg: "#E8F2E9",
  cancelledBg: "#FBE9E7",
  cancelled: "#C0392B",
};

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
      Alert.alert("Error", "You cannot update this service request.");
      return;
    }

    const currentStatus = (service.status || "pending").toLowerCase();

    if (["completed", "cancelled"].includes(currentStatus)) {
      return;
    }

    try {
      setUpdatingId(service.id);

      await updateDoc(doc(db, "serviceRequests", service.id), {
        status: "completed",
        completedAt: serverTimestamp(),
        completedBy: "customer",
      });

      Alert.alert("Thank You!", "Service marked as completed successfully.");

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

  const getStatusBackground = (status) => {
    switch ((status || "pending").toLowerCase()) {
      case "completed":
        return "#E8F2E9";
      case "cancelled":
        return "#FBE9E7";
      case "in progress":
        return "#E6F0F8";
      default:
        return "#FAF1E0";
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) {
      return "Date unavailable";
    }

    return timestamp.toDate().toLocaleDateString("en-IN");
  };

  const renderField = (label, value, valueStyle = styles.value) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Text style={valueStyle}>{value}</Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>My Services</Text>

        <Text style={styles.subtitle}>Track your service bookings</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />

          <Text style={styles.loadingText}>Loading your services...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {services.length === 0 ? (
            <View style={styles.empty}>
              <View style={styles.emptyIconWrap}>
                <Text style={styles.emptyIcon}>🔧</Text>
              </View>

              <Text style={styles.emptyTitle}>No Service Bookings</Text>

              <Text style={styles.emptyText}>
                Your service bookings will appear here.
              </Text>
            </View>
          ) : (
            services.map((service) => {
              const status = (service.status || "pending").toLowerCase();

              const isCompleted = status === "completed";
              const isCancelled = status === "cancelled";
              const isUpdating = updatingId === service.id;

              return (
                <View key={service.id} style={styles.card}>
                  <View style={styles.topRow}>
                    <Text style={styles.serviceType} numberOfLines={2}>
                      {service.serviceType || "Service Request"}
                    </Text>

                    <View
                      style={[
                        styles.statusPill,
                        { backgroundColor: getStatusBackground(status) },
                      ]}
                    >
                      <Text
                        style={[
                          styles.status,
                          { color: getStatusColor(status) },
                        ]}
                      >
                        {status.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.bookingDate}>
                    Booking Date: {service.date || "Not specified"}
                  </Text>

                  <View style={styles.divider} />

                  {renderField(
                    "Customer Name",
                    service.customerName || "Not available"
                  )}

                  {renderField("Phone Number", service.phone || "Not available")}

                  {renderField(
                    "Service Address",
                    service.address || "Not available"
                  )}

                  {renderField(
                    "Problem Description",
                    service.description || "No description provided",
                    styles.description
                  )}

                  {/* Customer completion button */}
                  {!isCompleted && !isCancelled && (
                    <TouchableOpacity
                      style={[
                        styles.doneButton,
                        isUpdating && styles.disabledButton,
                      ]}
                      disabled={isUpdating}
                      onPress={() => confirmServiceDone(service)}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityLabel="Mark service as completed"
                    >
                      {isUpdating ? (
                        <ActivityIndicator color={COLORS.white} />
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
    backgroundColor: COLORS.cream,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingTop: 48,
    paddingBottom: 26,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backText: {
    color: COLORS.headerMuted,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 18,
  },
  heading: {
    fontSize: 26,
    fontWeight: "800",
    color: COLORS.white,
    letterSpacing: 0.3,
  },
  subtitle: {
    color: COLORS.headerMuted,
    fontSize: 14,
    marginTop: 6,
  },

  /* Content */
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
    color: COLORS.primary,
    marginTop: 12,
    fontSize: 14,
  },

  /* Empty state */
  empty: {
    alignItems: "center",
    marginTop: 80,
    paddingHorizontal: 30,
  },
  emptyIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 42,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.primary,
    marginTop: 18,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
  },

  /* Card */
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 18,
    marginBottom: 16,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  serviceType: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.primary,
    flex: 1,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginLeft: 10,
  },
  status: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  bookingDate: {
    color: COLORS.muted,
    marginTop: 9,
    fontSize: 12,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.divider,
    marginVertical: 14,
  },
  field: {
    marginTop: 10,
  },
  label: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },
  value: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 4,
  },
  description: {
    color: COLORS.text,
    fontSize: 14,
    marginTop: 4,
    lineHeight: 21,
  },

  /* Actions & status boxes */
  doneButton: {
    backgroundColor: COLORS.secondary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 20,
    elevation: 2,
    shadowColor: COLORS.secondary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  doneButtonText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  disabledButton: {
    opacity: 0.6,
  },
  completedBox: {
    backgroundColor: COLORS.completedBg,
    padding: 13,
    borderRadius: 12,
    marginTop: 18,
  },
  completedText: {
    color: COLORS.secondary,
    fontWeight: "800",
    textAlign: "center",
  },
  completedBy: {
    color: COLORS.secondary,
    fontSize: 11,
    textAlign: "center",
    marginTop: 5,
  },
  cancelledBox: {
    backgroundColor: COLORS.cancelledBg,
    padding: 13,
    borderRadius: 12,
    marginTop: 18,
  },
  cancelledText: {
    color: COLORS.cancelled,
    fontWeight: "800",
    textAlign: "center",
  },

  /* Footer */
  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    marginTop: 16,
    paddingTop: 12,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 11,
    marginBottom: 4,
  },
});