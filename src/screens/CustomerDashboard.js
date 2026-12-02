
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  Image,
  ActivityIndicator,
  Alert,
} from "react-native";

import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

const COLORS = {
  primary: "#173F35",
  secondary: "#47745B",
  cream: "#F5F0E5",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  red: "#A04444",
};

const categories = [
  { icon: "💧", name: "All" },
  { icon: "🚰", name: "Purifiers" },
  { icon: "🫗", name: "Dispensers" },
  { icon: "⚙️", name: "Pumps" },
  { icon: "🔧", name: "Filters" },
  { icon: "🧰", name: "Spare Parts" },
];

const normalizeText = (value = "") =>
  String(value).toLowerCase().trim().replace(/\s+/g, " ");

export default function CustomerDashboard({
  user,
  onLogout,
  cart = [],
  onAddToCart,
  onOpenCart,
  onBookService,
  onOpenOrders,
  onOpenServices,
  onOpenProfile,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // GET PRODUCT STOCK
  const getStock = (product) =>
    Math.max(0, Number(product?.stock ?? 0));

  // CHECK OUT OF STOCK
  const isOutOfStock = (product) => getStock(product) <= 0;

  useEffect(() => {
    fetchProducts();
  }, []);

  // FETCH PRODUCTS
  const fetchProducts = async () => {
    try {
      setLoading(true);

      const snapshot = await getDocs(collection(db, "products"));

      const productList = snapshot.docs
        .map((document) => ({
          ...document.data(),
          id: document.id,
        }))
        // Hide products explicitly disabled by admin,
        // but keep products whose stock is zero visible.
        .filter((product) => product.available !== false);

      setProducts(productList);
    } catch (error) {
      console.log("Product loading error:", error);

      Alert.alert(
        "Unable to load products",
        "Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // FILTER PRODUCTS
  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === "All" ||
      product.category === selectedCategory;

    const matchesSearch =
      normalizeText(product.name).includes(normalizeText(search));

    return matchesCategory && matchesSearch;
  });

  // VIEW PRODUCT DETAILS
  const showProductDetails = (product) => {
    const stockMessage = isOutOfStock(product)
      ? "\n\nAvailability: OUT OF STOCK"
      : `\n\nAvailable Stock: ${getStock(product)}`;

    Alert.alert(
      product.name,
      `${product.description || "Quality water solution"}\n\nPrice: ₹${Number(
        product.price || 0
      ).toLocaleString("en-IN")}${stockMessage}`,
      [{ text: "OK" }]
    );
  };

  // ADD TO CART WITH STOCK VALIDATION
  const handleAddToCart = (product) => {
    if (isOutOfStock(product)) {
      Alert.alert(
        "Out of Stock",
        "Sorry! This product is currently unavailable."
      );
      return;
    }

    if (typeof onAddToCart === "function") {
      onAddToCart(product);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor={COLORS.primary}
        barStyle="light-content"
      />

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* HEADER */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>CALIFNCO.</Text>
            <Text style={styles.tagline}>
              Pure Water. Better Living.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.cartButton}
            onPress={onOpenCart}
          >
            <Text style={styles.cartIcon}>🛒</Text>

            {cartCount > 0 && (
              <View style={styles.cartBadge}>
                <Text style={styles.cartBadgeText}>
                  {cartCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </View>

        {/* WELCOME */}
        <View style={styles.welcome}>
          <Text style={styles.greeting}>
            Hello, {user?.name || "Customer"} 👋
          </Text>

          <Text style={styles.welcomeText}>
            Find the perfect water solution for your home.
          </Text>
        </View>

        {/* SEARCH */}
        <TextInput
          style={styles.search}
          placeholder="Search water purifiers, filters..."
          placeholderTextColor={COLORS.muted}
          value={search}
          onChangeText={setSearch}
        />

        {/* HERO */}
        <View style={styles.hero}>
          <Text style={styles.heroSmall}>
            PURE WATER, HEALTHY LIFE
          </Text>

          <Text style={styles.heroTitle}>
            Discover the purity of life.
          </Text>

          <Text style={styles.heroDescription}>
            Explore reliable water purification solutions.
          </Text>

          <TouchableOpacity
            style={styles.heroButton}
            onPress={() => {
              setSelectedCategory("All");
              setSearch("");
            }}
          >
            <Text style={styles.heroButtonText}>
              Explore Collection →
            </Text>
          </TouchableOpacity>
        </View>

        {/* CATEGORIES */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Categories</Text>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categories}
        >
          {categories.map((category) => (
            <TouchableOpacity
              key={category.name}
              style={[
                styles.category,
                selectedCategory === category.name &&
                  styles.selectedCategory,
              ]}
              onPress={() => setSelectedCategory(category.name)}
            >
              <Text style={styles.categoryIcon}>
                {category.icon}
              </Text>

              <Text
                style={[
                  styles.categoryName,
                  selectedCategory === category.name &&
                    styles.selectedCategoryName,
                ]}
              >
                {category.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* PRODUCTS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedCategory === "All"
              ? "All Products"
              : selectedCategory}
          </Text>

          <Text style={styles.viewAll}>
            {filteredProducts.length} items
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator
              size="large"
              color={COLORS.primary}
            />

            <Text style={styles.loadingText}>
              Loading products...
            </Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🔍</Text>
            <Text style={styles.emptyText}>
              No products found.
            </Text>
          </View>
        ) : (
          <View style={styles.productGrid}>
            {filteredProducts.map((product) => {
              const outOfStock = isOutOfStock(product);

              return (
                <View
                  key={product.id}
                  style={styles.productCard}
                >
                  {/* PRODUCT IMAGE */}
                  <View style={styles.productImage}>
                    {product.image ? (
                      <Image
                        source={{ uri: product.image }}
                        style={styles.productPhoto}
                        resizeMode="contain"
                      />
                    ) : (
                      <Text style={styles.productEmoji}>💧</Text>
                    )}

                    {outOfStock && (
                      <View style={styles.outOfStockBadge}>
                        <Text style={styles.outOfStockBadgeText}>
                          OUT OF STOCK
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* PRODUCT NAME */}
                  <Text
                    style={styles.productName}
                    numberOfLines={2}
                  >
                    {product.name}
                  </Text>

                  {/* PRICE */}
                  <Text style={styles.productPrice}>
                    ₹{Number(product.price || 0).toLocaleString("en-IN")}
                  </Text>

                  {/* STOCK STATUS */}
                  <Text
                    style={[
                      styles.stockStatus,
                      outOfStock
                        ? styles.stockUnavailable
                        : styles.stockAvailable,
                    ]}
                  >
                    {outOfStock
                      ? "Currently unavailable"
                      : `In Stock: ${getStock(product)}`}
                  </Text>

                  {/* VIEW PRODUCT */}
                  <TouchableOpacity
                    style={styles.viewButton}
                    onPress={() => showProductDetails(product)}
                  >
                    <Text style={styles.viewButtonText}>
                      View Product
                    </Text>
                  </TouchableOpacity>

                  {/* ADD TO CART */}
                  <TouchableOpacity
                    style={[
                      styles.addButton,
                      outOfStock && styles.disabledAddButton,
                    ]}
                    onPress={() => handleAddToCart(product)}
                    disabled={outOfStock}
                    activeOpacity={outOfStock ? 1 : 0.7}
                  >
                    <Text
                      style={[
                        styles.addButtonText,
                        outOfStock && styles.disabledAddButtonText,
                      ]}
                    >
                      {outOfStock
                        ? "Out of Stock"
                        : "+ Add to Cart"}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* REFRESH PRODUCTS */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={fetchProducts}
          disabled={loading}
        >
          <Text style={styles.refreshButtonText}>
            ↻ Refresh Products
          </Text>
        </TouchableOpacity>

        {/* MY ORDERS */}
        <TouchableOpacity
          style={styles.ordersButton}
          onPress={onOpenOrders}
        >
          <Text style={styles.ordersButtonText}>
            📦 My Orders →
          </Text>
        </TouchableOpacity>

        {/* MY SERVICES */}
        <TouchableOpacity
          style={styles.myServicesButton}
          onPress={onOpenServices}
        >
          <Text style={styles.myServicesButtonText}>
            🛠️ My Services →
          </Text>
        </TouchableOpacity>

        {/* MY PROFILE */}
        <TouchableOpacity
          style={styles.profileButton}
          onPress={onOpenProfile}
        >
          <Text style={styles.profileButtonText}>
            👤 My Profile →
          </Text>
        </TouchableOpacity>

        {/* SERVICE BOOKING */}
        <View style={styles.serviceCard}>
          <Text style={styles.serviceTitle}>
            Need water purifier service?
          </Text>

          <Text style={styles.serviceDescription}>
            Book a maintenance or repair service with us.
          </Text>

          <TouchableOpacity
            style={styles.serviceButton}
            onPress={onBookService}
          >
            <Text style={styles.serviceButtonText}>
              Book a Service →
            </Text>
          </TouchableOpacity>
        </View>

        {/* LOGOUT */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={onLogout}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>
          CALIFNCO © 2026
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  header: {
    backgroundColor: COLORS.primary,
    padding: 22,
    paddingTop: 48,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  logo: {
    color: COLORS.white,
    fontSize: 23,
    fontWeight: "900",
    letterSpacing: 2,
  },
  tagline: {
    color: "#D9E5D9",
    fontSize: 11,
    marginTop: 5,
  },
  cartButton: {
    backgroundColor: COLORS.white,
    width: 46,
    height: 46,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  cartIcon: {
    fontSize: 22,
  },
  cartBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    backgroundColor: "#D65B4A",
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: COLORS.white,
    fontSize: 11,
    fontWeight: "900",
  },
  welcome: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  greeting: {
    fontSize: 23,
    fontWeight: "800",
    color: COLORS.primary,
  },
  welcomeText: {
    color: COLORS.muted,
    marginTop: 6,
    fontSize: 13,
  },
  search: {
    backgroundColor: COLORS.white,
    margin: 20,
    padding: 15,
    borderRadius: 12,
    color: COLORS.text,
  },
  hero: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 20,
    padding: 22,
    borderRadius: 18,
  },
  heroSmall: {
    color: "#C8D8CA",
    fontSize: 10,
    letterSpacing: 2,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 27,
    fontWeight: "800",
    marginTop: 12,
  },
  heroDescription: {
    color: "#D9E5D9",
    fontSize: 13,
    marginTop: 8,
  },
  heroButton: {
    backgroundColor: COLORS.cream,
    padding: 13,
    borderRadius: 9,
    alignSelf: "flex-start",
    marginTop: 18,
  },
  heroButtonText: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  sectionHeader: {
    marginHorizontal: 20,
    marginTop: 28,
    marginBottom: 15,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "800",
  },
  viewAll: {
    color: COLORS.secondary,
    fontWeight: "600",
  },
  categories: {
    paddingHorizontal: 15,
    gap: 12,
  },
  category: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    padding: 10,
    borderRadius: 12,
    minWidth: 78,
  },
  selectedCategory: {
    backgroundColor: "#DCE8DB",
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  categoryIcon: {
    fontSize: 23,
  },
  categoryName: {
    color: COLORS.text,
    fontSize: 10,
    marginTop: 7,
    textAlign: "center",
  },
  selectedCategoryName: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  loadingContainer: {
    padding: 45,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
  },
  emptyContainer: {
    padding: 35,
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 35,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 10,
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  productCard: {
    width: "48%",
    backgroundColor: COLORS.white,
    padding: 12,
    borderRadius: 15,
    marginBottom: 15,
  },
  productImage: {
    height: 110,
    backgroundColor: COLORS.cream,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
  },
  productPhoto: {
    width: "100%",
    height: "100%",
  },
  productEmoji: {
    fontSize: 43,
  },
  outOfStockBadge: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.red,
    paddingVertical: 5,
    alignItems: "center",
  },
  outOfStockBadgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: "900",
  },
  productName: {
    color: COLORS.text,
    fontWeight: "700",
    marginTop: 12,
    minHeight: 38,
  },
  productPrice: {
    color: COLORS.secondary,
    fontWeight: "800",
    marginTop: 5,
  },
  stockStatus: {
    fontSize: 10,
    fontWeight: "700",
    marginTop: 7,
  },
  stockAvailable: {
    color: COLORS.secondary,
  },
  stockUnavailable: {
    color: COLORS.red,
  },
  viewButton: {
    backgroundColor: "#E5EBDD",
    padding: 9,
    borderRadius: 8,
    marginTop: 12,
    alignItems: "center",
  },
  viewButtonText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  addButton: {
    backgroundColor: COLORS.primary,
    padding: 10,
    borderRadius: 8,
    marginTop: 8,
    alignItems: "center",
  },
  addButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  disabledAddButton: {
    backgroundColor: "#D6D9D4",
  },
  disabledAddButtonText: {
    color: "#777E77",
  },
  refreshButton: {
    backgroundColor: "#E5EBDD",
    marginHorizontal: 20,
    marginTop: 10,
    padding: 13,
    borderRadius: 9,
    alignItems: "center",
  },
  refreshButtonText: {
    color: COLORS.primary,
    fontWeight: "700",
  },
  ordersButton: {
    backgroundColor: COLORS.primary,
    marginHorizontal: 20,
    marginTop: 25,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  ordersButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  myServicesButton: {
    backgroundColor: COLORS.secondary,
    marginHorizontal: 20,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  myServicesButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  profileButton: {
    backgroundColor: "#E5EBDD",
    marginHorizontal: 20,
    marginTop: 12,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  profileButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "800",
  },
  serviceCard: {
    backgroundColor: "#E5EBDD",
    margin: 20,
    padding: 20,
    borderRadius: 15,
  },
  serviceTitle: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "800",
  },
  serviceDescription: {
    color: COLORS.text,
    fontSize: 13,
    marginTop: 8,
  },
  serviceButton: {
    backgroundColor: COLORS.primary,
    padding: 12,
    borderRadius: 8,
    alignSelf: "flex-start",
    marginTop: 15,
  },
  serviceButtonText: {
    color: COLORS.white,
    fontWeight: "700",
  },
  logoutButton: {
    alignItems: "center",
    padding: 15,
  },
  logoutText: {
    color: "#A04444",
    fontWeight: "700",
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginBottom: 25,
    fontSize: 11,
  },
});
