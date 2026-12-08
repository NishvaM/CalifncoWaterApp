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
  sendPasswordResetEmail,
} from "firebase/auth";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "../firebase/firebaseConfig";
import {
  FadeInView,
  ScalePressable,
  triggerLayoutEase,
} from "../components/AnimatedViews";
import { COLORS, HEADER_TOP, RADIUS, SHADOW_LG } from "../theme/theme";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthScreen() {
  const [role, setRole] = useState("customer");
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [focusedField, setFocusedField] = useState("");

  const handleForgotPassword = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      Alert.alert(
        "Enter Email",
        "Please enter your registered email address first to receive a password reset link."
      );
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }

    try {
      setResetting(true);
      await sendPasswordResetEmail(auth, trimmedEmail);
      Alert.alert(
        "Password Reset Sent",
        `We sent a password reset link to ${trimmedEmail}. Please check your inbox and spam folder.`
      );
    } catch (error) {
      let message = "Unable to send password reset email.";
      if (error.code === "auth/user-not-found") {
        message = "No account found with this email address.";
      } else if (error.code === "auth/invalid-email") {
        message = "Please enter a valid email address.";
      } else if (error.code === "auth/too-many-requests") {
        message = "Too many requests. Please try again later.";
      }
      Alert.alert("Reset Failed", message);
    } finally {
      setResetting(false);
    }
  };

  const handleAuth = async () => {
    const trimmedEmail = email.trim();

    if (!trimmedEmail || !password.trim()) {
      Alert.alert("Missing details", "Please enter your email and password.");
      return;
    }

    if (!EMAIL_REGEX.test(trimmedEmail)) {
      Alert.alert("Invalid email", "Please enter a valid email address.");
      return;
    }

    if (!isLogin && !name.trim()) {
      Alert.alert("Missing details", "Please enter your full name.");
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        "Invalid password",
        "Password must contain at least 6 characters."
      );
      return;
    }

    setLoading(true);

    try {
      if (isLogin) {
        const result = await signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );

        const userRef = doc(db, "users", result.user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          await auth.signOut();
          Alert.alert("Account error", "User profile not found.");
          return;
        }

        const userData = userSnap.data();

        if (userData.role !== role) {
          await auth.signOut();
          Alert.alert(
            "Account type mismatch",
            `This account is registered as ${userData.role}. Please select the correct account type.`
          );
          return;
        }

        if (role === "dealer" && userData.status !== "approved") {
          await auth.signOut();
          Alert.alert(
            userData.status === "rejected"
              ? "Application rejected"
              : "Approval pending",
            userData.status === "rejected"
              ? "Your dealer account request was rejected. Please contact support."
              : "Your dealer account is waiting for admin approval."
          );
          return;
        }
      } else {
        const result = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );

        await setDoc(doc(db, "users", result.user.uid), {
          uid: result.user.uid,
          name: name.trim(),
          email: trimmedEmail,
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
      } else if (
        error.code === "auth/invalid-credential" ||
        error.code === "auth/wrong-password" ||
        error.code === "auth/user-not-found"
      ) {
        message = "Incorrect email or password.";
      } else if (error.code === "auth/invalid-email") {
        message = "Please enter a valid email address.";
      } else if (error.code === "auth/weak-password") {
        message = "Please choose a stronger password.";
      } else if (error.code === "auth/too-many-requests") {
        message = "Too many attempts. Please wait a moment and try again.";
      } else if (error.code === "auth/network-request-failed") {
        message = "Network error. Please check your internet connection.";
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
      <StatusBar barStyle="light-content" backgroundColor={COLORS.forestDeep} />

      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* BRAND HERO */}
        <View style={styles.header}>
          <View style={styles.headerBadge}>
            <Text style={styles.headerBadgeText}>WATER SOLUTIONS PLATFORM</Text>
          </View>

          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>C</Text>
          </View>

          <Text style={styles.logo}>CALIFNCO.</Text>
          <Text style={styles.tagline}>Pure Water. Better Living.</Text>
        </View>

        {/* FORM CARD */}
        <FadeInView delay={90} offsetY={20} style={styles.card}>
          <Text style={styles.eyebrow}>
            {isLogin ? "ACCOUNT SIGN IN" : "NEW MEMBERSHIP"}
          </Text>
          <Text style={styles.heading}>
            {isLogin ? "Welcome Back" : "Create Account"}
          </Text>

          <Text style={styles.subtitle}>
            {isLogin
              ? "Sign in to manage orders, purifiers, and service visits."
              : "Join Califnco as a retail customer or wholesale dealer."}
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
                  {item === "customer" ? "Customer" : "Wholesale Dealer"}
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
            placeholder="name@example.com"
            placeholderTextColor={COLORS.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
            onFocus={() => setFocusedField("email")}
            onBlur={() => setFocusedField("")}
          />

          <Text style={styles.label}>PASSWORD</Text>
          <View
            style={[
              styles.passwordWrap,
              focusedField === "password" && styles.inputFocused,
            ]}
          >
            <TextInput
              style={styles.passwordInput}
              placeholder="Enter your password"
              placeholderTextColor={COLORS.muted}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setFocusedField("password")}
              onBlur={() => setFocusedField("")}
            />
            <TouchableOpacity
              onPress={() => setShowPassword((prev) => !prev)}
              style={styles.showToggle}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.showToggleText}>
                {showPassword ? "HIDE" : "SHOW"}
              </Text>
            </TouchableOpacity>
          </View>

          {isLogin && (
            <TouchableOpacity
              style={styles.forgotButton}
              onPress={handleForgotPassword}
              disabled={resetting || loading}
            >
              <Text style={styles.forgotText}>
                {resetting ? "Sending reset link..." : "Forgot Password?"}
              </Text>
            </TouchableOpacity>
          )}

          <ScalePressable
            style={[
              styles.submitButton,
              loading && styles.submitButtonDisabled,
            ]}
            onPress={handleAuth}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color={COLORS.surface} />
            ) : (
              <Text style={styles.submitText}>
                {isLogin ? "Sign In →" : "Create Account →"}
              </Text>
            )}
          </ScalePressable>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>OR</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.switchButton}
            onPress={() => {
              triggerLayoutEase();
              setIsLogin(!isLogin);
              setPassword("");
              setShowPassword(false);
            }}
          >
            <Text style={styles.switchText}>
              {isLogin
                ? "Don't have an account? Register"
                : "Already have an account? Sign In"}
            </Text>
          </TouchableOpacity>
        </FadeInView>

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
  scroll: {
    flexGrow: 1,
    paddingBottom: 32,
  },

  // HEADER
  header: {
    backgroundColor: COLORS.forestDeep,
    alignItems: "center",
    paddingTop: HEADER_TOP + 6,
    paddingBottom: 88,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerBadge: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.16)",
    marginBottom: 18,
  },
  headerBadgeText: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
  },
  brandMark: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  brandMarkText: {
    color: COLORS.forest,
    fontSize: 27,
    fontWeight: "900",
  },
  logo: {
    fontSize: 28,
    fontWeight: "900",
    color: COLORS.surface,
    letterSpacing: 4,
  },
  tagline: {
    fontSize: 12,
    color: COLORS.headerMuted,
    letterSpacing: 1.4,
    marginTop: 6,
  },

  // CARD
  card: {
    backgroundColor: COLORS.surface,
    marginHorizontal: 20,
    marginTop: -56,
    padding: 24,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW_LG,
  },
  eyebrow: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: COLORS.sage,
    marginBottom: 4,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.forest,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13.5,
    color: COLORS.muted,
    marginTop: 5,
    marginBottom: 10,
    lineHeight: 19,
  },
  label: {
    fontSize: 10.5,
    fontWeight: "800",
    color: COLORS.muted,
    letterSpacing: 1.2,
    marginBottom: 7,
    marginTop: 15,
  },

  // ROLE SELECTOR
  roleContainer: {
    flexDirection: "row",
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.md,
    padding: 4,
  },
  roleButton: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    alignItems: "center",
  },
  roleSelected: {
    backgroundColor: COLORS.forest,
  },
  roleText: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 12.5,
  },
  roleTextSelected: {
    color: COLORS.surface,
  },

  // INPUTS
  input: {
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingVertical: 13,
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: COLORS.ink,
    backgroundColor: COLORS.surfaceAlt,
  },
  passwordWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceAlt,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 13,
    paddingHorizontal: 14,
    fontSize: 14.5,
    color: COLORS.ink,
  },
  showToggle: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 7,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  showToggleText: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  inputFocused: {
    borderColor: COLORS.sage,
    backgroundColor: COLORS.surface,
  },
  forgotButton: {
    alignSelf: "flex-end",
    marginTop: 10,
    paddingVertical: 2,
  },
  forgotText: {
    color: COLORS.sage,
    fontSize: 12.5,
    fontWeight: "700",
  },

  // BUTTONS
  submitButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 22,
  },
  submitButtonDisabled: {
    opacity: 0.7,
  },
  submitText: {
    color: COLORS.surface,
    fontSize: 15,
    fontWeight: "800",
    letterSpacing: 0.3,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.line,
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
    marginTop: 14,
    paddingVertical: 4,
  },
  switchText: {
    color: COLORS.sage,
    fontWeight: "700",
    fontSize: 13.5,
  },

  footer: {
    textAlign: "center",
    color: COLORS.muted,
    fontSize: 10.5,
    fontWeight: "600",
    marginTop: 26,
    letterSpacing: 1.6,
  },
});
