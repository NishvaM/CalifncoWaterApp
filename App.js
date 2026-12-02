
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";

import { onAuthStateChanged, signOut } from "firebase/auth";
import {
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./src/firebase/firebaseConfig";
import { registerForPushNotifications } from "./src/firebase/notifications";

import AuthScreen from "./src/screens/AuthScreen";
import CustomerDashboard from "./src/screens/CustomerDashboard";
import DealerDashboard from "./src/screens/DealerDashboard";
import CartScreen from "./src/screens/CartScreen";
import CheckoutScreen from "./src/screens/CheckoutScreen";
import ServiceBookingScreen from "./src/screens/ServiceBookingScreen";
import OrderHistoryScreen from "./src/screens/OrderHistoryScreen";
import ServiceHistoryScreen from "./src/screens/ServiceHistoryScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState([]);
  const [currentScreen, setCurrentScreen] = useState("home");

  // Firebase authentication listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);

      if (!currentUser) {
        setProfile(null);
        setCart([]);
        setCurrentScreen("home");
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const userRef = doc(db, "users", currentUser.uid);
        const snapshot = await getDoc(userRef);

        if (snapshot.exists()) {
          const userData = {
            ...snapshot.data(),
            uid: currentUser.uid,
          };

          setProfile(userData);

          // Register device for push notifications
          try {
            const pushToken = await registerForPushNotifications();

            if (pushToken) {
              await updateDoc(userRef, {
                expoPushToken: pushToken,
                pushTokenUpdatedAt: serverTimestamp(),
              });

              console.log("Push token saved successfully.");
            }
          } catch (notificationError) {
            console.log(
              "Notification registration error:",
              notificationError
            );
          }
        } else {
          setProfile(null);
        }
      } catch (error) {
        console.log("Profile loading error:", error);
        Alert.alert("Error", "Unable to load your profile.");
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  // Add product to cart
  const handleAddToCart = (product) => {
    setCart((previousCart) => {
      const existingItem = previousCart.find(
        (item) => item.id === product.id
      );

      if (existingItem) {
        return previousCart.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previousCart, { ...product, quantity: 1 }];
    });

    Alert.alert("Added to Cart", `${product.name} added successfully.`);
  };

  // Increase quantity
  const handleIncrease = (productId) => {
    setCart((previousCart) =>
      previousCart.map((item) =>
        item.id === productId
          ? { ...item, quantity: item.quantity + 1 }
          : item
      )
    );
  };

  // Decrease quantity
  const handleDecrease = (productId) => {
    setCart((previousCart) =>
      previousCart
        .map((item) =>
          item.id === productId
            ? { ...item, quantity: item.quantity - 1 }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  // Remove product
  const handleRemove = (productId) => {
    setCart((previousCart) =>
      previousCart.filter((item) => item.id !== productId)
    );
  };

  // Logout
  const handleLogout = async () => {
    try {
      if (user?.uid) {
        try {
          await updateDoc(doc(db, "users", user.uid), {
            expoPushToken: null,
            pushTokenUpdatedAt: serverTimestamp(),
          });
        } catch (error) {
          console.log("Unable to clear push token:", error);
        }
      }

      setCart([]);
      setCurrentScreen("home");

      await signOut(auth);
    } catch (error) {
      Alert.alert("Error", "Could not sign out.");
    }
  };

  // Order placed
  const handleOrderPlaced = () => {
    setCart([]);
    setCurrentScreen("home");
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#173F35" />
        <Text style={styles.loadingText}>Loading Califnco...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <Text style={styles.message}>Profile not found.</Text>

        <TouchableOpacity style={styles.button} onPress={handleLogout}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Dealer approval
  if (profile.role === "dealer" && profile.status !== "approved") {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>CALIFNCO.</Text>

        <Text style={styles.message}>
          Dealer Approval Pending
        </Text>

        <Text style={styles.description}>
          Your dealer account is awaiting admin approval.
        </Text>

        <TouchableOpacity style={styles.button} onPress={handleLogout}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Customer screens
  if (profile.role === "customer") {
    if (currentScreen === "orders") {
      return (
        <OrderHistoryScreen
          user={{ ...profile, uid: user.uid }}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "serviceHistory") {
      return (
        <ServiceHistoryScreen
          user={{ ...profile, uid: user.uid }}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "profile") {
      return (
        <ProfileScreen
          user={{ ...profile, uid: user.uid }}
          onBack={() => setCurrentScreen("home")}
          onLogout={handleLogout}
        />
      );
    }

    if (currentScreen === "service") {
      return (
        <ServiceBookingScreen
          user={{ ...profile, uid: user.uid }}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "checkout") {
      return (
        <CheckoutScreen
          cart={cart}
          user={profile}
          onBack={() => setCurrentScreen("cart")}
          onOrderPlaced={handleOrderPlaced}
        />
      );
    }

    if (currentScreen === "cart") {
      return (
        <CartScreen
          cart={cart}
          onIncrease={handleIncrease}
          onDecrease={handleDecrease}
          onRemove={handleRemove}
          onCheckout={() => {
            if (cart.length === 0) {
              Alert.alert("Empty Cart", "Please add products first.");
              return;
            }

            setCurrentScreen("checkout");
          }}
          onContinueShopping={() => setCurrentScreen("home")}
        />
      );
    }

    return (
      <CustomerDashboard
        user={profile}
        onLogout={handleLogout}
        cart={cart}
        onAddToCart={handleAddToCart}
        onOpenCart={() => setCurrentScreen("cart")}
        onBookService={() => setCurrentScreen("service")}
        onOpenOrders={() => setCurrentScreen("orders")}
        onOpenServices={() => setCurrentScreen("serviceHistory")}
        onOpenProfile={() => setCurrentScreen("profile")}
      />
    );
  }

  // Dealer dashboard
  if (profile.role === "dealer") {
    return (
      <DealerDashboard
        user={profile}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <View style={styles.center}>
      <Text style={styles.message}>Unknown account type.</Text>

      <TouchableOpacity style={styles.button} onPress={handleLogout}>
        <Text style={styles.buttonText}>Sign Out</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: "#F5F0E5",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  title: {
    color: "#173F35",
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 25,
  },
  message: {
    color: "#173F35",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  description: {
    color: "#849187",
    textAlign: "center",
    marginTop: 12,
    lineHeight: 22,
  },
  loadingText: {
    color: "#173F35",
    marginTop: 15,
  },
  button: {
    backgroundColor: "#173F35",
    paddingHorizontal: 30,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 25,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
