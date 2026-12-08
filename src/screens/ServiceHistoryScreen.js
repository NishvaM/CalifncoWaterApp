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
import { FadeInView } from "../components/AnimatedViews";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  getStatusTheme,
} from "../theme/theme";

export default function ServiceHistoryScreen({ user, onBack }) {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);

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

  const confirmCancelService = (service) => {
    Alert.alert(
      "Cancel Service Request",
      "Are you sure you want to cancel this service booking?",
      [
        { text: "Keep Booking", style: "cancel" },
        {
          text: "Yes, Cancel",
          style: "destructive",
          onPress: () => cancelServiceRequest(service),
        },
      ]
    );
  };

  const cancelServiceRequest = async (service) => {
    if (!user?.uid || service.userId !== user.uid) {
      Alert.alert("Error", "You cannot cancel this service request.");
      return;
    }

    if ((service.status || "pending").toLowerCase() !== "pending") {
      Alert.alert("Cannot Cancel", "Only pending requests can be cancelled.");
      return;
    }

    try {
      setUpdatingId(service.id);

      await updateDoc(doc(db, "serviceRequests", service.id), {
        status: "cancelled",
        cancelledAt: serverTimestamp(),
        cancelledBy: "customer",
      });

      Alert.alert("Cancelled", "Your service request has been cancelled.");
    } catch (error) {
      console.log("Service cancellation error:", error);
      Alert.alert("Cancellation Failed", "Unable to cancel service request.");
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmServiceDone = (service) => {
    Alert.alert(
      "Confirm Service Completion",
      "Have you received the service and confirmed that the work is completed?",
      [
        { text: "Not Yet", style: "cancel" },
        {
          text: "Yes, Service Done",
          onPress: () => updateServiceStatus(service),
        },
      ]
    );
  };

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

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";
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
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />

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

        <Text style={styles.eyebrow}>SERVICE TRACKING</Text>
        <Text style={styles.heading}>My Services</Text>
        <Text style={styles.subtitle}>Live updates for your bookings</Text>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.forest} />
          <Text style={styles.loadingText}>Loading your services...</Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
        >
          {services.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Text style={styles.emptyIcon}>🔧</Text>
              </View>
              <Text style={styles.emptyTitle}>No Service Bookings</Text>
              <Text style={styles.emptyText}>
                Your booked maintenance and repair visits will appear here.
              </Text>
            </View>
          ) : (
            services.map((service, svcIdx) => {
              const status = (service.status || "pending").toLowerCase();
              const statusTheme = getStatusTheme(status);
              const isCompleted = status === "completed";
              const isCancelled = status === "cancelled";
              const isUpdating = updatingId === service.id;

              return (
                <FadeInView
                  key={service.id}
                  delay={Math.min(svcIdx, 5) * 50}
                  offsetY={12}
                  style={styles.card}
                >
                  <View style={styles.topRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.serviceType} numberOfLines={2}>
                        {service.serviceType || "Service Request"}
                      </Text>
                      <Text style={styles.bookingDate}>
                        Scheduled: {service.date || "Not specified"}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.statusPill,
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

                  <View style={styles.divider} />

                  {renderField(
                    "Customer Name",
                    service.customerName || "Not available"
                  )}
                  {renderField(
                    "Phone Number",
                    service.phone || "Not available"
                  )}
                  {renderField(
                    "Service Address",
                    service.address || "Not available"
                  )}
                  {renderField(
                    "Problem Description",
                    service.description || "No description provided",
                    styles.description
                  )}

                  {!isCompleted && !isCancelled && (
                    <View style={styles.actionStack}>
                      <TouchableOpacity
                        style={[
                          styles.doneButton,
                          isUpdating && styles.disabledButton,
                        ]}
                        disabled={isUpdating}
                        onPress={() => confirmServiceDone(service)}
                        activeOpacity={0.85}
                      >
                        {isUpdating ? (
                          <ActivityIndicator color={COLORS.surface} />
                        ) : (
                          <Text style={styles.doneButtonText}>
                            ✓ Mark as Completed
                          </Text>
                        )}
                      </TouchableOpacity>

                      {status === "pending" && (
                        <TouchableOpacity
                          style={[
                            styles.cancelRequestButton,
                            isUpdating && styles.disabledButton,
                          ]}
                          disabled={isUpdating}
                          onPress={() => confirmCancelService(service)}
                          activeOpacity={0.85}
                        >
                          <Text style={styles.cancelRequestText}>
                            Cancel Request
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  )}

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

                  {isCancelled && (
                    <View style={styles.cancelledBox}>
                      <Text style={styles.cancelledText}>
                        ✕ Service Cancelled
                      </Text>
                    </View>
                  )}

                  <View style={styles.footer}>
                    <Text style={styles.footerText}>
                      ID: {service.id.slice(0, 8)}
                    </Text>
                    <Text style={styles.footerText}>
                      Created: {formatDate(service.createdAt)}
                    </Text>
                  </View>
                </FadeInView>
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
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 22,
    paddingTop: HEADER_TOP,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backText: {
    color: COLORS.headerMuted,
    fontSize: 15,
    fontWeight: "700",
    marginBottom: 14,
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
    fontSize: 13,
    marginTop: 4,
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
    color: COLORS.forest,
    marginTop: 12,
    fontSize: 14,
    fontWeight: "700",
  },

  /* Empty */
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
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 32,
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
    fontSize: 13.5,
    lineHeight: 20,
  },

  /* Card */
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 18,
    marginBottom: 14,
    ...SHADOW,
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  serviceType: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.forest,
  },
  bookingDate: {
    color: COLORS.muted,
    marginTop: 4,
    fontSize: 12,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingVertical: 5,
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
    letterSpacing: 0.7,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.line,
    marginVertical: 14,
  },
  field: {
    marginTop: 9,
  },
  label: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
  },
  value: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 3,
  },
  description: {
    color: COLORS.ink,
    fontSize: 13.5,
    marginTop: 3,
    lineHeight: 20,
  },

  actionStack: {
    marginTop: 18,
    gap: 10,
  },
  doneButton: {
    backgroundColor: COLORS.sage,
    paddingVertical: 13,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  doneButtonText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: "800",
  },
  disabledButton: {
    opacity: 0.6,
  },
  cancelRequestButton: {
    backgroundColor: COLORS.redBg,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  cancelRequestText: {
    color: COLORS.red,
    fontSize: 13.5,
    fontWeight: "800",
  },
  completedBox: {
    backgroundColor: COLORS.greenBg,
    padding: 13,
    borderRadius: RADIUS.md,
    marginTop: 16,
  },
  completedText: {
    color: COLORS.green,
    fontWeight: "800",
    textAlign: "center",
  },
  completedBy: {
    color: COLORS.green,
    fontSize: 11.5,
    textAlign: "center",
    marginTop: 4,
  },
  cancelledBox: {
    backgroundColor: COLORS.redBg,
    padding: 13,
    borderRadius: RADIUS.md,
    marginTop: 16,
  },
  cancelledText: {
    color: COLORS.red,
    fontWeight: "800",
    textAlign: "center",
  },

  footer: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    marginTop: 16,
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "600",
  },
});
