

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
      <header style={styles.header}>
        <div>
          <h1 style={styles.logo}>CALIFNCO.</h1>
          <p style={styles.subheading}>ADMIN DASHBOARD</p>
        </div>
        <span style={styles.adminBadge}>Administrator</span>
      </header>

      <main style={styles.main}>
        <h2 style={styles.welcome}>Dashboard Overview</h2>
        <p style={styles.description}>
          Manage your Califnco business from one place.
        </p>

        <div style={styles.statsGrid}>
          {summary.map((item) => (
            <div style={styles.statCard} key={item.label}>
              <span style={styles.icon}>{item.icon}</span>
              <h2 style={styles.number}>{item.value ?? 0}</h2>
              <p style={styles.label}>{item.label}</p>
            </div>
          ))}
        </div>

        <h2 style={styles.sectionTitle}>Management</h2>

        <div style={styles.menuGrid}>
          {menuItems.map((item) => (
            <button
              key={item.key}
              style={styles.menuCard}
              onClick={() => onNavigate(item.key)}
            >
              <span style={styles.menuIcon}>{item.icon}</span>
              <h3 style={styles.menuTitle}>{item.title}</h3>
              <p style={styles.menuDescription}>{item.description}</p>
              <span style={styles.arrow}>Open →</span>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
};

const styles = {
  page: {
    minHeight: "100vh",
    background: "#F5F0E5",
    fontFamily: "Arial, sans-serif",
  },
  header: {
    background: "#173F35",
    padding: "22px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    color: "white",
  },
  logo: { margin: 0, fontSize: 27, fontWeight: 900 },
  subheading: { margin: "5px 0 0", fontSize: 10, letterSpacing: 3 },
  adminBadge: {
    background: "#47745B",
    padding: "9px 15px",
    borderRadius: 20,
    fontSize: 12,
  },
  main: { maxWidth: 1150, margin: "auto", padding: "35px 22px" },
  welcome: { color: "#173F35", fontSize: 28, marginBottom: 5 },
  description: { color: "#849187", marginBottom: 30 },
  statsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
    gap: 18,
  },
  statCard: {
    background: "white",
    padding: 23,
    borderRadius: 14,
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
  },
  icon: { fontSize: 25 },
  number: { color: "#173F35", fontSize: 29, margin: "12px 0 4px" },
  label: { color: "#849187", margin: 0 },
  sectionTitle: { color: "#173F35", marginTop: 40, marginBottom: 18 },
  menuGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
  },
  menuCard: {
    background: "white",
    border: "1px solid #E8E4DA",
    borderRadius: 14,
    padding: 23,
    textAlign: "left",
    cursor: "pointer",
  },
  menuIcon: { fontSize: 30 },
  menuTitle: { color: "#173F35", marginBottom: 7 },
  menuDescription: { color: "#849187", fontSize: 13 },
  arrow: { color: "#47745B", fontWeight: "bold", fontSize: 13 },
};

export default Dashboard;
