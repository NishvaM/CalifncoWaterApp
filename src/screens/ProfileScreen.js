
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
};

export default function ProfileScreen({ user, onBack, onLogout }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [saving, setSaving] = useState(false);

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

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={COLORS.primary} barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backButton}>← Back</Text>
        </TouchableOpacity>

        <Text style={styles.headerTitle}>MY PROFILE</Text>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <View style={styles.profileBanner}>
          <Text style={styles.avatar}>👤</Text>
          <Text style={styles.profileName}>{name || "Customer"}</Text>
          <Text style={styles.profileSubtitle}>Califnco Customer</Text>
        </View>

        <View style={styles.formCard}>
          <Text style={styles.sectionTitle}>Personal Information</Text>

          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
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
            style={styles.input}
            value={phone}
            onChangeText={setPhone}
            placeholder="Enter 10-digit phone number"
            placeholderTextColor={COLORS.muted}
            keyboardType="phone-pad"
            maxLength={10}
          />

          <Text style={styles.label}>Address</Text>
          <TextInput
            style={[styles.input, styles.addressInput]}
            value={address}
            onChangeText={setAddress}
            placeholder="Enter your full address"
            placeholderTextColor={COLORS.muted}
            multiline
            textAlignVertical="top"
          />

          <TouchableOpacity
            style={styles.saveButton}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.saveButtonText}>Save Changes</Text>
            )}
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.logoutButton}
          onPress={onLogout}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>CALIFNCO © 2026</Text>
      </ScrollView>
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
    paddingHorizontal: 20,
    paddingTop: 48,
    paddingBottom: 20,
    flexDirection: "row",
    alignItems: "center",
  },
  backButton: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "900",
    letterSpacing: 1.5,
    marginLeft: 25,
  },
  profileBanner: {
    backgroundColor: COLORS.primary,
    alignItems: "center",
    paddingVertical: 30,
    marginHorizontal: 20,
    marginTop: 22,
    borderRadius: 18,
  },
  avatar: {
    fontSize: 48,
    backgroundColor: COLORS.cream,
    width: 85,
    height: 85,
    textAlign: "center",
    textAlignVertical: "center",
    borderRadius: 45,
    overflow: "hidden",
  },
  profileName: {
    color: COLORS.white,
    fontSize: 21,
    fontWeight: "800",
    marginTop: 12,
  },
  profileSubtitle: {
    color: "#D9E5D9",
    fontSize: 13,
    marginTop: 5,
  },
  formCard: {
    backgroundColor: COLORS.white,
    margin: 20,
    padding: 20,
    borderRadius: 16,
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 20,
  },
  label: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 8,
    marginTop: 14,
  },
  input: {
    backgroundColor: COLORS.cream,
    borderRadius: 10,
    padding: 14,
    color: COLORS.text,
    fontSize: 14,
  },
  disabledInput: {
    color: COLORS.muted,
  },
  helperText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 6,
  },
  addressInput: {
    minHeight: 90,
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 25,
  },
  saveButtonText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 15,
  },
  logoutButton: {
    backgroundColor: "#F4DEDA",
    marginHorizontal: 20,
    padding: 15,
    borderRadius: 10,
    alignItems: "center",
  },
  logoutText: {
    color: "#A04444",
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginVertical: 25,
    fontSize: 11,
  },
});
