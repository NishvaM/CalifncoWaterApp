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

  // Styling only: pick the message tone (does not affect behaviour)
  const isError = /^could not|failed|already closed/i.test(message);

  return (
    <div className="sv">
      <style>{css}</style>

      {/* Header */}
      <header className="sv-header">
        <div>
          <h1>Service Management</h1>
          <p>View and manage customer service requests.</p>
        </div>

        <button
          className="sv-btn sv-btn-primary sv-refresh"
          onClick={loadRequests}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </header>

      {/* Statistics */}
      <div className="sv-stats">
        <div className="sv-stat">
          <p>Total Requests</p>
          <h2>{requests.length}</h2>
        </div>

        <div className="sv-stat s-pending">
          <p>Pending</p>
          <h2>{pending}</h2>
        </div>

        <div className="sv-stat s-progress">
          <p>In Progress</p>
          <h2>{inProgress}</h2>
        </div>

        <div className="sv-stat s-completed">
          <p>Completed</p>
          <h2>{completed}</h2>
        </div>

        <div className="sv-stat s-cancelled">
          <p>Cancelled</p>
          <h2>{cancelled}</h2>
        </div>
      </div>

      {message && (
        <p
          className={`sv-message ${isError ? "is-error" : "is-ok"}`}
          role="status"
        >
          {message}
        </p>
      )}

      {/* Requests */}
      <h2 className="sv-section">Customer Requests</h2>

      {loading ? (
        <p className="sv-loading">Loading service requests...</p>
      ) : requests.length === 0 ? (
        <div className="sv-empty">
          <h3>No service requests yet</h3>
          <p>Customer service bookings will appear here.</p>
        </div>
      ) : (
        <div className="sv-grid">
          {requests.map((request) => {
            const status = (
              request.status || "pending"
            ).toLowerCase();

            const isClosed = [
              "completed",
              "cancelled",
            ].includes(status);

            const pillClass =
              status === "completed"
                ? "p-completed"
                : status === "cancelled"
                ? "p-cancelled"
                : status === "in progress"
                ? "p-progress"
                : "p-pending";

            return (
              <article key={request.id} className="sv-card">
                <div className="sv-card-head">
                  <h3>
                    {request.customerName ||
                      request.name ||
                      "Customer"}
                  </h3>
                  <span className={`sv-pill ${pillClass}`}>
                    {status}
                  </span>
                </div>

                <dl className="sv-details">
                  <div>
                    <dt>Phone</dt>
                    <dd>{request.phone || "Not available"}</dd>
                  </div>

                  <div>
                    <dt>Service</dt>
                    <dd>
                      {request.serviceType ||
                        request.service ||
                        "Not specified"}
                    </dd>
                  </div>

                  <div>
                    <dt>Address</dt>
                    <dd>{request.address || "Not available"}</dd>
                  </div>

                  <div>
                    <dt>Date</dt>
                    <dd>{request.date || "Not specified"}</dd>
                  </div>

                  <div>
                    <dt>Description</dt>
                    <dd>
                      {request.description ||
                        request.notes ||
                        "No description"}
                    </dd>
                  </div>
                </dl>

                {/* Completion information */}
                {status === "completed" && (
                  <div className="sv-completed">
                    ✓ Service Completed
                    <p>
                      Confirmed by:{" "}
                      {request.completedBy || "Admin"}
                    </p>
                  </div>
                )}

                {/* Status controls */}
                {!isClosed && (
                  <div className="sv-controls">
                    <label htmlFor={`status-${request.id}`}>
                      Update Status
                    </label>

                    <select
                      id={`status-${request.id}`}
                      value={status}
                      disabled={updatingId === request.id}
                      onChange={(e) =>
                        updateStatus(
                          request.id,
                          e.target.value
                        )
                      }
                    >
                      <option value="pending">Pending</option>
                      <option value="in progress">
                        In Progress
                      </option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>

                    <button
                      className="sv-btn sv-btn-success"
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
                  </div>
                )}

                {updatingId === request.id && (
                  <p className="sv-updating">Updating...</p>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

const css = `
.sv {
  --green-900: #173F35;
  --green-600: #47745B;
  --red-600: #A33D35;
  --amber-700: #9A6700;
  --blue-600: #2766A3;
  --ink: #24352D;
  --muted: #6B7A71;
  --line: #E1E7E1;
  --surface: #FFFFFF;
  --canvas: #F4F2EB;
  min-height: 100vh;
  padding: 40px clamp(16px, 4vw, 48px) 64px;
  background: var(--canvas);
  color: var(--ink);
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
  line-height: 1.5;
  box-sizing: border-box;
}
.sv *, .sv *::before, .sv *::after { box-sizing: border-box; }
.sv > * { max-width: 1400px; margin-left: auto; margin-right: auto; }

.sv-header {
  display: flex; justify-content: space-between; align-items: center;
  flex-wrap: wrap; gap: 16px; margin-bottom: 28px;
}
.sv-header h1 {
  margin: 0 0 6px;
  font-size: clamp(26px, 3.5vw, 36px);
  font-weight: 700; letter-spacing: -0.02em; color: var(--green-900);
}
.sv-header p { margin: 0; color: var(--muted); font-size: 15px; }

/* Buttons */
.sv-btn {
  font: inherit; font-size: 14px; font-weight: 600;
  padding: 11px 18px; border: 1px solid transparent; border-radius: 8px;
  cursor: pointer; transition: background .15s;
}
.sv-btn:focus-visible { outline: 3px solid rgba(71, 116, 91, 0.35); outline-offset: 2px; }
.sv-btn:disabled { opacity: .6; cursor: not-allowed; }
.sv-btn-primary { background: var(--green-900); color: #fff; }
.sv-btn-primary:hover:not(:disabled) { background: #0F2D25; }
.sv-btn-success { width: 100%; background: var(--green-600); color: #fff; }
.sv-btn-success:hover:not(:disabled) { background: #3A634B; }

/* Stats */
.sv-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 16px; margin-bottom: 32px;
}
.sv-stat {
  background: var(--surface);
  border: 1px solid var(--line);
  border-left: 4px solid var(--green-900);
  border-radius: 12px;
  padding: 16px 20px;
  box-shadow: 0 1px 2px rgba(23, 63, 53, 0.05);
}
.sv-stat p { margin: 0; font-size: 13.5px; color: var(--muted); }
.sv-stat h2 {
  margin: 4px 0 0; font-size: 30px; font-weight: 700;
  letter-spacing: -0.02em; color: var(--ink);
}
.sv-stat.s-pending { border-left-color: var(--amber-700); }
.sv-stat.s-progress { border-left-color: var(--blue-600); }
.sv-stat.s-completed { border-left-color: var(--green-600); }
.sv-stat.s-cancelled { border-left-color: var(--red-600); }

.sv-message {
  margin: 0 auto 20px; padding: 10px 14px; border-radius: 8px;
  font-size: 14px; font-weight: 600; overflow-wrap: anywhere;
}
.sv-message.is-ok { background: #E7F0EA; color: var(--green-600); }
.sv-message.is-error { background: #F9E8E6; color: var(--red-600); }

.sv-section {
  margin-top: 0; margin-bottom: 16px;
  font-size: 19px; font-weight: 650; color: var(--green-900);
}
.sv-loading { color: var(--muted); }
.sv-empty {
  padding: 48px 20px; text-align: center;
  background: var(--surface); border: 1px dashed #CFD8CF; border-radius: 12px;
}
.sv-empty h3 { margin: 0 0 6px; color: var(--green-900); }
.sv-empty p { margin: 0; color: var(--muted); }

/* Request cards */
.sv-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 20px; align-items: stretch;
}
.sv-card {
  display: flex; flex-direction: column;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 20px;
  box-shadow: 0 1px 2px rgba(23, 63, 53, 0.05);
  overflow-wrap: anywhere;
}
.sv-card-head {
  display: flex; align-items: flex-start; justify-content: space-between;
  gap: 12px; padding-bottom: 14px; border-bottom: 1px solid var(--line);
}
.sv-card-head h3 {
  margin: 0; font-size: 17px; font-weight: 650; color: var(--green-900);
}
.sv-pill {
  flex-shrink: 0; padding: 3px 11px; border-radius: 999px;
  font-size: 12px; font-weight: 600; text-transform: capitalize;
}
.sv-pill.p-pending { background: #FBF1DC; color: var(--amber-700); }
.sv-pill.p-progress { background: #E3EEF8; color: var(--blue-600); }
.sv-pill.p-completed { background: #E7F0EA; color: var(--green-600); }
.sv-pill.p-cancelled { background: #F9E8E6; color: var(--red-600); }

.sv-details { margin: 14px 0 0; display: grid; gap: 10px; }
.sv-details div { display: grid; grid-template-columns: 88px 1fr; gap: 10px; font-size: 14px; }
.sv-details dt { color: var(--muted); }
.sv-details dd { margin: 0; font-weight: 500; }

.sv-completed {
  margin-top: 16px; padding: 12px 14px; border-radius: 8px;
  background: #E7F0EA; color: var(--green-600); font-weight: 600; font-size: 14px;
}
.sv-completed p { margin: 2px 0 0; font-size: 12.5px; font-weight: 400; }

.sv-controls {
  margin-top: auto; padding-top: 18px;
}
.sv-controls label {
  display: block; margin-bottom: 6px; font-size: 13.5px; font-weight: 600;
}
.sv-controls select {
  width: 100%; padding: 10px 12px; font: inherit; font-size: 14px;
  color: var(--ink); background: #FCFDFC;
  border: 1px solid #CFD8CF; border-radius: 8px;
}
.sv-controls select:focus {
  outline: none; border-color: var(--green-600);
  box-shadow: 0 0 0 3px rgba(71, 116, 91, 0.18);
}
.sv-controls select:disabled { opacity: .6; cursor: not-allowed; }
.sv-controls .sv-btn { margin-top: 12px; }

.sv-updating { margin: 10px 0 0; font-size: 13px; color: var(--muted); }

@media (max-width: 480px) {
  .sv-header .sv-refresh { width: 100%; }
  .sv-details div { grid-template-columns: 1fr; gap: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .sv * { transition: none !important; }
}
`;

export default Services;