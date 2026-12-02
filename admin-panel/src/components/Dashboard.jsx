const Dashboard = ({ onNavigate, stats }) => {
  const menuItems = [
    { title: "Products", icon: "📦", key: "products", description: "Manage products and images" },
    { title: "Orders", icon: "🛒", key: "orders", description: "View and manage customer orders" },
    { title: "Dealers", icon: "👥", key: "dealers", description: "Approve or reject dealers" },
    { title: "Services", icon: "🔧", key: "services", description: "Manage service requests" },
  ];

  const summary = [
    { label: "Total Products", value: stats.products, icon: "📦" },
    { label: "Total Orders", value: stats.orders, icon: "🛒" },
    { label: "Customers", value: stats.customers, icon: "👤" },
    { label: "Dealers", value: stats.dealers, icon: "🤝" },
  ];

  return (
    <div style={styles.page}>
      {/* Hover / focus states and responsive tweaks (not possible with inline styles) */}
      <style>{css}</style>

      <header style={styles.header}>
        <div>
          <h1 style={styles.logo}>CALIFNCO.</h1>
          <p style={styles.subheading}>ADMIN DASHBOARD</p>
        </div>
        <span style={styles.adminBadge}>
          <span style={styles.badgeDot} aria-hidden="true" />
          Administrator
        </span>
      </header>

      <main style={styles.main}>
        <h2 style={styles.welcome}>Dashboard Overview</h2>
        <p style={styles.description}>
          Manage your Califnco business from one place.
        </p>

        <section aria-label="Business summary" style={styles.statsGrid}>
          {summary.map((item) => (
            <div style={styles.statCard} className="cf-stat" key={item.label}>
              <span style={styles.iconWrap} aria-hidden="true">
                {item.icon}
              </span>
              <h2 style={styles.number}>{item.value ?? 0}</h2>
              <p style={styles.label}>{item.label}</p>
            </div>
          ))}
        </section>

        <h2 style={styles.sectionTitle}>Management</h2>

        <section aria-label="Management sections" style={styles.menuGrid}>
          {menuItems.map((item) => (
            <button
              key={item.key}
              type="button"
              className="cf-menu-card"
              style={styles.menuCard}
              onClick={() => onNavigate(item.key)}
            >
              <span style={styles.menuIconWrap} aria-hidden="true">
                {item.icon}
              </span>
              <h3 style={styles.menuTitle}>{item.title}</h3>
              <p style={styles.menuDescription}>{item.description}</p>
              <span style={styles.arrow} className="cf-arrow">
                Open <span aria-hidden="true">→</span>
              </span>
            </button>
          ))}
        </section>

        <p style={styles.footer}>CALIFNCO © 2026</p>
      </main>
    </div>
  );
};

const css = `
  .cf-stat,
  .cf-menu-card {
    transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
  }
  .cf-stat:hover {
    transform: translateY(-2px);
    box-shadow: 0 10px 24px rgba(23, 63, 53, 0.10);
  }
  .cf-menu-card:hover {
    transform: translateY(-3px);
    border-color: #47745B;
    box-shadow: 0 12px 28px rgba(23, 63, 53, 0.12);
  }
  .cf-menu-card:hover .cf-arrow {
    transform: translateX(4px);
  }
  .cf-menu-card:focus-visible {
    outline: 3px solid rgba(71, 116, 91, 0.45);
    outline-offset: 2px;
  }
  .cf-arrow {
    transition: transform 0.18s ease;
  }
  @media (max-width: 600px) {
    .cf-stat { padding: 18px !important; }
  }
`;

const styles = {
  page: {
    minHeight: "100vh",
    background: "#F5F0E5",
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    color: "#24352D",
    WebkitFontSmoothing: "antialiased",
  },
  header: {
    background: "linear-gradient(135deg, #173F35 0%, #1F4D41 100%)",
    padding: "22px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "white",
    boxShadow: "0 2px 12px rgba(23, 63, 53, 0.25)",
  },
  logo: { margin: 0, fontSize: 26, fontWeight: 800, letterSpacing: 1 },
  subheading: {
    margin: "5px 0 0",
    fontSize: 10,
    letterSpacing: 3,
    color: "#D9E5D9",
    fontWeight: 600,
  },
  adminBadge: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    background: "rgba(255, 255, 255, 0.12)",
    border: "1px solid rgba(255, 255, 255, 0.18)",
    padding: "8px 16px",
    borderRadius: 20,
    fontSize: 12,
    fontWeight: 600,
    letterSpacing: 0.3,
  },
  badgeDot: {
    width: 8,
    height: 8,
    borderRadius: "50%",
    background: "#7FD1A0",
    display: "inline-block",
  },
  main: { maxWidth: 1150, margin: "0 auto", padding: "40px 22px 30px" },
  welcome: {
    color: "#173F35",
    fontSize: 28,
    fontWeight: 800,
    margin: "0 0 6px",
    letterSpacing: -0.3,
  },
  description: { color: "#849187", margin: "0 0 30px", fontSize: 15 },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 18,
  },
  statCard: {
    background: "white",
    padding: 24,
    borderRadius: 16,
    border: "1px solid #EAE5DA",
    boxShadow: "0 4px 15px rgba(0, 0, 0, 0.04)",
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    background: "#EEF4EE",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 22,
  },
  number: {
    color: "#173F35",
    fontSize: 32,
    fontWeight: 800,
    margin: "16px 0 4px",
    letterSpacing: -0.5,
  },
  label: {
    color: "#849187",
    margin: 0,
    fontSize: 13,
    fontWeight: 600,
    letterSpacing: 0.3,
  },
  sectionTitle: {
    color: "#173F35",
    fontSize: 20,
    fontWeight: 800,
    marginTop: 44,
    marginBottom: 18,
  },
  menuGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
  },
  menuCard: {
    background: "white",
    border: "1px solid #E8E4DA",
    borderRadius: 16,
    padding: 24,
    textAlign: "left",
    cursor: "pointer",
    fontFamily: "inherit",
    boxShadow: "0 4px 15px rgba(0, 0, 0, 0.04)",
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
  },
  menuIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    background: "#EEF4EE",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: 26,
  },
  menuTitle: {
    color: "#173F35",
    fontSize: 17,
    fontWeight: 800,
    margin: "16px 0 6px",
  },
  menuDescription: {
    color: "#849187",
    fontSize: 13,
    lineHeight: 1.5,
    margin: "0 0 18px",
  },
  arrow: {
    color: "#47745B",
    fontWeight: 700,
    fontSize: 13,
    marginTop: "auto",
    display: "inline-block",
  },
  footer: {
    textAlign: "center",
    color: "#849187",
    fontSize: 11,
    letterSpacing: 1,
    margin: "48px 0 0",
  },
};

export default Dashboard;