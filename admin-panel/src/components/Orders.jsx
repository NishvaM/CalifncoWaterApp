import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  runTransaction,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

// EMAILJS CONFIGURATION
const EMAILJS_SERVICE_ID = "service_6ci2loi";
const EMAILJS_TEMPLATE_ID = "template_rwctzus";
const EMAILJS_PUBLIC_KEY = "E3i5vbN2MUvY8nF8V";

const sendStatusEmail = async (order, newStatus) => {
  try {
    const email = order.customerEmail || order.email;
    if (!email) return false;

    const response = await fetch(
      "https://api.emailjs.com/api/v1.0/email/send",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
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
            total_amount: Number(order.total || 0).toLocaleString("en-IN"),
          },
        }),
      }
    );

    return response.ok;
  } catch (error) {
    console.log("Email sending error:", error);
    return false;
  }
};

const sendStatusPushNotification = async (order, newStatus) => {
  try {
    if (!order.userId) return false;

    const userSnapshot = await getDoc(doc(db, "users", order.userId));
    if (!userSnapshot.exists()) return false;

    const expoPushToken = userSnapshot.data().expoPushToken;
    if (!expoPushToken) return false;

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
    return Boolean(response.ok && result.success);
  } catch (error) {
    console.log("Push notification error:", error);
    return false;
  }
};

