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

  // Styling only: pick the message tone (does not affect behaviour)
  const isError = /^(could not|please|image must)|failed/i.test(message);

  return (
    <div className="pm">
      <style>{css}</style>

      <header className="pm-header">
        <div className="pm-header-inner">
          <span className="pm-eyebrow">Catalog Studio</span>
          <h1>Product Management</h1>
          <p>Add, edit and manage Califnco products.</p>
        </div>
      </header>

      <div className="pm-layout">
        <form
          onSubmit={handleSubmit}
          className={`pm-form ${editingId ? "is-editing" : ""}`}
        >
          <div className="pm-form-head">
            <h2>{editingId ? "Edit Product" : "Add New Product"}</h2>
            {editingId && <span className="pm-chip">Editing</span>}
          </div>

          <div className="pm-field">
            <label htmlFor="name">Product Name</label>
            <input
              id="name"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Enter product name"
              required
            />
          </div>

          <div className="pm-field">
            <label htmlFor="category">Category</label>
            <select
              id="category"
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
          </div>

          <div className="pm-field">
            <label htmlFor="description">Description</label>
            <textarea
              id="description"
              name="description"
              value={form.description}
              onChange={handleChange}
              placeholder="Enter product description"
              rows={4}
              required
            />
          </div>

          <div className="pm-row">
            <div className="pm-field">
              <label htmlFor="price">Retail Price (₹)</label>
              <input
                id="price"
                type="number"
                name="price"
                min="0.01"
                step="0.01"
                value={form.price}
                onChange={handleChange}
                required
              />
            </div>

            <div className="pm-field">
              <label htmlFor="dealerPrice">Dealer Price (₹)</label>
              <input
                id="dealerPrice"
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

          <div className="pm-field">
            <label htmlFor="stock">Stock Quantity</label>
            <input
              id="stock"
              type="number"
              name="stock"
              min="0"
              step="1"
              value={form.stock}
              onChange={handleChange}
              required
            />
          </div>

          <div className="pm-field">
            <label htmlFor="image">
              {editingId ? "Change Product Image (Optional)" : "Product Image"}
            </label>
            <input
              id="image"
              className="pm-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => uploadImage(e.target.files?.[0])}
            />
            <span className="pm-hint">JPG, PNG or WebP, up to 5 MB.</span>
          </div>

          {uploading && <p className="pm-note">Uploading image...</p>}

          {form.image && (
            <div className="pm-preview">
              <img src={form.image} alt="Product preview" />
              <span>
                {editingId ? "Current product image" : "Product image preview"}
              </span>
            </div>
          )}

          {message && (
            <p
              className={`pm-message ${isError ? "is-error" : "is-ok"}`}
              role="status"
            >
              {message}
            </p>
          )}

          <div className="pm-actions">
            <button
              type="submit"
              className="pm-btn pm-btn-primary"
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
                className="pm-btn pm-btn-secondary"
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        <section className="pm-list">
          <div className="pm-list-bar">
            <h2 className="pm-list-head">
              Existing Products <span>{products.length}</span>
            </h2>
          </div>

          <div className="pm-list-scroll">
            {loading && products.length === 0 ? (
              <p className="pm-empty">Loading products...</p>
            ) : products.length === 0 ? (
              <p className="pm-empty">No products found.</p>
            ) : (
              <div className="pm-grid">
                {products.map((product) => {
                  const inStock = Number(product.stock ?? 0) > 0;

                  return (
                    <article key={product.id} className="pm-card">
                      <div className="pm-card-img">
                        <img src={product.image} alt={product.name} />
                        <span
                          className={`pm-badge ${inStock ? "in" : "out"}`}
                        >
                          {inStock ? "Available" : "Unavailable"}
                        </span>
                      </div>

                      <div className="pm-card-body">
                        <p className="pm-cat">{product.category}</p>
                        <h3>{product.name}</h3>

                        <dl className="pm-meta">
                          <div>
                            <dt>Retail</dt>
                            <dd>₹{product.price}</dd>
                          </div>
                          <div>
                            <dt>Dealer</dt>
                            <dd>₹{product.dealerPrice ?? "Not set"}</dd>
                          </div>
                          <div>
                            <dt>Stock</dt>
                            <dd>{product.stock ?? 0}</dd>
                          </div>
                        </dl>
                      </div>

                      <div className="pm-card-actions">
                        <button
                          type="button"
                          className="pm-btn pm-btn-edit"
                          onClick={() => handleEdit(product)}
                        >
                          Edit Product
                        </button>

                        <button
                          type="button"
                          className="pm-btn pm-btn-delete"
                          onClick={() => handleDelete(product.id)}
                        >
                          Delete Product
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

const css = `
.pm {
  --green-900: #173F35;
  --green-800: #1F4E42;
  --green-600: #3E6B53;
  --green-soft: #E6EFEA;
  --red-600: #A33D35;
  --red-soft: #F9E7E5;
  --ink: #21312A;
  --muted: #65766E;
  --line: #DFE6E0;
  --line-strong: #C9D4CB;
  --surface: #FFFFFF;
  --surface-tint: #F9FBF9;
  --canvas: #F3F1EA;
  --shadow-sm: 0 1px 2px rgba(23, 63, 53, 0.05), 0 4px 12px rgba(23, 63, 53, 0.03);
  --shadow-md: 0 8px 24px rgba(23, 63, 53, 0.08), 0 2px 6px rgba(23, 63, 53, 0.04);
  min-height: 100vh;
  padding: 36px clamp(16px, 4vw, 48px) 72px;
  background:
    radial-gradient(circle at top right, rgba(71, 116, 91, 0.07), transparent 42%),
    var(--canvas);
  color: var(--ink);
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
  line-height: 1.5;
  font-variant-numeric: tabular-nums;
  box-sizing: border-box;
}
.pm *, .pm *::before, .pm *::after { box-sizing: border-box; }

.pm-header {
  max-width: 1400px;
  margin: 0 auto 30px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--line);
}
.pm-eyebrow {
  display: inline-block;
  margin-bottom: 6px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--green-600);
}
.pm-header h1 {
  margin: 0 0 6px;
  font-size: clamp(26px, 3.4vw, 35px);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.15;
  color: var(--green-900);
}
.pm-header p {
  margin: 0;
  color: var(--muted);
  font-size: 15px;
}

.pm-layout {
  max-width: 1400px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(320px, 410px) 1fr;
  gap: 30px;
  align-items: start;
}

/* Form */
.pm-form {
  position: sticky;
  top: 24px;
  max-height: calc(100vh - 48px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  padding: 24px;
  box-shadow: var(--shadow-sm);
  transition: border-color .2s ease, box-shadow .2s ease;
}
.pm-form::-webkit-scrollbar {
  width: 6px;
}
.pm-form::-webkit-scrollbar-track {
  background: transparent;
  margin-block: 10px;
}
.pm-form::-webkit-scrollbar-thumb {
  background: var(--line-strong);
  border-radius: 999px;
}
.pm-form::-webkit-scrollbar-thumb:hover {
  background: var(--green-600);
}
.pm-form.is-editing {
  border-color: var(--green-600);
  box-shadow: 0 0 0 1px rgba(62, 107, 83, 0.25), var(--shadow-md);
}
.pm-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line);
}
.pm-form-head h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--green-900);
}
.pm-chip {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--green-soft);
  color: var(--green-900);
}

.pm-field {
  margin-top: 16px;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pm-field label {
  font-size: 13px;
  font-weight: 600;
  color: var(--ink);
  margin-bottom: 6px;
}
.pm-field input,
.pm-field select,
.pm-field textarea {
  width: 100%;
  padding: 10px 12px;
  font: inherit;
  font-size: 14px;
  color: var(--ink);
  background: var(--surface-tint);
  border: 1px solid var(--line-strong);
  border-radius: 9px;
  transition: border-color .15s ease, box-shadow .15s ease, background-color .15s ease;
}
.pm-field textarea {
  resize: vertical;
  min-height: 96px;
}
.pm-field input::placeholder,
.pm-field textarea::placeholder {
  color: #96A49C;
}
.pm-field input:hover:not(:focus),
.pm-field select:hover:not(:focus),
.pm-field textarea:hover:not(:focus) {
  border-color: #B4C3B7;
}
.pm-field input:focus,
.pm-field select:focus,
.pm-field textarea:focus {
  outline: none;
  background: var(--surface);
  border-color: var(--green-600);
  box-shadow: 0 0 0 3px rgba(62, 107, 83, 0.16);
}
.pm-file {
  padding: 7px 8px !important;
  cursor: pointer;
  background: var(--surface) !important;
}
.pm-file::file-selector-button {
  margin-right: 12px;
  padding: 6px 12px;
  border: 1px solid #C6D5CA;
  border-radius: 7px;
  background: var(--green-soft);
  color: var(--green-900);
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: background-color .15s ease, border-color .15s ease;
}
.pm-file::file-selector-button:hover {
  background: #D6E6DD;
  border-color: var(--green-600);
}
.pm-hint {
  margin-top: 6px;
  font-size: 12px;
  color: var(--muted);
}
.pm-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
}

.pm-note {
  margin: 12px 0 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--muted);
}
.pm-preview {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 10px 12px;
  border: 1px dashed var(--line-strong);
  border-radius: 10px;
  background: var(--surface-tint);
}
.pm-preview img {
  width: 76px;
  height: 76px;
  flex-shrink: 0;
  object-fit: contain;
  padding: 4px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 8px;
}
.pm-preview span {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--muted);
}

.pm-message {
  margin: 16px 0 0;
  padding: 10px 13px;
  border-radius: 9px;
  font-size: 13px;
  font-weight: 600;
  border: 1px solid transparent;
}
.pm-message.is-ok {
  background: var(--green-soft);
  border-color: #C7DBD0;
  color: var(--green-900);
}
.pm-message.is-error {
  background: var(--red-soft);
  border-color: #EBC5C1;
  color: var(--red-600);
}

.pm-actions {
  margin-top: 22px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* Buttons */
.pm-btn {
  width: 100%;
  padding: 10.5px 14px;
  font: inherit;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: -0.005em;
  border: 1px solid transparent;
  border-radius: 9px;
  cursor: pointer;
  transition: background-color .15s ease, border-color .15s ease, color .15s ease, transform .12s ease, box-shadow .15s ease;
}
.pm-btn:active:not(:disabled) {
  transform: translateY(1px);
}
.pm-btn:focus-visible {
  outline: 3px solid rgba(62, 107, 83, 0.35);
  outline-offset: 2px;
}
.pm-btn:disabled {
  opacity: .58;
  cursor: not-allowed;
}
.pm-btn-primary {
  background: var(--green-900);
  color: #FFFFFF;
  box-shadow: 0 1px 2px rgba(23, 63, 53, 0.2);
}
.pm-btn-primary:hover:not(:disabled) {
  background: var(--green-800);
}
.pm-btn-secondary {
  background: var(--surface);
  color: var(--green-900);
  border-color: var(--line-strong);
}
.pm-btn-secondary:hover {
  background: var(--surface-tint);
  border-color: var(--green-600);
}
.pm-btn-edit {
  background: var(--surface);
  color: var(--green-900);
  border-color: var(--line-strong);
}
.pm-btn-edit:hover {
  background: var(--green-soft);
  border-color: var(--green-600);
}
.pm-btn-delete {
  background: var(--surface);
  color: var(--red-600);
  border-color: #E7C4C0;
}
.pm-btn-delete:hover {
  background: var(--red-soft);
  border-color: var(--red-600);
}

/* List */
.pm-list {
  min-width: 0;
}
.pm-list-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 18px;
}
.pm-list-head {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 18px;
  font-weight: 700;
  letter-spacing: -0.015em;
  color: var(--green-900);
}
.pm-list-head span {
  font-size: 12.5px;
  font-weight: 700;
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--green-soft);
  color: var(--green-900);
}
.pm-list-scroll {
  max-height: calc(100vh - 110px);
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
  padding: 2px 6px 8px 2px;
}
.pm-list-scroll::-webkit-scrollbar {
  width: 6px;
}
.pm-list-scroll::-webkit-scrollbar-track {
  background: transparent;
}
.pm-list-scroll::-webkit-scrollbar-thumb {
  background: var(--line-strong);
  border-radius: 999px;
}
.pm-list-scroll::-webkit-scrollbar-thumb:hover {
  background: var(--green-600);
}
.pm-empty {
  padding: 48px 24px;
  text-align: center;
  font-size: 14px;
  color: var(--muted);
  background: var(--surface);
  border: 1px dashed var(--line-strong);
  border-radius: 14px;
}
.pm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(238px, 1fr));
  gap: 20px;
}
.pm-card {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  transition: transform .18s ease, box-shadow .18s ease, border-color .18s ease;
}
.pm-card:hover {
  transform: translateY(-2px);
  border-color: var(--line-strong);
  box-shadow: var(--shadow-md);
}
.pm-card-img {
  position: relative;
  height: 176px;
  padding: 16px;
  background: linear-gradient(180deg, #FCFDFC 0%, #F3F6F4 100%);
  border-bottom: 1px solid var(--line);
}
.pm-card-img img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.pm-badge {
  position: absolute;
  top: 11px;
  left: 11px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.02em;
  padding: 3px 10px;
  border-radius: 999px;
  backdrop-filter: blur(4px);
}
.pm-badge.in {
  background: rgba(230, 239, 234, 0.94);
  color: var(--green-900);
}
.pm-badge.out {
  background: rgba(249, 231, 229, 0.94);
  color: var(--red-600);
}

.pm-card-body {
  padding: 15px 17px 6px;
  flex: 1;
}
.pm-cat {
  margin: 0 0 4px;
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--green-600);
}
.pm-card-body h3 {
  margin: 0 0 14px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1.32;
  color: var(--green-900);
  overflow-wrap: anywhere;
}
.pm-meta {
  margin: 0;
  display: grid;
  gap: 7px;
}
.pm-meta div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 8px;
  font-size: 13.5px;
  padding-bottom: 7px;
  border-bottom: 1px solid #EEF2EF;
}
.pm-meta div:last-child {
  border-bottom: 0;
  padding-bottom: 2px;
}
.pm-meta dt {
  color: var(--muted);
  font-size: 13px;
}
.pm-meta dd {
  margin: 0;
  font-weight: 600;
  color: var(--ink);
}

.pm-card-actions {
  padding: 12px 17px 17px;
  display: grid;
  gap: 8px;
}

@media (max-width: 960px) {
  .pm-layout {
    grid-template-columns: 1fr;
  }
  .pm-form {
    position: static;
    max-height: none;
    overflow-y: visible;
  }
  .pm-list-scroll {
    max-height: none;
    overflow-y: visible;
    padding: 0;
  }
}
@media (max-width: 480px) {
  .pm-row {
    grid-template-columns: 1fr;
  }
}
@media (prefers-reduced-motion: reduce) {
  .pm * {
    transition: none !important;
  }
}
`;

export default Products;