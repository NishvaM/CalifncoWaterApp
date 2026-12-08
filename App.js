import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Alert,
  BackHandler,
  StatusBar,
} from "react-native";

import { onAuthStateChanged, signOut } from "firebase/auth";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  doc,
  onSnapshot,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { auth, db } from "./src/firebase/firebaseConfig";
import { registerForPushNotifications } from "./src/firebase/notifications";
import { COLORS, RADIUS, SHADOW } from "./src/theme/theme";

import AuthScreen from "./src/screens/AuthScreen";
import CustomerDashboard from "./src/screens/CustomerDashboard";
import AllProductsScreen from "./src/screens/AllProductsScreen";
import DealerDashboard from "./src/screens/DealerDashboard";
import CartScreen from "./src/screens/CartScreen";
import CheckoutScreen from "./src/screens/CheckoutScreen";
import ServiceBookingScreen from "./src/screens/ServiceBookingScreen";
import OrderHistoryScreen from "./src/screens/OrderHistoryScreen";
import ServiceHistoryScreen from "./src/screens/ServiceHistoryScreen";
import ProfileScreen from "./src/screens/ProfileScreen";

const CART_STORAGE_KEY = "@califnco_cart_v1";

export default function App() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const [cart, setCart] = useState([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [currentScreen, setCurrentScreen] = useState("home");
  const [cartReturnScreen, setCartReturnScreen] = useState("home");
  const [allProductsParams, setAllProductsParams] = useState({
    category: "All",
    search: "",
  });

  const pushRegisteredUidRef = useRef(null);

  // Restore saved cart on app launch (preserved across sign outs)
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(CART_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setCart(parsed);
        }
      })
      .catch((err) => console.log("Cart restore error:", err))
      .finally(() => {
        if (active) setCartHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist cart changes automatically
  useEffect(() => {
    if (!cartHydrated) return;
    AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart)).catch(
      (err) => console.log("Cart save error:", err)
    );
  }, [cart, cartHydrated]);

  // Firebase authentication + live profile listener
  useEffect(() => {
    let unsubscribeProfile = null;

    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
        unsubscribeProfile = null;
      }

      setUser(currentUser);

      if (!currentUser) {
        pushRegisteredUidRef.current = null;
        setProfile(null);
        // Preserve cart items on sign out
        setCurrentScreen("home");
        setLoading(false);
        return;
      }

      setLoading(true);

      const userRef = doc(db, "users", currentUser.uid);

      unsubscribeProfile = onSnapshot(
        userRef,
        async (snapshot) => {
          if (snapshot.exists()) {
            const userData = {
              ...snapshot.data(),
              uid: currentUser.uid,
            };

            setProfile(userData);
            setLoading(false);

            // Register device for push notifications once per session
            if (pushRegisteredUidRef.current !== currentUser.uid) {
              pushRegisteredUidRef.current = currentUser.uid;
              try {
                const pushToken = await registerForPushNotifications();

                if (pushToken && pushToken !== userData.expoPushToken) {
                  await updateDoc(userRef, {
                    expoPushToken: pushToken,
                    pushTokenUpdatedAt: serverTimestamp(),
                  });
                }
              } catch (notificationError) {
                console.log(
                  "Notification registration error:",
                  notificationError
                );
              }
            }
          } else {
            setProfile(null);
            setLoading(false);
          }
        },
        (error) => {
          console.log("Profile loading error:", error);
          Alert.alert("Error", "Unable to load your profile.");
          setProfile(null);
          setLoading(false);
        }
      );
    });

    return () => {
      if (unsubscribeProfile) {
        unsubscribeProfile();
      }
      unsubscribeAuth();
    };
  }, []);

  // Android hardware back button support for state-based screens
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (currentScreen === "checkout") {
          setCurrentScreen("cart");
          return true;
        }

        if (currentScreen === "cart") {
          setCurrentScreen(cartReturnScreen || "home");
          return true;
        }

        if (currentScreen !== "home") {
          setCurrentScreen("home");
          return true;
        }

        return false;
      }
    );

    return () => subscription.remove();
  }, [currentScreen, cartReturnScreen]);

  // Keep persisted cart items synced with live Firestore prices & stock
  const syncCartWithProducts = useCallback((latestProducts) => {
    if (!Array.isArray(latestProducts) || latestProducts.length === 0) return;

    const productMap = new Map(
      latestProducts.map((item) => [item.id, item])
    );

    setCart((previousCart) => {
      if (previousCart.length === 0) return previousCart;

      let changed = false;
      const nextCart = [];

      for (const item of previousCart) {
        const latest = productMap.get(item.id);
        if (!latest || latest.available === false) {
          changed = true;
          continue;
        }

        const liveStock = Math.max(0, Number(latest.stock ?? 0));
        if (liveStock <= 0) {
          changed = true;
          continue;
        }

        const clampedQty = Math.min(item.quantity, liveStock);
        const livePrice = Number(latest.price ?? item.price ?? 0);

        if (
          clampedQty !== item.quantity ||
          livePrice !== Number(item.price) ||
          liveStock !== Number(item.stock) ||
          latest.name !== item.name ||
          latest.image !== item.image
        ) {
          changed = true;
        }

        nextCart.push({
          ...item,
          ...latest,
          price: livePrice,
          stock: liveStock,
          quantity: clampedQty,
        });
      }

      return changed ? nextCart : previousCart;
    });
  }, []);

  // Add product to cart with stock validation
  const handleAddToCart = (product) => {
    const maxStock = Math.max(0, Number(product?.stock ?? 0));

    if (maxStock <= 0) {
      Alert.alert(
        "Out of Stock",
        "Sorry! This product is currently unavailable."
      );
      return false;
    }

    const existingItem = cart.find((item) => item.id === product.id);
    if (existingItem && existingItem.quantity >= maxStock) {
      Alert.alert(
        "Stock Limit Reached",
        `Only ${maxStock} unit(s) of ${product.name} are available in stock.`
      );
      return false;
    }

    setCart((previousCart) => {
      const found = previousCart.find((item) => item.id === product.id);

      if (found) {
        if (found.quantity >= maxStock) return previousCart;
        return previousCart.map((item) =>
          item.id === product.id
            ? { ...item, ...product, quantity: item.quantity + 1 }
            : item
        );
      }

      return [...previousCart, { ...product, quantity: 1 }];
    });

    return true;
  };

  // Increase quantity with stock check
  const handleIncrease = (productId) => {
    const target = cart.find((item) => item.id === productId);
    if (!target) return;

    const maxStock =
      target.stock != null ? Math.max(0, Number(target.stock)) : Infinity;

    if (target.quantity >= maxStock) {
      Alert.alert(
        "Stock Limit Reached",
        `Only ${maxStock} unit(s) of ${target.name} are available in stock.`
      );
      return;
    }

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

      // Keep cart items preserved across sign out
      setCurrentScreen("home");

      await signOut(auth);
    } catch (error) {
      Alert.alert("Error", "Could not sign out.");
    }
  };

  // Order placed
  const handleOrderPlaced = () => {
    setCart([]);
    setCurrentScreen("orders");
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <StatusBar backgroundColor={COLORS.cream} barStyle="dark-content" />
        <View style={styles.crest}>
          <Text style={styles.crestText}>C</Text>
        </View>
        <Text style={styles.brandTitle}>CALIFNCO.</Text>
        <ActivityIndicator
          size="large"
          color={COLORS.forest}
          style={{ marginTop: 22 }}
        />
        <Text style={styles.loadingText}>Preparing your workspace...</Text>
      </View>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <View style={styles.center}>
        <StatusBar backgroundColor={COLORS.cream} barStyle="dark-content" />
        <View style={styles.statusCard}>
          <View style={styles.crest}>
            <Text style={styles.crestText}>C</Text>
          </View>
          <Text style={styles.message}>Profile Not Found</Text>
          <Text style={styles.description}>
            We could not locate your account profile. Please sign out and try
            again.
          </Text>

          <TouchableOpacity style={styles.button} onPress={handleLogout}>
            <Text style={styles.buttonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const activeUser = {
    ...profile,
    uid: user.uid,
    email: profile.email || user.email || "",
  };

  // Dealer approval
  if (profile.role === "dealer" && profile.status !== "approved") {
    const isRejected = profile.status === "rejected";
    return (
      <View style={styles.center}>
        <StatusBar backgroundColor={COLORS.cream} barStyle="dark-content" />
        <View style={styles.statusCard}>
          <View style={styles.crest}>
            <Text style={styles.crestText}>C</Text>
          </View>
          <Text style={styles.title}>CALIFNCO.</Text>

          <View
            style={[
              styles.statusPill,
              {
                backgroundColor: isRejected ? COLORS.redBg : COLORS.amberBg,
              },
            ]}
          >
            <Text
              style={[
                styles.statusPillText,
                { color: isRejected ? COLORS.red : COLORS.amber },
              ]}
            >
              {isRejected ? "APPLICATION REJECTED" : "APPROVAL PENDING"}
            </Text>
          </View>

          <Text style={styles.message}>
            {isRejected
              ? "Dealer Application Rejected"
              : "Dealer Approval Pending"}
          </Text>

          <Text style={styles.description}>
            {isRejected
              ? "Your dealer account request was not approved. Please contact Califnco support."
              : "Your dealer account is awaiting administrator approval. You will be able to sign in once approved."}
          </Text>

          <TouchableOpacity style={styles.button} onPress={handleLogout}>
            <Text style={styles.buttonText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Customer screens
  if (profile.role === "customer") {
    if (currentScreen === "allProducts") {
      return (
        <AllProductsScreen
          initialCategory={allProductsParams.category}
          initialSearch={allProductsParams.search}
          cart={cart}
          onProductsLoaded={syncCartWithProducts}
          onAddToCart={handleAddToCart}
          onIncrease={handleIncrease}
          onDecrease={handleDecrease}
          onOpenCart={() => {
            setCartReturnScreen("allProducts");
            setCurrentScreen("cart");
          }}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "orders") {
      return (
        <OrderHistoryScreen
          user={activeUser}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "serviceHistory") {
      return (
        <ServiceHistoryScreen
          user={activeUser}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "profile") {
      return (
        <ProfileScreen
          user={activeUser}
          onBack={() => setCurrentScreen("home")}
          onLogout={handleLogout}
          onOpenOrders={() => setCurrentScreen("orders")}
          onOpenServices={() => setCurrentScreen("serviceHistory")}
          onBookService={() => setCurrentScreen("service")}
        />
      );
    }

    if (currentScreen === "service") {
      return (
        <ServiceBookingScreen
          user={activeUser}
          onBack={() => setCurrentScreen("home")}
        />
      );
    }

    if (currentScreen === "checkout") {
      return (
        <CheckoutScreen
          cart={cart}
          user={activeUser}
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
          onContinueShopping={() =>
            setCurrentScreen(cartReturnScreen || "home")
          }
        />
      );
    }

    return (
      <CustomerDashboard
        user={activeUser}
        onLogout={handleLogout}
        cart={cart}
        onProductsLoaded={syncCartWithProducts}
        onAddToCart={handleAddToCart}
        onIncrease={handleIncrease}
        onDecrease={handleDecrease}
        onOpenCart={() => {
          setCartReturnScreen("home");
          setCurrentScreen("cart");
        }}
        onOpenAllProducts={(category = "All", search = "") => {
          setAllProductsParams({ category, search });
          setCurrentScreen("allProducts");
        }}
        onBookService={() => setCurrentScreen("service")}
        onOpenOrders={() => setCurrentScreen("orders")}
        onOpenServices={() => setCurrentScreen("serviceHistory")}
        onOpenProfile={() => setCurrentScreen("profile")}
      />
    );
  }

  // Dealer dashboard
  if (profile.role === "dealer") {
    return <DealerDashboard user={activeUser} onLogout={handleLogout} />;
  }

  return (
    <View style={styles.center}>
      <StatusBar backgroundColor={COLORS.cream} barStyle="dark-content" />
      <View style={styles.statusCard}>
        <Text style={styles.message}>Unknown account type.</Text>
        <TouchableOpacity style={styles.button} onPress={handleLogout}>
          <Text style={styles.buttonText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: COLORS.cream,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  statusCard: {
    width: "100%",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  crest: {
    width: 58,
    height: 58,
    borderRadius: 16,
    backgroundColor: COLORS.forest,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  crestText: {
    color: COLORS.cream,
    fontSize: 28,
    fontWeight: "900",
  },
  brandTitle: {
    color: COLORS.forest,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 3.5,
  },
  title: {
    color: COLORS.forest,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 3,
    marginBottom: 14,
  },
  statusPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    marginBottom: 12,
  },
  statusPillText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  message: {
    color: COLORS.forest,
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  description: {
    color: COLORS.muted,
    textAlign: "center",
    marginTop: 10,
    lineHeight: 21,
    fontSize: 14,
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
    fontSize: 13.5,
    fontWeight: "600",
  },
  button: {
    backgroundColor: COLORS.forest,
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    marginTop: 24,
    width: "100%",
    alignItems: "center",
  },
  buttonText: {
    color: COLORS.surface,
    fontWeight: "700",
    fontSize: 14.5,
  },
});
