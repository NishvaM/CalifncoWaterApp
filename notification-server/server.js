
const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const app = express();

app.use(cors());
app.use(express.json());

// ========================================
// RAZORPAY CONFIGURATION
// ========================================

const razorpay =
  process.env.RAZORPAY_KEY_ID &&
  process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

// ========================================
// HOME ROUTE
// ========================================

app.get("/", (req, res) => {
  res.send("Califnco Notification and Payment Server is running!");
});

// ========================================
// PAYMENT STATUS
// ========================================

app.get("/payment-status", (req, res) => {
  res.json({
    success: true,
    razorpayConfigured: Boolean(razorpay),
    mode: "test",
  });
});

// ========================================
// CREATE RAZORPAY ORDER
// ========================================

app.post("/create-razorpay-order", async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(500).json({
        success: false,
        message: "Razorpay is not configured on the server",
      });
    }

    const { amount, receipt } = req.body || {};

    console.log("Create Razorpay order request:", {
      amount,
      amountType: typeof amount,
    });

    // Accept number or numeric string.
    // Amount must be in paise.
    // ₹100 = 10000 paise.

    const orderAmount = Number(amount);

    if (
      !Number.isSafeInteger(orderAmount) ||
      orderAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid amount. Send a positive integer amount in paise.",
        receivedAmount: amount,
      });
    }

    const orderReceipt =
      receipt || `califnco_${Date.now()}`;

    const order = await razorpay.orders.create({
      amount: orderAmount,
      currency: "INR",
      receipt: String(orderReceipt),
    });

    console.log("Razorpay order created:", order.id);

    return res.status(200).json({
      success: true,
      order,
      keyId: process.env.RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error("Razorpay order creation failed:", {
      message: error.message,
      statusCode: error.statusCode,
      code: error.error?.code,
      description: error.error?.description,
      reason: error.error?.reason,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      message:
        error.error?.description ||
        error.message ||
        "Could not create Razorpay order",
      code: error.error?.code || null,
    });
  }
});

// ========================================
// VERIFY RAZORPAY PAYMENT
// ========================================

app.post("/verify-razorpay-payment", async (req, res) => {
  try {
    if (!razorpay) {
      return res.status(500).json({
        success: false,
        verified: false,
        message: "Razorpay is not configured on the server",
      });
    }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body || {};

    if (
      !razorpay_order_id ||
      !razorpay_payment_id ||
      !razorpay_signature
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Missing Razorpay payment details",
      });
    }

    // Generate expected payment signature
    const generatedSignature = crypto
      .createHmac(
        "sha256",
        process.env.RAZORPAY_KEY_SECRET
      )
      .update(
        `${razorpay_order_id}|${razorpay_payment_id}`
      )
      .digest("hex");

    const expectedBuffer = Buffer.from(
      generatedSignature,
      "hex"
    );

    const receivedBuffer = Buffer.from(
      razorpay_signature,
      "hex"
    );

    // Compare signatures safely
    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(
        expectedBuffer,
        receivedBuffer
      )
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Payment signature verification failed",
      });
    }

    // Fetch payment from Razorpay
    const payment = await razorpay.payments.fetch(
      razorpay_payment_id
    );

    if (payment.order_id !== razorpay_order_id) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Payment does not belong to this order",
      });
    }

    if (payment.status !== "captured") {
      return res.status(400).json({
        success: false,
        verified: false,
        paymentStatus: payment.status,
        message: "Payment has not been captured",
      });
    }

    console.log(
      "Razorpay payment verified:",
      razorpay_payment_id
    );

    return res.json({
      success: true,
      verified: true,
      paymentStatus: payment.status,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      message: "Payment verified successfully",
    });
  } catch (error) {
    console.error("Razorpay verification error:", {
      message: error.message,
      statusCode: error.statusCode,
      code: error.error?.code,
      description: error.error?.description,
    });

    return res.status(error.statusCode || 500).json({
      success: false,
      verified: false,
      message:
        error.error?.description ||
        error.message ||
        "Could not verify Razorpay payment",
    });
  }
});

// ========================================
// SEND EXPO PUSH NOTIFICATION
// ========================================

app.post("/send-notification", async (req, res) => {
  try {
    const {
      expoPushToken,
      title,
      body,
      data,
    } = req.body || {};

    if (!expoPushToken) {
      return res.status(400).json({
        success: false,
        message: "Expo push token is required",
      });
    }

    // Validate Expo push token
    if (
      !/^ExponentPushToken\[.+\]$/.test(expoPushToken) &&
      !/^ExpoPushToken\[.+\]$/.test(expoPushToken)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid Expo push token",
      });
    }

    const response = await fetch(
      "https://exp.host/--/api/v2/push/send",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          to: expoPushToken,
          title: title || "Califnco Water",
          body: body || "You have a new update.",
          sound: "default",
          channelId: "orders",
          priority: "high",
          data: data || {},
        }),
      }
    );

    const result = await response.json();

    if (
      !response.ok ||
      result.data?.status === "error"
    ) {
      console.error("Expo notification error:", result);

      return res.status(502).json({
        success: false,
        message: "Expo could not accept the notification",
        details: result,
      });
    }

    return res.json({
      success: true,
      message: "Notification accepted by Expo",
      result,
    });
  } catch (error) {
    console.error("Notification error:", error);

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ========================================
// START SERVER
// ========================================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(
    `Califnco server running on port ${PORT}`
  );
});
