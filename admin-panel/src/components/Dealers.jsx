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
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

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

  const updateDealerStatus = async (dealerId, status) => {
    const action = status === "approved" ? "approve" : "reject";
    const confirmed = window.confirm(
      `Are you sure you want to ${action} this dealer?`
    );
    if (!confirmed) return;

    setUpdatingId(dealerId);
    setMessage("");

    try {
      await updateDoc(doc(db, "users", dealerId), { status });

      setDealers((previous) =>
        previous.map((dealer) =>
          dealer.id === dealerId ? { ...dealer, status } : dealer
        )
      );

      setMessage(
        `Dealer ${status === "approved" ? "approved" : "rejected"} successfully!`
      );
    } catch (error) {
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

  const filteredDealers = dealers.filter((dealer) => {
    const st = (dealer.status || "pending").toLowerCase();
    if (statusFilter !== "all" && st !== statusFilter) return false;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;

    const hay = [
      dealer.name,
      dealer.fullName,
      dealer.shopName,
      dealer.email,
      dealer.phone,
      dealer.mobile,
      dealer.id,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return hay.includes(q);
  });

  const isErrorMessage = message.startsWith("Could not");

  return (
    <div>
      <style>{css}</style>

      <header className="cf-page-head">
        <div>
          <span className="cf-eyebrow">Partner Network</span>
          <h1 className="cf-page-title">Dealer Management</h1>
          <p className="cf-page-sub">
            Review wholesale dealer applications, shop details, and account
            approvals.
          </p>
        </div>

        <button
          type="button"
          className="cf-btn cf-btn-primary"
          onClick={loadDealers}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Dealers"}
        </button>
      </header>

      <div className="cf-stats-row">
        <div className="cf-stat-tile" style={{ "--tile-accent": "#173F35" }}>
          <div className="cf-stat-value">{dealers.length}</div>
          <div className="cf-stat-label">Total Dealers</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A36808" }}>
          <div className="cf-stat-value">{pendingCount}</div>
          <div className="cf-stat-label">Pending Review</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#226B42" }}>
          <div className="cf-stat-value">{approvedCount}</div>
          <div className="cf-stat-label">Approved</div>
        </div>
        <div className="cf-stat-tile" style={{ "--tile-accent": "#A33D35" }}>
          <div className="cf-stat-value">{rejectedCount}</div>
          <div className="cf-stat-label">Rejected</div>
        </div>
      </div>

      {message && (
        <div
          role="status"
          className={`cf-alert ${isErrorMessage ? "is-error" : "is-ok"}`}
        >
          {message}
        </div>
      )}

      <div className="cf-toolbar">
        <input
          type="search"
          className="cf-search"
          placeholder="Search dealer name, shop, email, phone..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />

        <div className="cf-pills">
          {["all", "pending", "approved", "rejected"].map((st) => (
            <button
              key={st}
              type="button"
              className={`cf-pill ${statusFilter === st ? "is-active" : ""}`}
              onClick={() => setStatusFilter(st)}
            >
              {st === "all" ? "All" : st}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="cf-empty">
          <h3>Loading dealers...</h3>
        </div>
      ) : filteredDealers.length === 0 ? (
        <div className="cf-empty">
          <div className="cf-empty-icon">🤝</div>
          <h3>
            {dealers.length === 0
              ? "No dealers registered yet"
              : "No matching dealers"}
          </h3>
          <p>
            {dealers.length === 0
              ? "New dealer registrations will appear here."
              : "Try adjusting your search or status filter."}
          </p>
        </div>
      ) : (
        <div className="cf-card-grid">
          {filteredDealers.map((dealer) => {
            const status = (dealer.status || "pending").toLowerCase();
            const badgeClass =
              status === "approved"
                ? "is-approved"
                : status === "rejected"
                ? "is-rejected"
                : "is-pending";
            const displayName =
              dealer.name || dealer.fullName || "Unnamed Dealer";

            return (
              <article key={dealer.id} className="cf-card dl-card">
                <div className="dl-head">
                  <div className="dl-identity">
                    <div className="dl-avatar">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <h3 className="dl-name">{displayName}</h3>
                      <span className="dl-id">{dealer.id.slice(0, 12)}…</span>
                    </div>
                  </div>

                  <span className={`cf-badge ${badgeClass}`}>{status}</span>
                </div>

                <dl className="dl-dl">
                  {dealer.shopName && (
                    <div>
                      <dt>Shop</dt>
                      <dd>{dealer.shopName}</dd>
                    </div>
                  )}
                  {dealer.gstNumber && (
                    <div>
                      <dt>GST</dt>
                      <dd>{dealer.gstNumber}</dd>
                    </div>
                  )}
                  <div>
                    <dt>Email</dt>
                    <dd>{dealer.email || "Not available"}</dd>
                  </div>
                  <div>
                    <dt>Phone</dt>
                    <dd>{dealer.phone || dealer.mobile || "Not available"}</dd>
                  </div>
                  <div>
                    <dt>Address</dt>
                    <dd>{dealer.address || "Not available"}</dd>
                  </div>
                </dl>

                <div className="dl-actions">
                  {status !== "approved" && (
                    <button
                      type="button"
                      className="cf-btn cf-btn-primary"
                      style={{ flex: 1 }}
                      disabled={updatingId === dealer.id}
                      onClick={() => updateDealerStatus(dealer.id, "approved")}
                    >
                      {updatingId === dealer.id
                        ? "Updating..."
                        : "Approve Dealer"}
                    </button>
                  )}

                  {status !== "rejected" && (
                    <button
                      type="button"
                      className="cf-btn cf-btn-danger-outline"
                      style={{ flex: 1 }}
                      disabled={updatingId === dealer.id}
                      onClick={() => updateDealerStatus(dealer.id, "rejected")}
                    >
                      Reject
                    </button>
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
.dl-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow-wrap: anywhere;
}

.dl-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 12px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--cf-line);
}

.dl-identity {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.dl-avatar {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
  font-size: 17px;
  font-weight: 800;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.dl-name {
  font-size: 16px;
  font-weight: 800;
  color: var(--cf-forest);
}

.dl-id {
  display: block;
  margin-top: 2px;
  font-family: var(--cf-mono);
  font-size: 11.5px;
  color: var(--cf-muted);
}

.dl-dl {
  margin: 0;
  display: grid;
  gap: 8px;
  flex: 1;
}

.dl-dl div {
  display: grid;
  grid-template-columns: 74px 1fr;
  gap: 8px;
  font-size: 13.5px;
}

.dl-dl dt {
  color: var(--cf-muted);
  font-weight: 600;
}

.dl-dl dd {
  margin: 0;
  color: var(--cf-ink);
  font-weight: 500;
}

.dl-actions {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--cf-line);
  display: flex;
  gap: 10px;
}
`;

export default Dealers;
