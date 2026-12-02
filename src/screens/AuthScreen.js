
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
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#D9CDB8",
};

export default function AuthScreen() {
  const [role, setRole] = useState("customer");
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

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
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.header}>
          <Text style={styles.logo}>CALIFNCO.</Text>
          <Text style={styles.tagline}>Pure Water. Better Living.</Text>
        </View>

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
                style={styles.input}
                placeholder="Enter your full name"
                placeholderTextColor={COLORS.muted}
                value={name}
                onChangeText={setName}
              />
            </>
          )}

          <Text style={styles.label}>EMAIL ADDRESS</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your email"
            placeholderTextColor={COLORS.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            onChangeText={setEmail}
          />

          <Text style={styles.label}>PASSWORD</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your password"
            placeholderTextColor={COLORS.muted}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />

          <TouchableOpacity
            style={styles.submitButton}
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

        <Text style={styles.footer}>
          CALIFNCO © 2026
        </Text>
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
    justifyContent: "center",
    padding: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 30,
  },
  logo: {
    fontSize: 30,
    fontWeight: "900",
    color: COLORS.primary,
    letterSpacing: 3,
  },
  tagline: {
    fontSize: 13,
    color: COLORS.secondary,
    marginTop: 7,
  },
  card: {
    backgroundColor: COLORS.white,
    padding: 24,
    borderRadius: 22,
    elevation: 4,
  },
  heading: {
    fontSize: 27,
    fontWeight: "800",
    color: COLORS.primary,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 8,
    marginBottom: 25,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.primary,
    letterSpacing: 1,
    marginBottom: 9,
    marginTop: 14,
  },
  roleContainer: {
    flexDirection: "row",
    gap: 12,
  },
  roleButton: {
    flex: 1,
    padding: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    alignItems: "center",
  },
  roleSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  roleText: {
    color: COLORS.text,
    fontWeight: "600",
    textTransform: "capitalize",
  },
  roleTextSelected: {
    color: COLORS.white,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 11,
    padding: 14,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.cream,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 28,
  },
  submitText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "700",
  },
  switchButton: {
    alignItems: "center",
    marginTop: 20,
  },
  switchText: {
    color: COLORS.secondary,
    fontWeight: "600",
    fontSize: 13,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 25,
    letterSpacing: 2,
  },
});
