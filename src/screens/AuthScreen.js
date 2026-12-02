import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
} from "react-native";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
} from "firebase/auth";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "../firebase/firebaseConfig";

const COLORS = {
  primary: "#173F35",
  primaryDark: "#0F2B24",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#D9CDB8",
  inputBg: "#F8F6F0",
  softGreen: "#E5EBDD",
};

export default function AuthScreen() {
  const [role, setRole] = useState("customer");
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [focusedField, setFocusedField] = useState("");

  const handleAuth = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }

    if (!isLogin && !name.trim()) {
      Alert.alert("Missing details", "Please enter your full name.");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Invalid password", "Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const result = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        const userRef = doc(db, "users", result.user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          Alert.alert("Account error", "User profile not found.");
          return;
        }

        const userData = userSnap.data();

        if (userData.role !== role) {
          Alert.alert(
            "Account type mismatch",
            `This account is registered as ${userData.role}. Please select the correct account type.`
          );
          await auth.signOut();
          return;
        }

        if (role === "dealer" && userData.status !== "approved") {
          Alert.alert(
            "Approval pending",
            "Your dealer account is waiting for admin approval."
          );
          await auth.signOut();
          return;
        }

        Alert.alert("Welcome!", "Login successful.");
      } else {
        const result = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password
        );

        await setDoc(doc(db, "users", result.user.uid), {
          uid: result.user.uid,
          name: name.trim(),
          email: email.trim(),
          role: role,
          status: role === "dealer" ? "pending" : "active",
          createdAt: serverTimestamp(),
        });

        if (role === "dealer") {
          await auth.signOut();
          Alert.alert(
            "Registration successful",
            "Your dealer account has been submitted. Please wait for admin approval."
          );
        } else {
          Alert.alert(
            "Registration successful",
            "Your customer account has been created!"
          );
        }

        setIsLogin(true);
        setName("");
        setPassword("");
      }
    } catch (error) {
      let message = error.message;

      if (error.code === "auth/email-already-in-use") {
        message = "This email is already registered.";
      } else if (error.code === "auth/invalid-credential") {
        message = "Incorrect email or password.";
      } else if (error.code === "auth/invalid-email") {
        message = "Please enter a valid email address.";
      } else if (error.code === "auth/weak-password") {
        message = "Please choose a stronger password.";
      }

      Alert.alert("Authentication error", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar barStyle="light-content" backgroundColor={COLORS.primary} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BRAND HEADER */}
        <View style={styles.header}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>C</Text>
          </View>

          <Text style={styles.logo}>CALIFNCO.</Text>
          <View style={styles.taglineRule} />
          <Text style={styles.tagline}>Pure Water. Better Living.</Text>
        </View>

        {/* FORM CARD */}
        <View style={styles.card}>
          <Text style={styles.heading}>
            {isLogin ? "Welcome Back" : "Create Account"}
          </Text>

          <Text style={styles.subtitle}>
            {isLogin
              ? "Sign in to continue your journey."
              : "Join Califnco for better water solutions."}
          </Text>

          <Text style={styles.label}>ACCOUNT TYPE</Text>

          <View style={styles.roleContainer}>
            {["customer", "dealer"].map((item) => (
              <TouchableOpacity
                key={item}
                activeOpacity={0.85}
                style={[
                  styles.roleButton,
                  role === item && styles.roleSelected,
                ]}
                onPress={() => setRole(item)}
              >
                <Text
                  style={[
                    styles.roleText,
                    role === item && styles.roleTextSelected,
                  ]}
                >
                  {item === "customer" ? "Customer" : "Dealer"}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {!isLogin && (
            <>
              <Text style={styles.label}>FULL NAME</Text>
              <TextInput
                style={[
                  styles.input,
                  focusedField === "name" && styles.inputFocused,
                ]}
                placeholder="Enter your full name"
                placeholderTextColor={COLORS.muted}
                value={name}
                onChangeText={setName}
                onFocus={() => setFocusedField("name")}
                onBlur={() => setFocusedField("")}
              />
            </>
          )}

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            style={[
              styles.input,
              focusedField === "email" && styles.inputFocused,
            ]}
            placeholder="Enter your email"
            placeholderTextColor={COLORS.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocusedField("email")}
            onBlur={() => setFocusedField("")}
          />

          <Text style={styles.label}>PASSWORD</Text>
          <TextInput
            style={[
              styles.input,
              focusedField === "password" && styles.inputFocused,
            ]}
            placeholder="Enter your password"
            placeholderTextColor={COLORS.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onFocus={() => setFocusedField("password")}
            onBlur={() => setFocusedField("")}
          />

          <TouchableOpacity
            activeOpacity={0.85}
            style={[
              styles.submitButton,
              loading && styles.submitButtonDisabled,
            ]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.white} />
            ) : (
              <Text style={styles.submitText}>
                {isLogin ? "Sign In" : "Create Account"}
              </Text>
            )}
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => {
              setIsLogin(!isLogin);
              setPassword("");
            }}
          >
            <Text style={styles.switchText}>
              {isLogin
                ? "Don't have an account? Register"
                : "Already have an account? Sign In"}
            </Text>
          </TouchableOpacity>
        </View>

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
  scroll: {
    flexGrow: 1,
    paddingBottom: 30,
  },

  // HEADER
  header: {
    backgroundColor: COLORS.primary,
    alignItems: "center",
    paddingTop: 70,
    paddingBottom: 90,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  brandMark: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  brandMarkText: {
    color: COLORS.primary,
    fontSize: 28,
    fontWeight: "900",
  },
  logo: {
    fontSize: 28,
    fontWeight: "900",
    color: COLORS.white,
    letterSpacing: 4,
  },
  taglineRule: {
    width: 36,
    height: 2,
    backgroundColor: COLORS.secondary,
    borderRadius: 2,
    marginTop: 12,
    marginBottom: 10,
  },
  tagline: {
    fontSize: 12,
    color: "#D9E5D9",
    letterSpacing: 1.5,
  },

  // CARD
  card: {
    backgroundColor: COLORS.white,
    marginHorizontal: 22,
    marginTop: -55,
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#EDE6D6",
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 18,
    elevation: 6,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 6,
    marginBottom: 14,
    lineHeight: 19,
  },
  label: {
    fontSize: 10.5,
    fontWeight: "800",
    color: COLORS.secondary,
    letterSpacing: 1.4,
    marginBottom: 8,
    marginTop: 16,
  },

  // ROLE SELECTOR (SEGMENTED)
  roleContainer: {
    flexDirection: "row",
    backgroundColor: COLORS.softGreen,
    borderRadius: 12,
    padding: 4,
  },
  roleButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 9,
    alignItems: "center",
  },
  roleSelected: {
    backgroundColor: COLORS.primary,
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  roleText: {
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: 13.5,
    textTransform: "capitalize",
  },
  roleTextSelected: {
    color: COLORS.white,
  },

  // INPUTS
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    paddingVertical: 14,
    paddingHorizontal: 15,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.inputBg,
  },
  inputFocused: {
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.white,
  },

  // BUTTONS
  submitButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 28,
    shadowColor: "#0F2B24",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#E8E2D3",
  },
  dividerText: {
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginHorizontal: 12,
  },
  switchButton: {
    alignItems: "center",
    marginTop: 16,
    paddingVertical: 4,
  },
  switchText: {
    color: COLORS.secondary,
    fontWeight: "700",
    fontSize: 13,
  },

  // FOOTER
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 26,
    letterSpacing: 2,
  },
});