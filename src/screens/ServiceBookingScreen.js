import React, { useMemo, useState } from "react";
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
import { FadeInView, ScalePressable } from "../components/AnimatedViews";
import { COLORS, HEADER_TOP, RADIUS, SHADOW } from "../theme/theme";

const formatDMY = (d) => {
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = d.getFullYear();
  return `${day}/${month}/${year}`;
};

const parseDMY = (str) => {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(str.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const dt = new Date(year, month - 1, day);
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
};

export default function ServiceBookingScreen({ user, onBack }) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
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

  const quickDates = useMemo(() => {
    const today = new Date();
    return [
      { label: "Today", offset: 0 },
      { label: "Tomorrow", offset: 1 },
      { label: "+2 Days", offset: 2 },
      { label: "+3 Days", offset: 3 },
    ].map((item) => {
      const target = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + item.offset
      );
      return {
        label: item.label,
        value: formatDMY(target),
      };
    });
  }, []);

  const submitBooking = async () => {
    if (!name.trim() || !phone.trim() || !address.trim() || !date.trim()) {
      Alert.alert("Missing details", "Please fill in all required fields.");
      return;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert("Invalid phone", "Enter a valid 10-digit phone number.");
      return;
    }

    const parsedDate = parseDMY(date);
    if (!parsedDate) {
      Alert.alert(
        "Invalid Date",
        "Please enter a valid date in DD/MM/YYYY format or tap a quick date option."
      );
      return;
    }

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate()
    );
    if (parsedDate < todayStart) {
      Alert.alert(
        "Past Date",
        "Please select today or a future date for your service booking."
      );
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
        <Text style={styles.eyebrow}>FIELD SUPPORT</Text>
        <Text style={styles.headerTitle}>Book a Service</Text>
        <Text style={styles.headerSubtitle}>
          Certified maintenance, repair &amp; filter replacement.
        </Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Customer details */}
        <FadeInView delay={40} offsetY={12} style={styles.card}>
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
        </FadeInView>

        {/* Service information */}
        <FadeInView delay={95} offsetY={12} style={styles.card}>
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
          <View style={styles.quickDateRow}>
            {quickDates.map((item) => {
              const active = date === item.value;
              return (
                <TouchableOpacity
                  key={item.label}
                  style={[
                    styles.quickDateChip,
                    active && styles.quickDateChipActive,
                  ]}
                  onPress={() => setDate(item.value)}
                >
                  <Text
                    style={[
                      styles.quickDateText,
                      active && styles.quickDateTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            style={inputStyle("date")}
            value={date}
            onChangeText={setDate}
            placeholder="DD/MM/YYYY"
            placeholderTextColor={COLORS.muted}
            keyboardType="numbers-and-punctuation"
            maxLength={10}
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
        </FadeInView>

        <ScalePressable
          style={[styles.submitButton, saving && styles.submitButtonDisabled]}
          onPress={submitBooking}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel="Submit booking"
        >
          {saving ? (
            <ActivityIndicator color={COLORS.surface} />
          ) : (
            <Text style={styles.submitText}>Submit Booking →</Text>
          )}
        </ScalePressable>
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
  headerTitle: {
    color: COLORS.surface,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    color: COLORS.headerMuted,
    fontSize: 13,
    marginTop: 5,
  },

  /* Content */
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    padding: 18,
    marginBottom: 16,
    ...SHADOW,
  },
  sectionTitle: {
    color: COLORS.forest,
    fontSize: 17.5,
    fontWeight: "800",
    marginBottom: 4,
  },
  label: {
    color: COLORS.ink,
    fontWeight: "700",
    fontSize: 12.5,
    marginBottom: 7,
    marginTop: 14,
  },

  /* Quick Date Chips */
  quickDateRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  quickDateChip: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingVertical: 7,
    paddingHorizontal: 13,
    borderRadius: RADIUS.pill,
  },
  quickDateChipActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  quickDateText: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: "700",
  },
  quickDateTextActive: {
    color: COLORS.surface,
  },

  /* Inputs */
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
  multiline: {
    minHeight: 88,
    textAlignVertical: "top",
  },

  /* Service type options */
  option: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surfaceAlt,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    marginBottom: 9,
  },
  selectedOption: {
    backgroundColor: COLORS.sageSoft,
    borderColor: COLORS.forest,
    borderWidth: 1.5,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioSelected: {
    borderColor: COLORS.forest,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.forest,
  },
  optionText: {
    color: COLORS.ink,
    fontWeight: "600",
    fontSize: 14,
  },
  selectedOptionText: {
    color: COLORS.forest,
    fontWeight: "800",
  },

  /* Submit */
  submitButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 6,
    ...SHADOW,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: COLORS.surface,
    fontWeight: "800",
    fontSize: 15,
    letterSpacing: 0.3,
  },
});
