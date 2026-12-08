import { useCallback, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  doc,
  getDoc,
  getDocs,
  collection,
} from "firebase/firestore";

import { auth, db } from "./firebase";
import Dashboard from "./components/Dashboard";
import Products from "./components/Products";
import Orders from "./components/Orders";
import Dealers from "./components/Dealers";
import Services from "./components/Services";

const NAV_ITEMS = [
  { key: "dashboard", label: "Overview" },
  { key: "orders", label: "Orders" },
  { key: "products", label: "Products" },
  { key: "dealers", label: "Dealers" },
  { key: "services", label: "Services" },
];

function NavIcon({ name }) {
  switch (name) {
    case "dashboard":
      return (
        <svg className="cf-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="9" rx="1.5" />
          <rect x="14" y="3" width="7" height="5" rx="1.5" />
          <rect x="14" y="12" width="7" height="9" rx="1.5" />
          <rect x="3" y="16" width="7" height="5" rx="1.5" />
        </svg>
      );
    case "orders":
      return (
        <svg className="cf-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z" />
          <line x1="3" y1="6" x2="21" y2="6" />
          <path d="M16 10a4 4 0 0 1-8 0" />
        </svg>
      );
    case "products":
      return (
        <svg className="cf-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
          <line x1="12" y1="22.08" x2="12" y2="12" />
        </svg>
      );
    case "dealers":
      return (
        <svg className="cf-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    default:
      return (
        <svg className="cf-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
        </svg>
      );
  }
}

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    customers: 0,
    dealers: 0,
    pendingOrders: 0,
    pendingDealers: 0,
    pendingServices: 0,
    revenue: 0,
  });

  const loadStats = useCallback(async () => {
    try {
      const [
        productsSnapshot,
        ordersSnapshot,
        usersSnapshot,
        servicesSnapshot,
      ] = await Promise.all([
        getDocs(collection(db, "products")),
        getDocs(collection(db, "orders")),
        getDocs(collection(db, "users")),
        getDocs(collection(db, "serviceRequests")),
      ]);

      const users = usersSnapshot.docs.map((item) => item.data());
      const orders = ordersSnapshot.docs.map((item) => item.data());
      const services = servicesSnapshot.docs.map((item) => item.data());

      const dealersList = users.filter((u) => u.role === "dealer");
      const revenue = orders
        .filter((o) => (o.status || "").toLowerCase() !== "cancelled")
        .reduce((sum, o) => sum + Number(o.total || 0), 0);

      setStats({
        products: productsSnapshot.size,
        orders: ordersSnapshot.size,
        customers: users.filter((u) => u.role === "customer").length,
        dealers: dealersList.length,
        pendingOrders: orders.filter(
          (o) => (o.status || "pending").toLowerCase() === "pending"
        ).length,
        pendingDealers: dealersList.filter(
          (d) => !d.status || d.status === "pending"
        ).length,
        pendingServices: services.filter((s) =>
          ["pending", "in progress"].includes(
            (s.status || "pending").toLowerCase()
          )
        ).length,
        revenue,
      });
    } catch (statsError) {
      console.log("Statistics loading error:", statsError);
    }
  }, []);

  // Keep admin signed in across browser reloads
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setAdmin(null);
        setAuthChecking(false);
        return;
      }

      try {
        const adminSnapshot = await getDoc(doc(db, "admins", currentUser.uid));
        if (
          !adminSnapshot.exists() ||
          adminSnapshot.data().role !== "admin"
        ) {
          await signOut(auth);
          setAdmin(null);
          setError("Access denied. Admin account required.");
        } else {
          setAdmin(currentUser);
          await loadStats();
        }
      } catch (err) {
        console.log("Auth check error:", err);
        setAdmin(null);
      } finally {
        setAuthChecking(false);
      }
    });

    return () => unsubscribe();
  }, [loadStats]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

      const adminRef = doc(db, "admins", result.user.uid);
      const adminSnapshot = await getDoc(adminRef);

      if (
        !adminSnapshot.exists() ||
        adminSnapshot.data().role !== "admin"
      ) {
        await signOut(auth);
        setError("Access denied. Admin account required.");
        return;
      }

      await loadStats();
      setCurrentPage("dashboard");
      setAdmin(result.user);
    } catch (err) {
      console.log("Login error:", err);
      setError("Login failed. Please check your email and password.");
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setAdmin(null);
    setCurrentPage("dashboard");
    setSidebarOpen(false);
    setEmail("");
    setPassword("");
    setError("");
  };

  const handleNavigation = (section) => {
    if (
      ["dashboard", "products", "orders", "dealers", "services"].includes(
        section
      )
    ) {
      setCurrentPage(section);
      setSidebarOpen(false);
      if (section === "dashboard") {
        loadStats();
      }
    }
  };

  const getBadgeForNav = (key) => {
    if (key === "orders" && stats.pendingOrders > 0) {
      return { count: stats.pendingOrders, alert: true };
    }
    if (key === "dealers" && stats.pendingDealers > 0) {
      return { count: stats.pendingDealers, alert: true };
    }
    if (key === "services" && stats.pendingServices > 0) {
      return { count: stats.pendingServices, alert: true };
    }
    if (key === "products" && stats.products > 0) {
      return { count: stats.products, alert: false };
    }
    return null;
  };

  const activeNavLabel =
    NAV_ITEMS.find((item) => item.key === currentPage)?.label || "Overview";

  if (authChecking) {
    return (
      <div className="cf-login-wrap">
        <style>{loginCss}</style>
        <div className="cf-loading-card">
          <div className="cf-loading-mark">C</div>
          <h1>CALIFNCO.</h1>
          <p>Verifying administrator session...</p>
        </div>
      </div>
    );
  }

  if (admin) {
    return (
      <div className="cf-shell">
        <div
          className={`cf-overlay ${sidebarOpen ? "is-open" : ""}`}
          onClick={() => setSidebarOpen(false)}
        />

        <aside className={`cf-sidebar ${sidebarOpen ? "is-open" : ""}`}>
          <div className="cf-brand">
            <div className="cf-brand-mark">C</div>
            <div>
              <div className="cf-brand-name">CALIFNCO.</div>
              <div className="cf-brand-sub">Admin Console</div>
            </div>
          </div>

          <div className="cf-nav-label">Workspace</div>

          <nav className="cf-nav" aria-label="Main navigation">
            {NAV_ITEMS.map((item) => {
              const badge = getBadgeForNav(item.key);
              const isActive = currentPage === item.key;

              return (
                <button
                  key={item.key}
                  type="button"
                  className={`cf-nav-item ${isActive ? "is-active" : ""}`}
                  onClick={() => handleNavigation(item.key)}
                >
                  <NavIcon name={item.key} />
                  <span>{item.label}</span>
                  {badge && (
                    <span
                      className={`cf-nav-badge ${
                        badge.alert ? "is-alert" : ""
                      }`}
                    >
                      {badge.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="cf-sidebar-footer">
            <div className="cf-admin-card">
              <div className="cf-admin-avatar">
                {(admin.email || "A").charAt(0).toUpperCase()}
              </div>
              <div className="cf-admin-meta">
                <div className="cf-admin-role">
                  <span className="cf-status-dot" aria-hidden="true" />
                  Administrator
                </div>
                <div className="cf-admin-email" title={admin.email || ""}>
                  {admin.email || "admin@califnco.com"}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="cf-logout-btn"
              onClick={handleLogout}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Sign Out
            </button>
          </div>
        </aside>

        <div className="cf-workspace">
          <header className="cf-topbar">
            <div className="cf-topbar-left">
              <button
                type="button"
                className="cf-menu-toggle"
                onClick={() => setSidebarOpen((prev) => !prev)}
                aria-label="Toggle navigation menu"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                >
                  <line x1="3" y1="6" x2="21" y2="6" />
                  <line x1="3" y1="12" x2="21" y2="12" />
                  <line x1="3" y1="18" x2="21" y2="18" />
                </svg>
              </button>

              <div className="cf-crumb">
                <span>Califnco Admin</span>
                <span aria-hidden="true">/</span>
                <strong>{activeNavLabel}</strong>
              </div>
            </div>

            <span className="cf-topbar-pill">
              <span className="cf-status-dot" aria-hidden="true" />
              Live Firestore Sync
            </span>
          </header>

          <main className="cf-content">
            {currentPage === "dashboard" && (
              <Dashboard
                stats={stats}
                onNavigate={handleNavigation}
                onRefresh={loadStats}
              />
            )}
            {currentPage === "products" && <Products />}
            {currentPage === "orders" && <Orders />}
            {currentPage === "dealers" && <Dealers />}
            {currentPage === "services" && <Services />}
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="cf-login-wrap">
      <style>{loginCss}</style>

      <div className="cf-login-shell">
        <section className="cf-login-aside">
          <div className="cf-aside-top">
            <div className="cf-aside-mark">C</div>
            <span className="cf-aside-pill">Water Solutions Platform</span>
          </div>

          <div className="cf-aside-copy">
            <h1>CALIFNCO.</h1>
            <p className="cf-aside-tag">Pure Water. Better Living.</p>
            <p className="cf-aside-desc">
              Centralized operations console for managing purifiers, wholesale
              dealer approvals, customer orders, and field service requests.
            </p>
          </div>

          <ul className="cf-aside-list">
            <li>Real-time order &amp; Razorpay payment tracking</li>
            <li>Wholesale dealer onboarding &amp; approvals</li>
            <li>Live product catalog &amp; stock control</li>
          </ul>
        </section>

        <section className="cf-login-panel">
          <div className="cf-login-card">
            <span className="cf-eyebrow">Administrator Sign In</span>
            <h2 className="cf-login-title">Welcome Back</h2>
            <p className="cf-login-sub">
              Sign in with your administrator credentials to continue.
            </p>

            <form onSubmit={handleLogin}>
              <div className="cf-field">
                <label htmlFor="email">Email Address</label>
                <input
                  id="email"
                  type="email"
                  placeholder="admin@califnco.com"
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>

              <div className="cf-field">
                <label htmlFor="password">Password</label>
                <div className="cf-pw-wrap">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="Enter password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                  <button
                    type="button"
                    className="cf-pw-toggle"
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              {error && (
                <p className="cf-login-error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="cf-btn cf-btn-primary cf-login-submit"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign In to Console →"}
              </button>
            </form>

            <p className="cf-login-foot">
              Protected by Firebase Role Verification · CALIFNCO © 2026
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}

const loginCss = `
.cf-login-wrap {
  min-height: 100svh;
  display: grid;
  place-items: center;
  padding: clamp(16px, 4vw, 36px);
  background:
    radial-gradient(circle at 12% 14%, rgba(71, 116, 91, 0.14), transparent 38%),
    radial-gradient(circle at 88% 82%, rgba(23, 63, 53, 0.12), transparent 40%),
    var(--cf-cream);
}

.cf-loading-card {
  background: var(--cf-surface);
  border: 1px solid var(--cf-line);
  border-radius: 20px;
  padding: 40px 48px;
  text-align: center;
  box-shadow: var(--cf-shadow-md);
}
.cf-loading-mark {
  width: 54px;
  height: 54px;
  margin: 0 auto 14px;
  border-radius: 15px;
  background: var(--cf-forest);
  color: #fff;
  font-size: 26px;
  font-weight: 900;
  display: grid;
  place-items: center;
}
.cf-loading-card h1 {
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.08em;
}
.cf-loading-card p {
  margin-top: 8px;
  font-size: 13.5px;
  color: var(--cf-muted);
}

.cf-login-shell {
  width: 100%;
  max-width: 960px;
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  background: var(--cf-surface);
  border: 1px solid var(--cf-line);
  border-radius: 24px;
  overflow: hidden;
  box-shadow: var(--cf-shadow-lg);
}

.cf-login-aside {
  background:
    radial-gradient(circle at 85% 15%, rgba(127, 209, 160, 0.16), transparent 46%),
    linear-gradient(160deg, #173f35 0%, #0e2821 100%);
  color: #ffffff;
  padding: 44px 40px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 28px;
}

.cf-aside-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.cf-aside-mark {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  background: var(--cf-cream);
  color: var(--cf-forest);
  font-size: 24px;
  font-weight: 900;
  display: grid;
  place-items: center;
}

.cf-aside-pill {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.11);
  border: 1px solid rgba(255, 255, 255, 0.16);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: #d9e7dc;
}

.cf-aside-copy h1 {
  color: #ffffff;
  font-size: 34px;
  font-weight: 900;
  letter-spacing: 0.08em;
}

.cf-aside-tag {
  margin-top: 6px;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--cf-mint);
}

.cf-aside-desc {
  margin-top: 18px;
  font-size: 14.5px;
  line-height: 1.65;
  color: rgba(232, 241, 234, 0.82);
}

.cf-aside-list {
  margin: 0;
  padding: 20px 0 0;
  border-top: 1px solid rgba(255, 255, 255, 0.12);
  list-style: none;
  display: grid;
  gap: 10px;
  font-size: 13px;
  color: rgba(232, 241, 234, 0.88);
}

.cf-aside-list li::before {
  content: "✓";
  display: inline-grid;
  place-items: center;
  width: 20px;
  height: 20px;
  margin-right: 10px;
  border-radius: 6px;
  background: rgba(127, 209, 160, 0.2);
  color: var(--cf-mint);
  font-size: 11px;
  font-weight: 800;
}

.cf-login-panel {
  padding: 44px 40px;
  display: flex;
  align-items: center;
}

.cf-login-card {
  width: 100%;
}

.cf-login-title {
  font-size: 26px;
  font-weight: 800;
  letter-spacing: -0.02em;
}

.cf-login-sub {
  margin-top: 6px;
  font-size: 14px;
  color: var(--cf-muted);
}

.cf-field {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
}

.cf-field label {
  margin-bottom: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--cf-ink);
}

.cf-field input {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid var(--cf-line-strong);
  border-radius: 10px;
  background: var(--cf-surface-alt);
  color: var(--cf-ink);
  font-size: 14px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}

.cf-field input:focus {
  outline: none;
  background: #ffffff;
  border-color: var(--cf-sage);
  box-shadow: 0 0 0 3px rgba(71, 116, 91, 0.16);
}

.cf-pw-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.cf-pw-wrap input {
  padding-right: 64px;
}

.cf-pw-toggle {
  position: absolute;
  right: 10px;
  padding: 5px 9px;
  border-radius: 7px;
  border: 1px solid var(--cf-line);
  background: var(--cf-surface);
  color: var(--cf-sage);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.cf-login-error {
  margin-top: 16px;
  padding: 11px 13px;
  border-radius: 10px;
  background: var(--cf-red-bg);
  color: var(--cf-red);
  font-size: 13px;
  font-weight: 600;
}

.cf-login-submit {
  width: 100%;
  margin-top: 24px;
  padding: 13px 18px;
  font-size: 14.5px;
}

.cf-login-foot {
  margin-top: 24px;
  text-align: center;
  font-size: 12px;
  color: var(--cf-muted);
}

@media (max-width: 820px) {
  .cf-login-shell {
    grid-template-columns: 1fr;
  }
  .cf-login-aside {
    padding: 28px 24px;
  }
  .cf-login-panel {
    padding: 28px 24px;
  }
}
`;

export default App;
