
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
      <div>
        {[
          "products",
          "orders",
          "dealers",
          "services",
        ].includes(currentPage) ? (
          <div style={styles.productsPage}>
            <div style={styles.topBar}>
              <button
                style={styles.backButton}
                onClick={() => setCurrentPage("dashboard")}
              >
                ← Back to Dashboard
              </button>

              <button
                style={styles.logoutButton}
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

            <div style={styles.logoutContainer}>
              <button
                style={styles.logoutButton}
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
    <div style={styles.page}>
      <div style={styles.card}>
        <h1 style={styles.logo}>CALIFNCO.</h1>
        <p style={styles.subtitle}>ADMINISTRATION PANEL</p>

        <h2 style={styles.heading}>Welcome Back</h2>
        <p style={styles.description}>
          Sign in to manage your business
        </p>

        <form onSubmit={handleLogin}>
          <label style={styles.label}>Email Address</label>
          <input
            style={styles.input}
            type="email"
            placeholder="Enter admin email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <label style={styles.label}>Password</label>
          <input
            style={styles.input}
            type="password"
            placeholder="Enter password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          {error && <p style={styles.error}>{error}</p>}

          <button
            type="submit"
            style={styles.loginButton}
            disabled={loading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p style={styles.footer}>
          Secure Administrator Access
        </p>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#F5F0E5",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "20px",
    fontFamily: "Arial, sans-serif",
  },

  card: {
    width: "100%",
    maxWidth: "420px",
    background: "#FFFFFF",
    padding: "40px",
    borderRadius: "18px",
    boxShadow: "0 10px 35px rgba(23,63,53,0.10)",
  },

  logo: {
    color: "#173F35",
    fontSize: "32px",
    fontWeight: "900",
    textAlign: "center",
    marginBottom: "5px",
  },

  subtitle: {
    color: "#849187",
    textAlign: "center",
    fontSize: "11px",
    letterSpacing: "3px",
    marginBottom: "35px",
  },

  heading: {
    color: "#173F35",
    fontSize: "25px",
    marginBottom: "5px",
  },

  description: {
    color: "#849187",
    marginBottom: "25px",
  },

  label: {
    display: "block",
    color: "#24352D",
    fontWeight: "600",
    marginBottom: "8px",
    marginTop: "18px",
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "14px",
    border: "1px solid #D9E1D9",
    borderRadius: "9px",
    fontSize: "14px",
    outlineColor: "#47745B",
  },

  loginButton: {
    width: "100%",
    padding: "15px",
    background: "#173F35",
    color: "#FFFFFF",
    border: "none",
    borderRadius: "9px",
    fontSize: "16px",
    fontWeight: "bold",
    cursor: "pointer",
    marginTop: "25px",
  },

  error: {
    color: "#C0392B",
    fontSize: "13px",
    marginTop: "15px",
  },

  footer: {
    textAlign: "center",
    color: "#849187",
    fontSize: "12px",
    marginTop: "25px",
  },

  logoutContainer: {
    background: "#F5F0E5",
    padding: "0 5% 25px",
    display: "flex",
    justifyContent: "flex-end",
  },

  productsPage: {
    minHeight: "100vh",
    background: "#F5F0E5",
  },

  topBar: {
    padding: "20px 5%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },

  backButton: {
    background: "#FFFFFF",
    color: "#173F35",
    border: "1px solid #D9E1D9",
    padding: "11px 18px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
  },

  logoutButton: {
    background: "#173F35",
    color: "#FFFFFF",
    border: "none",
    padding: "12px 22px",
    borderRadius: "8px",
    cursor: "pointer",
    fontWeight: "bold",
  },
};

export default App;
