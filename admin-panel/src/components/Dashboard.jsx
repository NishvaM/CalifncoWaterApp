function SectionIcon({ name }) {
  switch (name) {
    case "products":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case "orders":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case "dealers":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "customers":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
    case "revenue":
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="1" x2="12" y2="23" />
          <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
        </svg>
      );
    default:
      return (
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
  }
}

const Dashboard = ({ onNavigate, stats, onRefresh }) => {
  const menuItems = [
    {
      title: "Orders & Fulfillment",
      key: "orders",
      description:
        "Track customer & bulk dealer orders, map pins, Razorpay status, and dispatch.",
      badge:
        stats.pendingOrders > 0 ? `${stats.pendingOrders} pending` : null,
      tone: "amber",
    },
    {
      title: "Product Catalog",
      key: "products",
      description:
        "Add new purifiers, upload Cloudinary photos, adjust retail/dealer prices & stock.",
      badge: `${stats.products ?? 0} items`,
      tone: "green",
    },
    {
      title: "Dealer Network",
      key: "dealers",
      description:
        "Review wholesale dealer applications, GST details, and account approvals.",
      badge:
        stats.pendingDealers > 0
          ? `${stats.pendingDealers} awaiting review`
          : null,
      tone: "amber",
    },
    {
      title: "Service Requests",
      key: "services",
      description:
        "Manage maintenance, repair, installation, and filter replacement bookings.",
      badge:
        stats.pendingServices > 0 ? `${stats.pendingServices} open` : null,
      tone: "blue",
    },
  ];

  const summary = [
    {
      label: "Active Order Volume",
      value: `₹${Number(stats.revenue || 0).toLocaleString("en-IN")}`,
      icon: "revenue",
      accent: "#173F35",
      sub: "Excluding cancelled orders",
    },
    {
      label: "Total Orders",
      value: stats.orders ?? 0,
      icon: "orders",
      accent: "#235899",
      sub: `${stats.pendingOrders ?? 0} pending action`,
    },
    {
      label: "Catalog Products",
      value: stats.products ?? 0,
      icon: "products",
      accent: "#47745B",
      sub: "Synced to mobile app",
    },
    {
      label: "Customers",
      value: stats.customers ?? 0,
      icon: "customers",
      accent: "#3E6B53",
      sub: "Registered retail accounts",
    },
    {
      label: "Dealers",
      value: stats.dealers ?? 0,
      icon: "dealers",
      accent: "#A36808",
      sub: `${stats.pendingDealers ?? 0} pending approval`,
    },
  ];

  const totalAlerts =
    (stats.pendingOrders || 0) +
    (stats.pendingDealers || 0) +
    (stats.pendingServices || 0);

  return (
    <div className="db-root">
      <style>{css}</style>

      {/* Hero Banner */}
      <section className="db-hero">
        <div className="db-hero-copy">
          <span className="db-hero-pill">
            {totalAlerts > 0
              ? `${totalAlerts} item(s) need attention`
              : "All operations up to date"}
          </span>
          <h1>Welcome to Califnco Operations</h1>
          <p>
            Monitor live orders, wholesale dealer approvals, inventory, and
            customer service bookings from one unified workspace.
          </p>
        </div>

        <div className="db-hero-actions">
          <button
            type="button"
            className="db-hero-btn is-primary"
            onClick={() => onNavigate("orders")}
          >
            Review Orders →
          </button>
          <button
            type="button"
            className="db-hero-btn is-ghost"
            onClick={onRefresh}
          >
            ↻ Sync Metrics
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <section aria-label="Business summary" className="db-stats">
        {summary.map((item) => (
          <div
            className="db-stat"
            key={item.label}
            style={{ "--accent-color": item.accent }}
          >
            <div className="db-stat-top">
              <span className="db-stat-icon" aria-hidden="true">
                <SectionIcon name={item.icon} />
              </span>
              <span className="db-stat-label">{item.label}</span>
            </div>
            <div className="db-stat-num">{item.value}</div>
            <div className="db-stat-sub">{item.sub}</div>
          </div>
        ))}
      </section>

      {/* Management Modules */}
      <div className="db-section-head">
        <div>
          <h2>Management Modules</h2>
          <p>Jump directly into any operational queue.</p>
        </div>
      </div>

      <section aria-label="Management sections" className="db-menu">
        {menuItems.map((item) => (
          <button
            key={item.key}
            type="button"
            className="db-card"
            onClick={() => onNavigate(item.key)}
          >
            <div className="db-card-top">
              <span className="db-card-icon" aria-hidden="true">
                <SectionIcon name={item.key} />
              </span>
              {item.badge && (
                <span className={`db-card-badge is-${item.tone}`}>
                  {item.badge}
                </span>
              )}
            </div>

            <h3>{item.title}</h3>
            <p>{item.description}</p>

            <span className="db-card-link">
              Open Module <span aria-hidden="true">→</span>
            </span>
          </button>
        ))}
      </section>

      <footer className="db-footer">CALIFNCO WATER SOLUTIONS · © 2026</footer>
    </div>
  );
};

