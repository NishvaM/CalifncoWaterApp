import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
} from "react-native";

import RazorpayCheckout from "react-native-razorpay";

import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
  getDocs,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";
import { adjustProductStock } from "../firebase/inventory";
import { FadeInView, ScalePressable } from "../components/AnimatedViews";
import MapPicker from "../components/MapPicker";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  formatINR,
} from "../theme/theme";

const API_BASE_URL = "https://califncowaterapp-2.onrender.com";

const RAZORPAY_KEY_ID = process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;

// EMAILJS CONFIGURATION
const EMAILJS_SERVICE_ID = "service_6ci2loi";
const EMAILJS_TEMPLATE_ID = "template_rwctzus";
const EMAILJS_PUBLIC_KEY = "E3i5vbN2MUvY8nF8V";

export default function CheckoutScreen({
  cart,
  user,
  onBack,
  onOrderPlaced,
}) {
  const [name, setName] = useState(user?.name || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [address, setAddress] = useState(user?.address || "");
  const [notes, setNotes] = useState("");

  const [deliveryLocation, setDeliveryLocation] = useState(
    user?.deliveryLocation || null
  );

  const [paymentMethod, setPaymentMethod] = useState("cash_on_delivery");
  const [loading, setLoading] = useState(false);

  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  // Verify live Firestore stock & prices before payment or order creation
  const verifyLatestStockAndPrices = async () => {
    const latestSnapshot = await getDocs(collection(db, "products"));
    const latestMap = new Map();
    latestSnapshot.docs.forEach((document) => {
      latestMap.set(document.id, { id: document.id, ...document.data() });
    });

    const unavailable = [];
    const verifiedItems = [];

    for (const item of cart) {
      const latest = latestMap.get(item.id);
      const stock = Math.max(0, Number(latest?.stock ?? 0));

      if (!latest || latest.available === false || stock < item.quantity) {
        unavailable.push(item.name);
      } else {
        const unitPrice = Number(latest.price ?? item.price ?? 0);
        verifiedItems.push({
          ...item,
          price: unitPrice,
        });
      }
    }

    if (unavailable.length > 0) {
      Alert.alert(
        "Stock Unavailable",
        `Insufficient stock for: ${unavailable.join(", ")}. Please update your cart.`
      );
      return null;
    }

    const verifiedTotal = verifiedItems.reduce(
      (sum, item) => sum + Number(item.price) * item.quantity,
      0
    );

    return { verifiedItems, verifiedTotal };
  };

  // SEND ORDER CONFIRMATION EMAIL
  const sendOrderEmail = async (orderId, orderStatus, amount) => {
    if (!user?.email) {
      throw new Error("Customer email is unavailable.");
    }

    const response = await fetch(
      "https://api.emailjs.com/api/v1.0/email/send",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          service_id: EMAILJS_SERVICE_ID,
          template_id: EMAILJS_TEMPLATE_ID,
          user_id: EMAILJS_PUBLIC_KEY,
          template_params: {
            to_email: user.email,
            customer_name: name.trim(),
            order_id: orderId,
            order_status: orderStatus,
            total_amount: amount.toLocaleString("en-IN"),
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(errorText || "Email sending failed.");
    }

    return true;
  };

  // SEND ORDER PUSH NOTIFICATION
  const sendOrderPushNotification = async (orderId, amount) => {
    try {
      if (!user?.uid) {
        throw new Error("Customer is not logged in.");
      }

      const userRef = doc(db, "users", user.uid);
      const userSnapshot = await getDoc(userRef);

      if (!userSnapshot.exists()) {
        throw new Error("Customer profile not found.");
      }

      const userData = userSnapshot.data();
      const pushToken = userData.expoPushToken;

      if (!pushToken) {
        throw new Error("Customer push token not found.");
      }

      const response = await fetch(`${API_BASE_URL}/send-notification`, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expoPushToken: pushToken,
          title: "Califnco Water 💧",
          body: `Your order #${orderId.slice(
            0,
            8
          )} has been placed successfully. Total: ₹${amount.toLocaleString(
            "en-IN"
          )}`,
          data: {
            orderId,
            screen: "OrderHistory",
          },
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Push notification sending failed."
        );
      }

      return true;
    } catch (error) {
      console.log("Push Notification Error:", error.message);
      return false;
    }
  };

  // SAVE ORDER IN FIRESTORE
  const saveOrder = async (
    paymentStatus,
    method,
    paymentDetails = {},
    verifiedCart = null
  ) => {
    try {
      setLoading(true);

      const itemsToSave = verifiedCart?.verifiedItems || cart;
      const finalTotal = verifiedCart?.verifiedTotal ?? total;

      const orderItems = itemsToSave.map((item) => ({
        productId: item.id,
        name: item.name,
        category: item.category || "",
        price: Number(item.price),
        quantity: item.quantity,
        subtotal: Number(item.price) * item.quantity,
      }));

      const orderData = {
        userId: user.uid,
        customerName: name.trim(),
        customerEmail: user.email || "",
        phone: phone.trim(),
        address: address.trim(),
        deliveryLocation: {
          address: deliveryLocation.address || address.trim(),
          latitude: deliveryLocation.latitude,
          longitude: deliveryLocation.longitude,
        },
        notes: notes.trim(),
        items: orderItems,
        total: finalTotal,
        status: "pending",
        paymentMethod: method,
        paymentStatus,
        paymentMode:
          method === "online_razorpay" ? "online" : "cash_on_delivery",
        paymentReference: paymentDetails.razorpay_payment_id || "",
        razorpayOrderId: paymentDetails.razorpay_order_id || "",
        razorpayPaymentId: paymentDetails.razorpay_payment_id || "",
        createdAt: serverTimestamp(),
      };

      const orderRef = await addDoc(collection(db, "orders"), orderData);

      await adjustProductStock(orderItems, -1);

      let emailSent = false;
      try {
        await sendOrderEmail(orderRef.id, "pending", finalTotal);
        emailSent = true;
      } catch (emailError) {
        console.log("Email Error:", emailError);
      }

      const notificationSent = await sendOrderPushNotification(
        orderRef.id,
        finalTotal
      );

      const paymentText =
        paymentStatus === "paid"
          ? "Successful (Razorpay)"
          : "Cash on Delivery";

      Alert.alert(
        "Order Placed Successfully!",
        `Your order ID is:\n${orderRef.id}\n\nPayment: ${paymentText}\n\n${
          emailSent
            ? "Confirmation email sent successfully!"
            : "Email could not be sent."
        }\n\n${
          notificationSent
            ? "Push notification sent successfully!"
            : "Push notification could not be sent."
        }`,
        [
          {
            text: "View My Orders",
            onPress: () => onOrderPlaced(),
          },
        ]
      );
    } catch (error) {
      console.log("Order Error:", error);

      Alert.alert(
        "Order Saving Failed",
        paymentStatus === "paid"
          ? "Your payment may have been successful, but the order could not be saved. Please contact Califnco support and provide your Razorpay payment ID:\n\n" +
              (paymentDetails.razorpay_payment_id || "Unavailable")
          : error.message ||
              "Unable to place your order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // VALIDATE CUSTOMER DETAILS
  const validateCheckout = () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      Alert.alert(
        "Missing Details",
        "Please fill in all required fields."
      );
      return false;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert("Invalid Phone", "Enter a valid 10-digit phone number.");
      return false;
    }

    if (
      !deliveryLocation ||
      deliveryLocation.latitude == null ||
      deliveryLocation.longitude == null
    ) {
      Alert.alert(
        "Select Delivery Location",
        "Please select your delivery location on the map before placing your order."
      );
      return false;
    }

    if (!cart.length) {
      Alert.alert("Empty Cart", "Please add products before checkout.");
      return false;
    }

    if (!user?.uid) {
      Alert.alert("Login Required", "Please log in before placing an order.");
      return false;
    }

    if (!Number.isFinite(total) || total <= 0) {
      Alert.alert("Invalid Amount", "The order total is invalid.");
      return false;
    }

    return true;
  };

  // RAZORPAY PAYMENT
  const handleRazorpayPayment = async (verifiedCart) => {
    if (!RAZORPAY_KEY_ID) {
      Alert.alert(
        "Razorpay Configuration Missing",
        "Please add EXPO_PUBLIC_RAZORPAY_KEY_ID to your Expo .env file and rebuild the app."
      );
      return;
    }

    const payableTotal = verifiedCart?.verifiedTotal ?? total;

    try {
      setLoading(true);

      // Razorpay receipts must be <= 40 chars
      const shortUid = String(user.uid).slice(0, 12);
      const receipt = `rcpt_${shortUid}_${Date.now()}`.slice(0, 40);

      const createResponse = await fetch(
        `${API_BASE_URL}/create-razorpay-order`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: Math.round(payableTotal * 100),
            receipt,
          }),
        }
      );

      const createResult = await createResponse.json();

      if (!createResponse.ok || !createResult.success) {
        throw new Error(
          createResult.message || "Unable to create Razorpay order."
        );
      }

      const razorpayOrder = createResult.order;
      if (!razorpayOrder?.id) {
        throw new Error(
          "Razorpay order ID was not returned by the backend."
        );
      }

      const paymentResult = await RazorpayCheckout.open({
        key: createResult.keyId || RAZORPAY_KEY_ID,
        order_id: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency || "INR",
        name: "CALIFNCO WATER",
        description: "Customer Order Payment",
        prefill: {
          name: name.trim(),
          email: user.email || "",
          contact: phone.trim(),
        },
        theme: {
          color: COLORS.forest,
        },
      });

      const paymentId = paymentResult.razorpay_payment_id;
      const razorpayOrderId = paymentResult.razorpay_order_id;
      const signature = paymentResult.razorpay_signature;

      if (!paymentId || !razorpayOrderId || !signature) {
        throw new Error("Payment details were not returned by Razorpay.");
      }

      const verifyResponse = await fetch(
        `${API_BASE_URL}/verify-razorpay-payment`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
          }),
        }
      );

      const verifyResult = await verifyResponse.json();

      if (!verifyResponse.ok || !verifyResult.verified) {
        throw new Error(
          verifyResult.message ||
            "Payment verification failed. Please contact support if money was deducted."
        );
      }

      await saveOrder(
        "paid",
        "online_razorpay",
        {
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: paymentId,
        },
        verifiedCart
      );
    } catch (error) {
      console.log("Razorpay Payment Error:", error);

      const errorMessage =
        error?.description ||
        error?.message ||
        "Payment was cancelled or failed.";

      Alert.alert("Payment Not Completed", errorMessage);
    } finally {
      setLoading(false);
    }
  };

  // PLACE ORDER
  const placeOrder = async () => {
    if (loading) return;
    if (!validateCheckout()) return;

    try {
      setLoading(true);
      const verifiedCart = await verifyLatestStockAndPrices();
      if (!verifiedCart) {
        setLoading(false);
        return;
      }

      if (paymentMethod === "cash_on_delivery") {
        await saveOrder("pending", "cash_on_delivery", {}, verifiedCart);
        return;
      }

      if (paymentMethod === "online_razorpay") {
        await handleRazorpayPayment(verifiedCart);
      }
    } catch (error) {
      console.log("Checkout validation error:", error);
      Alert.alert("Checkout Error", "Unable to verify product availability.");
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          disabled={loading}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.back}>‹ Back to Cart</Text>
        </TouchableOpacity>

        <Text style={styles.eyebrow}>ORDER CHECKOUT</Text>
        <Text style={styles.heading}>Delivery &amp; Payment</Text>
        <Text style={styles.subtitle}>Confirm address, map pin, and payment</Text>
      </View>

      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* DELIVERY INFORMATION */}
        <FadeInView delay={40} offsetY={12} style={styles.card}>
          <Text style={styles.sectionTitle}>Delivery Information</Text>

          <Text style={styles.label}>Full Name *</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter your name"
            placeholderTextColor={COLORS.muted}
            value={name}
            onChangeText={setName}
          />

          <Text style={styles.label}>Phone Number *</Text>
          <TextInput
            style={styles.input}
            placeholder="10-digit mobile number"
            placeholderTextColor={COLORS.muted}
            keyboardType="phone-pad"
            maxLength={10}
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={styles.label}>Delivery Address *</Text>
          <TextInput
            style={[styles.input, styles.addressInput]}
            placeholder="House/flat number, street, city, PIN code"
            placeholderTextColor={COLORS.muted}
            multiline
            value={address}
            onChangeText={setAddress}
          />

          {/* MAP LOCATION PICKER */}
          <Text style={styles.label}>Select Delivery Location on Map *</Text>

          <MapPicker
            initialLocation={deliveryLocation}
            onLocationSelect={(location) => {
              if (
                !location ||
                location.latitude == null ||
                location.longitude == null
              ) {
                Alert.alert(
                  "Invalid Location",
                  "Please select a valid location on the map."
                );
                return;
              }

              if (location.address && !address.trim()) {
                setAddress(location.address);
              } else if (location.address) {
                setAddress(location.address);
              }

              setDeliveryLocation({
                address: location.address || address.trim(),
                latitude: location.latitude,
                longitude: location.longitude,
              });

              Alert.alert(
                "Location Selected",
                "Your delivery pin has been saved. You can refine the house/flat number in the address box above if needed."
              );
            }}
          />

          {deliveryLocation ? (
            <View style={styles.locationSuccess}>
              <Text style={styles.locationSuccessText}>
                ✓ Delivery pin selected
              </Text>

              {!!deliveryLocation.address && (
                <Text style={styles.coordinatesText}>
                  {deliveryLocation.address}
                </Text>
              )}

              <Text style={styles.coordinatesText}>
                Coordinates: {Number(deliveryLocation.latitude).toFixed(6)},{" "}
                {Number(deliveryLocation.longitude).toFixed(6)}
              </Text>
            </View>
          ) : (
            <Text style={styles.locationWarning}>
              Please drop a delivery pin on the map above.
            </Text>
          )}

          <Text style={styles.label}>Additional Notes (Optional)</Text>
          <TextInput
            style={[styles.input, styles.addressInput]}
            placeholder="Any special delivery instructions?"
            placeholderTextColor={COLORS.muted}
            multiline
            value={notes}
            onChangeText={setNotes}
          />
        </FadeInView>

        {/* PAYMENT METHODS */}
        <FadeInView delay={90} offsetY={12} style={styles.card}>
          <Text style={styles.sectionTitle}>Payment Method</Text>

          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentMethod === "cash_on_delivery" && styles.selectedPayment,
            ]}
            onPress={() => setPaymentMethod("cash_on_delivery")}
          >
            <View style={styles.radioOuter}>
              {paymentMethod === "cash_on_delivery" && (
                <View style={styles.radioInner} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.paymentTitle}>Cash on Delivery</Text>
              <Text style={styles.paymentDescription}>
                Pay when your order arrives.
              </Text>
            </View>

            <Text style={styles.paymentIcon}>💵</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.paymentOption,
              paymentMethod === "online_razorpay" && styles.selectedPayment,
            ]}
            onPress={() => setPaymentMethod("online_razorpay")}
          >
            <View style={styles.radioOuter}>
              {paymentMethod === "online_razorpay" && (
                <View style={styles.radioInner} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <Text style={styles.paymentTitle}>
                Online Payment (Razorpay)
              </Text>
              <Text style={styles.paymentDescription}>
                Pay securely using UPI, cards or net banking.
              </Text>
            </View>

            <Text style={styles.paymentIcon}>💳</Text>
          </TouchableOpacity>

          {paymentMethod === "online_razorpay" && (
            <View style={styles.demoNotice}>
              <Text style={styles.demoNoticeText}>
                Razorpay Test Mode: Use your test payment details. No real
                money will be charged.
              </Text>
            </View>
          )}
        </FadeInView>

        {/* ORDER SUMMARY */}
        <FadeInView delay={140} offsetY={12} style={styles.card}>
          <Text style={styles.sectionTitle}>Order Summary</Text>

          {cart.map((item) => (
            <View key={item.id} style={styles.orderItem}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{item.name}</Text>
                <Text style={styles.quantity}>
                  Quantity: {item.quantity}
                </Text>
              </View>

              <Text style={styles.price}>
                ₹{(Number(item.price) * item.quantity).toLocaleString("en-IN")}
              </Text>
            </View>
          ))}

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total Amount</Text>
            <Text style={styles.totalPrice}>
              ₹{total.toLocaleString("en-IN")}
            </Text>
          </View>
        </FadeInView>

        {/* PLACE ORDER BUTTON */}
        <ScalePressable
          style={[styles.orderButton, loading && { opacity: 0.7 }]}
          onPress={placeOrder}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.orderButtonText}>
              {paymentMethod === "online_razorpay"
                ? `Pay ₹${total.toLocaleString("en-IN")} with Razorpay`
                : "Place Order"}
            </Text>
          )}
        </ScalePressable>

        <Text style={styles.footer}>
          Online payments are securely processed by Razorpay.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 22,
    paddingTop: HEADER_TOP,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  back: {
    color: COLORS.headerMuted,
    fontSize: 14.5,
    fontWeight: "700",
    marginBottom: 12,
  },
  eyebrow: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: COLORS.surface,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.headerMuted,
    marginTop: 4,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 34,
  },
  card: {
    backgroundColor: COLORS.surface,
    padding: 18,
    borderRadius: RADIUS.lg,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  sectionTitle: {
    fontSize: 17.5,
    fontWeight: "800",
    color: COLORS.forest,
    marginBottom: 10,
  },
  label: {
    fontSize: 12.5,
    color: COLORS.ink,
    fontWeight: "700",
    marginBottom: 6,
    marginTop: 12,
  },
  input: {
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.md,
    padding: 13,
    fontSize: 14,
    color: COLORS.ink,
  },
  addressInput: {
    minHeight: 82,
    textAlignVertical: "top",
  },
  locationSuccess: {
    backgroundColor: COLORS.greenBg,
    borderWidth: 1,
    borderColor: "#C1DEC9",
    padding: 12,
    borderRadius: RADIUS.md,
    marginTop: 8,
  },
  locationSuccessText: {
    color: COLORS.green,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  coordinatesText: {
    color: COLORS.forest,
    fontSize: 12,
    marginTop: 2,
  },
  locationWarning: {
    color: COLORS.amber,
    fontSize: 12,
    marginTop: 6,
    fontWeight: "700",
  },
  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: 10,
  },
  selectedPayment: {
    borderColor: COLORS.forest,
    backgroundColor: COLORS.sageSoft,
    borderWidth: 1.5,
  },
  radioOuter: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.sage,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.forest,
  },
  paymentTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: COLORS.forest,
  },
  paymentDescription: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  paymentIcon: {
    fontSize: 22,
  },
  demoNotice: {
    backgroundColor: COLORS.amberBg,
    padding: 12,
    borderRadius: RADIUS.sm,
    marginTop: 2,
  },
  demoNoticeText: {
    fontSize: 12,
    color: COLORS.amber,
    lineHeight: 18,
    fontWeight: "600",
  },
  orderItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  productName: {
    fontSize: 14,
    fontWeight: "700",
    color: COLORS.ink,
  },
  quantity: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 2,
  },
  price: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.forest,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 15,
  },
  totalLabel: {
    fontSize: 15.5,
    fontWeight: "800",
    color: COLORS.ink,
  },
  totalPrice: {
    fontSize: 20,
    fontWeight: "900",
    color: COLORS.forest,
  },
  orderButton: {
    backgroundColor: COLORS.forest,
    padding: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    marginBottom: 14,
    ...SHADOW,
  },
  orderButtonText: {
    color: COLORS.surface,
    fontSize: 15.5,
    fontWeight: "800",
  },
  footer: {
    color: COLORS.muted,
    fontSize: 11.5,
    textAlign: "center",
    marginBottom: 18,
  },
});
