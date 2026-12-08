const express = require("express");
const cors = require("cors");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const app = express();

app.use(cors());
app.use(express.json({ limit: "100kb" }));

// ========================================
// RAZORPAY CONFIGURATION
// ========================================

const razorpay =
  process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
    ? new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET,
      })
    : null;

// ========================================
// HOME & HEALTH ROUTES
// ========================================

app.get("/", (req, res) => {
  res.send("Califnco Notification and Payment Server is running!");
});

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "califnco-notification-server",
    razorpayConfigured: Boolean(razorpay),
    timestamp: new Date().toISOString(),
  });
});

// ========================================
// PAYMENT STATUS
// ========================================

app.get("/payment-status", (req, res) => {
  res.json({
    success: true,
    razorpayConfigured: Boolean(razorpay),
    mode: process.env.RAZORPAY_KEY_ID?.startsWith("rzp_live_") ? "live" : "test",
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

    // Amount must be in paise (₹1 = 100 paise)
    const orderAmount = Number(amount);

    if (!Number.isSafeInteger(orderAmount) || orderAmount < 100) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid amount. Send a positive integer amount in paise (minimum 100).",
        receivedAmount: amount,
      });
    }

    // Razorpay enforces max 40 characters for receipt
    const orderReceipt = String(receipt || `califnco_${Date.now()}`)
      .trim()
      .slice(0, 40);

    const order = await razorpay.orders.create({
      amount: orderAmount,
      currency: "INR",
      receipt: orderReceipt,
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
      expectedAmount,
    } = req.body || {};

    if (
      typeof razorpay_order_id !== "string" ||
      typeof razorpay_payment_id !== "string" ||
      typeof razorpay_signature !== "string" ||
      !razorpay_order_id.trim() ||
      !razorpay_payment_id.trim() ||
      !/^[a-f0-9]{64}$/i.test(razorpay_signature.trim())
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Missing or malformed Razorpay payment details",
      });
    }

    // Generate expected payment signature
    const generatedSignature = crypto
      .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const expectedBuffer = Buffer.from(generatedSignature, "hex");
    const receivedBuffer = Buffer.from(razorpay_signature.trim(), "hex");

    // Compare signatures safely
    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Payment signature verification failed",
      });
    }

    // Fetch payment from Razorpay
    const payment = await razorpay.payments.fetch(razorpay_payment_id);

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

    if (
      expectedAmount != null &&
      Number(payment.amount) !== Number(expectedAmount)
    ) {
      return res.status(400).json({
        success: false,
        verified: false,
        message: "Captured payment amount mismatch",
      });
    }

    console.log("Razorpay payment verified:", razorpay_payment_id);

    return res.json({
      success: true,
      verified: true,
      paymentStatus: payment.status,
      amount: payment.amount,
      currency: payment.currency,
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
    const { expoPushToken, title, body, data } = req.body || {};

    if (!expoPushToken || typeof expoPushToken !== "string") {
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

    const safeTitle = String(title || "Califnco Water").slice(0, 120);
    const safeBody = String(body || "You have a new update.").slice(0, 500);
    const safeData =
      data && typeof data === "object" && !Array.isArray(data) ? data : {};

    const response = await fetch("https://exp.host/--/api/v2/push/send", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to: expoPushToken,
        title: safeTitle,
        body: safeBody,
        sound: "default",
        channelId: "orders",
        priority: "high",
        data: safeData,
      }),
    });

    const result = await response.json();

    if (!response.ok || result.data?.status === "error") {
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
  console.log(`Califnco server running on port ${PORT}`);
});
