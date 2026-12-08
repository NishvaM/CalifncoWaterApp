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
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");

  const initialForm = {
    name: "",
    category: "Purifiers",
    description: "",
    price: "",
    dealerPrice: "",
    stock: "",
    capacity: "",
    height: "",
    weight: "",
    dimensions: "",
    material: "",
    warranty: "",
    image: "",
    available: true,
  };

  const [form, setForm] = useState(initialForm);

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

  const handleChange = (e) => {
    const { name, type, checked, value } = e.target;
    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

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
        throw new Error(result.error?.message || "Image upload failed.");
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

  const resetForm = () => {
    setForm(initialForm);
    setEditingId(null);
    setMessage("");
  };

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
      capacity: form.capacity.trim(),
      height: form.height.trim(),
      weight: form.weight.trim(),
      dimensions: form.dimensions.trim(),
      material: form.material.trim(),
      warranty: form.warranty.trim(),
      image: form.image,
      available: form.available !== false,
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

  const handleEdit = (product) => {
    setEditingId(product.id);

    setForm({
      name: product.name || "",
      category: product.category || "Purifiers",
      description: product.description || "",
      price: String(product.price ?? ""),
      dealerPrice: String(product.dealerPrice ?? ""),
      stock: String(product.stock ?? 0),
      capacity: product.capacity || "",
      height: product.height || "",
      weight: product.weight || "",
      dimensions: product.dimensions || "",
      material: product.material || "",
      warranty: product.warranty || "",
      image: product.image || "",
      available: product.available !== false,
    });

    setMessage("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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

  const isError = /^(could not|please|image must)|failed/i.test(message);

  const filteredProducts = products.filter((product) => {
    const matchesCat =
      categoryFilter === "All" || product.category === categoryFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      (product.name || "").toLowerCase().includes(q) ||
      (product.category || "").toLowerCase().includes(q) ||
      (product.description || "").toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div>
      <style>{css}</style>

      <header className="cf-page-head">
        <div>
          <span className="cf-eyebrow">Catalog Studio</span>
          <h1 className="cf-page-title">Product Management</h1>
          <p className="cf-page-sub">
            Add, edit, price, and control store visibility for Califnco
            products.
          </p>
        </div>

        <button
          type="button"
          className="cf-btn cf-btn-secondary"
          onClick={loadProducts}
          disabled={loading}
        >
          ↻ Refresh Catalog
        </button>
      </header>

      <div className="pm-layout">
        <form
          onSubmit={handleSubmit}
          className={`cf-card pm-form ${editingId ? "is-editing" : ""}`}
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
              placeholder="e.g. Copper RO Purifier"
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
              placeholder="Key features, capacity, filtration stages..."
              rows={3}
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

          <div className="pm-row">
            <div className="pm-field">
              <label htmlFor="capacity">Quantity / Capacity</label>
              <input
                id="capacity"
                name="capacity"
                value={form.capacity}
                onChange={handleChange}
                placeholder="e.g. 10 Litres / 1 Unit"
              />
            </div>

            <div className="pm-field">
              <label htmlFor="height">Height</label>
              <input
                id="height"
                name="height"
                value={form.height}
                onChange={handleChange}
                placeholder="e.g. 48 cm"
              />
            </div>
          </div>

          <div className="pm-row">
            <div className="pm-field">
              <label htmlFor="weight">Weight</label>
              <input
                id="weight"
                name="weight"
                value={form.weight}
                onChange={handleChange}
                placeholder="e.g. 7.5 kg"
              />
            </div>

            <div className="pm-field">
              <label htmlFor="dimensions">Dimensions</label>
              <input
                id="dimensions"
                name="dimensions"
                value={form.dimensions}
                onChange={handleChange}
                placeholder="e.g. 32 × 24 × 48 cm"
              />
            </div>
          </div>

          <div className="pm-row">
            <div className="pm-field">
              <label htmlFor="material">Material</label>
              <input
                id="material"
                name="material"
                value={form.material}
                onChange={handleChange}
                placeholder="e.g. Food-Grade ABS"
              />
            </div>

            <div className="pm-field">
              <label htmlFor="warranty">Warranty</label>
              <input
                id="warranty"
                name="warranty"
                value={form.warranty}
                onChange={handleChange}
                placeholder="e.g. 1 Year"
              />
            </div>
          </div>

          <label className="pm-check">
            <input
              type="checkbox"
              name="available"
              checked={form.available !== false}
              onChange={handleChange}
            />
            <span>Visible in Store (shows Out of Stock when stock is 0)</span>
          </label>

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
                {editingId ? "Current product image" : "Uploaded preview"}
              </span>
            </div>
          )}

          {message && (
            <p
              className={`cf-alert ${isError ? "is-error" : "is-ok"}`}
              style={{ marginTop: 14, marginBottom: 0 }}
              role="status"
            >
              {message}
            </p>
          )}

          <div className="pm-actions">
            <button
              type="submit"
              className="cf-btn cf-btn-primary"
              style={{ width: "100%" }}
              disabled={saving || uploading}
            >
              {uploading
                ? "Uploading image..."
                : saving
                ? "Saving..."
                : editingId
                ? "Save Changes"
                : "Add Product"}
            </button>

            {editingId && (
              <button
                type="button"
                className="cf-btn cf-btn-secondary"
                style={{ width: "100%" }}
                onClick={resetForm}
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        <section className="pm-list">
          <div className="cf-toolbar">
            <h2 className="pm-list-head">
              Catalog <span>{filteredProducts.length}</span>
            </h2>

            <input
              type="search"
              className="cf-search"
              placeholder="Search products..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />

            <select
              className="cf-select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="All">All Categories</option>
              <option value="Purifiers">Purifiers</option>
              <option value="Dispensers">Dispensers</option>
              <option value="Pumps">Pumps</option>
              <option value="Filters">Filters</option>
              <option value="Spare Parts">Spare Parts</option>
            </select>
          </div>

          {loading && products.length === 0 ? (
            <div className="cf-empty">
              <h3>Loading catalog...</h3>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="cf-empty">
              <div className="cf-empty-icon">📦</div>
              <h3>No products found</h3>
              <p>Try adjusting your search or add a new product.</p>
            </div>
          ) : (
            <div className="pm-grid">
              {filteredProducts.map((product) => {
                const inStock = Number(product.stock ?? 0) > 0;
                const isHidden = product.available === false;

                return (
                  <article key={product.id} className="cf-card pm-card">
                    <div className="pm-card-img">
                      <img src={product.image} alt={product.name} />
                      <span
                        className={`cf-badge pm-badge ${
                          isHidden
                            ? "is-neutral"
                            : inStock
                            ? "is-delivered"
                            : "is-cancelled"
                        }`}
                      >
                        {isHidden
                          ? "Hidden"
                          : inStock
                          ? "In Stock"
                          : "Out of Stock"}
                      </span>
                    </div>

                    <div className="pm-card-body">
                      <p className="pm-cat">{product.category}</p>
                      <h3>{product.name}</h3>

                      <dl className="pm-meta">
                        <div>
                          <dt>Retail</dt>
                          <dd>₹{Number(product.price || 0).toLocaleString("en-IN")}</dd>
                        </div>
                        <div>
                          <dt>Dealer</dt>
                          <dd>
                            {product.dealerPrice != null
                              ? `₹${Number(product.dealerPrice).toLocaleString("en-IN")}`
                              : "Not set"}
                          </dd>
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
                        className="cf-btn cf-btn-secondary"
                        style={{ width: "100%" }}
                        onClick={() => handleEdit(product)}
                      >
                        Edit Product
                      </button>

                      <button
                        type="button"
                        className="cf-btn cf-btn-danger-outline"
                        style={{ width: "100%" }}
                        onClick={() => handleDelete(product.id)}
                      >
                        Delete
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
.pm-layout {
  display: grid;
  grid-template-columns: minmax(310px, 390px) 1fr;
  gap: 24px;
  align-items: start;
}

.pm-form {
  position: sticky;
  top: 76px;
  max-height: calc(100vh - 96px);
  overflow-y: auto;
}

.pm-form.is-editing {
  border-color: var(--cf-sage);
  box-shadow: 0 0 0 2px rgba(71, 116, 91, 0.16), var(--cf-shadow-md);
}

.pm-form-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--cf-line);
}
.pm-form-head h2 {
  font-size: 18px;
  font-weight: 800;
}
.pm-chip {
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  padding: 3px 10px;
  border-radius: 999px;
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
}

.pm-field {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
}
.pm-field label {
  font-size: 12.5px;
  font-weight: 700;
  color: var(--cf-ink);
  margin-bottom: 5px;
}
.pm-field input,
.pm-field select,
.pm-field textarea {
  width: 100%;
  padding: 10px 12px;
  font-size: 13.5px;
  color: var(--cf-ink);
  background: var(--cf-surface-alt);
  border: 1px solid var(--cf-line-strong);
  border-radius: 10px;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease;
}
.pm-field textarea {
  resize: vertical;
}
.pm-field input:focus,
.pm-field select:focus,
.pm-field textarea:focus {
  outline: none;
  background: #ffffff;
  border-color: var(--cf-sage);
  box-shadow: 0 0 0 3px rgba(71, 116, 91, 0.16);
}

.pm-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.pm-check {
  margin-top: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cf-ink);
  cursor: pointer;
}
.pm-check input {
  width: 16px;
  height: 16px;
  accent-color: var(--cf-forest);
}

.pm-file {
  padding: 7px 8px !important;
  background: #ffffff !important;
  cursor: pointer;
}
.pm-file::file-selector-button {
  margin-right: 10px;
  padding: 6px 11px;
  border: 1px solid #c6d5ca;
  border-radius: 7px;
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.pm-hint {
  margin-top: 5px;
  font-size: 11.5px;
  color: var(--cf-muted);
}
.pm-note {
  margin-top: 10px;
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cf-sage);
}
.pm-preview {
  margin-top: 12px;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px;
  border: 1px dashed var(--cf-line-strong);
  border-radius: 10px;
  background: var(--cf-surface-alt);
}
.pm-preview img {
  width: 64px;
  height: 64px;
  object-fit: contain;
  background: #ffffff;
  border: 1px solid var(--cf-line);
  border-radius: 8px;
  padding: 4px;
}
.pm-preview span {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--cf-muted);
}

.pm-actions {
  margin-top: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pm-list {
  min-width: 0;
}
.pm-list-head {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 800;
  margin-right: auto;
}
.pm-list-head span {
  font-size: 12px;
  font-weight: 700;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--cf-sage-soft);
  color: var(--cf-forest);
}

.pm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
  gap: 18px;
}

.pm-card {
  padding: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.pm-card-img {
  position: relative;
  height: 170px;
  padding: 16px;
  background: linear-gradient(180deg, #fcfdfc 0%, #f1f5f2 100%);
  border-bottom: 1px solid var(--cf-line);
}
.pm-card-img img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}
.pm-badge {
  position: absolute;
  top: 10px;
  left: 10px;
}
.pm-card-body {
  padding: 15px 17px 8px;
  flex: 1;
}
.pm-cat {
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--cf-sage);
  margin-bottom: 4px;
}
.pm-card-body h3 {
  font-size: 15.5px;
  font-weight: 700;
  line-height: 1.3;
  margin-bottom: 12px;
}
.pm-meta {
  margin: 0;
  display: grid;
  gap: 6px;
}
.pm-meta div {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
  padding-bottom: 6px;
  border-bottom: 1px solid #eef2ee;
}
.pm-meta div:last-child {
  border-bottom: 0;
  padding-bottom: 0;
}
.pm-meta dt {
  color: var(--cf-muted);
}
.pm-meta dd {
  margin: 0;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.pm-card-actions {
  padding: 12px 17px 17px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

@media (max-width: 1024px) {
  .pm-layout {
    grid-template-columns: 1fr;
  }
  .pm-form {
    position: static;
    max-height: none;
  }
}
`;

export default Products;
