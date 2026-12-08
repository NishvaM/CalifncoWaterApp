import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  Linking,
  Platform,
  StatusBar,
  RefreshControl,
  Modal,
  Animated,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection,
  getDocs,
  query,
  where,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";
import { adjustProductStock } from "../firebase/inventory";
import {
  FadeInView,
  ScalePressable,
  triggerLayoutEase,
  usePopAnimation,
} from "../components/AnimatedViews";
import ProductDetailModal from "../components/ProductDetailModal";
import SafeImage from "../components/SafeImage";
import MapPicker from "../components/MapPicker";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  SHADOW_LG,
  SPACING,
  formatINR,
  getStatusTheme,
} from "../theme/theme";

const DEALER_CART_STORAGE_KEY = "@califnco_dealer_cart_v1";

const getInitials = (fullName) => {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "D";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
};

/* -------------------------------------------------------------------------- */
/*                                 COMPONENT                                  */
/* -------------------------------------------------------------------------- */

export default function DealerDashboard({ user, onLogout }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [cartHydrated, setCartHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState("");
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [refreshing, setRefreshing] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const scrollViewRef = useRef(null);
  const menuScale = useRef(new Animated.Value(0.9)).current;
  const menuOpacity = useRef(new Animated.Value(0)).current;

  // SELECTED DELIVERY LOCATION
  const [deliveryLocation, setDeliveryLocation] = useState(
    user?.deliveryLocation || null
  );

  const [dealerDetails, setDealerDetails] = useState({
    shopName: user?.shopName || "",
    contactPerson: user?.name || "",
    phone: user?.phone || "",
    email: user?.email || "",
    address: user?.address || "",
    gstNumber: user?.gstNumber || "",
    notes: "",
  });

  useEffect(() => {
    loadDealerData();
  }, []);

  // Restore saved dealer cart across sign outs and restarts
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(DEALER_CART_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          setQuantities(parsed);
        }
      })
      .catch((err) => console.log("Dealer cart restore error:", err))
      .finally(() => {
        if (active) setCartHydrated(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // Persist dealer cart automatically
  useEffect(() => {
    if (!cartHydrated) return;
    AsyncStorage.setItem(
      DEALER_CART_STORAGE_KEY,
      JSON.stringify(quantities)
    ).catch((err) => console.log("Dealer cart save error:", err));
  }, [quantities, cartHydrated]);

  useEffect(() => {
    if (moreMenuOpen) {
      menuScale.setValue(0.92);
      menuOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(menuScale, {
          toValue: 1,
          friction: 7,
          tension: 140,
          useNativeDriver: true,
        }),
        Animated.timing(menuOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [moreMenuOpen, menuScale, menuOpacity]);

  // LOAD PRODUCTS AND ORDERS
  const loadDealerData = async (isPullRefresh = false) => {
    try {
      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const productSnapshot = await getDocs(collection(db, "products"));

      const productList = productSnapshot.docs
        .map((document) => ({
          id: document.id,
          ...document.data(),
        }))
        .filter((product) => product.available !== false);

      setProducts(productList);

      // Clamp saved cart quantities if live stock decreased
      setQuantities((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [id, qty] of Object.entries(prev)) {
          if (!qty) continue;
          const prod = productList.find((p) => p.id === id);
          const maxStock = prod ? Math.max(0, Number(prod.stock ?? 0)) : 0;
          if (qty > maxStock) {
            next[id] = maxStock;
            changed = true;
          }
        }
        return changed ? next : prev;
      });

      const orderQuery = query(
        collection(db, "orders"),
        where("userId", "==", user.uid)
      );

      const orderSnapshot = await getDocs(orderQuery);

      const orderList = orderSnapshot.docs
        .map((document) => ({
          id: document.id,
          ...document.data(),
        }))
        .sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
          return dateB - dateA;
        });

      setOrders(orderList);
    } catch (error) {
      console.log("Dealer data loading error:", error);

      Alert.alert("Error", "Unable to load dealer information.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // STOCK
  const getStock = (product) =>
    Math.max(0, Number(product?.stock ?? 0));

  // UPDATE DEALER DETAILS
  const updateDealerDetails = (field, value) => {
    setDealerDetails((previous) => ({
      ...previous,
      [field]: value,
    }));
  };

  // SEARCH & CATEGORY FILTER
  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === "All" || product.category === selectedCategory;

    const search = searchQuery.toLowerCase().trim();

    const matchesSearch =
      !search ||
      (product.name || "").toLowerCase().includes(search) ||
      (product.category || "").toLowerCase().includes(search) ||
      (product.description || "").toLowerCase().includes(search);

    return matchesCategory && matchesSearch;
  });

  // UPDATE QUANTITY
  const updateQuantity = (productId, change) => {
    const product = products.find((item) => item.id === productId);

    const maxStock = getStock(product);

    setQuantities((previous) => {
      const currentQuantity = previous[productId] || 0;

      const newQuantity = Math.max(
        0,
        Math.min(maxStock, currentQuantity + change)
      );

      return {
        ...previous,
        [productId]: newQuantity,
      };
    });
  };

  // REMOVE FROM CART
  const removeFromCart = (productId) => {
    setQuantities((previous) => ({
      ...previous,
      [productId]: 0,
    }));
  };

  // SELECTED PRODUCTS
  const selectedProducts = products.filter(
    (product) => (quantities[product.id] || 0) > 0
  );

  // TOTAL
  const totalAmount = selectedProducts.reduce(
    (total, product) =>
      total +
      Number(product.dealerPrice ?? product.price ?? 0) *
        quantities[product.id],
    0
  );

  const totalItems = selectedProducts.reduce(
    (total, product) => total + quantities[product.id],
    0
  );
  const cartPopScale = usePopAnimation(totalItems);

  // CHECKOUT
  const placeBulkOrder = async () => {
    if (selectedProducts.length === 0) {
      Alert.alert("Empty Cart", "Please add products to your cart.");
      return;
    }

    try {
      setLoading(true);

      const latestSnapshot = await getDocs(collection(db, "products"));

      const latestProducts = latestSnapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      const invalidProducts = selectedProducts.filter((product) => {
        const latest = latestProducts.find(
          (item) => item.id === product.id
        );

        return (
          !latest ||
          latest.available === false ||
          getStock(latest) < quantities[product.id]
        );
      });

      setProducts(
        latestProducts.filter((product) => product.available !== false)
      );

      if (invalidProducts.length > 0) {
        Alert.alert(
          "Stock Unavailable",
          "Some selected products no longer have enough stock. Please review your cart."
        );
        return;
      }

      setCheckoutVisible(true);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 180);
    } catch (error) {
      console.log("Stock validation error:", error);

      Alert.alert("Error", "Unable to verify product stock.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // SUBMIT DEALER ORDER
  const submitDealerOrder = async (paymentStatus) => {
    const {
      shopName,
      contactPerson,
      phone,
      email,
      address,
      gstNumber,
      notes,
    } = dealerDetails;

    if (
      !shopName.trim() ||
      !contactPerson.trim() ||
      !phone.trim() ||
      !email.trim() ||
      !address.trim()
    ) {
      Alert.alert(
        "Required Information",
        "Please fill in all required fields."
      );
      return;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert("Invalid Phone", "Enter a valid 10-digit phone number.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Invalid Email", "Enter a valid email address.");
      return;
    }

    // REQUIRE A VALID MAP LOCATION
    if (
      !deliveryLocation ||
      deliveryLocation.latitude == null ||
      deliveryLocation.longitude == null
    ) {
      Alert.alert(
        "Select Delivery Location",
        "Please select your delivery location on the map before submitting your order."
      );
      return;
    }

    if (!user?.uid || selectedProducts.length === 0) {
      Alert.alert("Error", "Your account or cart is unavailable.");
      return;
    }

    try {
      setPlacingOrder(true);

      // RECHECK CURRENT STOCK
      const latestSnapshot = await getDocs(collection(db, "products"));

      const latestProducts = latestSnapshot.docs.map((document) => ({
        id: document.id,
        ...document.data(),
      }));

      const invalidProducts = selectedProducts.filter((product) => {
        const latest = latestProducts.find(
          (item) => item.id === product.id
        );

        return (
          !latest ||
          latest.available === false ||
          getStock(latest) < quantities[product.id]
        );
      });

      setProducts(
        latestProducts.filter((product) => product.available !== false)
      );

      if (invalidProducts.length > 0) {
        Alert.alert(
          "Stock Unavailable",
          "Stock has changed. Please review your cart and try again."
        );
        return;
      }

      const orderItems = selectedProducts.map((product) => ({
        productId: product.id,
        name: product.name,
        category: product.category || "",
        price: Number(product.dealerPrice ?? product.price ?? 0),
        quantity: quantities[product.id],
        image: product.image || "",
      }));

      const isOnline = paymentMethod === "online_demo";

      // SAVE DEALER ORDER WITH DELIVERY LOCATION
      await addDoc(collection(db, "orders"), {
        userId: user.uid,

        name: contactPerson.trim(),
        customerName: contactPerson.trim(),
        phone: phone.trim(),
        email: email.trim(),

        address: address.trim(),

        // MAP LOCATION SAVED FOR ADMIN PANEL
        deliveryLocation: {
          address: deliveryLocation.address || address.trim(),
          latitude: deliveryLocation.latitude,
          longitude: deliveryLocation.longitude,
        },

        dealerName: shopName.trim(),
        contactPerson: contactPerson.trim(),
        gstNumber: gstNumber.trim(),
        orderNotes: notes.trim(),

        role: "dealer",
        orderType: "bulk",

        items: orderItems,
        total: totalAmount,
        status: "pending",

        paymentMethod,
        paymentStatus,

        paymentMode: isOnline ? "demo" : "cash_on_delivery",

        paymentReference: isOnline ? `DEMO-${Date.now()}` : "",

        createdAt: serverTimestamp(),
      });

      await adjustProductStock(orderItems, -1);

      setQuantities({});
      setCheckoutVisible(false);
      setPaymentMethod("cash_on_delivery");

      // CLEAR LOCATION AFTER ORDER IS PLACED
      setDeliveryLocation(null);

      setDealerDetails((previous) => ({
        ...previous,
        notes: "",
      }));

      await loadDealerData();

      setActiveTab("orders");

      Alert.alert(
        "Order Placed Successfully!",
        `Your bulk order has been submitted.\n\nPayment: ${
          paymentStatus === "paid"
            ? "Successful (Demo)"
            : "Cash on Delivery"
        }`
      );
    } catch (error) {
      console.log("Dealer order error:", error);

      Alert.alert(
        "Order Failed",
        error.message || "Unable to place your order. Please try again."
      );
    } finally {
      setPlacingOrder(false);
    }
  };

  // HANDLE PAYMENT
  const handlePayment = () => {
    if (paymentMethod === "cash_on_delivery") {
      submitDealerOrder("pending");
      return;
    }

    Alert.alert(
      "Demo Online Payment",
      `Amount: ₹${totalAmount.toLocaleString(
        "en-IN"
      )}\n\nThis is a simulated payment. No real money will be charged.`,
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Simulate Failure",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Payment Failed",
              "Demo payment failed. Your order has not been placed."
            );
          },
        },
        {
          text: "Simulate Success",
          onPress: () => submitDealerOrder("paid"),
        },
      ]
    );
  };

  // CANCEL ORDER
  const cancelOrder = (order) => {
    if (order.userId !== user.uid) {
      Alert.alert("Error", "You cannot cancel this order.");
      return;
    }

    if (order.status?.toLowerCase() !== "pending") {
      Alert.alert(
        "Cannot Cancel",
        "Only pending orders can be cancelled. Please contact the admin for assistance."
      );
      return;
    }

    Alert.alert(
      "Cancel Order?",
      "Are you sure you want to cancel this order?",
      [
        {
          text: "No, Keep Order",
          style: "cancel",
        },
        {
          text: "Yes, Cancel Order",
          style: "destructive",
          onPress: async () => {
            try {
              setCancellingOrder(order.id);

              await updateDoc(doc(db, "orders", order.id), {
                status: "cancelled",
                cancelledAt: serverTimestamp(),
                cancelledBy: "dealer",
              });

              await adjustProductStock(order.items || [], 1);

              await loadDealerData();

              Alert.alert(
                "Order Cancelled",
                "Your order has been cancelled successfully."
              );
            } catch (error) {
              console.log("Order cancellation error:", error);

              Alert.alert(
                "Cancellation Failed",
                "Unable to cancel this order. Please try again."
              );
            } finally {
              setCancellingOrder("");
            }
          },
        },
      ]
    );
  };

  // SAVE DEALER PROFILE DETAILS
  const handleSaveDealerProfile = async () => {
    if (!dealerDetails.shopName.trim() || !dealerDetails.contactPerson.trim()) {
      Alert.alert(
        "Required Details",
        "Please enter your shop name and contact person."
      );
      return;
    }

    if (
      dealerDetails.phone.trim() &&
      !/^[0-9]{10}$/.test(dealerDetails.phone.trim())
    ) {
      Alert.alert("Invalid Phone", "Enter a valid 10-digit phone number.");
      return;
    }

    try {
      setSavingProfile(true);
      await updateDoc(doc(db, "users", user.uid), {
        name: dealerDetails.contactPerson.trim(),
        shopName: dealerDetails.shopName.trim(),
        phone: dealerDetails.phone.trim(),
        address: dealerDetails.address.trim(),
        gstNumber: dealerDetails.gstNumber.trim(),
        updatedAt: serverTimestamp(),
      });
      setProfileModalOpen(false);
      Alert.alert("Saved", "Dealer shop profile updated successfully.");
    } catch (error) {
      Alert.alert("Error", "Unable to save dealer profile.");
    } finally {
      setSavingProfile(false);
    }
  };

  /* ------------------------------ RENDER HELPERS ------------------------------ */

  // QUANTITY STEPPER (shared styling)
  const renderSectionHeader = (title, subtitle, actionLabel, onAction) => (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionHeaderText}>
        <Text style={styles.sectionTitle}>{title}</Text>
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      </View>

      <TouchableOpacity
        onPress={onAction}
        style={styles.refreshButton}
        activeOpacity={0.8}
      >
        <Text style={styles.refreshText}>{actionLabel}</Text>
      </TouchableOpacity>
    </View>
  );

  // PRODUCT CARD
  const renderProductCard = (product, index) => {
    const quantity = quantities[product.id] || 0;
    const stock = getStock(product);
    const remainingStock = Math.max(0, stock - quantity);
    const outOfStock = stock <= 0;

    const dealerPrice = Number(product.dealerPrice ?? product.price ?? 0);

    return (
      <FadeInView
        key={product.id}
        delay={Math.min(index, 6) * 45}
        offsetY={14}
        style={styles.productCard}
      >
        <View style={styles.productTop}>
          <TouchableOpacity
            onPress={() => setSelectedProduct(product)}
            activeOpacity={0.85}
          >
            <SafeImage
              uri={product.image}
              style={styles.productImage}
              resizeMode="contain"
            />
          </TouchableOpacity>

          <View style={styles.productInfo}>
            <Text style={styles.productName}>
              {product.name || "Unnamed Product"}
            </Text>

            <Text style={styles.productCategory}>
              {product.category || "General"}
            </Text>

            <Text style={styles.dealerPrice}>
              ₹{dealerPrice.toLocaleString("en-IN")}
              <Text style={styles.perItem}> / item</Text>
              {Number(product.price || 0) > dealerPrice && (
                <Text style={styles.retailStrike}>
                  {"  "}MRP ₹{Number(product.price).toLocaleString("en-IN")}
                </Text>
              )}
            </Text>

            <Text
              style={[
                styles.stockText,
                (outOfStock || remainingStock === 0) && styles.outOfStockText,
              ]}
            >
              {outOfStock
                ? "OUT OF STOCK"
                : remainingStock === 0
                ? `0 remaining (${quantity} in cart)`
                : `Available Stock: ${remainingStock}`}
            </Text>

            <TouchableOpacity
              onPress={() => setSelectedProduct(product)}
              style={styles.detailsLink}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            >
              <Text style={styles.detailsLinkText}>View Specs &amp; Details →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.quantityBox}>
            <TouchableOpacity
              style={[
                styles.quantityButton,
                (quantity === 0 || outOfStock) &&
                  styles.disabledQuantityButton,
              ]}
              onPress={() => {
                triggerLayoutEase();
                updateQuantity(product.id, -1);
              }}
              disabled={quantity === 0 || outOfStock}
            >
              <Text style={styles.quantityButtonText}>−</Text>
            </TouchableOpacity>

            <Text style={styles.quantityText}>{quantity}</Text>

            <TouchableOpacity
              style={[
                styles.quantityButton,
                (outOfStock || quantity >= stock) &&
                  styles.disabledQuantityButton,
              ]}
              onPress={() => {
                triggerLayoutEase();
                updateQuantity(product.id, 1);
              }}
              disabled={outOfStock || quantity >= stock}
            >
              <Text style={styles.quantityButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </FadeInView>
    );
  };

  // PAYMENT OPTION
  const renderPaymentOption = (value, title, description) => {
    const selected = paymentMethod === value;

    return (
      <TouchableOpacity
        style={[styles.paymentOption, selected && styles.selectedPayment]}
        onPress={() => setPaymentMethod(value)}
        activeOpacity={0.8}
      >
        <View style={styles.paymentRow}>
          <View
            style={[styles.radioOuter, selected && styles.radioOuterSelected]}
          >
            {selected && <View style={styles.radioInner} />}
          </View>

          <View style={styles.paymentTextWrapper}>
            <Text style={styles.paymentOptionText}>{title}</Text>
            <Text style={styles.paymentDescription}>{description}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  // PRODUCTS TAB
  const renderProducts = () => (
    <>
      {renderSectionHeader(
        "Wholesale Products",
        "Search and select products for your order",
        "↻  Refresh",
        loadDealerData
      )}

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>⌕</Text>

        <TextInput
          style={styles.searchInput}
          placeholder="Search products, categories..."
          placeholderTextColor={COLORS.muted}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />

        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery("")}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryFilterRow}
      >
        {["All", "Purifiers", "Dispensers", "Pumps", "Filters", "Spare Parts"].map(
          (cat) => {
            const active = selectedCategory === cat;
            return (
              <ScalePressable
                key={cat}
                style={[
                  styles.categoryPill,
                  active && styles.categoryPillActive,
                ]}
                onPress={() => {
                  triggerLayoutEase();
                  setSelectedCategory(cat);
                }}
              >
                <Text
                  style={[
                    styles.categoryPillText,
                    active && styles.categoryPillTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </ScalePressable>
            );
          }
        )}
      </ScrollView>

      <Text style={styles.resultsText}>
        {filteredProducts.length} product(s) found
      </Text>

      {filteredProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrapper}>
            <Text style={styles.emptyIcon}>?</Text>
          </View>
          <Text style={styles.emptyTitle}>No products found</Text>
          <Text style={styles.emptyDescription}>
            Try another product name or category.
          </Text>
        </View>
      ) : (
        filteredProducts.map((product, index) =>
          renderProductCard(product, index)
        )
      )}
    </>
  );

  // CART TAB
  const renderCart = () => (
    <>
      {renderSectionHeader(
        "My Cart",
        `${totalItems} selected item(s)`,
        "+  Add More",
        () => setActiveTab("products")
      )}

      {selectedProducts.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrapper}>
            <Text style={styles.emptyIcon}>0</Text>
          </View>
          <Text style={styles.emptyTitle}>Your cart is empty</Text>
          <Text style={styles.emptyDescription}>
            Select products from the Products section to see them here.
          </Text>

          <TouchableOpacity
            style={styles.browseButton}
            onPress={() => setActiveTab("products")}
          >
            <Text style={styles.browseButtonText}>Browse Products</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>
          {selectedProducts.map((product) => {
            const quantity = quantities[product.id] || 0;

            const dealerPrice = Number(
              product.dealerPrice ?? product.price ?? 0
            );

            const stock = getStock(product);

            return (
              <View key={product.id} style={styles.cartCard}>
                <View style={styles.cartItem}>
                  <SafeImage
                    uri={product.image}
                    style={styles.cartImage}
                    resizeMode="contain"
                  />

                  <View style={styles.cartInfo}>
                    <Text style={styles.cartProductName}>
                      {product.name}
                    </Text>

                    <Text style={styles.productCategory}>
                      {product.category || "General"}
                    </Text>

                    <Text style={styles.cartPrice}>
                      ₹{dealerPrice.toLocaleString("en-IN")} × {quantity}
                    </Text>

                    <Text
                      style={[
                        styles.stockText,
                        stock - quantity <= 0 && styles.outOfStockText,
                      ]}
                    >
                      {stock <= 0
                        ? "OUT OF STOCK"
                        : `${Math.max(0, stock - quantity)} left in stock`}
                    </Text>
                  </View>
                </View>

                <View style={styles.cartBottom}>
                  <TouchableOpacity
                    onPress={() => removeFromCart(product.id)}
                  >
                    <Text style={styles.removeText}>Remove</Text>
                  </TouchableOpacity>

                  <View style={styles.quantityBox}>
                    <TouchableOpacity
                      style={styles.quantityButton}
                      onPress={() => updateQuantity(product.id, -1)}
                    >
                      <Text style={styles.quantityButtonText}>−</Text>
                    </TouchableOpacity>

                    <Text style={styles.quantityText}>{quantity}</Text>

                    <TouchableOpacity
                      style={[
                        styles.quantityButton,
                        (stock <= 0 || quantity >= stock) &&
                          styles.disabledQuantityButton,
                      ]}
                      onPress={() => updateQuantity(product.id, 1)}
                      disabled={stock <= 0 || quantity >= stock}
                    >
                      <Text style={styles.quantityButtonText}>+</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.cartSubtotal}>
                    ₹{(dealerPrice * quantity).toLocaleString("en-IN")}
                  </Text>
                </View>
              </View>
            );
          })}

          <View style={styles.orderSummary}>
            <Text style={styles.summaryTitle}>Order Summary</Text>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Total items</Text>
              <Text style={styles.summaryValue}>{totalItems}</Text>
            </View>

            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>Selected products</Text>
              <Text style={styles.summaryValue}>
                {selectedProducts.length}
              </Text>
            </View>

            <View style={styles.summaryTotalRow}>
              <Text style={styles.summaryTotalLabel}>Total Amount</Text>
              <Text style={styles.summaryTotal}>
                ₹{totalAmount.toLocaleString("en-IN")}
              </Text>
            </View>

            <ScalePressable
              style={styles.placeOrderButton}
              onPress={() => {
                triggerLayoutEase();
                placeBulkOrder();
              }}
              disabled={placingOrder}
            >
              <Text style={styles.placeOrderText}>
                Proceed to Checkout →
              </Text>
            </ScalePressable>
          </View>

          {/* DEALER CHECKOUT */}
          {checkoutVisible && (
            <View style={styles.checkoutCard}>
              <Text style={styles.checkoutTitle}>Dealer Checkout</Text>

              <Text style={styles.checkoutSubtitle}>
                Enter your details to complete the bulk order.
              </Text>

              <Text style={styles.formLabel}>Shop / Business Name *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter shop name"
                placeholderTextColor={COLORS.muted}
                value={dealerDetails.shopName}
                onChangeText={(value) =>
                  updateDealerDetails("shopName", value)
                }
              />

              <Text style={styles.formLabel}>Contact Person *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter contact person name"
                placeholderTextColor={COLORS.muted}
                value={dealerDetails.contactPerson}
                onChangeText={(value) =>
                  updateDealerDetails("contactPerson", value)
                }
              />

              <Text style={styles.formLabel}>Phone Number *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="10-digit phone number"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                maxLength={10}
                value={dealerDetails.phone}
                onChangeText={(value) =>
                  updateDealerDetails("phone", value)
                }
              />

              <Text style={styles.formLabel}>Email Address *</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter email address"
                placeholderTextColor={COLORS.muted}
                keyboardType="email-address"
                autoCapitalize="none"
                value={dealerDetails.email}
                onChangeText={(value) =>
                  updateDealerDetails("email", value)
                }
              />

              <Text style={styles.formLabel}>Delivery Address *</Text>
              <TextInput
                style={[styles.formInput, styles.multilineInput]}
                placeholder="Enter complete delivery address"
                placeholderTextColor={COLORS.muted}
                multiline
                value={dealerDetails.address}
                onChangeText={(value) => {
                  updateDealerDetails("address", value);
                }}
              />

              {/* MAP LOCATION PICKER */}
              <Text style={styles.formLabel}>
                Select Delivery Location on Map *
              </Text>

              <Text style={styles.mapDescription}>
                Tap on the map to select your exact delivery location.
              </Text>

              <MapPicker
                initialLocation={deliveryLocation}
                onLocationSelect={(location) => {
                  if (
                    !location ||
                    location.latitude == null ||
                    location.longitude == null
                  ) {
                    Alert.alert(
                      "Location Error",
                      "Please select a valid location on the map."
                    );
                    return;
                  }

                  const selectedLocation = {
                    address: location.address || "",
                    latitude: location.latitude,
                    longitude: location.longitude,
                  };

                  setDeliveryLocation(selectedLocation);

                  // FILL ADDRESS FROM MAP
                  if (location.address) {
                    updateDealerDetails("address", location.address);
                  }

                  Alert.alert(
                    "Location Selected",
                    "Your delivery location has been selected successfully."
                  );
                }}
              />

              {deliveryLocation && (
                <View style={styles.locationSelectedBox}>
                  <Text style={styles.locationSelectedText}>
                    ✓ Delivery location selected
                  </Text>

                  {!!deliveryLocation.address && (
                    <Text style={styles.coordinatesText}>
                      {deliveryLocation.address}
                    </Text>
                  )}

                  <Text style={styles.coordinatesText}>
                    Latitude:{" "}
                    {Number(deliveryLocation.latitude).toFixed(6)}
                  </Text>

                  <Text style={styles.coordinatesText}>
                    Longitude:{" "}
                    {Number(deliveryLocation.longitude).toFixed(6)}
                  </Text>
                </View>
              )}

              {!deliveryLocation && (
                <Text style={styles.locationWarning}>
                  Please select a location on the map before placing your
                  order.
                </Text>
              )}

              <Text style={styles.formLabel}>GST Number (Optional)</Text>
              <TextInput
                style={styles.formInput}
                placeholder="Enter GST number"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
                value={dealerDetails.gstNumber}
                onChangeText={(value) =>
                  updateDealerDetails("gstNumber", value)
                }
              />

              <Text style={styles.formLabel}>Order Notes (Optional)</Text>
              <TextInput
                style={[styles.formInput, styles.multilineInput]}
                placeholder="Special delivery instructions?"
                placeholderTextColor={COLORS.muted}
                multiline
                value={dealerDetails.notes}
                onChangeText={(value) =>
                  updateDealerDetails("notes", value)
                }
              />

              <View style={styles.checkoutTotal}>
                <Text style={styles.checkoutTotalLabel}>
                  Final Order Amount
                </Text>
                <Text style={styles.checkoutTotalValue}>
                  ₹{totalAmount.toLocaleString("en-IN")}
                </Text>
              </View>

              {/* PAYMENT METHOD */}
              <Text style={styles.paymentHeading}>Payment Method</Text>

              {renderPaymentOption(
                "cash_on_delivery",
                "Cash on Delivery",
                "Pay when your bulk order arrives."
              )}

              {renderPaymentOption(
                "online_demo",
                "Online Payment",
                "Simulated online payment."
              )}

              {paymentMethod === "online_demo" && (
                <View style={styles.demoNotice}>
                  <Text style={styles.demoNoticeText}>
                    DEMO MODE: No real payment is processed. You can
                    simulate successful or failed payment.
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[
                  styles.placeOrderButton,
                  placingOrder && styles.disabledButton,
                ]}
                onPress={handlePayment}
                disabled={placingOrder}
                activeOpacity={0.85}
              >
                {placingOrder ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.placeOrderText}>
                    {paymentMethod === "online_demo"
                      ? "Continue to Demo Payment →"
                      : "Confirm Order →"}
                  </Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.cancelCheckout}
                onPress={() => setCheckoutVisible(false)}
                disabled={placingOrder}
              >
                <Text style={styles.cancelCheckoutText}>
                  Cancel Checkout
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </>
      )}
    </>
  );

  // ORDER HISTORY
  const renderOrders = () => (
    <>
      {renderSectionHeader(
        "Order History",
        "Track and manage your wholesale orders",
        "↻  Refresh",
        loadDealerData
      )}

      {orders.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIconWrapper}>
            <Text style={styles.emptyIcon}>0</Text>
          </View>
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptyDescription}>
            Your bulk orders will appear here.
          </Text>

          <TouchableOpacity
            style={styles.browseButton}
            onPress={() => setActiveTab("products")}
          >
            <Text style={styles.browseButtonText}>Browse Products</Text>
          </TouchableOpacity>
        </View>
      ) : (
        orders.map((order, orderIdx) => {
          const isPending = order.status?.toLowerCase() === "pending";

          const isCancelling = cancellingOrder === order.id;

          return (
            <FadeInView
              key={order.id}
              delay={Math.min(orderIdx, 5) * 45}
              offsetY={12}
              style={styles.orderCard}
            >
              <View style={styles.orderHeader}>
                <View>
                  <Text style={styles.orderTitle}>Bulk Order</Text>
                  <Text style={styles.orderId}>
                    ID: {order.id.slice(0, 10)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    {
                      backgroundColor: getStatusTheme(order.status).bg,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: getStatusTheme(order.status).color },
                    ]}
                  >
                    {order.status || "Pending"}
                  </Text>
                </View>
              </View>

              <Text style={styles.orderDealerName}>
                Shop: {order.dealerName || "Not available"}
              </Text>

              {/* DELIVERY LOCATION IN DEALER ORDER HISTORY */}
              {order.deliveryLocation?.latitude != null &&
              order.deliveryLocation?.longitude != null ? (
                <View style={styles.orderLocationBox}>
                  <Text style={styles.orderLocationTitle}>
                    Delivery Location
                  </Text>

                  <Text style={styles.orderLocationAddress}>
                    {order.deliveryLocation.address ||
                      order.address ||
                      "Address unavailable"}
                  </Text>

                  <TouchableOpacity
                    style={styles.viewMapButton}
                    activeOpacity={0.85}
                    onPress={() => {
                      const mapUrl =
                        `https://www.google.com/maps?q=` +
                        `${order.deliveryLocation.latitude},` +
                        `${order.deliveryLocation.longitude}`;

                      // Open Maps via the device browser
                      Linking.openURL(mapUrl);
                    }}
                  >
                    <Text style={styles.viewMapButtonText}>
                      View Location on Map
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <Text style={styles.noLocationText}>
                  Delivery location was not saved for this order.
                </Text>
              )}

              {/* PAYMENT DETAILS */}
              <View style={styles.paymentInfo}>
                <Text style={styles.paymentHistoryText}>
                  Payment Method:{" "}
                  {order.paymentMethod === "online_demo"
                    ? "Online Payment (Demo)"
                    : "Cash on Delivery"}
                </Text>

                <Text style={styles.paymentHistoryText}>
                  Payment Status: {order.paymentStatus || "pending"}
                </Text>

                {order.paymentReference ? (
                  <Text style={styles.paymentHistoryText}>
                    Reference: {order.paymentReference}
                  </Text>
                ) : null}
              </View>

              {order.items?.map((item, index) => (
                <View key={`${order.id}-${index}`} style={styles.orderItem}>
                  <Text style={styles.orderItemName}>{item.name}</Text>

                  <Text style={styles.orderItemQuantity}>
                    {item.quantity} × ₹
                    {Number(item.price || 0).toLocaleString("en-IN")}
                  </Text>
                </View>
              ))}

              <View style={styles.orderTotalRow}>
                <Text style={styles.orderTotalLabel}>Order Total</Text>
                <Text style={styles.orderTotal}>
                  ₹{Number(order.total || 0).toLocaleString("en-IN")}
                </Text>
              </View>

              <Text style={styles.orderDate}>
                {order.createdAt?.toDate
                  ? order.createdAt.toDate().toLocaleDateString("en-IN")
                  : "Date unavailable"}
              </Text>

              {isPending && (
                <TouchableOpacity
                  style={[
                    styles.cancelOrderButton,
                    isCancelling && styles.disabledButton,
                  ]}
                  onPress={() => cancelOrder(order)}
                  disabled={isCancelling}
                >
                  {isCancelling ? (
                    <ActivityIndicator color={COLORS.red} />
                  ) : (
                    <Text style={styles.cancelOrderText}>Cancel Order</Text>
                  )}
                </TouchableOpacity>
              )}

              {!isPending &&
                order.status?.toLowerCase() === "cancelled" && (
                  <Text style={styles.cancelledMessage}>
                    This order has been cancelled.
                  </Text>
                )}
            </FadeInView>
          );
        })
      )}
    </>
  );

  // TAB BUTTON
  const renderTab = (key, label, onPress) => (
    <TouchableOpacity
      style={[styles.tab, activeTab === key && styles.activeTab]}
      onPress={onPress}
      activeOpacity={0.85}
    >
      <Text
        style={[styles.tabText, activeTab === key && styles.activeTabText]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  /* --------------------------------- RENDER ---------------------------------- */

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />
      <ScrollView
        ref={scrollViewRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDealerData(true)}
            colors={[COLORS.forest]}
            tintColor={COLORS.forest}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <View style={styles.brandCrest}>
              <Text style={styles.brandCrestText}>C</Text>
            </View>
            <View>
              <Text style={styles.logo}>CALIFNCO.</Text>
              <Text style={styles.subtitle}>WHOLESALE PORTAL</Text>
            </View>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.cartIconButton}
              onPress={() => {
                triggerLayoutEase();
                setActiveTab("cart");
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Open dealer cart"
            >
              <Text style={styles.cartIconText}>🛒</Text>
              {totalItems > 0 && (
                <Animated.View
                  style={[
                    styles.cartBadge,
                    { transform: [{ scale: cartPopScale }] },
                  ]}
                >
                  <Text style={styles.cartBadgeText}>
                    {totalItems > 99 ? "99+" : totalItems}
                  </Text>
                </Animated.View>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.avatarButton}
              onPress={() => setProfileModalOpen(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Dealer profile"
            >
              <Text style={styles.avatarButtonText}>
                {getInitials(user?.name)}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.dotsButton}
              onPress={() => setMoreMenuOpen(true)}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Dealer menu"
            >
              <Text style={styles.dotsButtonText}>⋮</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.content}>
          <Text style={styles.welcomeLabel}>WELCOME BACK</Text>
          <Text style={styles.welcome}>
            Welcome, {user?.name || "Dealer"}!
          </Text>

          <Text style={styles.description}>
            Your wholesale business dashboard.
          </Text>

          <FadeInView delay={50} offsetY={12} style={styles.statsContainer}>
            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{products.length}</Text>
              <Text style={styles.statLabel}>Products</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{orders.length}</Text>
              <Text style={styles.statLabel}>My Orders</Text>
            </View>

            <View style={styles.statCard}>
              <Text style={styles.statNumber}>{totalItems}</Text>
              <Text style={styles.statLabel}>Cart Items</Text>
            </View>
          </FadeInView>

          {/* NAVIGATION */}
          <View style={styles.tabContainer}>
            {renderTab("products", "Products", () => {
              triggerLayoutEase();
              setActiveTab("products");
              setCheckoutVisible(false);
            })}

            {renderTab("cart", `Cart (${totalItems})`, () => {
              triggerLayoutEase();
              setActiveTab("cart");
            })}

            {renderTab("orders", "My Orders", () => {
              triggerLayoutEase();
              setActiveTab("orders");
              setCheckoutVisible(false);
            })}
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.forest} />
              <Text style={styles.loadingText}>
                Loading dealer dashboard...
              </Text>
            </View>
          ) : activeTab === "products" ? (
            renderProducts()
          ) : activeTab === "cart" ? (
            renderCart()
          ) : (
            renderOrders()
          )}

          <TouchableOpacity
            style={styles.logout}
            onPress={onLogout}
            activeOpacity={0.85}
          >
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>

          <Text style={[styles.footer, totalItems > 0 && activeTab === "products" && { marginBottom: 92 }]}>
            CALIFNCO © 2026
          </Text>
        </View>
      </ScrollView>

      {/* FLOATING BULK CART BAR */}
      {totalItems > 0 && activeTab === "products" && (
        <Animated.View
          style={[
            styles.floatingCartWrap,
            { transform: [{ scale: cartPopScale }] },
          ]}
        >
          <TouchableOpacity
            style={styles.floatingCartBar}
            onPress={() => {
              triggerLayoutEase();
              setActiveTab("cart");
            }}
            activeOpacity={0.9}
          >
            <View>
              <Text style={styles.floatingCartCount}>
                {totalItems} {totalItems === 1 ? "ITEM" : "ITEMS"} IN BULK CART
              </Text>
              <Text style={styles.floatingCartTotal}>
                {formatINR(totalAmount)}
              </Text>
            </View>
            <View style={styles.floatingCartCta}>
              <Text style={styles.floatingCartAction}>View Cart →</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* 3-DOTS MENU POPOVER */}
      <Modal
        visible={moreMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setMoreMenuOpen(false)}
        >
          <Animated.View
            style={[
              styles.menuSheet,
              {
                opacity: menuOpacity,
                transform: [{ scale: menuScale }],
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            {[
              {
                icon: "📦",
                label: "Wholesale Catalog",
                sub: "Browse & add bulk quantities",
                action: () => {
                  triggerLayoutEase();
                  setActiveTab("products");
                  setCheckoutVisible(false);
                },
              },
              {
                icon: "🛒",
                label: "Bulk Cart",
                sub: `${totalItems} item(s) · ${formatINR(totalAmount)}`,
                action: () => {
                  triggerLayoutEase();
                  setActiveTab("cart");
                },
              },
              {
                icon: "🧾",
                label: "My Orders",
                sub: "Track wholesale order history",
                action: () => {
                  triggerLayoutEase();
                  setActiveTab("orders");
                  setCheckoutVisible(false);
                },
              },
              {
                icon: "🏪",
                label: "Shop Profile",
                sub: dealerDetails.shopName || "Manage shop & GST details",
                action: () => setProfileModalOpen(true),
              },
              {
                icon: "🚪",
                label: "Sign Out",
                sub: "Cart items remain saved",
                action: onLogout,
              },
            ].map((item, idx, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.menuRow,
                  idx === arr.length - 1 && { borderBottomWidth: 0 },
                ]}
                activeOpacity={0.75}
                onPress={() => {
                  setMoreMenuOpen(false);
                  item.action?.();
                }}
              >
                <View style={styles.menuRowBadge}>
                  <Text style={styles.menuRowIcon}>{item.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuRowTitle}>{item.label}</Text>
                  <Text style={styles.menuRowSub}>{item.sub}</Text>
                </View>
                <Text style={styles.menuRowArrow}>›</Text>
              </TouchableOpacity>
            ))}
          </Animated.View>
        </TouchableOpacity>
      </Modal>

      {/* DEALER SHOP PROFILE MODAL */}
      <Modal
        visible={profileModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setProfileModalOpen(false)}
      >
        <View style={styles.profileBackdrop}>
          <View style={styles.profileSheet}>
            <View style={styles.profileSheetHeader}>
              <View>
                <Text style={styles.profileEyebrow}>DEALER ACCOUNT</Text>
                <Text style={styles.profileTitle}>Shop &amp; GST Details</Text>
              </View>
              <TouchableOpacity
                onPress={() => setProfileModalOpen(false)}
                style={styles.profileCloseBtn}
              >
                <Text style={styles.profileCloseText}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <Text style={styles.formLabel}>Shop / Business Name *</Text>
              <TextInput
                style={styles.formInput}
                value={dealerDetails.shopName}
                onChangeText={(v) => updateDealerDetails("shopName", v)}
                placeholder="Enter shop name"
                placeholderTextColor={COLORS.muted}
              />

              <Text style={styles.formLabel}>Contact Person *</Text>
              <TextInput
                style={styles.formInput}
                value={dealerDetails.contactPerson}
                onChangeText={(v) => updateDealerDetails("contactPerson", v)}
                placeholder="Enter contact name"
                placeholderTextColor={COLORS.muted}
              />

              <Text style={styles.formLabel}>Phone Number</Text>
              <TextInput
                style={styles.formInput}
                value={dealerDetails.phone}
                onChangeText={(v) => updateDealerDetails("phone", v)}
                placeholder="10-digit mobile number"
                placeholderTextColor={COLORS.muted}
                keyboardType="phone-pad"
                maxLength={10}
              />

              <Text style={styles.formLabel}>GST Number</Text>
              <TextInput
                style={styles.formInput}
                value={dealerDetails.gstNumber}
                onChangeText={(v) => updateDealerDetails("gstNumber", v)}
                placeholder="GSTIN"
                placeholderTextColor={COLORS.muted}
                autoCapitalize="characters"
              />

              <Text style={styles.formLabel}>Default Delivery Address</Text>
              <TextInput
                style={[styles.formInput, styles.multilineInput]}
                value={dealerDetails.address}
                onChangeText={(v) => updateDealerDetails("address", v)}
                placeholder="Shop address"
                placeholderTextColor={COLORS.muted}
                multiline
              />

              <TouchableOpacity
                style={[
                  styles.placeOrderButton,
                  savingProfile && styles.disabledButton,
                ]}
                onPress={handleSaveDealerProfile}
                disabled={savingProfile}
              >
                {savingProfile ? (
                  <ActivityIndicator color={COLORS.surface} />
                ) : (
                  <Text style={styles.placeOrderText}>Save Shop Profile</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.logout}
                onPress={() => {
                  setProfileModalOpen(false);
                  onLogout?.();
                }}
              >
                <Text style={styles.logoutText}>Sign Out</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* PRODUCT SPECS & DETAIL MODAL */}
      <ProductDetailModal
        product={
          selectedProduct
            ? {
                ...selectedProduct,
                price: Number(
                  selectedProduct.dealerPrice ?? selectedProduct.price ?? 0
                ),
              }
            : null
        }
        visible={Boolean(selectedProduct)}
        inCartQty={
          selectedProduct ? quantities[selectedProduct.id] || 0 : 0
        }
        onClose={() => setSelectedProduct(null)}
        onAddToCart={(prod) => {
          triggerLayoutEase();
          updateQuantity(prod.id, 1);
        }}
        onIncrease={(id) => {
          triggerLayoutEase();
          updateQuantity(id, 1);
        }}
        onDecrease={(id) => {
          triggerLayoutEase();
          updateQuantity(id, -1);
        }}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */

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
    paddingBottom: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomLeftRadius: 26,
    borderBottomRightRadius: 26,
    ...SHADOW,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  brandCrest: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  brandCrestText: {
    color: COLORS.forest,
    fontSize: 19,
    fontWeight: "900",
  },
  logo: {
    color: COLORS.surface,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: 2,
  },
  subtitle: {
    color: COLORS.mint,
    marginTop: 2,
    letterSpacing: 1.5,
    fontSize: 10,
    fontWeight: "700",
  },
  dealerIcon: {
    height: 32,
    paddingHorizontal: 12,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  dealerIconText: {
    color: COLORS.surface,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.3,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cartIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cartIconText: {
    fontSize: 17,
    includeFontPadding: false,
  },
  cartBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.mint,
    borderWidth: 1.5,
    borderColor: COLORS.forestDeep,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: COLORS.forestDeep,
    fontSize: 9.5,
    fontWeight: "900",
    includeFontPadding: false,
  },
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cream,
    borderWidth: 1.5,
    borderColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarButtonText: {
    color: COLORS.forestDeep,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  dotsButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotsButtonText: {
    color: COLORS.surface,
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 22,
    includeFontPadding: false,
  },

  /* Content / welcome */
  content: {
    padding: 20,
  },
  welcomeLabel: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  welcome: {
    color: COLORS.forest,
    fontSize: 24,
    fontWeight: "800",
    marginTop: SPACING.xs,
    letterSpacing: -0.3,
  },
  description: {
    color: COLORS.muted,
    marginTop: 4,
    fontSize: 13.5,
  },

  /* Stats */
  statsContainer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    paddingVertical: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    borderTopWidth: 3,
    borderTopColor: COLORS.forest,
    ...SHADOW,
  },
  statNumber: {
    color: COLORS.forest,
    fontSize: 22,
    fontWeight: "900",
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 4,
    fontWeight: "700",
  },

  /* Tabs */
  tabContainer: {
    flexDirection: "row",
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.md,
    padding: 5,
    marginTop: 22,
    marginBottom: 20,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    paddingHorizontal: 3,
    borderRadius: 10,
    alignItems: "center",
  },
  activeTab: {
    backgroundColor: COLORS.forest,
  },
  tabText: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 12.5,
  },
  activeTabText: {
    color: COLORS.surface,
  },

  /* Section headers */
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  sectionHeaderText: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.forest,
    fontSize: 18.5,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  refreshButton: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  refreshText: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 12,
  },

  /* Search */
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    marginBottom: 12,
    height: 48,
    ...SHADOW,
  },
  searchIcon: {
    fontSize: 20,
    color: COLORS.sage,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: COLORS.ink,
    fontSize: 14,
    paddingVertical: 8,
  },
  clearSearch: {
    color: COLORS.muted,
    fontSize: 15,
    padding: 5,
  },
  resultsText: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 12,
    fontWeight: "700",
  },
  categoryFilterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  categoryPill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.pill,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  categoryPillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  categoryPillText: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: "600",
  },
  categoryPillTextActive: {
    color: COLORS.surface,
    fontWeight: "700",
  },
  retailStrike: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "500",
    textDecorationLine: "line-through",
  },

  /* Product card */
  productCard: {
    backgroundColor: COLORS.surface,
    padding: 14,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  productTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  productImage: {
    width: 82,
    height: 86,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginRight: 12,
  },
  imagePlaceholder: {
    width: 82,
    height: 86,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  placeholderText: {
    fontSize: 10,
    color: COLORS.muted,
    fontWeight: "700",
  },
  productInfo: {
    flex: 1,
    paddingRight: 6,
  },
  productName: {
    color: COLORS.forest,
    fontSize: 15,
    fontWeight: "800",
  },
  productCategory: {
    color: COLORS.sage,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginTop: 3,
  },
  dealerPrice: {
    color: COLORS.ink,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 7,
  },
  perItem: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "500",
  },
  stockText: {
    color: COLORS.green,
    fontSize: 11.5,
    marginTop: 4,
    fontWeight: "700",
  },
  outOfStockText: {
    color: COLORS.red,
    fontWeight: "800",
  },
  detailsLink: {
    marginTop: 6,
    alignSelf: "flex-start",
  },
  detailsLinkText: {
    color: COLORS.sage,
    fontSize: 11.5,
    fontWeight: "800",
  },

  /* Quantity */
  quantityBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.sageSoft,
    borderRadius: 11,
    padding: 4,
  },
  quantityButton: {
    backgroundColor: COLORS.forest,
    width: 29,
    height: 30,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledQuantityButton: {
    opacity: 0.35,
  },
  quantityButtonText: {
    color: COLORS.surface,
    fontSize: 19,
    fontWeight: "800",
  },
  quantityText: {
    color: COLORS.forest,
    fontSize: 14.5,
    fontWeight: "800",
    minWidth: 26,
    textAlign: "center",
  },

  /* Cart */
  cartCard: {
    backgroundColor: COLORS.surface,
    padding: 15,
    borderRadius: RADIUS.lg,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  cartItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  cartImage: {
    width: 78,
    height: 78,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginRight: 12,
  },
  cartImagePlaceholder: {
    width: 78,
    height: 78,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.surfaceAlt,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cartInfo: {
    flex: 1,
  },
  cartProductName: {
    color: COLORS.forest,
    fontSize: 15,
    fontWeight: "800",
  },
  cartPrice: {
    color: COLORS.sage,
    fontWeight: "700",
    marginTop: 6,
    fontSize: 12.5,
  },
  cartBottom: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    marginTop: 12,
    paddingTop: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 9,
  },
  removeText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: "800",
  },
  cartSubtotal: {
    color: COLORS.forest,
    fontSize: 14.5,
    fontWeight: "900",
  },

  /* Order summary */
  orderSummary: {
    backgroundColor: COLORS.surface,
    padding: 20,
    borderRadius: RADIUS.lg,
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  summaryTitle: {
    color: COLORS.forest,
    fontSize: 17,
    fontWeight: "800",
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 9,
  },
  summaryLabel: {
    color: COLORS.muted,
    fontSize: 13,
  },
  summaryValue: {
    color: COLORS.ink,
    fontWeight: "700",
  },
  summaryTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 13,
    marginTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryTotalLabel: {
    color: COLORS.forest,
    fontWeight: "800",
    fontSize: 15,
  },
  summaryTotal: {
    color: COLORS.forest,
    fontSize: 19,
    fontWeight: "900",
  },
  placeOrderButton: {
    backgroundColor: COLORS.forest,
    padding: 15,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 18,
  },
  placeOrderText: {
    color: COLORS.surface,
    fontWeight: "800",
    fontSize: 14.5,
  },
  disabledButton: {
    opacity: 0.6,
  },

  /* Checkout */
  checkoutCard: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: RADIUS.lg,
    marginTop: 16,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  checkoutTitle: {
    color: COLORS.forest,
    fontSize: 19,
    fontWeight: "800",
  },
  checkoutSubtitle: {
    color: COLORS.muted,
    fontSize: 12.5,
    marginTop: 5,
    marginBottom: 16,
  },
  formLabel: {
    color: COLORS.ink,
    fontSize: 12.5,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 12,
  },
  formInput: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    padding: 13,
    color: COLORS.ink,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 84,
    textAlignVertical: "top",
  },
  mapDescription: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 8,
    lineHeight: 17,
  },
  locationSelectedBox: {
    backgroundColor: COLORS.greenBg,
    borderRadius: RADIUS.md,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#C1DEC9",
  },
  locationSelectedText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  coordinatesText: {
    color: COLORS.forest,
    fontSize: 11.5,
    marginTop: 2,
  },
  locationWarning: {
    color: COLORS.amber,
    fontSize: 12,
    marginTop: 8,
    fontWeight: "700",
  },
  checkoutTotal: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    marginTop: 20,
    paddingTop: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  checkoutTotalLabel: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  checkoutTotalValue: {
    color: COLORS.forest,
    fontSize: 20,
    fontWeight: "900",
  },

  /* Payment */
  paymentHeading: {
    color: COLORS.forest,
    fontSize: 16.5,
    fontWeight: "800",
    marginTop: 20,
    marginBottom: 4,
  },
  paymentOption: {
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    padding: 14,
    marginTop: 10,
    backgroundColor: COLORS.surfaceAlt,
  },
  selectedPayment: {
    borderColor: COLORS.forest,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1.5,
  },
  paymentRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioOuterSelected: {
    borderColor: COLORS.forest,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.forest,
  },
  paymentTextWrapper: {
    flex: 1,
  },
  paymentOptionText: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  paymentDescription: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 3,
  },
  demoNotice: {
    backgroundColor: COLORS.amberBg,
    padding: 12,
    borderRadius: RADIUS.sm,
    marginTop: 12,
  },
  demoNoticeText: {
    color: COLORS.amber,
    fontSize: 12,
    lineHeight: 18,
    fontWeight: "600",
  },
  paymentInfo: {
    backgroundColor: COLORS.creamSoft,
    borderWidth: 1,
    borderColor: "#E8E4D8",
    padding: 10,
    borderRadius: RADIUS.sm,
    marginBottom: 12,
  },
  paymentHistoryText: {
    color: COLORS.ink,
    fontSize: 12,
    fontWeight: "700",
    marginVertical: 2,
  },
  cancelCheckout: {
    alignItems: "center",
    padding: 13,
    marginTop: 8,
  },
  cancelCheckoutText: {
    color: COLORS.red,
    fontWeight: "800",
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: COLORS.surface,
    padding: 30,
    borderRadius: RADIUS.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  emptyIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.forest,
  },
  emptyTitle: {
    color: COLORS.forest,
    fontSize: 17,
    fontWeight: "800",
    marginTop: 12,
  },
  emptyDescription: {
    color: COLORS.muted,
    marginTop: 7,
    textAlign: "center",
    lineHeight: 20,
  },
  browseButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    marginTop: 18,
  },
  browseButtonText: {
    color: COLORS.surface,
    fontWeight: "800",
  },

  /* Orders */
  orderCard: {
    backgroundColor: COLORS.surface,
    padding: 17,
    borderRadius: RADIUS.lg,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  orderTitle: {
    color: COLORS.forest,
    fontSize: 16,
    fontWeight: "800",
  },
  orderId: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 3,
  },
  orderDealerName: {
    color: COLORS.sage,
    fontSize: 12.5,
    fontWeight: "700",
    marginBottom: 10,
  },
  statusBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  statusText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  orderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
  },
  orderItemName: {
    color: COLORS.ink,
    fontSize: 13,
    fontWeight: "600",
    flex: 1,
  },
  orderItemQuantity: {
    color: COLORS.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  orderTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    paddingTop: 13,
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  orderTotalLabel: {
    color: COLORS.muted,
    fontWeight: "700",
  },
  orderTotal: {
    color: COLORS.forest,
    fontWeight: "900",
    fontSize: 18,
  },
  orderDate: {
    color: COLORS.muted,
    fontSize: 11.5,
    marginTop: 10,
  },
  orderLocationBox: {
    backgroundColor: COLORS.sageSoft,
    padding: 12,
    borderRadius: RADIUS.md,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  orderLocationTitle: {
    color: COLORS.forest,
    fontSize: 13,
    fontWeight: "800",
  },
  orderLocationAddress: {
    color: COLORS.ink,
    fontSize: 12,
    marginTop: 5,
    lineHeight: 18,
  },
  viewMapButton: {
    backgroundColor: COLORS.forest,
    padding: 10,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    marginTop: 10,
  },
  viewMapButtonText: {
    color: COLORS.surface,
    fontSize: 12,
    fontWeight: "800",
  },
  noLocationText: {
    color: COLORS.muted,
    fontSize: 11,
    marginBottom: 12,
  },
  cancelOrderButton: {
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    backgroundColor: COLORS.redBg,
    padding: 12,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    marginTop: 14,
  },
  cancelOrderText: {
    color: COLORS.red,
    fontWeight: "800",
    fontSize: 13,
  },
  cancelledMessage: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: "700",
    marginTop: 12,
  },

  /* Loading / footer */
  loadingContainer: {
    padding: 45,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
    fontWeight: "600",
  },
  logout: {
    backgroundColor: COLORS.redBg,
    borderWidth: 1,
    borderColor: COLORS.redBorder,
    padding: 14,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 26,
  },
  logoutText: {
    color: COLORS.red,
    fontWeight: "800",
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginTop: 20,
    marginBottom: 20,
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 1.4,
  },

  /* Floating Cart Bar */
  floatingCartWrap: {
    position: "absolute",
    bottom: 14,
    left: 16,
    right: 16,
  },
  floatingCartBar: {
    backgroundColor: COLORS.forestDeep,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 18,
    paddingVertical: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    ...SHADOW_LG,
  },
  floatingCartCount: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  floatingCartTotal: {
    color: COLORS.surface,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 1,
  },
  floatingCartCta: {
    backgroundColor: COLORS.cream,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  floatingCartAction: {
    color: COLORS.forest,
    fontSize: 13,
    fontWeight: "800",
  },

  /* 3-Dots Dropdown Menu */
  menuOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 43, 36, 0.35)",
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: HEADER_TOP + 52,
    paddingRight: 16,
    paddingLeft: 48,
  },
  menuSheet: {
    width: 268,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW_LG,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuRowBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuRowIcon: {
    fontSize: 16,
  },
  menuRowTitle: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  menuRowSub: {
    color: COLORS.muted,
    fontSize: 11.5,
    marginTop: 1,
  },
  menuRowArrow: {
    color: COLORS.sage,
    fontSize: 20,
    fontWeight: "700",
  },
  profileBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 43, 36, 0.58)",
    justifyContent: "flex-end",
  },
  profileSheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 20,
    maxHeight: "86%",
  },
  profileSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  profileEyebrow: {
    color: COLORS.sage,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  profileTitle: {
    color: COLORS.forest,
    fontSize: 18,
    fontWeight: "800",
    marginTop: 2,
  },
  profileCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center",
  },
  profileCloseText: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
});