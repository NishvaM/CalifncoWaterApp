import { useState } from "react";
import {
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

function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [admin, setAdmin] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState("dashboard");

  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    customers: 0,
    dealers: 0,
  });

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

      try {
        const [productsSnapshot, ordersSnapshot, usersSnapshot] =
          await Promise.all([
            getDocs(collection(db, "products")),
            getDocs(collection(db, "orders")),
            getDocs(collection(db, "users")),
          ]);

        const users = usersSnapshot.docs.map((item) => item.data());

        setStats({
          products: productsSnapshot.size,
          orders: ordersSnapshot.size,
          customers: users.filter(
            (user) => user.role === "customer"
          ).length,
          dealers: users.filter(
            (user) => user.role === "dealer"
          ).length,
        });
      } catch (statsError) {
        console.log("Statistics loading error:", statsError);
      }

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
    setEmail("");
    setPassword("");
    setError("");
  };

  // Dashboard navigation
  const handleNavigation = (section) => {
    if (
      ["products", "orders", "dealers", "services"].includes(section)
    ) {
      setCurrentPage(section);
    } else {
      alert(`${section} management will be connected next.`);
    }
  };

  // Admin pages
  if (admin) {
    return (
      <div className="ap">
        <style>{css}</style>

        {[
          "products",
          "orders",
          "dealers",
          "services",
        ].includes(currentPage) ? (
          <div className="ap-shell">
            <div className="ap-topbar">
              <button
                className="ap-btn ap-btn-outline"
                onClick={() => setCurrentPage("dashboard")}
              >
                ← Back to Dashboard
              </button>

              <button
                className="ap-btn ap-btn-primary"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>

            {currentPage === "products" && <Products />}
            {currentPage === "orders" && <Orders />}
            {currentPage === "dealers" && <Dealers />}
            {currentPage === "services" && <Services />}
          </div>
        ) : (
          <>
            <Dashboard
              stats={stats}
              onNavigate={handleNavigation}
            />

            <div className="ap-logout">
              <button
                className="ap-btn ap-btn-primary"
                onClick={handleLogout}
              >
                Logout
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  // Admin Login
  return (
    <div className="ap ap-login">
      <style>{css}</style>

      <div className="ap-card">
        <h1 className="ap-logo">CALIFNCO.</h1>
        <p className="ap-tagline">ADMINISTRATION PANEL</p>

        <h2 className="ap-heading">Welcome Back</h2>
        <p className="ap-description">
          Sign in to manage your business
        </p>

        <form onSubmit={handleLogin}>
          <div className="ap-field">
            <label htmlFor="email">Email Address</label>
            <input
              id="email"
              type="email"
              placeholder="Enter admin email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="ap-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              placeholder="Enter password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error && (
            <p className="ap-error" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="ap-btn ap-btn-primary ap-btn-block"
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="ap-footer">Secure Administrator Access</p>
      </div>
    </div>
  );
}

const css = `
.ap {
  --green-900: #173F35;
  --green-600: #47745B;
  --red-600: #A33D35;
  --ink: #24352D;
  --muted: #6B7A71;
  --line: #E1E7E1;
  --canvas: #F4F2EB;
  background: var(--canvas);
  color: var(--ink);
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
  line-height: 1.5;
}
.ap *, .ap *::before, .ap *::after { box-sizing: border-box; }

/* Buttons */
.ap-btn {
  font: inherit; font-size: 14px; font-weight: 600;
  padding: 10px 18px; border: 1px solid transparent; border-radius: 8px;
  cursor: pointer; transition: background .15s, border-color .15s;
}
.ap-btn:focus-visible { outline: 3px solid rgba(71, 116, 91, 0.35); outline-offset: 2px; }
.ap-btn:disabled { opacity: .6; cursor: not-allowed; }
.ap-btn-primary { background: var(--green-900); color: #fff; }
.ap-btn-primary:hover:not(:disabled) { background: #0F2D25; }
.ap-btn-outline { background: #fff; color: var(--green-900); border-color: #CFD8CF; }
.ap-btn-outline:hover { background: #F2F6F2; border-color: var(--green-600); }
.ap-btn-block { width: 100%; padding: 13px 18px; font-size: 15px; margin-top: 24px; }

/* Signed-in shell */
.ap-shell { min-height: 100vh; background: var(--canvas); }
.ap-topbar {
  display: flex; justify-content: space-between; align-items: center;
  gap: 12px; padding: 16px clamp(16px, 4vw, 48px);
  background: rgba(255, 255, 255, 0.7);
  border-bottom: 1px solid var(--line);
}
.ap-logout {
  background: var(--canvas);
  padding: 0 clamp(16px, 4vw, 48px) 28px;
  display: flex; justify-content: flex-end;
}

/* Login */
.ap-login {
  min-height: 100vh; padding: 20px;
  display: flex; align-items: center; justify-content: center;
}
.ap-card {
  width: 100%; max-width: 420px;
  background: #fff; padding: 40px;
  border: 1px solid var(--line); border-radius: 16px;
  box-shadow: 0 12px 36px rgba(23, 63, 53, 0.10);
}
.ap-logo {
  margin: 0 0 6px; text-align: center;
  font-size: 30px; font-weight: 800; letter-spacing: 0.02em;
  color: var(--green-900);
}
.ap-tagline {
  margin: 0 0 28px; padding-bottom: 28px; text-align: center;
  border-bottom: 1px solid var(--line);
  font-size: 11px; letter-spacing: 0.18em; color: var(--muted);
}
.ap-heading { margin: 0 0 4px; font-size: 22px; font-weight: 650; color: var(--green-900); }
.ap-description { margin: 0 0 8px; color: var(--muted); font-size: 14.5px; }

.ap-field { margin-top: 16px; display: flex; flex-direction: column; }
.ap-field label { margin-bottom: 6px; font-size: 13.5px; font-weight: 600; }
.ap-field input {
  width: 100%; padding: 12px 14px;
  font: inherit; font-size: 14px; color: var(--ink);
  background: #FCFDFC; border: 1px solid #CFD8CF; border-radius: 8px;
  transition: border-color .15s, box-shadow .15s;
}
.ap-field input::placeholder { color: #9AA79F; }
.ap-field input:focus {
  outline: none; border-color: var(--green-600);
  box-shadow: 0 0 0 3px rgba(71, 116, 91, 0.18);
}

.ap-error {
  margin: 16px 0 0; padding: 10px 12px; border-radius: 8px;
  background: #F9E8E6; color: var(--red-600);
  font-size: 13.5px; font-weight: 600;
}
.ap-footer { margin: 24px 0 0; text-align: center; font-size: 12.5px; color: var(--muted); }

@media (max-width: 480px) {
  .ap-card { padding: 28px 22px; }
  .ap-topbar .ap-btn { padding: 10px 14px; }
}
@media (prefers-reduced-motion: reduce) {
  .ap * { transition: none !important; }
}
`;

export default App;