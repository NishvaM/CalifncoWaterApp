import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
  Image,
  TextInput,
  Linking,
  Platform,
} from "react-native";
import RazorpayCheckout from "react-native-razorpay";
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
import MapPicker from "../components/MapPicker";

const API_BASE_URL = "https://califncowaterapp-2.onrender.com";

const RAZORPAY_KEY_ID = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;

/* -------------------------------------------------------------------------- */
/*                                   THEME                                    */
/* -------------------------------------------------------------------------- */

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  background: "#F6F5F0",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  light: "#E5EBDD",
  border: "#E3E7DF",
  inputBg: "#F7F8F4",
  tint: "#F0F6F0",
  red: "#A04444",
  redTint: "#FFF6F4",
  amber: "#A35B18",
  amberTint: "#FFF5DF",
};

const SPACING = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

const RADIUS = { sm: 8, md: 12, lg: 16, pill: 20 };

const SHADOW = Platform.select({
  ios: {
    shadowColor: "#0F2D25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  android: { elevation: 3 },
  default: {},
});

const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

/* -------------------------------------------------------------------------- */
/*                                 COMPONENT                                  */
/* -------------------------------------------------------------------------- */

export default function DealerDashboard({ user, onLogout }) {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [activeTab, setActiveTab] = useState("products");
  const [loading, setLoading] = useState(true);
  const [placingOrder, setPlacingOrder] = useState(false);
  const [cancellingOrder, setCancellingOrder] = useState("");
  const [checkoutVisible, setCheckoutVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");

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

  // LOAD PRODUCTS AND ORDERS
  const loadDealerData = async () => {
    try {
      setLoading(true);

      const productSnapshot = await getDocs(collection(db, "products"));

      const productList = productSnapshot.docs
        .map((document) => ({
          id: document.id,
          ...document.data(),
        }))
        .filter((product) => product.available !== false);

      setProducts(productList);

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

  // SEARCH
  const filteredProducts = products.filter((product) => {
    const search = searchQuery.toLowerCase().trim();

    return (
      (product.name || "").toLowerCase().includes(search) ||
      (product.category || "").toLowerCase().includes(search) ||
      (product.description || "").toLowerCase().includes(search)
    );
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
    } catch (error) {
      console.log("Stock validation error:", error);

      Alert.alert("Error", "Unable to verify product stock.");
    } finally {
      setLoading(false);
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

      setQuantities({});
      setCheckoutVisible(false);
      setPaymentMethod("cash_on_delivery");

      // CLEAR LOCATION AFTER ORDER IS PLACED
      setDeliveryLocation(null);

      setDealerDetails((previous) => ({
        ...previous,
        gstNumber: "",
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

  // STATUS COLOR
  const getStatusColor = (status) => {
    switch ((status || "").toLowerCase()) {
      case "delivered":
      case "completed":
        return "#287A49";

      case "confirmed":
        return "#47745B";

      case "cancelled":
      case "rejected":
        return COLORS.red;

      default:
        return "#B17A28";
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
  const renderProductCard = (product) => {
    const quantity = quantities[product.id] || 0;
    const stock = getStock(product);
    const outOfStock = stock <= 0;

    const dealerPrice = Number(product.dealerPrice ?? product.price ?? 0);

    return (
      <View key={product.id} style={styles.productCard}>
        <View style={styles.productTop}>
          {product.image ? (
            <Image
              source={{ uri: product.image }}
              style={styles.productImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <Text style={styles.placeholderText}>No Image</Text>
            </View>
          )}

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
            </Text>

            <Text
              style={[
                styles.stockText,
                outOfStock && styles.outOfStockText,
              ]}
            >
              {outOfStock ? "OUT OF STOCK" : `Available Stock: ${stock}`}
            </Text>
          </View>

          <View style={styles.quantityBox}>
            <TouchableOpacity
              style={[
                styles.quantityButton,
                (quantity === 0 || outOfStock) &&
                  styles.disabledQuantityButton,
              ]}
              onPress={() => updateQuantity(product.id, -1)}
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
              onPress={() => updateQuantity(product.id, 1)}
              disabled={outOfStock || quantity >= stock}
            >
              <Text style={styles.quantityButtonText}>+</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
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
        filteredProducts.map(renderProductCard)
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
                  {product.image ? (
                    <Image
                      source={{ uri: product.image }}
                      style={styles.cartImage}
                      resizeMode="contain"
                    />
                  ) : (
                    <View style={styles.cartImagePlaceholder}>
                      <Text style={styles.placeholderText}>No Image</Text>
                    </View>
                  )}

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
                        stock <= 0 && styles.outOfStockText,
                      ]}
                    >
                      {stock <= 0 ? "OUT OF STOCK" : `Stock: ${stock}`}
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

            <TouchableOpacity
              style={styles.placeOrderButton}
              onPress={placeBulkOrder}
              disabled={placingOrder}
              activeOpacity={0.85}
            >
              <Text style={styles.placeOrderText}>
                Proceed to Checkout →
              </Text>
            </TouchableOpacity>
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

                  // CLEAR THE MAP PIN IF ADDRESS IS EDITED
                  setDeliveryLocation(null);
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
                  <ActivityIndicator color={COLORS.white} />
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
        orders.map((order) => {
          const isPending = order.status?.toLowerCase() === "pending";

          const isCancelling = cancellingOrder === order.id;

          return (
            <View key={order.id} style={styles.orderCard}>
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
                      backgroundColor: getStatusColor(order.status),
                    },
                  ]}
                >
                  <Text style={styles.statusText}>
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
            </View>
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>CALIFNCO.</Text>
            <Text style={styles.subtitle}>DEALER PORTAL</Text>
          </View>

          <View style={styles.dealerIcon}>
            <Text style={styles.dealerIconText}>DEALER</Text>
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

          <View style={styles.statsContainer}>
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
          </View>

          {/* NAVIGATION */}
          <View style={styles.tabContainer}>
            {renderTab("products", "Products", () => {
              setActiveTab("products");
              setCheckoutVisible(false);
            })}

            {renderTab("cart", `Cart (${totalItems})`, () =>
              setActiveTab("cart")
            )}

            {renderTab("orders", "My Orders", () => {
              setActiveTab("orders");
              setCheckoutVisible(false);
            })}
          </View>

          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color={COLORS.primary} />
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

          <Text style={styles.footer}>CALIFNCO © 2026</Text>
        </View>
      </ScrollView>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingTop: 55,
    paddingBottom: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...SHADOW,
  },
  logo: {
    color: COLORS.white,
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 2.5,
  },
  subtitle: {
    color: "#C8D8CA",
    marginTop: 6,
    letterSpacing: 2.5,
    fontSize: 11,
    fontWeight: "600",
  },
  dealerIcon: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.white,
    alignItems: "center",
    justifyContent: "center",
  },
  dealerIconText: {
    color: COLORS.primary,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 1.5,
  },

  /* Content / welcome */
  content: {
    padding: 22,
  },
  welcomeLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  welcome: {
    color: COLORS.primary,
    fontSize: 24,
    fontWeight: "800",
    marginTop: SPACING.xs,
  },
  description: {
    color: COLORS.muted,
    marginTop: 6,
    fontSize: 13,
  },

  /* Stats */
  statsContainer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 22,
  },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.white,
    paddingVertical: 17,
    borderRadius: RADIUS.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  statNumber: {
    color: COLORS.primary,
    fontSize: 22,
    fontWeight: "900",
  },
  statLabel: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
    fontWeight: "600",
  },

  /* Tabs */
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#DCE5D9",
    borderRadius: RADIUS.md,
    padding: 5,
    marginTop: 25,
    marginBottom: 22,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 3,
    borderRadius: 9,
    alignItems: "center",
  },
  activeTab: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: 12,
  },
  activeTabText: {
    color: COLORS.white,
  },

  /* Section headers */
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
  },
  sectionHeaderText: {
    flex: 1,
    paddingRight: SPACING.md,
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 19,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
  },
  refreshButton: {
    backgroundColor: COLORS.light,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: RADIUS.sm,
  },
  refreshText: {
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: 12,
  },

  /* Search */
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.white,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 14,
    marginBottom: 12,
    height: 50,
  },
  searchIcon: {
    fontSize: 22,
    color: COLORS.secondary,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: COLORS.text,
    fontSize: 14,
    paddingVertical: 8,
  },
  clearSearch: {
    color: COLORS.muted,
    fontSize: 16,
    padding: 5,
  },
  resultsText: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 12,
    fontWeight: "600",
  },

  /* Product card */
  productCard: {
    backgroundColor: COLORS.white,
    padding: 14,
    borderRadius: RADIUS.lg,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  productTop: {
    flexDirection: "row",
    alignItems: "center",
  },
  productImage: {
    width: 85,
    height: 90,
    borderRadius: 10,
    backgroundColor: "#F5F5F0",
    marginRight: 12,
  },
  imagePlaceholder: {
    width: 85,
    height: 90,
    borderRadius: 10,
    backgroundColor: "#F5F5F0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  placeholderText: {
    fontSize: 10,
    color: COLORS.muted,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  productInfo: {
    flex: 1,
    paddingRight: 5,
  },
  productName: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "800",
  },
  productCategory: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 5,
  },
  dealerPrice: {
    color: COLORS.secondary,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 8,
  },
  perItem: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "400",
  },
  stockText: {
    color: COLORS.secondary,
    fontSize: 11,
    marginTop: 5,
    fontWeight: "600",
  },
  outOfStockText: {
    color: COLORS.red,
    fontWeight: "800",
  },

  /* Quantity */
  quantityBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.light,
    borderRadius: 10,
    padding: 4,
  },
  quantityButton: {
    backgroundColor: COLORS.primary,
    width: 29,
    height: 31,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    justifyContent: "center",
  },
  disabledQuantityButton: {
    opacity: 0.35,
  },
  quantityButtonText: {
    color: COLORS.white,
    fontSize: 20,
    fontWeight: "800",
  },
  quantityText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "800",
    minWidth: 27,
    textAlign: "center",
  },

  /* Cart */
  cartCard: {
    backgroundColor: COLORS.white,
    padding: 15,
    borderRadius: RADIUS.lg,
    marginBottom: 13,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  cartItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  cartImage: {
    width: 85,
    height: 85,
    borderRadius: 10,
    backgroundColor: "#F5F5F0",
    marginRight: 12,
  },
  cartImagePlaceholder: {
    width: 85,
    height: 85,
    borderRadius: 10,
    backgroundColor: "#F5F5F0",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  cartInfo: {
    flex: 1,
  },
  cartProductName: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "800",
  },
  cartPrice: {
    color: COLORS.secondary,
    fontWeight: "700",
    marginTop: 7,
    fontSize: 12,
  },
  cartBottom: {
    borderTopWidth: 1,
    borderTopColor: "#E8EDE6",
    marginTop: 13,
    paddingTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 9,
  },
  removeText: {
    color: COLORS.red,
    fontSize: 12,
    fontWeight: "700",
  },
  cartSubtotal: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "900",
  },

  /* Order summary */
  orderSummary: {
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: RADIUS.lg,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  summaryTitle: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "900",
    marginBottom: 15,
  },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  summaryLabel: {
    color: COLORS.muted,
    fontSize: 13,
  },
  summaryValue: {
    color: COLORS.text,
    fontWeight: "700",
  },
  summaryTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.light,
    paddingTop: 14,
    marginTop: 5,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  summaryTotalLabel: {
    color: COLORS.primary,
    fontWeight: "800",
    fontSize: 15,
  },
  summaryTotal: {
    color: COLORS.secondary,
    fontSize: 19,
    fontWeight: "900",
  },
  placeOrderButton: {
    backgroundColor: COLORS.primary,
    padding: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 20,
  },
  placeOrderText: {
    color: COLORS.white,
    fontWeight: "800",
    fontSize: 14,
  },
  disabledButton: {
    opacity: 0.6,
  },

  /* Checkout */
  checkoutCard: {
    backgroundColor: COLORS.white,
    padding: 20,
    borderRadius: RADIUS.lg,
    marginTop: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  checkoutTitle: {
    color: COLORS.primary,
    fontSize: 20,
    fontWeight: "900",
  },
  checkoutSubtitle: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 6,
    marginBottom: 20,
  },
  formLabel: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 7,
    marginTop: 12,
  },
  formInput: {
    backgroundColor: COLORS.inputBg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    padding: 13,
    color: COLORS.text,
    fontSize: 14,
  },
  multilineInput: {
    minHeight: 85,
    textAlignVertical: "top",
  },
  mapDescription: {
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 10,
    lineHeight: 18,
  },
  locationSelectedBox: {
    backgroundColor: COLORS.tint,
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
    borderWidth: 1,
    borderColor: COLORS.light,
  },
  locationSelectedText: {
    color: COLORS.secondary,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 5,
  },
  coordinatesText: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 3,
  },
  locationWarning: {
    color: COLORS.amber,
    fontSize: 12,
    marginTop: 8,
  },
  checkoutTotal: {
    borderTopWidth: 1,
    borderTopColor: COLORS.light,
    marginTop: 22,
    paddingTop: 17,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  checkoutTotalLabel: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "800",
  },
  checkoutTotalValue: {
    color: COLORS.secondary,
    fontSize: 20,
    fontWeight: "900",
  },

  /* Payment */
  paymentHeading: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 22,
    marginBottom: 4,
  },
  paymentOption: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 14,
    marginTop: 10,
    backgroundColor: COLORS.white,
  },
  selectedPayment: {
    borderColor: COLORS.secondary,
    backgroundColor: COLORS.tint,
    borderWidth: 2,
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
    borderColor: COLORS.muted,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioOuterSelected: {
    borderColor: COLORS.primary,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.primary,
  },
  paymentTextWrapper: {
    flex: 1,
  },
  paymentOptionText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "700",
  },
  paymentDescription: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 4,
  },
  demoNotice: {
    backgroundColor: COLORS.amberTint,
    padding: 12,
    borderRadius: RADIUS.sm,
    marginTop: 12,
  },
  demoNoticeText: {
    color: "#805B17",
    fontSize: 12,
    lineHeight: 18,
  },
  paymentInfo: {
    backgroundColor: COLORS.tint,
    padding: 10,
    borderRadius: RADIUS.sm,
    marginBottom: 12,
  },
  paymentHistoryText: {
    color: COLORS.secondary,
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
    fontWeight: "700",
  },

  /* Empty state */
  emptyCard: {
    backgroundColor: COLORS.white,
    padding: 30,
    borderRadius: RADIUS.lg,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.light,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.secondary,
  },
  emptyTitle: {
    color: COLORS.primary,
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
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 10,
    marginTop: 18,
  },
  browseButtonText: {
    color: COLORS.white,
    fontWeight: "700",
  },

  /* Orders */
  orderCard: {
    backgroundColor: COLORS.white,
    padding: 17,
    borderRadius: RADIUS.lg,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  orderTitle: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: "800",
  },
  orderId: {
    color: COLORS.muted,
    fontSize: 10,
    marginTop: 5,
  },
  orderDealerName: {
    color: COLORS.secondary,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 10,
  },
  statusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  statusText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "800",
    textTransform: "capitalize",
    letterSpacing: 0.3,
  },
  orderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: "#F0F1EC",
  },
  orderItemName: {
    color: COLORS.text,
    fontSize: 12,
    flex: 1,
  },
  orderItemQuantity: {
    color: COLORS.muted,
    fontSize: 11,
  },
  orderTotalRow: {
    borderTopWidth: 1,
    borderTopColor: COLORS.light,
    paddingTop: 13,
    marginTop: 8,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  orderTotalLabel: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  orderTotal: {
    color: COLORS.secondary,
    fontWeight: "900",
    fontSize: 17,
  },
  orderDate: {
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 12,
  },
  orderLocationBox: {
    backgroundColor: COLORS.tint,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.light,
  },
  orderLocationTitle: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "800",
  },
  orderLocationAddress: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 18,
  },
  viewMapButton: {
    backgroundColor: COLORS.primary,
    padding: 10,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    marginTop: 10,
  },
  viewMapButtonText: {
    color: COLORS.white,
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
    borderColor: COLORS.red,
    backgroundColor: COLORS.redTint,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 16,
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
    marginTop: 14,
  },

  /* Loading / footer */
  loadingContainer: {
    padding: 45,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
  },
  logout: {
    backgroundColor: COLORS.primary,
    padding: 15,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginTop: 30,
  },
  logoutText: {
    color: COLORS.white,
    fontWeight: "700",
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginTop: 20,
    marginBottom: 20,
    fontSize: 11,
    letterSpacing: 0.5,
  },
});