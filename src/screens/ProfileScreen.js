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

import { doc, updateDoc } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#E4E0D3",
  inputBg: "#F8F5EC",
  subtle: "#D9E5D9",
  dangerBg: "#FBEDEA",
  dangerBorder: "#EBC9C3",
  danger: "#A04444",
};

const getInitials = (fullName) => {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
};

export default function ProfileScreen({ user, onBack, onLogout }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [saving, setSaving] = useState(false);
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
      });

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

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />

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

        <Text style={styles.headerTitle}>MY PROFILE</Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* Profile banner */}
        <View style={styles.profileBanner}>
          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{getInitials(name)}</Text>
            </View>
          </View>
          <Text style={styles.profileName} numberOfLines={1}>
            {name || "Customer"}
          </Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Califnco Customer</Text>
          </View>
        </View>

        {/* Form */}
        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>
          <Text style={styles.sectionSubtitle}>
            Keep your details up to date for smooth deliveries.
          </Text>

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
            Your registered email cannot be changed here.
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

          <TouchableOpacity
            style={[styles.saveButton, saving && styles.saveButtonDisabled]}
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Save changes"
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>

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

        <Text style={styles.footer}>CALIFNCO © 2026</Text>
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
    paddingBottom: 12,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backTouch: {
    minWidth: 64,
  },
  backButton: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 2,
  },
  headerSpacer: {
    minWidth: 64,
  },

  /* Banner */
  profileBanner: {
    backgroundColor: COLORS.primary,
    alignItems: "center",
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginHorizontal: 20,
    marginTop: 20,
    borderRadius: 20,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  avatarRing: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 2,
    borderColor: COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: 1,
  },
  profileName: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 14,
    maxWidth: "90%",
  },
  badge: {
    backgroundColor: "rgba(255,255,255,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    marginTop: 8,
  },
  badgeText: {
    color: COLORS.subtle,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },

  /* Form card */
  formCard: {
    backgroundColor: COLORS.white,
    marginHorizontal: 20,
    marginTop: 20,
    marginBottom: 16,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    elevation: 2,
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
    marginBottom: 6,
  },
  label: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 16,
  },
  input: {
    backgroundColor: COLORS.inputBg,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: COLORS.text,
    fontSize: 14,
  },
  inputFocused: {
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.white,
  },
  disabledInput: {
    color: COLORS.muted,
    backgroundColor: "#F1EEE6",
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
  },
  addressInput: {
    minHeight: 96,
  },

  /* Buttons */
  saveButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 28,
    elevation: 2,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 15,
    letterSpacing: 0.5,
  },
  logoutButton: {
    backgroundColor: COLORS.dangerBg,
    borderWidth: 1,
    borderColor: COLORS.dangerBorder,
    marginHorizontal: 20,
    paddingVertical: 15,
    borderRadius: 12,
    alignItems: "center",
  },
  logoutText: {
    color: COLORS.danger,
    fontWeight: "800",
    fontSize: 14,
    letterSpacing: 0.5,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginVertical: 24,
    fontSize: 11,
    letterSpacing: 1,
  },
});