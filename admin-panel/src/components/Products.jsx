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
        <h1>Product Management</h1>
        <p>Add, edit and manage Califnco products.</p>
      </header>

      <div className="pm-layout">
        <form onSubmit={handleSubmit} className="pm-form">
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
          <h2 className="pm-list-head">
            Existing Products <span>{products.length}</span>
          </h2>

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
        </section>
      </div>
    </div>
  );
}

const css = `
.pm {
  --green-900: #173F35;
  --green-600: #47745B;
  --red-600: #A33D35;
  --ink: #24352D;
  --muted: #6B7A71;
  --line: #E1E7E1;
  --surface: #FFFFFF;
  --canvas: #F4F2EB;
  min-height: 100vh;
  padding: 40px clamp(16px, 4vw, 48px) 64px;
  background: var(--canvas);
  color: var(--ink);
  font-family: "Inter", "Segoe UI", system-ui, -apple-system, Arial, sans-serif;
  line-height: 1.5;
  box-sizing: border-box;
}
.pm *, .pm *::before, .pm *::after { box-sizing: border-box; }

.pm-header { max-width: 1400px; margin: 0 auto 28px; }
.pm-header h1 {
  margin: 0 0 6px;
  font-size: clamp(26px, 3.5vw, 36px);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--green-900);
}
.pm-header p { margin: 0; color: var(--muted); font-size: 15px; }

.pm-layout {
  max-width: 1400px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(320px, 420px) 1fr;
  gap: 28px;
  align-items: start;
}

/* Form */
.pm-form {
  position: sticky;
  top: 24px;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 24px;
  box-shadow: 0 1px 2px rgba(23, 63, 53, 0.05);
}
.pm-form-head {
  display: flex; align-items: center; justify-content: space-between;
  gap: 12px; margin-bottom: 8px;
  padding-bottom: 16px; border-bottom: 1px solid var(--line);
}
.pm-form-head h2 { margin: 0; font-size: 19px; font-weight: 650; color: var(--green-900); }
.pm-chip {
  font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px;
  background: #E7F0EA; color: var(--green-600);
}

.pm-field { margin-top: 16px; display: flex; flex-direction: column; min-width: 0; }
.pm-field label { font-size: 13.5px; font-weight: 600; margin-bottom: 6px; }
.pm-field input, .pm-field select, .pm-field textarea {
  width: 100%;
  padding: 10px 12px;
  font: inherit; font-size: 14px; color: var(--ink);
  background: #FCFDFC;
  border: 1px solid #CFD8CF;
  border-radius: 8px;
  transition: border-color .15s, box-shadow .15s;
}
.pm-field textarea { resize: vertical; min-height: 96px; }
.pm-field input::placeholder, .pm-field textarea::placeholder { color: #9AA79F; }
.pm-field input:focus, .pm-field select:focus, .pm-field textarea:focus {
  outline: none;
  border-color: var(--green-600);
  box-shadow: 0 0 0 3px rgba(71, 116, 91, 0.18);
}
.pm-file { padding: 8px !important; cursor: pointer; background: #fff !important; }
.pm-file::file-selector-button {
  margin-right: 12px; padding: 6px 12px; border: 0; border-radius: 6px;
  background: #E7F0EA; color: var(--green-900); font-weight: 600; cursor: pointer;
}
.pm-hint { margin-top: 6px; font-size: 12px; color: var(--muted); }
.pm-row { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }

.pm-note { margin: 12px 0 0; font-size: 13px; color: var(--muted); }
.pm-preview {
  margin-top: 14px; display: flex; align-items: center; gap: 14px;
  padding: 10px; border: 1px dashed #CFD8CF; border-radius: 10px; background: #FAFBFA;
}
.pm-preview img {
  width: 84px; height: 84px; object-fit: contain;
  background: #fff; border: 1px solid var(--line); border-radius: 8px;
}
.pm-preview span { font-size: 13px; color: var(--muted); }

.pm-message {
  margin: 16px 0 0; padding: 10px 12px; border-radius: 8px;
  font-size: 13.5px; font-weight: 600;
}
.pm-message.is-ok { background: #E7F0EA; color: var(--green-600); }
.pm-message.is-error { background: #F9E8E6; color: var(--red-600); }

.pm-actions { margin-top: 20px; display: flex; flex-direction: column; gap: 10px; }

/* Buttons */
.pm-btn {
  width: 100%; padding: 11px 14px;
  font: inherit; font-size: 14px; font-weight: 600;
  border: 1px solid transparent; border-radius: 8px; cursor: pointer;
  transition: background .15s, border-color .15s, color .15s;
}
.pm-btn:focus-visible { outline: 3px solid rgba(71, 116, 91, 0.35); outline-offset: 2px; }
.pm-btn:disabled { opacity: .6; cursor: not-allowed; }
.pm-btn-primary { background: var(--green-900); color: #fff; }
.pm-btn-primary:hover:not(:disabled) { background: #0F2D25; }
.pm-btn-secondary { background: #fff; color: var(--green-900); border-color: #CFD8CF; }
.pm-btn-secondary:hover { background: #F2F6F2; }
.pm-btn-edit { background: #fff; color: var(--green-900); border-color: #CFD8CF; }
.pm-btn-edit:hover { background: #E7F0EA; border-color: var(--green-600); }
.pm-btn-delete { background: #fff; color: var(--red-600); border-color: #E8C6C2; }
.pm-btn-delete:hover { background: #F9E8E6; border-color: var(--red-600); }

/* List */
.pm-list-head {
  display: flex; align-items: center; gap: 10px;
  margin: 0 0 16px; font-size: 19px; font-weight: 650; color: var(--green-900);
}
.pm-list-head span {
  font-size: 13px; font-weight: 600; padding: 2px 10px; border-radius: 999px;
  background: #E7F0EA; color: var(--green-600);
}
.pm-empty {
  padding: 40px 20px; text-align: center; color: var(--muted);
  background: var(--surface); border: 1px dashed #CFD8CF; border-radius: 12px;
}
.pm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 18px;
}
.pm-card {
  display: flex; flex-direction: column; height: 100%;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(23, 63, 53, 0.05);
}
.pm-card-img {
  position: relative; height: 170px; padding: 14px;
  background: #FAFBFA; border-bottom: 1px solid var(--line);
}
.pm-card-img img { width: 100%; height: 100%; object-fit: contain; display: block; }
.pm-badge {
  position: absolute; top: 10px; left: 10px;
  font-size: 12px; font-weight: 600; padding: 3px 10px; border-radius: 999px;
}
.pm-badge.in { background: #E7F0EA; color: var(--green-600); }
.pm-badge.out { background: #F9E8E6; color: var(--red-600); }

.pm-card-body { padding: 14px 16px 6px; flex: 1; }
.pm-cat { margin: 0 0 2px; font-size: 12.5px; color: var(--muted); }
.pm-card-body h3 {
  margin: 0 0 12px; font-size: 16px; font-weight: 650; line-height: 1.3;
  color: var(--green-900); overflow-wrap: anywhere;
}
.pm-meta { margin: 0; display: grid; gap: 6px; }
.pm-meta div {
  display: flex; justify-content: space-between; gap: 8px;
  font-size: 13.5px; padding-bottom: 6px; border-bottom: 1px solid #F0F3F0;
}
.pm-meta div:last-child { border-bottom: 0; }
.pm-meta dt { color: var(--muted); }
.pm-meta dd { margin: 0; font-weight: 600; }

.pm-card-actions { padding: 12px 16px 16px; display: grid; gap: 8px; }

@media (max-width: 960px) {
  .pm-layout { grid-template-columns: 1fr; }
  .pm-form { position: static; }
}
@media (max-width: 480px) {
  .pm-row { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .pm * { transition: none !important; }
}
`;

export default Products;