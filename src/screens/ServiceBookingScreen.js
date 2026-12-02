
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
};

export default function ServiceBookingScreen({ user, onBack }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [serviceType, setServiceType] = useState("Maintenance");
  const [date, setDate] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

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

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Book a Service</Text>
        <Text style={styles.headerSubtitle}>
          We're here to keep your water pure.
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.sectionTitle}>Customer Details</Text>

        <Text style={styles.label}>Full Name *</Text>
        <TextInput
          style={styles.input}
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
        />

        <Text style={styles.label}>Phone Number *</Text>
        <TextInput
          style={styles.input}
          value={phone}
          onChangeText={setPhone}
          placeholder="10-digit mobile number"
          keyboardType="phone-pad"
          maxLength={10}
        />

        <Text style={styles.label}>Service Address *</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={address}
          onChangeText={setAddress}
          placeholder="Enter complete address"
          multiline
        />

        <Text style={styles.sectionTitle}>Service Information</Text>

        <Text style={styles.label}>Service Type *</Text>

        {serviceTypes.map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.option,
              serviceType === type && styles.selectedOption,
            ]}
            onPress={() => setServiceType(type)}
          >
            <Text
              style={[
                styles.optionText,
                serviceType === type && styles.selectedOptionText,
              ]}
            >
              {serviceType === type ? "●  " : "○  "}
              {type}
            </Text>
          </TouchableOpacity>
        ))}

        <Text style={styles.label}>Preferred Date *</Text>
        <TextInput
          style={styles.input}
          value={date}
          onChangeText={setDate}
          placeholder="DD/MM/YYYY"
        />

        <Text style={styles.label}>Additional Details</Text>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={description}
          onChangeText={setDescription}
          placeholder="Describe the issue (optional)"
          multiline
        />

        <TouchableOpacity
          style={styles.submitButton}
          onPress={submitBooking}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.submitText}>Submit Booking →</Text>
          )}
        </TouchableOpacity>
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
    padding: 22,
    paddingTop: 50,
  },
  backText: {
    color: COLORS.white,
    fontSize: 15,
    marginBottom: 18,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: 25,
    fontWeight: "800",
  },
  headerSubtitle: {
    color: "#D9E5D9",
    marginTop: 7,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 15,
    marginBottom: 15,
  },
  label: {
    color: COLORS.text,
    fontWeight: "700",
    marginBottom: 8,
    marginTop: 13,
  },
  input: {
    backgroundColor: COLORS.white,
    borderRadius: 10,
    padding: 14,
    color: COLORS.text,
    fontSize: 14,
  },
  multiline: {
    minHeight: 85,
    textAlignVertical: "top",
  },
  option: {
    backgroundColor: COLORS.white,
    padding: 14,
    borderRadius: 10,
    marginBottom: 9,
  },
  selectedOption: {
    backgroundColor: "#DCE8DB",
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  optionText: {
    color: COLORS.text,
    fontWeight: "600",
  },
  selectedOptionText: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 25,
  },
  submitText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 15,
  },
});
