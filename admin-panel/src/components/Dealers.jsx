
import { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase";

function Dealers() {
  const [dealers, setDealers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [updatingId, setUpdatingId] = useState("");

  // Load registered dealers
  useEffect(() => {
    let active = true;

    getDocs(collection(db, "users"))
      .then((snapshot) => {
        if (!active) return;

        const data = snapshot.docs
          .map((item) => ({
            id: item.id,
            ...item.data(),
          }))
          .filter((user) => user.role === "dealer");

        setDealers(data);
      })
      .catch((error) => {
        if (active) {
          setMessage("Could not load dealers: " + error.message);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  // Refresh dealer list
  const loadDealers = async () => {
    setLoading(true);
    setMessage("");

    try {
      const snapshot = await getDocs(collection(db, "users"));

      const data = snapshot.docs
        .map((item) => ({
          id: item.id,
          ...item.data(),
        }))
        .filter((user) => user.role === "dealer");

      setDealers(data);
    } catch (error) {
      setMessage("Could not refresh dealers: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Approve or reject dealer
  const updateDealerStatus = async (dealerId, status) => {
    const action = status === "approved" ? "approve" : "reject";

    const confirmed = window.confirm(
      `Are you sure you want to ${action} this dealer?`
    );

    if (!confirmed) return;

    setUpdatingId(dealerId);
    setMessage("");

    try {
      await updateDoc(doc(db, "users", dealerId), {
        status,
      });

      setDealers((previous) =>
        previous.map((dealer) =>
          dealer.id === dealerId
            ? { ...dealer, status }
            : dealer
        )
      );

      setMessage(
        `Dealer ${status === "approved" ? "approved" : "rejected"} successfully!`
      );
    } catch (error) {
      console.log(error);
      setMessage("Could not update dealer: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

  const pendingCount = dealers.filter(
    (dealer) => !dealer.status || dealer.status === "pending"
  ).length;

  const approvedCount = dealers.filter(
    (dealer) => dealer.status === "approved"
  ).length;

  const rejectedCount = dealers.filter(
    (dealer) => dealer.status === "rejected"
  ).length;

  return (
    <div style={styles.page}>
      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Dealer Management</h1>
          <p style={styles.subtitle}>
            Manage dealer registrations and account approvals.
          </p>
        </div>

        <button
          style={styles.refreshButton}
          onClick={loadDealers}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh Dealers"}
        </button>
      </div>

      {/* Statistics */}
      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <h2>{dealers.length}</h2>
          <p>Total Dealers</p>
        </div>

        <div style={styles.statCard}>
          <h2>{pendingCount}</h2>
          <p>Pending</p>
        </div>

        <div style={styles.statCard}>
          <h2>{approvedCount}</h2>
          <p>Approved</p>
        </div>

        <div style={styles.statCard}>
          <h2>{rejectedCount}</h2>
          <p>Rejected</p>
        </div>
      </div>

      {message && <p style={styles.message}>{message}</p>}

      {/* Dealer List */}
      <h2 style={styles.sectionHeading}>
        Registered Dealers
      </h2>

      {loading ? (
        <p>Loading dealers...</p>
      ) : dealers.length === 0 ? (
        <div style={styles.empty}>
          <h3>No dealers registered yet</h3>
          <p>New dealer registrations will appear here.</p>
        </div>
      ) : (
        <div style={styles.dealerGrid}>
          {dealers.map((dealer) => {
            const status = dealer.status || "pending";

            return (
              <div key={dealer.id} style={styles.dealerCard}>
                <div style={styles.cardHeader}>
                  <h3>
                    {dealer.name || dealer.fullName || "Unnamed Dealer"}
                  </h3>

                  <span
                    style={{
                      ...styles.badge,
                      ...(status === "approved"
                        ? styles.approved
                        : status === "rejected"
                        ? styles.rejected
                        : styles.pending),
                    }}
                  >
                    {status}
                  </span>
                </div>

                <div style={styles.details}>
                  <p>
                    <strong>Email:</strong>{" "}
                    {dealer.email || "Not available"}
                  </p>

                  <p>
                    <strong>Phone:</strong>{" "}
                    {dealer.phone || dealer.mobile || "Not available"}
                  </p>

                  <p>
                    <strong>Address:</strong>{" "}
                    {dealer.address || "Not available"}
                  </p>

                  <p>
                    <strong>Dealer ID:</strong>{" "}
                    {dealer.id}
                  </p>
                </div>

                {status !== "approved" && (
                  <button
                    style={styles.approveButton}
                    disabled={updatingId === dealer.id}
                    onClick={() =>
                      updateDealerStatus(dealer.id, "approved")
                    }
                  >
                    {updatingId === dealer.id
                      ? "Please wait..."
                      : "Approve Dealer"}
                  </button>
                )}

                {status !== "rejected" && (
                  <button
                    style={styles.rejectButton}
                    disabled={updatingId === dealer.id}
                    onClick={() =>
                      updateDealerStatus(dealer.id, "rejected")
                    }
                  >
                    Reject Dealer
                  </button>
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
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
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
  },

  empty: {
    background: "white",
    padding: 40,
    borderRadius: 12,
    textAlign: "center",
  },

  dealerGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 20,
    alignItems: "stretch",
  },

  dealerCard: {
    background: "white",
    padding: 22,
    borderRadius: 12,
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
    boxSizing: "border-box",
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    borderBottom: "1px solid #E5EAE5",
    paddingBottom: 12,
  },

  badge: {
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

  approved: {
    background: "#E7F0E8",
    color: "#173F35",
  },

  rejected: {
    background: "#FBE5E3",
    color: "#A33D35",
  },

  details: {
    lineHeight: 1.6,
    overflowWrap: "anywhere",
    flex: 1,
  },

  approveButton: {
    width: "100%",
    padding: 12,
    marginTop: 15,
    background: "#173F35",
    color: "white",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer",
  },

  rejectButton: {
    width: "100%",
    padding: 12,
    marginTop: 10,
    background: "#A33D35",
    color: "white",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer",
  },
};

export default Dealers;