const getDeliveryLocation = (order) => {
  const location = order.deliveryLocation;
  if (!location) return null;

  const latitude = Number(location.latitude);
  const longitude = Number(location.longitude);

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    address: location.address || order.address || "Address not available",
    latitude,
    longitude,
    mapUrl: `https://www.google.com/maps?q=${latitude},${longitude}`,
  };
};

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");

  const sortOrders = (data) =>
    data.sort((a, b) => {
      const dateA = a.createdAt?.toMillis?.() || 0;
      const dateB = b.createdAt?.toMillis?.() || 0;
      return dateB - dateA;
    });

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
        if (active) {
          setMessage("Could not load orders: " + error.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchOrders();
    return () => {
      active = false;
    };
  }, []);

  const isDealerOrder = (order) =>
    order.role === "dealer" || order.orderType === "bulk";

  const updateStatus = async (id, newStatus) => {
    const currentOrder = orders.find((order) => order.id === id);
    if (!currentOrder) return;

    const oldStatus = (currentOrder.status || "pending").toLowerCase();
    if (oldStatus === newStatus.toLowerCase()) return;

    if (newStatus.toLowerCase() === "cancelled") {
      const confirmed = window.confirm(
        `Cancel Order #${id.slice(0, 8)}? This will notify the customer.`
      );
      if (!confirmed) return;
    }

    setUpdatingId(id);
    setMessage("");

    try {
      const updateData = {
        status: newStatus,
        statusUpdatedAt: serverTimestamp(),
      };

      if (newStatus === "cancelled") {
        updateData.cancelledBy = "admin";
        updateData.cancelledAt = serverTimestamp();
      }

      await updateDoc(doc(db, "orders", id), updateData);

      // Restore product stock when admin cancels an order
      if (newStatus.toLowerCase() === "cancelled" && oldStatus !== "cancelled") {
        for (const item of currentOrder.items || []) {
          const productId = item.productId || item.id;
          const qty = Math.max(0, Number(item.quantity || 0));
          if (!productId || qty <= 0) continue;
          try {
            const productRef = doc(db, "products", String(productId));
            await runTransaction(db, async (tx) => {
              const snap = await tx.get(productRef);
              if (!snap.exists()) return;
              const currentStock = Math.max(0, Number(snap.data().stock ?? 0));
              tx.update(productRef, {
                stock: currentStock + qty,
                updatedAt: serverTimestamp(),
              });
            });
          } catch (stockErr) {
            console.log("Admin stock restore skipped:", stockErr);
          }
        }
      }

      setOrders((previous) =>
        previous.map((order) =>
          order.id === id
            ? {
                ...order,
                status: newStatus,
                ...(newStatus === "cancelled" ? { cancelledBy: "admin" } : {}),
              }
            : order
        )
      );

      const [emailSent, notificationSent] = await Promise.all([
        sendStatusEmail(currentOrder, newStatus),
        sendStatusPushNotification(currentOrder, newStatus),
      ]);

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
      setMessage("Could not update status: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

  const updatePaymentStatus = async (orderId, nextPaymentStatus) => {
    setUpdatingId(orderId);
    setMessage("");

    try {
      await updateDoc(doc(db, "orders", orderId), {
        paymentStatus: nextPaymentStatus,
        paymentUpdatedAt: serverTimestamp(),
      });

      setOrders((previous) =>
        previous.map((order) =>
          order.id === orderId
            ? { ...order, paymentStatus: nextPaymentStatus }
            : order
        )
      );

      setMessage(`Payment marked as ${nextPaymentStatus.toUpperCase()}.`);
    } catch (error) {
      setMessage("Could not update payment status: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

  const formatDate = (timestamp) => {
    if (!timestamp?.toDate) return "Date unavailable";
    return timestamp.toDate().toLocaleString("en-IN");
  };

  const getBadgeClass = (status) => {
    switch ((status || "pending").toLowerCase()) {
      case "delivered":
      case "completed":
        return "is-delivered";
      case "confirmed":
      case "in progress":
        return "is-confirmed";
      case "cancelled":
      case "rejected":
        return "is-cancelled";
      default:
        return "is-pending";
    }
  };

  const getPaymentMethod = (order) => {
    const method = (
      order.paymentMethod ||
      order.paymentMode ||
      ""
    ).toLowerCase();

    if (method === "online_razorpay" || method === "online") {
      return "Online Payment (Razorpay)";
    }
    if (method === "cash_on_delivery" || method === "cod") {
      return "Cash on Delivery";
    }
    if (method === "online_demo" || method === "demo") {
      return "Online Payment (Demo)";
    }
    return method ? method.replace(/_/g, " ") : "Not available";
  };

  const getPaymentStatus = (order) => {
    const status = (order.paymentStatus || "").toLowerCase();

    if (status === "paid" || status === "success") {
      return { label: "PAID", cls: "is-paid" };
    }
    if (status === "pending" || status === "unpaid") {
      return { label: "PENDING", cls: "is-pending" };
    }
    if (status === "failed") {
      return { label: "FAILED", cls: "is-failed" };
    }
    return { label: "N/A", cls: "is-neutral" };
  };

  const pendingCount = orders.filter(
    (order) => (order.status || "pending").toLowerCase() === "pending"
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
  const activeRevenue = orders
    .filter((order) => (order.status || "").toLowerCase() !== "cancelled")
    .reduce((sum, order) => sum + Number(order.total || 0), 0);

  const filteredOrders = orders.filter((order) => {
    const status = (order.status || "pending").toLowerCase();
    const dealer = isDealerOrder(order);

    if (statusFilter !== "all" && status !== statusFilter) return false;
    if (typeFilter === "dealer" && !dealer) return false;
    if (typeFilter === "customer" && dealer) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const hay = [
      order.id,
      order.customerName,
      order.name,
      order.dealerName,
      order.phone,
      order.customerEmail,
      order.email,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return hay.includes(q);
  });

  const isError = /^could not/i.test(message);

  return (
    <div>
      <style>{css}</style>

      <header className="cf-page-head">
        <div>
          <span className="cf-eyebrow">Fulfillment &amp; Billing</span>
          <h1 className="cf-page-title">Orders Management</h1>
          <p className="cf-page-sub">
            Manage retail customer orders, wholesale dealer orders, map pins,
            and payment states.
          </p>
        </div>

        <button
          type="button"
          className="cf-btn cf-btn-primary"
          onClick={loadOrders}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Orders"}
        </button>
      </header>

      {/* KPI Strip */}
      <div className="cf-stats-row">
        <div className="cf-stat-tile" style={{ "--tile-accent": "#173F35" }}>
          <div className="cf-stat-value">
            ₹{activeRevenue.toLocaleString("en-IN")}
          </div>
          <div className="cf-stat-label">Active Volume</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#173F35" }}>
          <div className="cf-stat-value">{orders.length}</div>
          <div className="cf-stat-label">Total Orders</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#47745B" }}>
          <div className="cf-stat-value">{customerCount}</div>
          <div className="cf-stat-label">Customer Orders</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#235899" }}>
          <div className="cf-stat-value">{dealerCount}</div>
          <div className="cf-stat-label">Dealer Orders</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A36808" }}>
          <div className="cf-stat-value">{pendingCount}</div>
          <div className="cf-stat-label">Pending</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#235899" }}>
          <div className="cf-stat-value">{confirmedCount}</div>
          <div className="cf-stat-label">Confirmed</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#226B42" }}>
          <div className="cf-stat-value">{deliveredCount}</div>
          <div className="cf-stat-label">Delivered</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A33D35" }}>
          <div className="cf-stat-value">{cancelledCount}</div>
          <div className="cf-stat-label">Cancelled</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#226B42" }}>
          <div className="cf-stat-value">{paidCount}</div>
          <div className="cf-stat-label">Paid Orders</div>
        </div>
      </div>

      {message && (
        <div
          className={`cf-alert ${isError ? "is-error" : "is-ok"}`}
          role="status"
        >
          {message}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="cf-toolbar">
        <input
          type="search"
          className="cf-search"
          placeholder="Search order ID, customer, shop, phone, email..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="cf-pills">
          {["all", "pending", "confirmed", "delivered", "cancelled"].map(
            (st) => (
              <button
                key={st}
                type="button"
                className={`cf-pill ${statusFilter === st ? "is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "All Statuses" : st}
              </button>
            )
          )}
        </div>

        <select
          className="cf-select"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
        >
          <option value="all">All Order Types</option>
          <option value="customer">Customer Orders</option>
          <option value="dealer">Dealer Orders</option>
        </select>
      </div>

      {/* Orders Grid */}
      {loading && orders.length === 0 ? (
        <div className="cf-empty">
          <h3>Loading orders...</h3>
          <p>Fetching latest orders from Firestore.</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="cf-empty">
          <div className="cf-empty-icon">🛒</div>
          <h3>No orders found</h3>
          <p>
            {orders.length === 0
              ? "Customer and dealer orders will appear here."
              : "No orders match your current search or filter."}
          </p>
          {orders.length > 0 && (
            <button
              type="button"
              className="cf-btn cf-btn-secondary"
              style={{ marginTop: 14 }}
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("all");
                setTypeFilter("all");
              }}
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : (
        <div className="cf-card-grid">
          {filteredOrders.map((order) => {
            const dealer = isDealerOrder(order);
            const status = (order.status || "pending").toLowerCase();
            const isClosed = ["delivered", "cancelled"].includes(status);
            const payment = getPaymentStatus(order);
            const location = getDeliveryLocation(order);

            return (
              <article key={order.id} className="cf-card om-card">
                <div className="om-card-head">
                  <div>
                    <div className="om-id">Order #{order.id.slice(0, 8)}</div>
                    <span
                      className={`om-type ${
                        dealer ? "is-dealer" : "is-customer"
                      }`}
                    >
                      {dealer ? "Wholesale / Dealer" : "Customer Order"}
                    </span>
                  </div>

                  <span className={`cf-badge ${getBadgeClass(status)}`}>
                    {status}
                  </span>
                </div>

                {/* Party details */}
                <div className="om-section">
                  <div className="om-section-title">
                    {dealer ? "Dealer Details" : "Customer Details"}
                  </div>

                  <dl className="om-dl">
                    {dealer ? (
                      <>
                        <div>
                          <dt>Shop Name</dt>
                          <dd>{order.dealerName || "Not available"}</dd>
                        </div>
                        <div>
                          <dt>Contact</dt>
                          <dd>
                            {order.contactPerson ||
                              order.customerName ||
                              order.name ||
                              "Not available"}
                          </dd>
                        </div>
                      </>
                    ) : (
                      <div>
                        <dt>Customer</dt>
                        <dd>
                          {order.customerName || order.name || "Not available"}
                        </dd>
                      </div>
                    )}

                    <div>
                      <dt>Phone</dt>
                      <dd>{order.phone || "Not available"}</dd>
                    </div>

                    {(order.customerEmail || order.email) && (
                      <div>
                        <dt>Email</dt>
                        <dd>{order.customerEmail || order.email}</dd>
                      </div>
                    )}

                    <div>
                      <dt>Address</dt>
                      <dd>
                        {order.address ||
                          order.deliveryLocation?.address ||
                          "Not available"}
                      </dd>
                    </div>

                    {dealer && (
                      <div>
                        <dt>GST</dt>
                        <dd>{order.gstNumber || "Not provided"}</dd>
                      </div>
                    )}

                    {(order.orderNotes || order.notes) && (
                      <div>
                        <dt>Notes</dt>
                        <dd>{order.orderNotes || order.notes}</dd>
                      </div>
                    )}

                    <div>
                      <dt>Placed</dt>
                      <dd>{formatDate(order.createdAt)}</dd>
                    </div>
                  </dl>
                </div>

                {/* Map Pin */}
                {location ? (
                  <div className="om-pin-box">
                    <div className="om-pin-head">
                      <span>
                        📍 {dealer ? "Dealer" : "Customer"} Map Pin
                      </span>
                      <a
                        href={location.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="om-map-link"
                      >
                        Open Maps ↗
                      </a>
                    </div>
                    <p className="om-pin-coords">
                      {location.latitude.toFixed(5)},{" "}
                      {location.longitude.toFixed(5)}
                    </p>
                  </div>
                ) : (
                  dealer && (
                    <div className="om-pin-missing">
                      Map pin was not attached to this dealer order.
                    </div>
                  )
                )}

                {/* Payment */}
                <div className="om-pay-box">
                  <div className="om-pay-row">
                    <span>Payment Method</span>
                    <strong>{getPaymentMethod(order)}</strong>
                  </div>
                  <div className="om-pay-row">
                    <span>Payment Status</span>
                    <span className={`cf-badge ${payment.cls}`}>
                      {payment.label}
                    </span>
                  </div>
                  {order.paymentReference && (
                    <div className="om-pay-row">
                      <span>Reference</span>
                      <code className="om-ref">{order.paymentReference}</code>
                    </div>
                  )}

                  {(order.paymentMethod === "cash_on_delivery" ||
                    order.paymentMode === "cash_on_delivery") &&
                    status !== "cancelled" && (
                      <button
                        type="button"
                        className="cf-btn cf-btn-secondary om-cod-btn"
                        disabled={updatingId === order.id}
                        onClick={() =>
                          updatePaymentStatus(
                            order.id,
                            payment.label === "PAID" ? "pending" : "paid"
                          )
                        }
                      >
                        {payment.label === "PAID"
                          ? "Mark COD as Pending"
                          : "Mark COD as Paid"}
                      </button>
                    )}
                </div>

                {/* Cancellation box */}
                {status === "cancelled" && (
                  <div className="om-cancel-box">
                    <strong>Cancelled</strong> by{" "}
                    {order.cancelledBy === "dealer"
                      ? "Dealer"
                      : order.cancelledBy === "customer"
                      ? "Customer"
                      : "Admin / System"}
                    {order.cancelledAt
                      ? ` · ${formatDate(order.cancelledAt)}`
                      : ""}
                  </div>
                )}

                {/* Line items */}
                <div className="om-section">
                  <div className="om-section-title">
                    Items ({(order.items || []).length})
                  </div>

                  {(order.items || []).length === 0 ? (
                    <p className="om-empty-items">No items recorded.</p>
                  ) : (
                    <div className="om-items">
                      {(order.items || []).map((item, idx) => (
                        <div key={`${order.id}-${idx}`} className="om-item">
                          <div>
                            <div className="om-item-name">
                              {item.name || "Product"}
                            </div>
                            <div className="om-item-meta">
                              {item.category || "General"} · Qty{" "}
                              {item.quantity || 1}
                            </div>
                          </div>
                          <div className="om-item-price">
                            ₹
                            {(
                              (Number(item.price) || 0) *
                              (Number(item.quantity) || 1)
                            ).toLocaleString("en-IN")}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Total + Status Control */}
                <div className="om-footer">
                  <div className="om-total">
                    <span>Order Total</span>
                    <strong>
                      ₹{Number(order.total || 0).toLocaleString("en-IN")}
                    </strong>
                  </div>

                  <label className="om-status-label" htmlFor={`st-${order.id}`}>
                    Order Status
                  </label>
                  <select
                    id={`st-${order.id}`}
                    className="cf-select om-status-select"
                    value={status}
                    disabled={updatingId === order.id || isClosed}
                    onChange={(e) => updateStatus(order.id, e.target.value)}
                  >
                    <option value="pending">Pending</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="delivered">Delivered</option>
                    <option value="cancelled">Cancelled</option>
                  </select>

                  {updatingId === order.id && (
                    <p className="om-updating">
                      Saving status &amp; notifying customer...
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const css = `
.om-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.om-card-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--cf-line);
}

.om-id {
  font-size: 16px;
  font-weight: 800;
  color: var(--cf-forest);
  font-variant-numeric: tabular-nums;
}

.om-type {
  display: inline-block;
  margin-top: 6px;
  padding: 3px 9px;
  border-radius: 6px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.om-type.is-customer {
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
}
.om-type.is-dealer {
  background: var(--cf-blue-bg);
  color: var(--cf-blue);
}

.om-section-title {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--cf-sage);
  margin-bottom: 8px;
}

.om-dl {
  margin: 0;
  display: grid;
  gap: 6px;
}
.om-dl div {
  display: grid;
  grid-template-columns: 78px 1fr;
  gap: 8px;
  font-size: 13px;
}
.om-dl dt {
  color: var(--cf-muted);
  font-weight: 600;
}
.om-dl dd {
  margin: 0;
  color: var(--cf-ink);
  font-weight: 500;
}

.om-pin-box {
  background: var(--cf-surface-alt);
  border: 1px solid var(--cf-line);
  border-radius: 11px;
  padding: 11px 13px;
}
.om-pin-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--cf-forest);
}
.om-map-link {
  padding: 5px 10px;
  border-radius: 7px;
  background: var(--cf-forest);
  color: #ffffff;
  font-size: 11.5px;
  font-weight: 700;
  text-decoration: none;
}
.om-map-link:hover {
  background: var(--cf-forest-hover);
}
.om-pin-coords {
  margin-top: 4px;
  font-family: var(--cf-mono);
  font-size: 11.5px;
  color: var(--cf-muted);
}
.om-pin-missing {
  padding: 9px 12px;
  border-radius: 9px;
  background: var(--cf-amber-bg);
  color: var(--cf-amber);
  font-size: 12px;
  font-weight: 600;
}

.om-pay-box {
  background: var(--cf-cream-soft);
  border: 1px solid #e6e3d8;
  border-radius: 11px;
  padding: 12px 13px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.om-pay-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}
.om-pay-row span:first-child {
  color: var(--cf-muted);
  font-weight: 600;
}
.om-ref {
  font-family: var(--cf-mono);
  font-size: 11px;
  background: #eceae0;
  padding: 2px 6px;
  border-radius: 5px;
}
.om-cod-btn {
  margin-top: 4px;
  width: 100%;
  padding: 8px 12px;
  font-size: 12px;
}

.om-cancel-box {
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--cf-red-bg);
  color: var(--cf-red);
  font-size: 12.5px;
}

.om-items {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.om-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid #eef2ee;
}
.om-item:last-child {
  padding-bottom: 0;
  border-bottom: 0;
}
.om-item-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--cf-ink);
}
.om-item-meta {
  font-size: 11.5px;
  color: var(--cf-muted);
}
.om-item-price {
  font-size: 13px;
  font-weight: 700;
  color: var(--cf-forest);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.om-empty-items {
  font-size: 12.5px;
  color: var(--cf-muted);
}

.om-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--cf-line);
}
.om-total {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}
.om-total span {
  font-size: 13px;
  font-weight: 700;
  color: var(--cf-muted);
}
.om-total strong {
  font-size: 18px;
  font-weight: 800;
  color: var(--cf-forest);
  font-variant-numeric: tabular-nums;
}
.om-status-label {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--cf-muted);
  margin-bottom: 6px;
}
.om-status-select {
  width: 100%;
}
.om-updating {
  margin-top: 6px;
  font-size: 12px;
  color: var(--cf-sage);
  font-weight: 600;
}
`;

export default Orders;
