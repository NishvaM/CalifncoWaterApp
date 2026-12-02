

const express = require("express");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.send("Califnco Notification Server is running!");
});

// Send Expo push notification
app.post("/send-notification", async (req, res) => {
  try {
    const { expoPushToken, title, body, data } = req.body;

    if (!expoPushToken) {
      return res.status(400).json({
        success: false,
        message: "Expo push token is required",
      });
    }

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

    if (!response.ok || result.data?.status === "error") {
      return res.status(502).json({
        success: false,
        message: "Expo could not accept the notification",
        details: result,
      });
    }

    res.json({
      success: true,
      message: "Notification accepted by Expo",
      result,
    });
  } catch (error) {
    console.error("Notification error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Notification server running on port ${PORT}`);
});

