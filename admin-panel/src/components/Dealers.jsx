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

  const stats = [
    { label: "Total Dealers", value: dealers.length, accent: "#173F35" },
    { label: "Pending", value: pendingCount, accent: "#C58B32" },
    { label: "Approved", value: approvedCount, accent: "#47745B" },
    { label: "Rejected", value: rejectedCount, accent: "#A33D35" },
  ];

  // Visual only: errors are shown in red, successes in green
  const isErrorMessage = message.startsWith("Could not");

  return (
    <div style={styles.page}>
      {/* Hover / focus / disabled states (not possible with inline styles) */}
      <style>{css}</style>

      {/* Header */}
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Dealer Management</h1>
          <p style={styles.subtitle}>
            Manage dealer registrations and account approvals.
          </p>
        </div>

        <button
          type="button"
          className="dl-btn dl-refresh"
          style={styles.refreshButton}
          onClick={loadDealers}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh Dealers"}
        </button>
      </div>

      {/* Statistics */}
      <div style={styles.statsGrid}>
        {stats.map((item) => (
          <div
            key={item.label}
            className="dl-card"
            style={{ ...styles.statCard, borderTopColor: item.accent }}
          >
            <h2 style={{ ...styles.statNumber, color: item.accent }}>
              {item.value}
            </h2>
            <p style={styles.statLabel}>{item.label}</p>
          </div>
        ))}
      </div>

      {message && (
        <p
          role="status"
          style={{
            ...styles.message,
            ...(isErrorMessage ? styles.messageError : styles.messageSuccess),
          }}
        >
          {message}
        </p>
      )}

      {/* Dealer List */}
      <h2 style={styles.sectionHeading}>
        Registered Dealers
        {!loading && <span style={styles.countPill}>{dealers.length}</span>}
      </h2>

      {loading ? (
        <p style={styles.loadingText}>Loading dealers...</p>
      ) : dealers.length === 0 ? (
        <div style={styles.empty}>
          <div style={styles.emptyIcon} aria-hidden="true">
            🤝
          </div>
          <h3 style={styles.emptyTitle}>No dealers registered yet</h3>
          <p style={styles.emptyText}>
            New dealer registrations will appear here.
          </p>
        </div>
      ) : (
        <div style={styles.dealerGrid}>
          {dealers.map((dealer) => {
            const status = dealer.status || "pending";

            return (
              <div key={dealer.id} className="dl-card" style={styles.dealerCard}>
                <div style={styles.cardHeader}>
                  <h3 style={styles.dealerName}>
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
                  <p style={styles.detailRow}>
                    <strong style={styles.detailLabel}>Email</strong>
                    <span style={styles.detailValue}>
                      {dealer.email || "Not available"}
                    </span>
                  </p>

                  <p style={styles.detailRow}>
                    <strong style={styles.detailLabel}>Phone</strong>
                    <span style={styles.detailValue}>
                      {dealer.phone || dealer.mobile || "Not available"}
                    </span>
                  </p>

                  <p style={styles.detailRow}>
                    <strong style={styles.detailLabel}>Address</strong>
                    <span style={styles.detailValue}>
                      {dealer.address || "Not available"}
                    </span>
                  </p>

                  <p style={styles.detailRow}>
                    <strong style={styles.detailLabel}>Dealer ID</strong>
                    <span style={{ ...styles.detailValue, ...styles.mono }}>
                      {dealer.id}
                    </span>
                  </p>
                </div>

                {status !== "approved" && (
                  <button
                    type="button"
                    className="dl-btn dl-approve"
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
                    type="button"
                    className="dl-btn dl-reject"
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

const css = `
  .dl-card {
    transition: transform 0.18s ease, box-shadow 0.18s ease;
  }
  .dl-card:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgba(23, 63, 53, 0.10) !important;
  }
  .dl-btn {
    transition: background 0.18s ease, transform 0.12s ease, opacity 0.18s ease;
  }
  .dl-btn:hover:not(:disabled) { transform: translateY(-1px); }
  .dl-btn:active:not(:disabled) { transform: translateY(0); }
  .dl-refresh:hover:not(:disabled) { background: #1F4D41 !important; }
  .dl-approve:hover:not(:disabled) { background: #1F4D41 !important; }
  .dl-reject:hover:not(:disabled) { background: #8E322B !important; }
  .dl-btn:disabled { opacity: 0.6; cursor: not-allowed !important; }
  .dl-btn:focus-visible {
    outline: 3px solid rgba(71, 116, 91, 0.45);
    outline-offset: 2px;
  }
`;

const styles = {
  page: {
    minHeight: "100vh",
    padding: "30px 5% 50px",
    background: "#F5F0E5",
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    color: "#24352D",
    boxSizing: "border-box",
    WebkitFontSmoothing: "antialiased",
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
    fontSize: "clamp(26px, 4vw, 34px)",
    fontWeight: 800,
    letterSpacing: -0.4,
    margin: "0 0 8px",
  },

  subtitle: {
    color: "#849187",
    margin: 0,
    fontSize: 15,
  },

  refreshButton: {
    background: "#173F35",
    color: "white",
    padding: "12px 22px",
    border: "none",
    borderRadius: 10,
    cursor: "pointer",
    fontWeight: 700,
    fontSize: 14,
    fontFamily: "inherit",
    boxShadow: "0 4px 12px rgba(23, 63, 53, 0.25)",
  },

  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 18,
    marginBottom: 32,
  },

  statCard: {
    background: "white",
    padding: "20px 22px",
    borderRadius: 14,
    border: "1px solid #EAE5DA",
    borderTop: "4px solid #173F35",
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
  },

  statNumber: {
    fontSize: 30,
    fontWeight: 800,
    margin: "0 0 4px",
    letterSpacing: -0.5,
  },

  statLabel: {
    color: "#849187",
    margin: 0,
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: 0.3,
  },

  sectionHeading: {
    color: "#173F35",
    fontSize: 20,
    fontWeight: 800,
    margin: "0 0 20px",
    display: "flex",
    alignItems: "center",
    gap: 10,
  },

  countPill: {
    background: "#E7F0E8",
    color: "#173F35",
    fontSize: 12,
    fontWeight: 700,
    padding: "3px 10px",
    borderRadius: 20,
  },

  message: {
    fontWeight: 600,
    fontSize: 14,
    padding: "12px 16px",
    borderRadius: 10,
    margin: "0 0 24px",
  },

  messageSuccess: {
    color: "#2F5D43",
    background: "#E7F0E8",
    border: "1px solid #CFE0D2",
  },

  messageError: {
    color: "#A33D35",
    background: "#FBE5E3",
    border: "1px solid #F0C9C5",
  },

  loadingText: {
    color: "#849187",
    fontSize: 14,
  },

  empty: {
    background: "white",
    padding: "50px 40px",
    borderRadius: 16,
    border: "1px solid #EAE5DA",
    textAlign: "center",
  },

  emptyIcon: {
    width: 72,
    height: 72,
    borderRadius: "50%",
    background: "#EEF4EE",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 32,
  },

  emptyTitle: {
    color: "#173F35",
    fontSize: 18,
    fontWeight: 800,
    margin: "16px 0 6px",
  },

  emptyText: {
    color: "#849187",
    fontSize: 14,
    margin: 0,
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
    borderRadius: 16,
    border: "1px solid #EAE5DA",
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
    borderBottom: "1px solid #EAEEEA",
    paddingBottom: 14,
  },

  dealerName: {
    color: "#173F35",
    fontSize: 17,
    fontWeight: 800,
    margin: 0,
  },

  badge: {
    padding: "5px 12px",
    borderRadius: 20,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: 0.6,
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
    paddingTop: 6,
    overflowWrap: "anywhere",
    flex: 1,
  },

  detailRow: {
    display: "flex",
    flexDirection: "column",
    gap: 2,
    margin: "12px 0 0",
  },

  detailLabel: {
    color: "#849187",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: 0.6,
    textTransform: "uppercase",
  },

  detailValue: {
    color: "#24352D",
    fontSize: 14,
    fontWeight: 600,
    lineHeight: 1.5,
  },

  mono: {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
    fontSize: 12,
    fontWeight: 500,
    color: "#5C6B62",
  },

  approveButton: {
    width: "100%",
    padding: 12,
    marginTop: 18,
    background: "#173F35",
    color: "white",
    border: "none",
    borderRadius: 10,
    fontWeight: 700,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
  },

  rejectButton: {
    width: "100%",
    padding: 12,
    marginTop: 10,
    background: "#A33D35",
    color: "white",
    border: "none",
    borderRadius: 10,
    fontWeight: 700,
    fontSize: 14,
    fontFamily: "inherit",
    cursor: "pointer",
  },
};

export default Dealers;