
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

// EMAILJS CONFIGURATION
const EMAILJS_SERVICE_ID = "service_6ci2loi";
const EMAILJS_TEMPLATE_ID = "template_rwctzus";
const EMAILJS_PUBLIC_KEY = "E3i5vbN2MUvY8nF8V";

// --------------------------------------
// SEND STATUS UPDATE EMAIL
// --------------------------------------
const sendStatusEmail = async (order, newStatus) => {
  try {
    const email = order.customerEmail || order.email;

    if (!email) {
      console.log("Customer email not found.");
      return false;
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
            to_email: email,
            customer_name:
              order.customerName || order.name || "Customer",
            order_id: order.id,
            order_status: newStatus.toUpperCase(),
            total_amount: Number(order.total || 0).toLocaleString(
              "en-IN"
            ),
          },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.log("Status email error:", errorText);
      return false;
    }

    console.log("Order status email sent!");
    return true;
  } catch (error) {
    console.log("Email sending error:", error);
    return false;
  }
};

// --------------------------------------
// SEND STATUS UPDATE PUSH NOTIFICATION
// --------------------------------------
const sendStatusPushNotification = async (order, newStatus) => {
  try {
    if (!order.userId) {
      console.log("Customer user ID not found.");
      return false;
    }

    // STEP 1: GET CUSTOMER PUSH TOKEN
    const userRef = doc(db, "users", order.userId);
    const userSnapshot = await getDoc(userRef);

    if (!userSnapshot.exists()) {
      console.log("Customer account not found.");
      return false;
    }

    const userData = userSnapshot.data();
    const expoPushToken = userData.expoPushToken;

    if (!expoPushToken) {
      console.log("Customer push token not found.");
      return false;
    }

    // STEP 2: SEND THROUGH RENDER SERVER
    const response = await fetch(
      "https://califncowaterapp-2.onrender.com/send-notification",
      {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          expoPushToken,
          title: "Califnco Water - Order Update",
          body: `Your order #${order.id.slice(
            0,
            8
          )} is now ${newStatus.toUpperCase()}.`,
          data: {
            orderId: order.id,
            screen: "OrderHistory",
            status: newStatus,
          },
        }),
      }
    );

    const result = await response.json();

    console.log("Render notification response:", result);

    if (!response.ok || !result.success) {
      console.log("Push notification failed:", result);
      return false;
    }

    console.log(
      "Order status push notification accepted by Render!"
    );

    return true;
  } catch (error) {
    console.log("Push notification error:", error);
    return false;
  }
};

// --------------------------------------
// GET DEALER DELIVERY LOCATION
// --------------------------------------
const getDeliveryLocation = (order) => {
  const location = order.deliveryLocation;

  if (!location) return null;

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  return {
    address:
      location.address ||
      order.address ||
      "Address not available",
    latitude,
    longitude,
    mapUrl: `https://www.google.com/maps?q=${latitude},${longitude}`,
  };
};

