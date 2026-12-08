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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const sortRequests = (data) =>
    data.sort((a, b) => {
      const dateA = a.createdAt?.toMillis?.() || 0;
      const dateB = b.createdAt?.toMillis?.() || 0;
      return dateB - dateA;
    });

  const loadRequests = async () => {
    setLoading(true);
    setMessage("");

    try {
      const snapshot = await getDocs(collection(db, "serviceRequests"));
      const data = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data(),
      }));
      setRequests(sortRequests(data));
    } catch (error) {
      setMessage("Could not load service requests: " + error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    const fetchRequests = async () => {
      try {
        const snapshot = await getDocs(collection(db, "serviceRequests"));
        if (!active) return;

        const data = snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }));
        setRequests(sortRequests(data));
      } catch (error) {
        if (active) {
          setMessage("Could not load service requests: " + error.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchRequests();
    return () => {
      active = false;
    };
  }, []);

  const updateStatus = async (requestId, status) => {
    const request = requests.find((item) => item.id === requestId);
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
      const updateData = { status };

      if (status === "completed") {
        updateData.completedAt = serverTimestamp();
        updateData.completedBy = "admin";
      }

      await updateDoc(doc(db, "serviceRequests", requestId), updateData);

      setRequests((previous) =>
        previous.map((item) =>
          item.id === requestId
            ? {
                ...item,
                ...updateData,
                status,
                completedBy:
                  status === "completed" ? "admin" : item.completedBy,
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
      setMessage("Update failed: " + error.message);
    } finally {
      setUpdatingId("");
    }
  };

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

  const isError = /^could not|failed|already closed/i.test(message);

  const filteredRequests = requests.filter((request) => {
    const st = (request.status || "pending").toLowerCase();
    if (statusFilter !== "all" && st !== statusFilter) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const hay = [
      request.customerName,
      request.name,
      request.phone,
      request.serviceType,
      request.service,
      request.address,
      request.id,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return hay.includes(q);
  });

  return (
    <div>
      <style>{css}</style>

      <header className="cf-page-head">
        <div>
          <span className="cf-eyebrow">Field Operations</span>
          <h1 className="cf-page-title">Service Management</h1>
          <p className="cf-page-sub">
            Schedule and track maintenance, installation, and filter replacement
            requests.
          </p>
        </div>

        <button
          type="button"
          className="cf-btn cf-btn-primary"
          onClick={loadRequests}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Requests"}
        </button>
      </header>

      <div className="cf-stats-row">
        <div className="cf-stat-tile" style={{ "--tile-accent": "#173F35" }}>
          <div className="cf-stat-value">{requests.length}</div>
          <div className="cf-stat-label">Total Requests</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A36808" }}>
          <div className="cf-stat-value">{pending}</div>
          <div className="cf-stat-label">Pending</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#235899" }}>
          <div className="cf-stat-value">{inProgress}</div>
          <div className="cf-stat-label">In Progress</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#226B42" }}>
          <div className="cf-stat-value">{completed}</div>
          <div className="cf-stat-label">Completed</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A33D35" }}>
          <div className="cf-stat-value">{cancelled}</div>
          <div className="cf-stat-label">Cancelled</div>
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

      <div className="cf-toolbar">
        <input
          type="search"
          className="cf-search"
          placeholder="Search customer, phone, service type, address..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="cf-pills">
          {["all", "pending", "in progress", "completed", "cancelled"].map(
            (st) => (
              <button
                key={st}
                type="button"
                className={`cf-pill ${statusFilter === st ? "is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "all" ? "All" : st}
              </button>
            )
          )}
        </div>
      </div>

      {loading ? (
        <div className="cf-empty">
          <h3>Loading service requests...</h3>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="cf-empty">
          <div className="cf-empty-icon">🔧</div>
          <h3>
            {requests.length === 0
              ? "No service requests yet"
              : "No matching requests"}
          </h3>
          <p>
            {requests.length === 0
              ? "Customer service bookings will appear here."
              : "Try adjusting your search or status filter."}
          </p>
        </div>
      ) : (
        <div className="cf-card-grid">
          {filteredRequests.map((request) => {
            const status = (request.status || "pending").toLowerCase();
            const isClosed = ["completed", "cancelled"].includes(status);

            const badgeClass =
              status === "completed"
                ? "is-completed"
                : status === "cancelled"
                ? "is-cancelled"
                : status === "in progress"
                ? "is-progress"
                : "is-pending";

            return (
              <article key={request.id} className="cf-card sv-card">
                <div className="sv-head">
                  <div>
                    <span className="sv-type-tag">
                      {request.serviceType ||
                        request.service ||
                        "Service Request"}
                    </span>
                    <h3>
                      {request.customerName || request.name || "Customer"}
                    </h3>
                  </div>

                  <span className={`cf-badge ${badgeClass}`}>{status}</span>
                </div>

                <dl className="sv-dl">
                  <div>
                    <dt>Phone</dt>
                    <dd>{request.phone || "Not available"}</dd>
                  </div>
                  <div>
                    <dt>Date</dt>
                    <dd>{request.date || "Not specified"}</dd>
                  </div>
                  <div>
                    <dt>Address</dt>
                    <dd>{request.address || "Not available"}</dd>
                  </div>
                  <div>
                    <dt>Details</dt>
                    <dd>
                      {request.description ||
                        request.notes ||
                        "No description provided"}
                    </dd>
                  </div>
                </dl>

                {status === "completed" && (
                  <div className="sv-completed">
                    ✓ Completed · Confirmed by {request.completedBy || "Admin"}
                  </div>
                )}

                {!isClosed && (
                  <div className="sv-controls">
                    <label htmlFor={`status-${request.id}`}>
                      Update Status
                    </label>

                    <div className="sv-control-row">
                      <select
                        id={`status-${request.id}`}
                        className="cf-select"
                        style={{ flex: 1 }}
                        value={status}
                        disabled={updatingId === request.id}
                        onChange={(e) =>
                          updateStatus(request.id, e.target.value)
                        }
                      >
                        <option value="pending">Pending</option>
                        <option value="in progress">In Progress</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                      </select>

                      <button
                        type="button"
                        className="cf-btn cf-btn-success"
                        disabled={updatingId === request.id}
                        onClick={() => updateStatus(request.id, "completed")}
                      >
                        {updatingId === request.id ? "Saving..." : "✓ Complete"}
                      </button>
                    </div>
                  </div>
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
.sv-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-wrap: anywhere;
}

.sv-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 13px;
  border-bottom: 1px solid var(--cf-line);
}

.sv-type-tag {
  display: inline-block;
  margin-bottom: 5px;
  padding: 3px 9px;
  border-radius: 6px;
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.sv-head h3 {
  font-size: 16.5px;
  font-weight: 800;
}

.sv-dl {
  margin: 0;
  display: grid;
  gap: 8px;
  flex: 1;
}

.sv-dl div {
  display: grid;
  grid-template-columns: 74px 1fr;
  gap: 8px;
  font-size: 13.5px;
}

.sv-dl dt {
  color: var(--cf-muted);
  font-weight: 600;
}

.sv-dl dd {
  margin: 0;
  color: var(--cf-ink);
  font-weight: 500;
}

.sv-completed {
  padding: 11px 13px;
  border-radius: 10px;
  background: var(--cf-green-bg);
  color: var(--cf-green);
  font-size: 13px;
  font-weight: 700;
}

.sv-controls {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--cf-line);
}

.sv-controls label {
  display: block;
  font-size: 11.5px;
  font-weight: 700;
  color: var(--cf-muted);
  margin-bottom: 7px;
}

.sv-control-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
`;

export default Services;
