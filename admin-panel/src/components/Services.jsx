
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
  serverTimestamp,
} from "firebase/firestore";

import { db } from "../firebase";

function Services() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  // Load service requests (used by Refresh button)
  const loadRequests = async () => {
    setLoading(true);
    setMessage("");

    try {
      const snapshot = await getDocs(
        collection(db, "serviceRequests")
      );

      const data = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));

      data.sort((a, b) => {
        const dateA = a.createdAt?.toMillis?.() || 0;
        const dateB = b.createdAt?.toMillis?.() || 0;
        return dateB - dateA;
      });

      setRequests(data);
    } catch (error) {
      console.log(error);
      setMessage(
        "Could not load service requests: " + error.message
      );
    } finally {
      setLoading(false);
    }
  };

  // Initial fetch without calling a state-updating function directly
  // inside the effect body
  useEffect(() => {
    let active = true;

    const fetchRequests = async () => {
      try {
        const snapshot = await getDocs(
          collection(db, "serviceRequests")
        );

        if (!active) return;

        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));

        data.sort((a, b) => {
          const dateA = a.createdAt?.toMillis?.() || 0;
          const dateB = b.createdAt?.toMillis?.() || 0;
          return dateB - dateA;
        });

        setRequests(data);
      } catch (error) {
        if (active) {
          console.log(error);
          setMessage(
            "Could not load service requests: " + error.message
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    fetchRequests();

    return () => {
      active = false;
    };
  }, []);

  // Update service status
  const updateStatus = async (requestId, status) => {
    const request = requests.find(
      (item) => item.id === requestId
    );

    if (!request) return;

    if (
      ["completed", "cancelled"].includes(
        (request.status || "pending").toLowerCase()
      )
    ) {
      setMessage("This service request is already closed.");
      return;
    }

    setUpdatingId(requestId);
    setMessage("");

    try {
      const updateData = {
        status,
      };

      if (status === "completed") {
        updateData.completedAt = serverTimestamp();
        updateData.completedBy = "admin";
      }

      await updateDoc(
        doc(db, "serviceRequests", requestId),
        updateData
      );

      setRequests((previous) =>
        previous.map((item) =>
          item.id === requestId
            ? {
                ...item,
                ...updateData,
                status,
                completedBy:
                  status === "completed"
                    ? "admin"
                    : item.completedBy,
              }
            : item
        )
      );

      setMessage(
        status === "completed"
          ? "Service marked as completed successfully!"
          : "Service status updated successfully!"
      );
    } catch (error) {
      console.log(error);
      setMessage("Update failed: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

  // Statistics
  const pending = requests.filter(
    (item) => !item.status || item.status === "pending"
  ).length;

  const inProgress = requests.filter(
    (item) => item.status === "in progress"
  ).length;

  const completed = requests.filter(
    (item) => item.status === "completed"
  ).length;

  const cancelled = requests.filter(
    (item) => item.status === "cancelled"
  ).length;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Service Management</h1>
          <p style={styles.subtitle}>
            View and manage customer service requests.
          </p>
        </div>

        <button
          style={styles.refreshButton}
          onClick={loadRequests}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {/* Statistics */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <h2>{requests.length}</h2>
          <p>Total Requests</p>
        </div>

        <div style={styles.statCard}>
          <h2>{pending}</h2>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h2>{inProgress}</h2>
          <p>In Progress</p>
        </div>

        <div style={styles.statCard}>
          <h2>{completed}</h2>
          <p>Completed</p>
        </div>

        <div style={styles.statCard}>
          <h2>{cancelled}</h2>
          <p>Cancelled</p>
        </div>
      </div>

      {message && (
        <p style={styles.message}>{message}</p>
      )}

      {/* Requests */}
      <h2 style={styles.sectionHeading}>
        Customer Requests
      </h2>

      {loading ? (
        <p>Loading service requests...</p>
      ) : requests.length === 0 ? (
        <div style={styles.empty}>
          <h3>No service requests yet</h3>
          <p>
            Customer service bookings will appear here.
          </p>
        </div>
      ) : (
        <div style={styles.requestGrid}>
          {requests.map((request) => {
            const status = (
              request.status || "pending"
            ).toLowerCase();

            const isClosed = [
              "completed",
              "cancelled",
            ].includes(status);

            return (
              <div
                key={request.id}
                style={styles.requestCard}
              >
                <h3 style={styles.customerName}>
                  {request.customerName ||
                    request.name ||
                    "Customer"}
                </h3>

                <p>
                  <strong>Phone:</strong>{" "}
                  {request.phone || "Not available"}
                </p>

                <p>
                  <strong>Service:</strong>{" "}
                  {request.serviceType ||
                    request.service ||
                    "Not specified"}
                </p>

                <p>
                  <strong>Address:</strong>{" "}
                  {request.address || "Not available"}
                </p>

                <p>
                  <strong>Date:</strong>{" "}
                  {request.date || "Not specified"}
                </p>

                <p>
                  <strong>Description:</strong>{" "}
                  {request.description ||
                    request.notes ||
                    "No description"}
                </p>

                <p>
                  <strong>Current Status:</strong>{" "}
                  <span
                    style={{
                      ...styles.status,
                      ...(status === "completed"
                        ? styles.completedStatus
                        : status === "cancelled"
                        ? styles.cancelledStatus
                        : status === "in progress"
                        ? styles.progressStatus
                        : styles.pendingStatus),
                    }}
                  >
                    {status}
                  </span>
                </p>

                {/* Completion information */}
                {status === "completed" && (
                  <div style={styles.completedBox}>
                    ✓ Service Completed
                    <p style={styles.completedBy}>
                      Confirmed by:{" "}
                      {request.completedBy || "Admin"}
                    </p>
                  </div>
                )}

                {/* Status controls */}
                {!isClosed && (
                  <>
                    <label style={styles.label}>
                      Update Status
                    </label>

                    <select
                      style={styles.select}
                      value={status}
                      disabled={updatingId === request.id}
                      onChange={(e) =>
                        updateStatus(
                          request.id,
                          e.target.value
                        )
                      }
                    >
                      <option value="pending">
                        Pending
                      </option>
                      <option value="in progress">
                        In Progress
                      </option>
                      <option value="completed">
                        Completed
                      </option>
                      <option value="cancelled">
                        Cancelled
                      </option>
                    </select>

                    <button
                      style={styles.completeButton}
                      disabled={updatingId === request.id}
                      onClick={() =>
                        updateStatus(
                          request.id,
                          "completed"
                        )
                      }
                    >
                      {updatingId === request.id
                        ? "Updating..."
                        : "✓ Mark as Completed"}
                    </button>
                  </>
                )}

                {updatingId === request.id && (
                  <p style={styles.updating}>
                    Updating...
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "25px 5% 45px",
    background: "#F5F0E5",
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
    marginBottom: 30,
  },

  heading: {
    color: "#173F35",
    fontSize: "clamp(28px, 4vw, 36px)",
    margin: "0 0 8px",
  },

  subtitle: {
    color: "#849187",
    margin: 0,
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

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
    gap: 18,
    marginBottom: 35,
  },

  statCard: {
    background: "white",
    padding: 22,
    borderRadius: 12,
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
  },

  sectionHeading: {
    color: "#173F35",
    marginBottom: 20,
  },

  message: {
    color: "#47745B",
    fontWeight: "bold",
    overflowWrap: "anywhere",
  },

  empty: {
    background: "white",
    padding: 40,
    borderRadius: 12,
    textAlign: "center",
  },

  requestGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 20,
    alignItems: "stretch",
  },

  requestCard: {
    background: "white",
    padding: 22,
    borderRadius: 12,
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
    overflowWrap: "anywhere",
  },

  customerName: {
    color: "#173F35",
    marginTop: 0,
  },

  status: {
    fontWeight: "bold",
    textTransform: "capitalize",
  },

  pendingStatus: {
    color: "#9A6700",
  },

  progressStatus: {
    color: "#2766A3",
  },

  completedStatus: {
    color: "#47745B",
  },

  cancelledStatus: {
    color: "#A33D35",
  },

  label: {
    display: "block",
    marginTop: 18,
    marginBottom: 8,
    fontWeight: "bold",
  },

  select: {
    width: "100%",
    padding: 12,
    border: "1px solid #D9E1D9",
    borderRadius: 8,
    background: "white",
  },

  completeButton: {
    width: "100%",
    padding: 12,
    marginTop: 12,
    border: "none",
    borderRadius: 8,
    background: "#47745B",
    color: "white",
    fontWeight: "bold",
    cursor: "pointer",
  },

  completedBox: {
    background: "#E8F2E9",
    color: "#47745B",
    padding: 13,
    borderRadius: 8,
    fontWeight: "bold",
    marginTop: 15,
  },

  completedBy: {
    fontSize: 12,
    fontWeight: "normal",
    marginBottom: 0,
  },

  updating: {
    color: "#849187",
    fontSize: 13,
  },
};

export default Services;
