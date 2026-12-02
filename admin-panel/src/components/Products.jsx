
import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";

import { db } from "../firebase";
import {
  CLOUDINARY_UPLOAD_PRESET,
  CLOUDINARY_UPLOAD_URL,
} from "../cloudinary";

function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [editingId, setEditingId] = useState(null);

  const initialForm = {
    name: "",
    category: "Purifiers",
    description: "",
    price: "",
    dealerPrice: "",
    stock: "",
    image: "",
  };

  const [form, setForm] = useState(initialForm);

  // Load products
  useEffect(() => {
    let active = true;

    const fetchProducts = async () => {
      try {
        const snapshot = await getDocs(collection(db, "products"));

        if (!active) return;

        setProducts(
          snapshot.docs.map((item) => ({
            id: item.id,
            ...item.data(),
          }))
        );
      } catch (error) {
        if (active) {
          setMessage("Could not load products: " + error.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    fetchProducts();

    return () => {
      active = false;
    };
  }, []);

  // Refresh product list
  const loadProducts = async () => {
    try {
      const snapshot = await getDocs(collection(db, "products"));

      setProducts(
        snapshot.docs.map((item) => ({
          id: item.id,
          ...item.data(),
        }))
      );
    } catch (error) {
      setMessage("Could not refresh products: " + error.message);
    }
  };

  // Handle form changes
  const handleChange = (e) => {
    setForm((previous) => ({
      ...previous,
      [e.target.name]: e.target.value,
    }));
  };

  // Upload image to Cloudinary
  const uploadImage = async (file) => {
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setMessage("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setMessage("Image must be smaller than 5 MB.");
      return;
    }

    setUploading(true);
    setMessage("");

    try {
      const data = new FormData();
      data.append("file", file);
      data.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

      const response = await fetch(CLOUDINARY_UPLOAD_URL, {
        method: "POST",
        body: data,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error?.message || "Image upload failed."
        );
      }

      setForm((previous) => ({
        ...previous,
        image: result.secure_url,
      }));

      setMessage("Image uploaded successfully!");
    } catch (error) {
      setMessage(error.message);
    } finally {
      setUploading(false);
    }
  };

  // Reset form
  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setMessage("");
  };

  // Add or update product
  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");

    if (!form.image) {
      setMessage("Please upload a product image first.");
      return;
    }

    const price = Number(form.price);
    const dealerPrice = Number(form.dealerPrice);
    const stock = Number(form.stock);

    if (
      !form.name.trim() ||
      !form.description.trim() ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isFinite(dealerPrice) ||
      dealerPrice < 0 ||
      !Number.isInteger(stock) ||
      stock < 0
    ) {
      setMessage("Please enter valid product details.");
      return;
    }

    setSaving(true);

    const productData = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      price,
      dealerPrice,
      stock,
      image: form.image,
      available: stock > 0,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingId) {
        await updateDoc(doc(db, "products", editingId), productData);
        setMessage("Product updated successfully!");
      } else {
        await addDoc(collection(db, "products"), {
          ...productData,
          createdAt: serverTimestamp(),
        });
        setMessage("Product added successfully!");
      }

      setForm(initialForm);
      setEditingId(null);

      await loadProducts();
    } catch (error) {
      setMessage("Could not save product: " + error.message);
    } finally {
      setSaving(false);
    }
  };

  // Start editing a product
  const handleEdit = (product) => {
    setEditingId(product.id);

    setForm({
      name: product.name || "",
      category: product.category || "Purifiers",
      description: product.description || "",
      price: String(product.price ?? ""),
      dealerPrice: String(product.dealerPrice ?? ""),
      stock: String(product.stock ?? 0),
      image: product.image || "",
    });

    setMessage("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // Delete product
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    try {
      await deleteDoc(doc(db, "products", id));

      if (editingId === id) {
        resetForm();
      }

      setMessage("Product deleted successfully!");
      await loadProducts();
    } catch (error) {
      setMessage("Could not delete product: " + error.message);
    }
  };

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.heading}>Product Management</h1>
        <p style={styles.subtitle}>
          Add, edit and manage Califnco products.
        </p>
      </div>

      <form onSubmit={handleSubmit} style={styles.form}>
        <h2 style={styles.formHeading}>
          {editingId ? "Edit Product" : "Add New Product"}
        </h2>

        <label style={styles.label}>Product Name</label>
        <input
          style={styles.input}
          name="name"
          value={form.name}
          onChange={handleChange}
          placeholder="Enter product name"
          required
        />

        <label style={styles.label}>Category</label>
        <select
          style={styles.input}
          name="category"
          value={form.category}
          onChange={handleChange}
        >
          <option>Purifiers</option>
          <option>Dispensers</option>
          <option>Pumps</option>
          <option>Filters</option>
          <option>Spare Parts</option>
        </select>

        <label style={styles.label}>Description</label>
        <textarea
          style={styles.input}
          name="description"
          value={form.description}
          onChange={handleChange}
          placeholder="Enter product description"
          rows={4}
          required
        />

        <div style={styles.priceGrid}>
          <div>
            <label style={styles.label}>Retail Price (₹)</label>
            <input
              style={styles.input}
              type="number"
              name="price"
              min="0.01"
              step="0.01"
              value={form.price}
              onChange={handleChange}
              required
            />
          </div>

          <div>
            <label style={styles.label}>Dealer Price (₹)</label>
            <input
              style={styles.input}
              type="number"
              name="dealerPrice"
              min="0"
              step="0.01"
              value={form.dealerPrice}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <label style={styles.label}>Stock Quantity</label>
        <input
          style={styles.input}
          type="number"
          name="stock"
          min="0"
          step="1"
          value={form.stock}
          onChange={handleChange}
          required
        />

        <label style={styles.label}>
          {editingId ? "Change Product Image (Optional)" : "Product Image"}
        </label>

        <input
          style={styles.input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => uploadImage(e.target.files?.[0])}
        />

        {uploading && (
          <p style={styles.message}>Uploading image...</p>
        )}

        {form.image && (
          <div style={styles.previewContainer}>
            <img
              src={form.image}
              alt="Product preview"
              style={styles.preview}
            />
            <p style={styles.previewText}>
              {editingId ? "Current product image" : "Product image preview"}
            </p>
          </div>
        )}

        {message && (
          <p style={styles.message}>{message}</p>
        )}

        <button
          type="submit"
          style={styles.button}
          disabled={saving || uploading}
        >
          {uploading
            ? "Uploading image..."
            : saving
            ? "Please wait..."
            : editingId
            ? "Save Changes"
            : "Add Product"}
        </button>

        {editingId && (
          <button
            type="button"
            style={styles.cancelButton}
            onClick={resetForm}
          >
            Cancel Edit
          </button>
        )}
      </form>

      <h2 style={styles.listHeading}>
        Existing Products ({products.length})
      </h2>

      {loading && products.length === 0 ? (
        <p>Loading products...</p>
      ) : products.length === 0 ? (
        <p>No products found.</p>
      ) : (
        <div style={styles.productGrid}>
          {products.map((product) => {
            const inStock = Number(product.stock ?? 0) > 0;

            return (
              <div key={product.id} style={styles.productCard}>
                <img
                  src={product.image}
                  alt={product.name}
                  style={styles.productImage}
                />

                <h3>{product.name}</h3>
                <p>{product.category}</p>
                <p>Retail: ₹{product.price}</p>
                <p>Dealer: ₹{product.dealerPrice ?? "Not set"}</p>
                <p>Stock: {product.stock ?? 0}</p>

                <p
                  style={{
                    ...styles.status,
                    color: inStock ? "#47745B" : "#A33D35",
                  }}
                >
                  {inStock ? "Available" : "Unavailable"}
                </p>

                <button
                  type="button"
                  style={styles.editButton}
                  onClick={() => handleEdit(product)}
                >
                  Edit Product
                </button>

                <button
                  type="button"
                  style={styles.deleteButton}
                  onClick={() => handleDelete(product.id)}
                >
                  Delete Product
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    padding: "35px 5%",
    background: "#F5F0E5",
    fontFamily: "Arial, sans-serif",
    color: "#24352D",
  },

  header: {
    width: "100%",
    textAlign: "center",
    marginBottom: 30,
  },

  heading: {
    color: "#173F35",
    fontSize: "clamp(32px, 5vw, 52px)",
    fontWeight: "800",
    lineHeight: 1.2,
    margin: "0 0 10px 0",
  },

  subtitle: {
    color: "#849187",
    fontSize: 16,
    lineHeight: 1.5,
    margin: 0,
  },

  form: {
    background: "white",
    padding: 30,
    borderRadius: 14,
    width: "100%",
    maxWidth: "none",
    boxSizing: "border-box",
    boxShadow: "0 4px 15px rgba(0,0,0,0.04)",
  },

  formHeading: {
    color: "#173F35",
    marginTop: 0,
  },

  label: {
    display: "block",
    marginTop: 16,
    marginBottom: 7,
    fontWeight: "bold",
    fontSize: 14,
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 12,
    border: "1px solid #D9E1D9",
    borderRadius: 8,
    fontSize: 14,
  },

  priceGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 15,
  },

  previewContainer: {
    marginTop: 15,
  },

  preview: {
    display: "block",
    width: 150,
    height: 150,
    objectFit: "contain",
    borderRadius: 10,
    border: "1px solid #D9E1D9",
  },

  previewText: {
    fontSize: 12,
    color: "#849187",
  },

  message: {
    color: "#47745B",
    fontWeight: "bold",
  },

  button: {
    width: "100%",
    padding: 14,
    marginTop: 20,
    background: "#173F35",
    color: "white",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer",
  },

  cancelButton: {
    width: "100%",
    padding: 13,
    marginTop: 10,
    background: "#E8EDE8",
    color: "#173F35",
    border: "none",
    borderRadius: 8,
    fontWeight: "bold",
    cursor: "pointer",
  },

  listHeading: {
    color: "#173F35",
    marginTop: 40,
  },

  productGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 18,
    marginTop: 20,
    alignItems: "stretch",
  },

  productCard: {
    background: "white",
    padding: 15,
    borderRadius: 12,
    display: "flex",
    flexDirection: "column",
    height: "100%",
    boxSizing: "border-box",
  },

  productImage: {
    width: "100%",
    height: 150,
    objectFit: "contain",
  },

  status: {
    fontWeight: "bold",
    fontSize: 13,
  },

  editButton: {
    background: "#47745B",
    color: "white",
    border: "none",
    padding: 12,
    borderRadius: 7,
    cursor: "pointer",
    width: "100%",
    marginTop: "auto",
    marginBottom: 9,
    fontWeight: "bold",
  },

  deleteButton: {
    background: "#A33D35",
    color: "white",
    border: "none",
    padding: 12,
    borderRadius: 7,
    cursor: "pointer",
    width: "100%",
    fontWeight: "bold",
  },
};

export default Products;
