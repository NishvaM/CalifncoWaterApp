import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import {
  FadeInView,
  ScalePressable,
  triggerLayoutEase,
} from "../components/AnimatedViews";
import { COLORS, HEADER_TOP, RADIUS, SHADOW, SHADOW_LG } from "../theme/theme";

const getInitials = (fullName) => {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
};

export default function ProfileScreen({
  user,
  onBack,
  onLogout,
  onOpenOrders,
  onOpenServices,
  onBookService,
}) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [saving, setSaving] = useState(false);
  const [editingInfo, setEditingInfo] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const handleSave = async () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert("Missing Details", "Please fill in all the fields.");
      return;
    }

    if (!/^\d{10}$/.test(phone.trim())) {
      Alert.alert("Invalid Phone", "Enter a valid 10-digit phone number.");
      return;
    }

    try {
      setSaving(true);

      await updateDoc(doc(db, "users", user.uid), {
        name: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        updatedAt: serverTimestamp(),
      });

      setEditingInfo(false);
      Alert.alert("Success", "Your profile has been updated.");
    } catch (error) {
      console.log("Profile update error:", error);
      Alert.alert("Error", "Unable to update your profile.");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = (field, extra) => [
    styles.input,
    focusedField === field && styles.inputFocused,
    extra,
  ];

  const activityRows = [
    {
      icon: "📦",
      title: "My Orders",
      subtitle: "Track deliveries, invoices & past orders",
      onPress: onOpenOrders,
    },
    {
      icon: "🛠️",
      title: "Service History",
      subtitle: "Monitor booked technician visits",
      onPress: onOpenServices,
    },
    {
      icon: "📅",
      title: "Book a Service",
      subtitle: "Schedule maintenance, repair or filter change",
      onPress: onBookService,
    },
  ];

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backTouch}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backButton}>‹ Back</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>ACCOUNT</Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* User Identity Card */}
        <FadeInView delay={50} offsetY={12} style={styles.profileBanner}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(name)}</Text>
            </View>
          </View>

          <Text style={styles.profileName} numberOfLines={1}>
            {name || "Customer"}
          </Text>

          {!!user?.email && (
            <Text style={styles.profileEmail} numberOfLines={1}>
              {user.email}
            </Text>
          )}

          <View style={styles.badge}>
            <Text style={styles.badgeText}>Califnco Member</Text>
          </View>
        </FadeInView>

        {/* Account Shortcuts (Standard App Profile Hub) */}
        <FadeInView delay={110} offsetY={12} style={styles.menuCard}>
          <Text style={styles.cardEyebrow}>MY ACTIVITY &amp; SERVICES</Text>

          {activityRows.map((row, idx) => (
            <TouchableOpacity
              key={row.title}
              style={[
                styles.activityRow,
                idx === activityRows.length - 1 && styles.activityRowLast,
              ]}
              activeOpacity={0.75}
              onPress={row.onPress}
            >
              <View style={styles.activityIconWrap}>
                <Text style={styles.activityIcon}>{row.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.activityTitle}>{row.title}</Text>
                <Text style={styles.activitySub}>{row.subtitle}</Text>
              </View>
              <Text style={styles.activityChevron}>›</Text>
            </TouchableOpacity>
          ))}
        </FadeInView>

        {/* Personal Details */}
        <FadeInView delay={160} offsetY={12} style={styles.formCard}>
          <View style={styles.formHeaderRow}>
            <View>
              <Text style={styles.sectionTitle}>Personal Information</Text>
              <Text style={styles.sectionSubtitle}>
                Used to prefill checkout &amp; service bookings.
              </Text>
            </View>

            <TouchableOpacity
              style={styles.editToggleBtn}
              onPress={() => {
                triggerLayoutEase();
                setEditingInfo((prev) => !prev);
              }}
            >
              <Text style={styles.editToggleText}>
                {editingInfo ? "Cancel" : "Edit"}
              </Text>
            </TouchableOpacity>
          </View>

          {!editingInfo ? (
            <View style={styles.infoSummary}>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Full Name</Text>
                <Text style={styles.infoValue}>{name || "Not set"}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email || "Not set"}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>Phone</Text>
                <Text style={styles.infoValue}>{phone || "Not added yet"}</Text>
              </View>
              <View style={[styles.infoRow, { borderBottomWidth: 0 }]}>
                <Text style={styles.infoLabel}>Saved Address</Text>
                <Text style={styles.infoValue}>
                  {address || "Not added yet"}
                </Text>
              </View>
            </View>
          ) : (
            <>
              <Text style={styles.label}>Full Name</Text>
              <TextInput
                style={inputStyle("name")}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter your name"
                placeholderTextColor={COLORS.muted}
              />

              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={[styles.input, styles.disabledInput]}
                value={user?.email || ""}
                editable={false}
                placeholder="Email address"
                placeholderTextColor={COLORS.muted}
              />
              <Text style={styles.helperText}>
                Registered email cannot be changed here.
              </Text>

              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={inputStyle("phone")}
                value={phone}
                onChangeText={setPhone}
                onFocus={() => setFocusedField("phone")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter 10-digit phone number"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                maxLength={10}
              />

              <Text style={styles.label}>Address</Text>
              <TextInput
                style={inputStyle("address", styles.addressInput)}
                value={address}
                onChangeText={setAddress}
                onFocus={() => setFocusedField("address")}
                onBlur={() => setFocusedField(null)}
                placeholder="Enter your full address"
                placeholderTextColor={COLORS.muted}
                multiline
                textAlignVertical="top"
              />

              <ScalePressable
                style={[styles.saveButton, saving && styles.saveButtonDisabled]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.saveButtonText}>Save Changes</Text>
                )}
              </ScalePressable>
            </>
          )}
        </FadeInView>

        {/* Sign out */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={onLogout}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Sign out"
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>CALIFNCO WATER SOLUTIONS · © 2026</Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  scrollContent: {
    paddingBottom: 24,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 20,
    paddingTop: HEADER_TOP,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backTouch: {
    minWidth: 64,
  },
  backButton: {
    color: COLORS.headerMuted,
    fontSize: 15.5,
    fontWeight: "700",
  },
  headerTitle: {
    color: COLORS.surface,
    fontSize: 13.5,
    fontWeight: "800",
    letterSpacing: 2,
  },
  headerSpacer: {
    minWidth: 64,
  },

  /* Banner */
  profileBanner: {
    backgroundColor: COLORS.forest,
    alignItems: "center",
    paddingVertical: 26,
    paddingHorizontal: 20,
    marginHorizontal: 18,
    marginTop: 18,
    borderRadius: RADIUS.xl,
    ...SHADOW_LG,
  },
  avatarRing: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 2,
    borderColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: COLORS.forest,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: 1,
  },
  profileName: {
    color: COLORS.surface,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 12,
    maxWidth: "90%",
  },
  profileEmail: {
    color: COLORS.headerMuted,
    fontSize: 12.5,
    marginTop: 3,
  },
  badge: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 13,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
    marginTop: 10,
  },
  badgeText: {
    color: COLORS.mint,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.4,
  },

  /* Activity menu card */
  menuCard: {
    backgroundColor: COLORS.surface,
    marginHorizontal: 18,
    marginTop: 16,
    padding: 18,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  cardEyebrow: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  activityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  activityRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  activityIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  activityIcon: {
    fontSize: 18,
  },
  activityTitle: {
    color: COLORS.forest,
    fontSize: 14.5,
    fontWeight: "800",
  },
  activitySub: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 1,
  },
  activityChevron: {
    color: COLORS.sage,
    fontSize: 22,
    fontWeight: "700",
  },

  /* Form card */
  formCard: {
    backgroundColor: COLORS.surface,
    marginHorizontal: 18,
    marginTop: 16,
    marginBottom: 16,
    padding: 18,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  formHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  sectionTitle: {
    color: COLORS.forest,
    fontSize: 17,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  editToggleBtn: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  editToggleText: {
    color: COLORS.forest,
    fontSize: 12,
    fontWeight: "800",
  },
  infoSummary: {
    marginTop: 14,
  },
  infoRow: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  infoLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  infoValue: {
    color: COLORS.ink,
    fontSize: 14,
    fontWeight: "600",
    marginTop: 3,
  },
  label: {
    color: COLORS.ink,
    fontWeight: "700",
    fontSize: 12.5,
    marginBottom: 7,
    marginTop: 14,
  },
  input: {
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.ink,
    fontSize: 14,
  },
  inputFocused: {
    borderColor: COLORS.sage,
    backgroundColor: COLORS.surface,
  },
  disabledInput: {
    color: COLORS.muted,
    backgroundColor: "#EFECE3",
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  addressInput: {
    minHeight: 88,
  },

  /* Buttons */
  saveButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 20,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: COLORS.surface,
    fontWeight: "800",
    fontSize: 14.5,
  },
  logoutButton: {
    backgroundColor: COLORS.redBg,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    marginHorizontal: 18,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  logoutText: {
    color: COLORS.red,
    fontWeight: "800",
    fontSize: 14,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginVertical: 20,
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 1.4,
  },
});
