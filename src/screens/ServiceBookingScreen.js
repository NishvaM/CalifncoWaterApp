import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#E4E0D3",
  selectedBg: "#E6EFE4",
  subtle: "#D9E5D9",
};

export default function ServiceBookingScreen({ user, onBack }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [serviceType, setServiceType] = useState("Maintenance");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const serviceTypes = [
    "Maintenance",
    "Repair",
    "Installation",
    "Filter Replacement",
  ];

  const submitBooking = async () => {
    if (!name.trim() || !phone.trim() || !address.trim() || !date.trim()) {
      Alert.alert("Missing details", "Please fill in all required fields.");
      return;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert("Invalid phone", "Enter a valid 10-digit phone number.");
      return;
    }

    try {
      setSaving(true);

      await addDoc(collection(db, "serviceRequests"), {
        userId: user?.uid || user?.id || "",
        customerName: name.trim(),
        phone: phone.trim(),
        address: address.trim(),
        serviceType,
        date: date.trim(),
        description: description.trim(),
        status: "pending",
        createdAt: serverTimestamp(),
      });

      Alert.alert(
        "Booking submitted!",
        "Your service request has been sent successfully.",
        [{ text: "OK", onPress: onBack }]
      );
    } catch (error) {
      console.log("Service booking error:", error);
      Alert.alert("Booking failed", "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const inputStyle = (field, extra) => [
    styles.input,
    focusedField === field && styles.inputFocused,
    extra,
  ];

  const focusProps = (field) => ({
    onFocus: () => setFocusedField(field),
    onBlur: () => setFocusedField(null),
  });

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
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book a Service</Text>
        <Text style={styles.headerSubtitle}>
          We're here to keep your water pure.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Customer details */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Customer Details</Text>

          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={inputStyle("name")}
            value={name}
            onChangeText={setName}
            placeholder="Enter your name"
            placeholderTextColor={COLORS.muted}
            {...focusProps("name")}
          />

          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={inputStyle("phone")}
            value={phone}
            onChangeText={setPhone}
            placeholder="10-digit mobile number"
            placeholderTextColor={COLORS.muted}
            keyboardType="phone-pad"
            maxLength={10}
            {...focusProps("phone")}
          />

          <Text style={styles.label}>Service Address *</Text>
          <TextInput
            style={inputStyle("address", styles.multiline)}
            value={address}
            onChangeText={setAddress}
            placeholder="Enter complete address"
            placeholderTextColor={COLORS.muted}
            multiline
            {...focusProps("address")}
          />
        </View>

        {/* Service information */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Service Information</Text>

          <Text style={styles.label}>Service Type *</Text>

          {serviceTypes.map((type) => {
            const selected = serviceType === type;
            return (
              <TouchableOpacity
                key={type}
                style={[styles.option, selected && styles.selectedOption]}
                onPress={() => setServiceType(type)}
                activeOpacity={0.8}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
              >
                <View style={[styles.radio, selected && styles.radioSelected]}>
                  {selected && <View style={styles.radioDot} />}
                </View>
                <Text
                  style={[
                    styles.optionText,
                    selected && styles.selectedOptionText,
                  ]}
                >
                  {type}
                </Text>
              </TouchableOpacity>
            );
          })}

          <Text style={styles.label}>Preferred Date *</Text>
          <TextInput
            style={inputStyle("date")}
            value={date}
            onChangeText={setDate}
            placeholder="DD/MM/YYYY"
            placeholderTextColor={COLORS.muted}
            {...focusProps("date")}
          />

          <Text style={styles.label}>Additional Details</Text>
          <TextInput
            style={inputStyle("description", styles.multiline)}
            value={description}
            onChangeText={setDescription}
            placeholder="Describe the issue (optional)"
            placeholderTextColor={COLORS.muted}
            multiline
            {...focusProps("description")}
          />
        </View>

        <TouchableOpacity
          style={[styles.submitButton, saving && styles.submitButtonDisabled]}
          onPress={submitBooking}
          disabled={saving}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel="Submit booking"
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.submitText}>Submit Booking →</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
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
    paddingTop: 50,
    paddingBottom: 26,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  backText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 18,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    color: COLORS.subtle,
    fontSize: 14,
    marginTop: 6,
  },

  /* Content */
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 20,
    marginBottom: 16,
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
    marginBottom: 4,
  },
  label: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 12,
    letterSpacing: 0.4,
    marginBottom: 8,
    marginTop: 16,
  },

  /* Inputs */
  input: {
    backgroundColor: "#F8F5EC",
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
  multiline: {
    minHeight: 92,
    textAlignVertical: "top",
  },

  /* Service type options */
  option: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F8F5EC",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    marginBottom: 9,
  },
  selectedOption: {
    backgroundColor: COLORS.selectedBg,
    borderColor: COLORS.secondary,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioSelected: {
    borderColor: COLORS.primary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  optionText: {
    color: COLORS.text,
    fontWeight: "600",
    fontSize: 14,
  },
  selectedOptionText: {
    color: COLORS.primary,
    fontWeight: "800",
  },

  /* Submit */
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 8,
    elevation: 2,
    shadowColor: COLORS.primary,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 15,
    letterSpacing: 0.5,
  },
});