const css = `
.db-hero {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 24px;
  padding: clamp(24px, 3.5vw, 36px);
  border-radius: 22px;
  color: #ffffff;
  background:
    radial-gradient(circle at 88% 18%, rgba(127, 209, 160, 0.2), transparent 44%),
    linear-gradient(135deg, #173f35 0%, #102d25 100%);
  box-shadow: var(--cf-shadow-md);
  margin-bottom: 24px;
}

.db-hero-copy {
  max-width: 620px;
}

.db-hero-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.12);
  border: 1px solid rgba(255, 255, 255, 0.18);
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #bfead0;
  margin-bottom: 12px;
}

.db-hero h1 {
  color: #ffffff;
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 800;
  letter-spacing: -0.02em;
  line-height: 1.15;
}

.db-hero p {
  margin-top: 8px;
  font-size: 14.5px;
  line-height: 1.6;
  color: rgba(232, 241, 234, 0.82);
}

.db-hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.db-hero-btn {
  padding: 11px 18px;
  border-radius: 11px;
  border: 1px solid transparent;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.14s ease, background-color 0.15s ease;
}

.db-hero-btn:hover {
  transform: translateY(-1px);
}

.db-hero-btn.is-primary {
  background: var(--cf-cream);
  color: var(--cf-forest);
}

.db-hero-btn.is-primary:hover {
  background: #ffffff;
}

.db-hero-btn.is-ghost {
  background: rgba(255, 255, 255, 0.1);
  border-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.db-hero-btn.is-ghost:hover {
  background: rgba(255, 255, 255, 0.18);
}

/* Stats */
.db-stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
  gap: 16px;
  margin-bottom: 32px;
}

.db-stat {
  background: var(--cf-surface);
  border: 1px solid var(--cf-line);
  border-radius: 16px;
  padding: 18px 20px;
  box-shadow: var(--cf-shadow-xs);
  position: relative;
  overflow: hidden;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}

.db-stat::after {
  content: "";
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--accent-color, var(--cf-forest));
}

.db-stat:hover {
  transform: translateY(-2px);
  box-shadow: var(--cf-shadow-sm);
}

.db-stat-top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.db-stat-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: var(--cf-sage-soft);
  color: var(--accent-color, var(--cf-forest));
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.db-stat-label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--cf-muted);
}

.db-stat-num {
  margin-top: 14px;
  font-size: 28px;
  font-weight: 800;
  letter-spacing: -0.025em;
  color: var(--cf-forest);
  font-variant-numeric: tabular-nums;
}

.db-stat-sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--cf-muted);
}

/* Section head */
.db-section-head {
  margin-bottom: 16px;
}

.db-section-head h2 {
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -0.015em;
}

.db-section-head p {
  margin-top: 3px;
  font-size: 13.5px;
  color: var(--cf-muted);
}

/* Module cards */
.db-menu {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(255px, 1fr));
  gap: 18px;
}

.db-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  padding: 22px;
  border-radius: 18px;
  background: var(--cf-surface);
  border: 1px solid var(--cf-line);
  box-shadow: var(--cf-shadow-xs);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.db-card:hover {
  transform: translateY(-3px);
  border-color: var(--cf-sage);
  box-shadow: var(--cf-shadow-md);
}

.db-card-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
}

.db-card-icon {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  background: linear-gradient(135deg, #e7f0ea 0%, #d8e7de 100%);
  color: var(--cf-forest);
  display: grid;
  place-items: center;
}

.db-card-badge {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
}

.db-card-badge.is-amber {
  background: var(--cf-amber-bg);
  color: var(--cf-amber);
}
.db-card-badge.is-green {
  background: var(--cf-green-bg);
  color: var(--cf-green);
}
.db-card-badge.is-blue {
  background: var(--cf-blue-bg);
  color: var(--cf-blue);
}

.db-card h3 {
  margin-top: 16px;
  font-size: 17px;
  font-weight: 800;
  color: var(--cf-forest);
}

.db-card p {
  margin-top: 6px;
  margin-bottom: 18px;
  font-size: 13.5px;
  line-height: 1.55;
  color: var(--cf-muted);
}

.db-card-link {
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 700;
  color: var(--cf-sage);
  transition: transform 0.16s ease, color 0.16s ease;
}

.db-card:hover .db-card-link {
  color: var(--cf-forest);
  transform: translateX(4px);
}

.db-footer {
  margin-top: 42px;
  text-align: center;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--cf-muted);
}
`;

export default Dashboard;