// --------------------------------------
// ORDERS COMPONENT
// --------------------------------------
function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  // --------------------------------------
  // SORT ORDERS
  // --------------------------------------
  const sortOrders = (data) => {
    return data.sort((a, b) => {
      const dateA = a.createdAt?.toMillis?.() || 0;
      const dateB = b.createdAt?.toMillis?.() || 0;

      return dateB - dateA;
    });
  };

  // --------------------------------------
  // LOAD ORDERS
  // --------------------------------------
  const loadOrders = async () => {
    setLoading(true);
    setMessage("");

    try {
      const snapshot = await getDocs(collection(db, "orders"));

      const data = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      setOrders(sortOrders(data));
    } catch (error) {
      console.log("Orders loading error:", error);
      setMessage("Could not load orders: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --------------------------------------
  // INITIAL LOAD
  // --------------------------------------
  useEffect(() => {
    let active = true;

    const fetchOrders = async () => {
      try {
        const snapshot = await getDocs(collection(db, "orders"));

        if (!active) return;

        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        setOrders(sortOrders(data));
      } catch (error) {
        console.log("Orders loading error:", error);

        if (active) {
          setMessage("Could not load orders: " + error.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchOrders();

    return () => {
      active = false;
    };
  }, []);

  // --------------------------------------
  // ORDER TYPE
  // --------------------------------------
  const isDealerOrder = (order) =>
    order.role === "dealer" || order.orderType === "bulk";

  // --------------------------------------
  // UPDATE ORDER STATUS + NOTIFICATIONS
  // --------------------------------------
  const updateStatus = async (id, newStatus) => {
    const currentOrder = orders.find((order) => order.id === id);

    if (!currentOrder) return;

    const oldStatus = (
      currentOrder.status || "pending"
    ).toLowerCase();

    if (oldStatus === newStatus.toLowerCase()) return;

    setUpdatingId(id);
    setMessage("");

    try {
      // STEP 1: UPDATE FIRESTORE
      const orderRef = doc(db, "orders", id);

      const updateData = {
        status: newStatus,
        statusUpdatedAt: serverTimestamp(),
      };

      if (newStatus === "cancelled") {
        updateData.cancelledBy = "admin";
        updateData.cancelledAt = serverTimestamp();
      }

      await updateDoc(orderRef, updateData);

      // STEP 2: UPDATE LOCAL UI
      setOrders((previous) =>
        previous.map((order) =>
          order.id === id
            ? {
                ...order,
                status: newStatus,
                ...(newStatus === "cancelled"
                  ? {
                      cancelledBy: "admin",
                    }
                  : {}),
              }
            : order
        )
      );

      // STEP 3: SEND EMAIL
      const emailSent = await sendStatusEmail(
        currentOrder,
        newStatus
      );

      // STEP 4: SEND PUSH NOTIFICATION
      const notificationSent =
        await sendStatusPushNotification(
          currentOrder,
          newStatus
        );

      // STEP 5: SHOW RESULT
      if (emailSent && notificationSent) {
        setMessage(
          "Order updated! Email and push notification sent successfully."
        );
      } else if (emailSent) {
        setMessage(
          "Order updated! Email sent, but push notification could not be sent."
        );
      } else if (notificationSent) {
        setMessage(
          "Order updated! Push notification sent, but email could not be sent."
        );
      } else {
        setMessage(
          "Order updated successfully, but email and push notification could not be sent."
        );
      }
    } catch (error) {
      console.log("Status update error:", error);
      setMessage("Could not update status: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

  // --------------------------------------
  // FORMAT DATE
  // --------------------------------------
  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";

    return timestamp.toDate().toLocaleString("en-IN");
  };

  // --------------------------------------
  // ORDER STATUS STYLE
  // --------------------------------------
  const getStatusStyle = (status) => {
    switch ((status || "pending").toLowerCase()) {
      case "delivered":
      case "completed":
        return styles.delivered;

      case "confirmed":
        return styles.confirmed;

      case "cancelled":
      case "rejected":
        return styles.cancelled;

      case "in progress":
        return styles.inProgress;

      default:
        return styles.pending;
    }
  };

  // --------------------------------------
  // PAYMENT METHOD
  // --------------------------------------
  const getPaymentMethod = (order) => {
    const method = (
      order.paymentMethod ||
      order.paymentMode ||
      ""
    ).toLowerCase();

    if (method === "cash_on_delivery" || method === "cod") {
      return "Cash on Delivery";
    }

    if (method === "online_demo" || method === "demo") {
      return "Online Payment (Demo)";
    }

    if (method) {
      return method.replace(/_/g, " ");
    }

    return "Not available";
  };

  // --------------------------------------
  // PAYMENT STATUS
  // --------------------------------------
  const getPaymentStatus = (order) => {
    const status = (order.paymentStatus || "").toLowerCase();

    if (status === "paid" || status === "success") {
      return {
        label: "PAID",
        style: styles.paymentPaid,
      };
    }

    if (status === "pending" || status === "unpaid") {
      return {
        label: "PENDING",
        style: styles.paymentPending,
      };
    }

    if (status === "failed") {
      return {
        label: "FAILED",
        style: styles.paymentFailed,
      };
    }

    return {
      label: "NOT AVAILABLE",
      style: styles.paymentUnknown,
    };
  };

  // --------------------------------------
  // SUMMARY COUNTS
  // --------------------------------------
  const pendingCount = orders.filter(
    (order) => order.status?.toLowerCase() === "pending"
  ).length;

  const confirmedCount = orders.filter(
    (order) => order.status?.toLowerCase() === "confirmed"
  ).length;

  const deliveredCount = orders.filter(
    (order) => order.status?.toLowerCase() === "delivered"
  ).length;

  const cancelledCount = orders.filter(
    (order) => order.status?.toLowerCase() === "cancelled"
  ).length;

  const dealerCount = orders.filter(isDealerOrder).length;
  const customerCount = orders.length - dealerCount;

  const paidCount = orders.filter(
    (order) => getPaymentStatus(order).label === "PAID"
  ).length;

  const paymentPendingCount = orders.filter(
    (order) => getPaymentStatus(order).label === "PENDING"
  ).length;

  // --------------------------------------
  // UI
  // --------------------------------------
  return (
    <div style={styles.page}>
      {/* HEADER */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Orders Management</h1>
          <p style={styles.subtitle}>
            Manage customer orders, dealer orders and payments.
          </p>
        </div>

        <button
          style={styles.refreshButton}
          onClick={loadOrders}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh Orders"}
        </button>
      </div>

      {/* SUMMARY */}
      <div style={styles.summaryGrid}>
        <div style={styles.summaryCard}>
          <span style={styles.summaryNumber}>{orders.length}</span>
          <span style={styles.summaryLabel}>Total Orders</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={styles.summaryNumber}>{customerCount}</span>
          <span style={styles.summaryLabel}>Customer Orders</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={styles.summaryNumber}>{dealerCount}</span>
          <span style={styles.summaryLabel}>Dealer Orders</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#B17A28" }}>
            {pendingCount}
          </span>
          <span style={styles.summaryLabel}>Pending Orders</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#2455A4" }}>
            {confirmedCount}
          </span>
          <span style={styles.summaryLabel}>Confirmed</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#287A49" }}>
            {deliveredCount}
          </span>
          <span style={styles.summaryLabel}>Delivered</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#A33D35" }}>
            {cancelledCount}
          </span>
          <span style={styles.summaryLabel}>Cancelled</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#287A49" }}>
            {paidCount}
          </span>
          <span style={styles.summaryLabel}>Payments Paid</span>
        </div>

        <div style={styles.summaryCard}>
          <span style={{ ...styles.summaryNumber, color: "#B17A28" }}>
            {paymentPendingCount}
          </span>
          <span style={styles.summaryLabel}>Payments Pending</span>
        </div>
      </div>

      {message && <p style={styles.message}>{message}</p>}

      {/* ORDERS LIST */}
      {loading && orders.length === 0 ? (
        <p style={styles.loading}>Loading orders...</p>
      ) : orders.length === 0 ? (
        <div style={styles.empty}>
          <h3>No orders found</h3>
          <p>Customer and dealer orders will appear here.</p>
        </div>
      ) : (
        <div style={styles.orderGrid}>
          {orders.map((order) => {
            const dealer = isDealerOrder(order);
            const status = (order.status || "pending").toLowerCase();
            const payment = getPaymentStatus(order);
            const location = dealer
              ? getDeliveryLocation(order)
              : null;

            return (
              <div key={order.id} style={styles.orderCard}>
                {/* CARD HEADER */}
                <div style={styles.cardHeader}>
                  <div>
                    <h3 style={styles.orderHeading}>
                      Order #{order.id.slice(0, 8)}
                    </h3>

                    <span
                      style={{
                        ...styles.typeBadge,
                        ...(dealer
                          ? styles.dealerBadge
                          : styles.customerBadge),
                      }}
                    >
                      {dealer ? "WHOLESALE / DEALER" : "CUSTOMER ORDER"}
                    </span>
                  </div>

                  <span
                    style={{
                      ...styles.status,
                      ...getStatusStyle(status),
                    }}
                  >
                    {status}
                  </span>
                </div>

                {/* CUSTOMER / DEALER DETAILS */}
                <h4 style={styles.sectionTitle}>
                  {dealer ? "Dealer Information" : "Customer Information"}
                </h4>

                <div style={styles.details}>
                  {dealer ? (
                    <>
                      <p>
                        <strong>Shop Name:</strong>{" "}
                        {order.dealerName || "Not available"}
                      </p>

                      <p>
                        <strong>Contact Person:</strong>{" "}
                        {order.contactPerson ||
                          order.customerName ||
                          order.name ||
                          "Not available"}
                      </p>
                    </>
                  ) : (
                    <p>
                      <strong>Customer:</strong>{" "}
                      {order.customerName || order.name || "Not available"}
                    </p>
                  )}

                  <p>
                    <strong>Phone:</strong>{" "}
                    {order.phone || "Not available"}
                  </p>

                  {(order.customerEmail || order.email) && (
                    <p>
                      <strong>Email:</strong>{" "}
                      {order.customerEmail || order.email}
                    </p>
                  )}

                  <p>
                    <strong>Delivery Address:</strong>{" "}
                    {order.address ||
                      order.deliveryLocation?.address ||
                      "Not available"}
                  </p>

                  {/* DEALER DELIVERY MAP LOCATION */}
                  {dealer && (
                    <div style={styles.locationBox}>
                      <h4 style={styles.locationHeading}>
                        📍 Dealer Delivery Location
                      </h4>

                      {location ? (
                        <>
                          <p style={styles.locationText}>
                            <strong>Address:</strong>{" "}
                            {location.address}
                          </p>

                          <p style={styles.locationText}>
                            <strong>Latitude:</strong>{" "}
                            {location.latitude}
                          </p>

                          <p style={styles.locationText}>
                            <strong>Longitude:</strong>{" "}
                            {location.longitude}
                          </p>

                          <a
                            href={location.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={styles.mapButton}
                          >
                            View on Google Maps ↗
                          </a>
                        </>
                      ) : (
                        <p style={styles.locationMissing}>
                          Map location was not saved with this order.
                          Please check the dealer order data in Firestore.
                        </p>
                      )}
                    </div>
                  )}

                  {dealer && (
                    <>
                      <p>
                        <strong>GST Number:</strong>{" "}
                        {order.gstNumber || "Not provided"}
                      </p>

                      {order.orderNotes && (
                        <p>
                          <strong>Order Notes:</strong> {order.orderNotes}
                        </p>
                      )}
                    </>
                  )}

                  <p>
                    <strong>Order Date:</strong>{" "}
                    {formatDate(order.createdAt)}
                  </p>
                </div>

                {/* PAYMENT INFORMATION */}
                <div style={styles.paymentBox}>
                  <h4 style={styles.paymentHeading}>
                    Payment Information
                  </h4>

                  <div style={styles.paymentRow}>
                    <span>Order Type</span>
                    <strong>{dealer ? "Dealer" : "Customer"}</strong>
                  </div>

                  <div style={styles.paymentRow}>
                    <span>Payment Method</span>
                    <strong>{getPaymentMethod(order)}</strong>
                  </div>

                  <div style={styles.paymentRow}>
                    <span>Payment Status</span>
                    <span
                      style={{
                        ...styles.paymentBadge,
                        ...payment.style,
                      }}
                    >
                      {payment.label}
                    </span>
                  </div>

                  {order.paymentReference && (
                    <div style={styles.paymentRow}>
                      <span>Payment Reference</span>
                      <strong style={styles.reference}>
                        {order.paymentReference}
                      </strong>
                    </div>
                  )}
                </div>

                {/* CANCELLATION DETAILS */}
                {status === "cancelled" && (
                  <div style={styles.cancellationBox}>
                    <strong>Order Cancelled</strong>

                    <p>
                      Cancelled by:{" "}
                      {order.cancelledBy === "dealer"
                        ? "Dealer"
                        : order.cancelledBy === "customer"
                        ? "Customer"
                        : "Admin / System"}
                    </p>

                    {order.cancelledAt && (
                      <p>
                        Cancellation Date: {formatDate(order.cancelledAt)}
                      </p>
                    )}
                  </div>
                )}

                {/* PRODUCTS */}
                <h4 style={styles.sectionTitle}>Ordered Products</h4>

                {(order.items || []).length === 0 ? (
                  <p style={styles.noItems}>
                    No product information available.
                  </p>
                ) : (
                  (order.items || []).map((item, index) => (
                    <div
                      key={`${order.id}-${index}`}
                      style={styles.item}
                    >
                      <div style={styles.itemInfo}>
                        <strong>{item.name || "Product"}</strong>

                        <span style={styles.itemMeta}>
                          {item.category || "General"}
                        </span>

                        <span style={styles.itemMeta}>
                          Quantity: {item.quantity || 1}
                        </span>
                      </div>

                      <strong style={styles.itemPrice}>
                        ₹
                        {(
                          (Number(item.price) || 0) *
                          (Number(item.quantity) || 1)
                        ).toLocaleString("en-IN")}
                      </strong>
                    </div>
                  ))
                )}

                {/* ORDER TOTAL */}
                <div style={styles.totalBox}>
                  <span>Order Total</span>

                  <strong>
                    ₹{Number(order.total || 0).toLocaleString("en-IN")}
                  </strong>
                </div>

                {/* ADMIN STATUS */}
                <div style={styles.statusSection}>
                  <label style={styles.label}>
                    Manage Order Status
                  </label>

                  <select
                    style={styles.select}
                    value={status}
                    disabled={updatingId === order.id}
                    onChange={(e) =>
                      updateStatus(order.id, e.target.value)
                    }
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  {updatingId === order.id && (
                    <p style={styles.updating}>
                      Updating status and sending notifications...
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// --------------------------------------
// STYLES
// --------------------------------------
const styles = {
  page: {
    padding: "25px 5% 45px",
    background: "#F5F0E5",
    minHeight: "100vh",
    fontFamily: "Arial, sans-serif",
    color: "#24352D",
    boxSizing: "border-box",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 15,
    marginBottom: 25,
  },

  heading: {
    color: "#173F35",
    fontSize: "clamp(28px, 4vw, 36px)",
    margin: "0 0 8px",
  },

  subtitle: {
    color: "#849187",
    margin: 0,
    lineHeight: 1.5,
  },

  refreshButton: {
    background: "#173F35",
    color: "white",
    padding: "12px 20px",
    border: "none",
    borderRadius: 8,
    cursor: "pointer",
    fontWeight: "bold",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
    gap: 14,
    marginBottom: 25,
  },

  summaryCard: {
    background: "white",
    padding: "18px 12px",
    borderRadius: 12,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 7,
  },

  summaryNumber: {
    color: "#173F35",
    fontSize: 25,
    fontWeight: "900",
  },

  summaryLabel: {
    color: "#849187",
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },

  message: {
    color: "#47745B",
    fontWeight: "bold",
    marginBottom: 18,
  },

  loading: {
    color: "#47745B",
    padding: 20,
  },

  empty: {
    textAlign: "center",
    background: "white",
    padding: 40,
    borderRadius: 12,
  },

  orderGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
    gap: 20,
    alignItems: "stretch",
  },

  orderCard: {
    background: "white",
    padding: 22,
    borderRadius: 14,
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
    display: "flex",
    flexDirection: "column",
    boxSizing: "border-box",
    minWidth: 0,
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    borderBottom: "1px solid #E5EAE5",
    paddingBottom: 15,
  },

  orderHeading: {
    color: "#173F35",
    margin: "0 0 9px",
    fontSize: 17,
  },

  typeBadge: {
    display: "inline-block",
    padding: "5px 9px",
    borderRadius: 5,
    fontSize: 10,
    fontWeight: "bold",
    letterSpacing: 0.4,
  },

  dealerBadge: {
    background: "#E1ECFF",
    color: "#2455A4",
  },

  customerBadge: {
    background: "#E7F0E8",
    color: "#173F35",
  },

  status: {
    padding: "6px 12px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: "bold",
    textTransform: "capitalize",
  },

  pending: {
    background: "#FFF2D9",
    color: "#9A6700",
  },

  confirmed: {
    background: "#E1ECFF",
    color: "#2455A4",
  },

  delivered: {
    background: "#E7F0E8",
    color: "#173F35",
  },

  cancelled: {
    background: "#FBE5E3",
    color: "#A33D35",
  },

  inProgress: {
    background: "#F0E7FF",
    color: "#7042A0",
  },

  sectionTitle: {
    color: "#173F35",
    marginTop: 18,
    marginBottom: 10,
    fontSize: 14,
  },

  details: {
    lineHeight: 1.6,
    overflowWrap: "anywhere",
    fontSize: 13,
  },

  // DEALER MAP LOCATION STYLES
  locationBox: {
    background: "#F0F6F1",
    border: "1px solid #D6E4D8",
    borderRadius: 10,
    padding: 14,
    marginTop: 14,
    overflowWrap: "anywhere",
  },

  locationHeading: {
    color: "#173F35",
    fontSize: 14,
    margin: "0 0 12px",
  },

  locationText: {
    color: "#405448",
    fontSize: 12,
    lineHeight: 1.6,
    margin: "7px 0",
    overflowWrap: "anywhere",
  },

  mapButton: {
    display: "inline-block",
    background: "#173F35",
    color: "white",
    padding: "10px 14px",
    borderRadius: 7,
    textDecoration: "none",
    fontSize: 12,
    fontWeight: "bold",
    marginTop: 8,
  },

  locationMissing: {
    color: "#9A6700",
    fontSize: 12,
    lineHeight: 1.5,
  },

  paymentBox: {
    background: "#F5F8F4",
    border: "1px solid #DFE8DE",
    borderRadius: 10,
    padding: 14,
    marginTop: 16,
  },

  paymentHeading: {
    color: "#173F35",
    fontSize: 14,
    margin: "0 0 12px",
  },

  paymentRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    padding: "7px 0",
    borderBottom: "1px solid #E5EAE5",
    fontSize: 12,
  },

  paymentBadge: {
    padding: "5px 9px",
    borderRadius: 5,
    fontWeight: "bold",
    fontSize: 10,
  },

  paymentPaid: {
    background: "#DDF3E3",
    color: "#287A49",
  },

  paymentPending: {
    background: "#FFF2D9",
    color: "#9A6700",
  },

  paymentFailed: {
    background: "#FBE5E3",
    color: "#A33D35",
  },

  paymentUnknown: {
    background: "#EAEDEA",
    color: "#647067",
  },

  reference: {
    overflowWrap: "anywhere",
    textAlign: "right",
  },

  cancellationBox: {
    background: "#FFF4F2",
    border: "1px solid #F0D4D0",
    borderRadius: 9,
    padding: 12,
    marginTop: 12,
    color: "#A33D35",
    fontSize: 12,
  },

  item: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    padding: "11px 0",
    borderBottom: "1px solid #EDF0ED",
  },

  itemInfo: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
    fontSize: 13,
  },

  itemMeta: {
    color: "#849187",
    fontSize: 11,
  },

  itemPrice: {
    color: "#47745B",
    whiteSpace: "nowrap",
    fontSize: 13,
  },

  noItems: {
    color: "#849187",
    fontSize: 12,
  },

  totalBox: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    borderTop: "1px solid #E5EBDD",
    paddingTop: 16,
    marginTop: 15,
    color: "#173F35",
    fontWeight: "bold",
    fontSize: 15,
  },

  statusSection: {
    marginTop: "auto",
    paddingTop: 20,
  },

  label: {
    display: "block",
    fontWeight: "bold",
    marginBottom: 9,
    fontSize: 13,
  },

  select: {
    width: "100%",
    padding: 12,
    border: "1px solid #D9E1D9",
    borderRadius: 8,
    background: "white",
    cursor: "pointer",
    boxSizing: "border-box",
  },

  updating: {
    color: "#47745B",
    fontSize: 12,
  },
};

export default Orders;
