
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

  // MAP LOCATION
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

      // SEND THROUGH YOUR RENDER NOTIFICATION SERVER
      const response = await fetch(
        "https://califncowaterapp-2.onrender.com/send-notification",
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
              orderId: orderId,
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
  // SAVE ORDER AND SEND NOTIFICATIONS
  // --------------------------------

  const saveOrder = async (paymentStatus, method) => {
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

        // SELECTED MAP LOCATION
        deliveryLocation: deliveryLocation
          ? {
              latitude: deliveryLocation.latitude,
              longitude: deliveryLocation.longitude,
            }
          : null,

        notes: notes.trim(),

        items: orderItems,

        total,

        status: "pending",

        paymentMethod: method,

        paymentStatus,

        paymentMode:
          method === "online_demo"
            ? "demo"
            : "cash_on_delivery",

        paymentReference:
          method === "online_demo"
            ? `DEMO-${Date.now()}`
            : "",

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
          ? "Successful (Demo)"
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
        "Order Failed",
        error.message ||
          "Unable to place your order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------
  // VALIDATE AND PLACE ORDER
  // --------------------------------

  const placeOrder = () => {
    if (
      !name.trim() ||
      !phone.trim() ||
      !address.trim()
    ) {
      Alert.alert(
        "Missing Details",
        "Please fill in all required fields."
      );

      return;
    }

    if (!/^[0-9]{10}$/.test(phone.trim())) {
      Alert.alert(
        "Invalid Phone",
        "Enter a valid 10-digit phone number."
      );

      return;
    }

    if (!cart.length) {
      Alert.alert(
        "Empty Cart",
        "Please add products before checkout."
      );

      return;
    }

    if (!user?.uid) {
      Alert.alert(
        "Login Required",
        "Please log in before placing an order."
      );

      return;
    }

    // CASH ON DELIVERY
    if (paymentMethod === "cash_on_delivery") {
      saveOrder("pending", "cash_on_delivery");
      return;
    }

    // DEMO ONLINE PAYMENT
    Alert.alert(
      "Demo Online Payment",

      `Amount: ₹${total.toLocaleString("en-IN")}\n\nThis is a simulated payment. No real money will be charged.`,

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
              "Demo payment was unsuccessful. Your order has not been placed."
            );
          },
        },

        {
          text: "Simulate Success",

          onPress: () =>
            saveOrder("paid", "online_demo"),
        },
      ]
    );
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
          onChangeText={setAddress}
        />

        {/* MAP LOCATION PICKER */}

        <MapPicker
          onLocationSelect={(location) => {
            setAddress(location.address);

            setDeliveryLocation({
              latitude: location.latitude,
              longitude: location.longitude,
            });

            Alert.alert(
              "Location Selected",
              "Your delivery address has been filled using the selected map location."
            );
          }}
        />

        {deliveryLocation && (
          <View style={styles.locationSuccess}>
            <Text style={styles.locationSuccessText}>
              ✓ Delivery location selected
            </Text>

            <Text style={styles.coordinatesText}>
              Latitude: {deliveryLocation.latitude.toFixed(6)}
            </Text>

            <Text style={styles.coordinatesText}>
              Longitude: {deliveryLocation.longitude.toFixed(6)}
            </Text>
          </View>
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

        <TouchableOpacity
          style={[
            styles.paymentOption,
            paymentMethod === "online_demo" &&
              styles.selectedPayment,
          ]}
          onPress={() =>
            setPaymentMethod("online_demo")
          }
        >
          <View style={styles.radioOuter}>
            {paymentMethod === "online_demo" && (
              <View style={styles.radioInner} />
            )}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.paymentTitle}>
              Online Payment
            </Text>

            <Text style={styles.paymentDescription}>
              Simulate an online payment.
            </Text>
          </View>

          <Text style={styles.paymentIcon}>
            💳
          </Text>
        </TouchableOpacity>

        {paymentMethod === "online_demo" && (
          <View style={styles.demoNotice}>
            <Text style={styles.demoNoticeText}>
              DEMO MODE: No real payment is processed.
              You can simulate a successful or failed
              payment.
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
            {paymentMethod === "online_demo"
              ? "Continue to Demo Payment"
              : "Place Order"}
          </Text>
        )}
      </TouchableOpacity>

      <Text style={styles.footer}>
        Online payments are currently simulated
        for demonstration purposes.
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
