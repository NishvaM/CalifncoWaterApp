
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
} from "react-native";

import RazorpayCheckout from "react-native-razorpay";

import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  getDoc,
} from "firebase/firestore";

import { db } from "../firebase/firebaseConfig";
import MapPicker from "../components/MapPicker";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
};

const API_BASE_URL =
  "https://califncowaterapp-2.onrender.com";

const RAZORPAY_KEY_ID =
  process.env.EXPO_PUBLIC_RAZORPAY_KEY_ID;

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
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");

  const [deliveryLocation, setDeliveryLocation] =
    useState(null);

  const [paymentMethod, setPaymentMethod] = useState(
    "cash_on_delivery"
  );

  const [loading, setLoading] = useState(false);

  const total = cart.reduce(
    (sum, item) =>
      sum + Number(item.price) * item.quantity,
    0
  );

  // --------------------------------
  // SEND ORDER CONFIRMATION EMAIL
  // --------------------------------

  const sendOrderEmail = async (
    orderId,
    orderStatus,
    amount
  ) => {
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

      throw new Error(
        errorText || "Email sending failed."
      );
    }

    return true;
  };

  // --------------------------------
  // SEND ORDER PUSH NOTIFICATION
  // --------------------------------

  const sendOrderPushNotification = async (
    orderId,
    amount
  ) => {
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

      const response = await fetch(
        `${API_BASE_URL}/send-notification`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            expoPushToken: pushToken,
            title: "Califnco Water 💧",
            body: `Your order #${orderId} has been placed successfully. Total: ₹${amount.toLocaleString("en-IN")}`,
            data: {
              orderId,
              screen: "OrderHistory",
            },
          }),
        }
      );

      const result = await response.json();

      console.log("Push Response:", result);

      if (!response.ok || !result.success) {
        throw new Error(
          result.message ||
            "Push notification sending failed."
        );
      }

      console.log("Order push notification sent!");

      return true;
    } catch (error) {
      console.log(
        "Push Notification Error:",
        error.message
      );

      return false;
    }
  };

  // --------------------------------
  // SAVE ORDER IN FIRESTORE
  // --------------------------------

  const saveOrder = async (
    paymentStatus,
    method,
    paymentDetails = {}
  ) => {
    try {
      setLoading(true);

      const orderItems = cart.map((item) => ({
        productId: item.id,
        name: item.name,
        category: item.category,
        price: Number(item.price),
        quantity: item.quantity,
        subtotal:
          Number(item.price) * item.quantity,
      }));

      const orderData = {
        userId: user.uid,

        customerName: name.trim(),
        customerEmail: user.email || "",
        phone: phone.trim(),

        address: address.trim(),

        deliveryLocation: {
          address: deliveryLocation.address,
          latitude: deliveryLocation.latitude,
          longitude: deliveryLocation.longitude,
        },

        notes: notes.trim(),

        items: orderItems,
        total,

        status: "pending",

        paymentMethod: method,
        paymentStatus,

        paymentMode:
          method === "online_razorpay"
            ? "online"
            : "cash_on_delivery",

        paymentReference:
          paymentDetails.razorpay_payment_id || "",

        razorpayOrderId:
          paymentDetails.razorpay_order_id || "",

        razorpayPaymentId:
          paymentDetails.razorpay_payment_id || "",

        createdAt: serverTimestamp(),
      };

      // FIRST: SAVE ORDER IN FIRESTORE
      const orderRef = await addDoc(
        collection(db, "orders"),
        orderData
      );

      console.log("Order saved:", orderRef.id);

      // SECOND: SEND CONFIRMATION EMAIL
      let emailSent = false;

      try {
        await sendOrderEmail(
          orderRef.id,
          "pending",
          total
        );

        emailSent = true;

        console.log("Order confirmation email sent!");
      } catch (emailError) {
        console.log("Email Error:", emailError);
      }

      // THIRD: SEND PUSH NOTIFICATION
      const notificationSent =
        await sendOrderPushNotification(
          orderRef.id,
          total
        );

      console.log(
        "Push notification status:",
        notificationSent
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
            text: "Continue",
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

  // --------------------------------
  // VALIDATE CUSTOMER DETAILS
  // --------------------------------

  const validateCheckout = () => {
    if (
      !name.trim() ||
      !phone.trim() ||
      !address.trim()
    ) {
      Alert.alert(
        "Missing Details",
        "Please fill in all required fields."
      );

      return false;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert(
        "Invalid Phone",
        "Enter a valid 10-digit phone number."
      );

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
      Alert.alert(
        "Empty Cart",
        "Please add products before checkout."
      );

      return false;
    }

    if (!user?.uid) {
      Alert.alert(
        "Login Required",
        "Please log in before placing an order."
      );

      return false;
    }

    if (!Number.isFinite(total) || total <= 0) {
      Alert.alert(
        "Invalid Amount",
        "The order total is invalid."
      );

      return false;
    }

    return true;
  };

  // --------------------------------
  // RAZORPAY PAYMENT
  // --------------------------------

  const handleRazorpayPayment = async () => {
    if (!RAZORPAY_KEY_ID) {
      Alert.alert(
        "Razorpay Configuration Missing",
        "Please add EXPO_PUBLIC_RAZORPAY_KEY_ID to your Expo .env file and rebuild the app."
      );

      return;
    }

    try {
      setLoading(true);

      // CREATE RAZORPAY ORDER ON YOUR RENDER BACKEND
      const createResponse = await fetch(
        `${API_BASE_URL}/create-razorpay-order`,
        {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            amount: Math.round(total * 100),
            receipt: `customer_${user.uid}_${Date.now()}`,
          }),
        }
      );

      const createResult = await createResponse.json();

      if (!createResponse.ok || !createResult.success) {
        throw new Error(
          createResult.message ||
            "Unable to create Razorpay order."
        );
      }

      const razorpayOrder = createResult.order;

      if (!razorpayOrder?.id) {
        throw new Error(
          "Razorpay order ID was not returned by the backend."
        );
      }

      // OPEN RAZORPAY CHECKOUT
      const paymentResult =
        await RazorpayCheckout.open({
          key:
            createResult.keyId ||
            RAZORPAY_KEY_ID,

          order_id: razorpayOrder.id,

          amount: razorpayOrder.amount,

          currency:
            razorpayOrder.currency || "INR",

          name: "CALIFNCO WATER",

          description: "Customer Order Payment",

          prefill: {
            name: name.trim(),
            email: user.email || "",
            contact: phone.trim(),
          },

          theme: {
            color: COLORS.primary,
          },
        });

      const paymentId =
        paymentResult.razorpay_payment_id;

      const razorpayOrderId =
        paymentResult.razorpay_order_id;

      const signature =
        paymentResult.razorpay_signature;

      if (
        !paymentId ||
        !razorpayOrderId ||
        !signature
      ) {
        throw new Error(
          "Payment details were not returned by Razorpay."
        );
      }

      // VERIFY PAYMENT ON YOUR BACKEND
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

      if (
        !verifyResponse.ok ||
        !verifyResult.verified
      ) {
        throw new Error(
          verifyResult.message ||
            "Payment verification failed. Please contact support if money was deducted."
        );
      }

      // PAYMENT VERIFIED: SAVE ORDER AS PAID
      setLoading(false);

      await saveOrder("paid", "online_razorpay", {
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: paymentId,
      });
    } catch (error) {
      console.log("Razorpay Payment Error:", error);

      const errorMessage =
        error?.description ||
        error?.message ||
        "Payment was cancelled or failed.";

      Alert.alert(
        "Payment Not Completed",
        errorMessage
      );
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------
  // PLACE ORDER
  // --------------------------------

  const placeOrder = async () => {
    if (loading) return;

    if (!validateCheckout()) return;

    // CASH ON DELIVERY
    if (paymentMethod === "cash_on_delivery") {
      await saveOrder(
        "pending",
        "cash_on_delivery"
      );

      return;
    }

    // RAZORPAY ONLINE PAYMENT
    if (paymentMethod === "online_razorpay") {
      await handleRazorpayPayment();
    }
  };

  // --------------------------------
  // USER INTERFACE
  // --------------------------------

  return (
    <ScrollView
      style={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={onBack}>
        <Text style={styles.back}>
          ← Back to Cart
        </Text>
      </TouchableOpacity>

      <Text style={styles.heading}>
        Checkout
      </Text>

      <Text style={styles.subtitle}>
        Enter your delivery details
      </Text>

      {/* DELIVERY INFORMATION */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Delivery Information
        </Text>

        <Text style={styles.label}>
          Full Name *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="Enter your name"
          value={name}
          onChangeText={setName}
        />

        <Text style={styles.label}>
          Phone Number *
        </Text>

        <TextInput
          style={styles.input}
          placeholder="10-digit mobile number"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={setPhone}
        />

        <Text style={styles.label}>
          Delivery Address *
        </Text>

        <TextInput
          style={[
            styles.input,
            styles.addressInput,
          ]}
          placeholder="House name, street, city, PIN code"
          multiline
          value={address}
          onChangeText={(text) => {
            setAddress(text);
            setDeliveryLocation(null);
          }}
        />

        {/* MAP LOCATION PICKER */}

        <Text style={styles.label}>
          Select Delivery Location on Map *
        </Text>

        <MapPicker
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

            setAddress(location.address || "");

            setDeliveryLocation({
              address: location.address || "",
              latitude: location.latitude,
              longitude: location.longitude,
            });

            Alert.alert(
              "Location Selected",
              "Your delivery location has been selected successfully."
            );
          }}
        />

        {deliveryLocation && (
          <View style={styles.locationSuccess}>
            <Text style={styles.locationSuccessText}>
              ✓ Delivery location selected
            </Text>

            <Text style={styles.coordinatesText}>
              {deliveryLocation.address}
            </Text>

            <Text style={styles.coordinatesText}>
              Latitude:{" "}
              {deliveryLocation.latitude.toFixed(6)}
            </Text>

            <Text style={styles.coordinatesText}>
              Longitude:{" "}
              {deliveryLocation.longitude.toFixed(6)}
            </Text>
          </View>
        )}

        {!deliveryLocation && (
          <Text style={styles.locationWarning}>
            Please select your delivery location on the map.
          </Text>
        )}

        <Text style={styles.label}>
          Additional Notes (Optional)
        </Text>

        <TextInput
          style={[
            styles.input,
            styles.addressInput,
          ]}
          placeholder="Any special delivery instructions?"
          multiline
          value={notes}
          onChangeText={setNotes}
        />
      </View>

      {/* PAYMENT METHODS */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Payment Method
        </Text>

        {/* CASH ON DELIVERY */}

        <TouchableOpacity
          style={[
            styles.paymentOption,
            paymentMethod === "cash_on_delivery" &&
              styles.selectedPayment,
          ]}
          onPress={() =>
            setPaymentMethod("cash_on_delivery")
          }
        >
          <View style={styles.radioOuter}>
            {paymentMethod === "cash_on_delivery" && (
              <View style={styles.radioInner} />
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.paymentTitle}>
              Cash on Delivery
            </Text>

            <Text style={styles.paymentDescription}>
              Pay when your order arrives.
            </Text>
          </View>

          <Text style={styles.paymentIcon}>
            💵
          </Text>
        </TouchableOpacity>

        {/* RAZORPAY ONLINE PAYMENT */}

        <TouchableOpacity
          style={[
            styles.paymentOption,
            paymentMethod === "online_razorpay" &&
              styles.selectedPayment,
          ]}
          onPress={() =>
            setPaymentMethod("online_razorpay")
          }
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

          <Text style={styles.paymentIcon}>
            💳
          </Text>
        </TouchableOpacity>

        {paymentMethod === "online_razorpay" && (
          <View style={styles.demoNotice}>
            <Text style={styles.demoNoticeText}>
              Razorpay Test Mode: Use your test payment
              details. No real money will be charged.
            </Text>
          </View>
        )}
      </View>

      {/* ORDER SUMMARY */}

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Order Summary
        </Text>

        {cart.map((item) => (
          <View
            key={item.id}
            style={styles.orderItem}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.productName}>
                {item.name}
              </Text>

              <Text style={styles.quantity}>
                Quantity: {item.quantity}
              </Text>
            </View>

            <Text style={styles.price}>
              ₹
              {(
                Number(item.price) * item.quantity
              ).toLocaleString("en-IN")}
            </Text>
          </View>
        ))}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>
            Total Amount
          </Text>

          <Text style={styles.totalPrice}>
            ₹{total.toLocaleString("en-IN")}
          </Text>
        </View>
      </View>

      {/* PLACE ORDER BUTTON */}

      <TouchableOpacity
        style={[
          styles.orderButton,
          loading && { opacity: 0.7 },
        ]}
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
      </TouchableOpacity>

      <Text style={styles.footer}>
        Online payments are securely processed by Razorpay.
      </Text>
    </ScrollView>
  );
}

// --------------------------------
// STYLES
// --------------------------------

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
    padding: 20,
  },

  back: {
    color: COLORS.secondary,
    fontSize: 16,
    fontWeight: "600",
    marginTop: 15,
    marginBottom: 20,
  },

  heading: {
    fontSize: 30,
    fontWeight: "bold",
    color: COLORS.primary,
  },

  subtitle: {
    fontSize: 14,
    color: COLORS.muted,
    marginTop: 5,
    marginBottom: 20,
  },

  card: {
    backgroundColor: COLORS.white,
    padding: 18,
    borderRadius: 15,
    marginBottom: 18,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "bold",
    color: COLORS.primary,
    marginBottom: 15,
  },

  label: {
    fontSize: 14,
    color: COLORS.text,
    fontWeight: "600",
    marginBottom: 7,
    marginTop: 12,
  },

  input: {
    backgroundColor: "#F7F8F5",
    borderWidth: 1,
    borderColor: "#E1E7E0",
    borderRadius: 10,
    padding: 13,
    fontSize: 15,
    color: COLORS.text,
  },

  addressInput: {
    minHeight: 85,
    textAlignVertical: "top",
  },

  locationSuccess: {
    backgroundColor: "#EAF4EC",
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },

  locationSuccessText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 5,
  },

  coordinatesText: {
    color: COLORS.secondary,
    fontSize: 12,
    marginTop: 3,
  },

  locationWarning: {
    color: "#A35B18",
    fontSize: 12,
    marginTop: 8,
  },

  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#E1E7E0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },

  selectedPayment: {
    borderColor: COLORS.secondary,
    backgroundColor: "#F0F6F0",
    borderWidth: 2,
  },

  radioOuter: {
    width: 21,
    height: 21,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: COLORS.secondary,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },

  radioInner: {
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: COLORS.primary,
  },

  paymentTitle: {
    fontSize: 15,
    fontWeight: "bold",
    color: COLORS.text,
  },

  paymentDescription: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },

  paymentIcon: {
    fontSize: 23,
  },

  demoNotice: {
    backgroundColor: "#FFF5DF",
    padding: 12,
    borderRadius: 9,
    marginTop: 2,
  },

  demoNoticeText: {
    fontSize: 12,
    color: "#805B17",
    lineHeight: 18,
  },

  orderItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#EEEEEE",
  },

  productName: {
    fontSize: 14,
    fontWeight: "600",
    color: COLORS.text,
  },

  quantity: {
    fontSize: 12,
    color: COLORS.muted,
    marginTop: 4,
  },

  price: {
    fontSize: 14,
    fontWeight: "bold",
    color: COLORS.primary,
  },

  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },

  totalLabel: {
    fontSize: 17,
    fontWeight: "bold",
    color: COLORS.text,
  },

  totalPrice: {
    fontSize: 20,
    fontWeight: "bold",
    color: COLORS.primary,
  },

  orderButton: {
    backgroundColor: COLORS.primary,
    padding: 17,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 15,
  },

  orderButtonText: {
    color: COLORS.white,
    fontSize: 17,
    fontWeight: "bold",
  },

  footer: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 30,
  },
});
