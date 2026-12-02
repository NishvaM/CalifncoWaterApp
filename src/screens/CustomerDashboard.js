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
  Platform,
} from "react-native";

import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

/* -------------------------------------------------------------------------- */
/*                                   THEME                                    */
/* -------------------------------------------------------------------------- */

const COLORS = {
  primary: "#173F35",
  primaryDark: "#0F2D25",
  secondary: "#47745B",
  accent: "#D65B4A",
  cream: "#F5F0E5",
  background: "#F6F5F0",
  white: "#FFFFFF",
  text: "#24352D",
  muted: "#849187",
  border: "#E3E7DF",
  tint: "#E5EBDD",
  tintStrong: "#DCE8DB",
  red: "#A04444",
  redTint: "#F6E5E5",
  disabled: "#D6D9D4",
  disabledText: "#777E77",
};

const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
};

const SHADOW = Platform.select({
  ios: {
    shadowColor: "#0F2D25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  android: {
    elevation: 3,
  },
  default: {},
});

/* -------------------------------------------------------------------------- */
/*                                   DATA                                     */
/* -------------------------------------------------------------------------- */

const categories = [
  { icon: "ALL", name: "All" },
  { icon: "PU", name: "Purifiers" },
  { icon: "DI", name: "Dispensers" },
  { icon: "PM", name: "Pumps" },
  { icon: "FL", name: "Filters" },
  { icon: "SP", name: "Spare Parts" },
];

const normalizeText = (value = "") =>
  String(value).toLowerCase().trim().replace(/\s+/g, " ");

const formatPrice = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN")}`;

/* -------------------------------------------------------------------------- */
/*                                 COMPONENT                                  */
/* -------------------------------------------------------------------------- */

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

  /* ------------------------------ RENDER HELPERS ------------------------------ */

  const renderProduct = (product) => {
    const outOfStock = isOutOfStock(product);

    return (
      <View key={product.id} style={styles.productCard}>
        {/* PRODUCT IMAGE */}
        <View style={styles.productImage}>
          {product.image ? (
            <Image
              source={{ uri: product.image }}
              style={styles.productPhoto}
              resizeMode="contain"
            />
          ) : (
            <Text style={styles.productPlaceholder}>CALIFNCO</Text>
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
        <Text style={styles.productName} numberOfLines={2}>
          {product.name}
        </Text>

        {/* PRICE */}
        <Text style={styles.productPrice}>
          {formatPrice(product.price)}
        </Text>

        {/* STOCK STATUS */}
        <View
          style={[
            styles.stockPill,
            outOfStock
              ? styles.stockPillUnavailable
              : styles.stockPillAvailable,
          ]}
        >
          <View
            style={[
              styles.stockDot,
              {
                backgroundColor: outOfStock
                  ? COLORS.red
                  : COLORS.secondary,
              },
            ]}
          />
          <Text
            style={[
              styles.stockStatus,
              outOfStock
                ? styles.stockUnavailable
                : styles.stockAvailable,
            ]}
            numberOfLines={1}
          >
            {outOfStock
              ? "Currently unavailable"
              : `In Stock: ${getStock(product)}`}
          </Text>
        </View>

        {/* VIEW PRODUCT */}
        <TouchableOpacity
          style={styles.viewButton}
          onPress={() => showProductDetails(product)}
          activeOpacity={0.7}
        >
          <Text style={styles.viewButtonText}>View Product</Text>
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
            {outOfStock ? "Out of Stock" : "Add to Cart"}
          </Text>
        </TouchableOpacity>
      </View>
    );
  };

  /* --------------------------------- RENDER ---------------------------------- */

  return (
    <View style={styles.container}>
      <StatusBar
        backgroundColor={COLORS.primary}
        barStyle="light-content"
      />

      {/* HEADER (fixed) */}
      <View style={styles.header}>
        <View>
          <Text style={styles.logo}>CALIFNCO.</Text>
          <Text style={styles.tagline}>Pure Water. Better Living.</Text>
        </View>

        <TouchableOpacity
          style={styles.cartButton}
          onPress={onOpenCart}
          activeOpacity={0.8}
        >
          <Text style={styles.cartLabel}>CART</Text>

          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {/* WELCOME */}
        <View style={styles.welcome}>
          <Text style={styles.greetingLabel}>WELCOME BACK</Text>
          <Text style={styles.greeting}>
            Hello, {user?.name || "Customer"}
          </Text>
          <Text style={styles.welcomeText}>
            Find the perfect water solution for your home.
          </Text>
        </View>

        {/* SEARCH */}
        <View style={styles.searchWrapper}>
          <TextInput
            style={styles.search}
            placeholder="Search water purifiers, filters..."
            placeholderTextColor={COLORS.muted}
            value={search}
            onChangeText={setSearch}
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
        </View>

        {/* HERO */}
        <View style={styles.hero}>
          <Text style={styles.heroSmall}>PURE WATER, HEALTHY LIFE</Text>

          <Text style={styles.heroTitle}>
            Discover the purity of life.
          </Text>

          <Text style={styles.heroDescription}>
            Explore reliable water purification solutions.
          </Text>

          <TouchableOpacity
            style={styles.heroButton}
            activeOpacity={0.85}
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
          {categories.map((category) => {
            const isSelected = selectedCategory === category.name;

            return (
              <TouchableOpacity
                key={category.name}
                style={[
                  styles.category,
                  isSelected && styles.selectedCategory,
                ]}
                activeOpacity={0.8}
                onPress={() => setSelectedCategory(category.name)}
              >
                <View
                  style={[
                    styles.categoryBadge,
                    isSelected && styles.selectedCategoryBadge,
                  ]}
                >
                  <Text
                    style={[
                      styles.categoryIcon,
                      isSelected && styles.selectedCategoryIcon,
                    ]}
                  >
                    {category.icon}
                  </Text>
                </View>

                <Text
                  style={[
                    styles.categoryName,
                    isSelected && styles.selectedCategoryName,
                  ]}
                >
                  {category.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* PRODUCTS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedCategory === "All" ? "All Products" : selectedCategory}
          </Text>

          <Text style={styles.viewAll}>
            {filteredProducts.length} items
          </Text>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading products...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrapper}>
              <Text style={styles.emptyIcon}>?</Text>
            </View>
            <Text style={styles.emptyText}>No products found.</Text>
          </View>
        ) : (
          <View style={styles.productGrid}>
            {filteredProducts.map(renderProduct)}
          </View>
        )}

        {/* REFRESH PRODUCTS */}
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={fetchProducts}
          disabled={loading}
          activeOpacity={0.8}
        >
          <Text style={styles.refreshButtonText}>
            ↻  Refresh Products
          </Text>
        </TouchableOpacity>

        {/* ACCOUNT */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>My Account</Text>
        </View>

        {/* MY ORDERS */}
        <TouchableOpacity
          style={styles.ordersButton}
          onPress={onOpenOrders}
          activeOpacity={0.85}
        >
          <Text style={styles.ordersButtonText}>My Orders</Text>
          <Text style={styles.ordersButtonArrow}>→</Text>
        </TouchableOpacity>

        {/* MY SERVICES */}
        <TouchableOpacity
          style={styles.myServicesButton}
          onPress={onOpenServices}
          activeOpacity={0.85}
        >
          <Text style={styles.myServicesButtonText}>My Services</Text>
          <Text style={styles.myServicesButtonArrow}>→</Text>
        </TouchableOpacity>

        {/* MY PROFILE */}
        <TouchableOpacity
          style={styles.profileButton}
          onPress={onOpenProfile}
          activeOpacity={0.85}
        >
          <Text style={styles.profileButtonText}>My Profile</Text>
          <Text style={styles.profileButtonArrow}>→</Text>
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
            activeOpacity={0.85}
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
          activeOpacity={0.7}
        >
          <Text style={styles.logoutText}>Sign Out</Text>
        </TouchableOpacity>

        <Text style={styles.footer}>CALIFNCO © 2026</Text>
      </ScrollView>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   STYLES                                   */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    paddingBottom: SPACING.xl,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.xl,
    paddingTop: 48,
    paddingBottom: SPACING.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...SHADOW,
  },
  logo: {
    color: COLORS.white,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 2.5,
  },
  tagline: {
    color: "#C8D8CA",
    fontSize: 11,
    marginTop: 4,
    letterSpacing: 0.5,
  },
  cartButton: {
    backgroundColor: COLORS.white,
    height: 40,
    paddingHorizontal: 14,
    borderRadius: RADIUS.md,
    justifyContent: "center",
    alignItems: "center",
  },
  cartLabel: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
  },
  cartBadge: {
    position: "absolute",
    top: -7,
    right: -7,
    backgroundColor: COLORS.accent,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 4,
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  cartBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: "900",
  },

  /* Welcome */
  welcome: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
  },
  greetingLabel: {
    color: COLORS.secondary,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.primary,
    marginTop: SPACING.xs,
  },
  welcomeText: {
    color: COLORS.muted,
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
  },

  /* Search */
  searchWrapper: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
  },
  search: {
    backgroundColor: COLORS.white,
    paddingHorizontal: SPACING.lg,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    color: COLORS.text,
    fontSize: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  /* Hero */
  hero: {
    backgroundColor: COLORS.primary,
    marginHorizontal: SPACING.xl,
    padding: 24,
    borderRadius: RADIUS.xl,
    ...SHADOW,
  },
  heroSmall: {
    color: "#C8D8CA",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 2,
  },
  heroTitle: {
    color: COLORS.white,
    fontSize: 26,
    fontWeight: "800",
    marginTop: SPACING.md,
    lineHeight: 32,
  },
  heroDescription: {
    color: "#D9E5D9",
    fontSize: 13,
    marginTop: SPACING.sm,
    lineHeight: 19,
  },
  heroButton: {
    backgroundColor: COLORS.cream,
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    alignSelf: "flex-start",
    marginTop: 20,
  },
  heroButtonText: {
    color: COLORS.primary,
    fontWeight: "800",
    fontSize: 13,
  },

  /* Section headers */
  sectionHeader: {
    marginHorizontal: SPACING.xl,
    marginTop: SPACING.xxl,
    marginBottom: SPACING.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionTitle: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "800",
  },
  viewAll: {
    color: COLORS.secondary,
    fontWeight: "600",
    fontSize: 12,
  },

  /* Categories */
  categories: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xs,
    gap: SPACING.md,
  },
  category: {
    alignItems: "center",
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    minWidth: 82,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  selectedCategory: {
    backgroundColor: COLORS.tintStrong,
    borderColor: COLORS.secondary,
  },
  categoryBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.cream,
    justifyContent: "center",
    alignItems: "center",
  },
  selectedCategoryBadge: {
    backgroundColor: COLORS.primary,
  },
  categoryIcon: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.secondary,
    letterSpacing: 0.5,
  },
  selectedCategoryIcon: {
    color: COLORS.white,
  },
  categoryName: {
    color: COLORS.text,
    fontSize: 11,
    marginTop: 8,
    textAlign: "center",
    fontWeight: "500",
  },
  selectedCategoryName: {
    color: COLORS.primary,
    fontWeight: "800",
  },

  /* Loading / empty */
  loadingContainer: {
    padding: 45,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: SPACING.md,
  },
  emptyContainer: {
    padding: 35,
    alignItems: "center",
  },
  emptyIconWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.tint,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 24,
    fontWeight: "800",
    color: COLORS.secondary,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 12,
    fontSize: 14,
  },

  /* Product grid */
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    paddingHorizontal: SPACING.xl,
  },
  productCard: {
    width: "48%",
    backgroundColor: COLORS.white,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    marginBottom: SPACING.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    ...SHADOW,
  },
  productImage: {
    height: 110,
    backgroundColor: COLORS.cream,
    borderRadius: RADIUS.md,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
  },
  productPhoto: {
    width: "100%",
    height: "100%",
  },
  productPlaceholder: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 2,
    color: COLORS.muted,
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
    letterSpacing: 0.8,
  },
  productName: {
    color: COLORS.text,
    fontWeight: "700",
    fontSize: 13,
    marginTop: SPACING.md,
    minHeight: 38,
    lineHeight: 19,
  },
  productPrice: {
    color: COLORS.secondary,
    fontWeight: "800",
    fontSize: 16,
    marginTop: SPACING.xs,
  },
  stockPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 20,
    marginTop: SPACING.sm,
    maxWidth: "100%",
  },
  stockPillAvailable: {
    backgroundColor: COLORS.tint,
  },
  stockPillUnavailable: {
    backgroundColor: COLORS.redTint,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  stockStatus: {
    fontSize: 10,
    fontWeight: "700",
    flexShrink: 1,
  },
  stockAvailable: {
    color: COLORS.secondary,
  },
  stockUnavailable: {
    color: COLORS.red,
  },
  viewButton: {
    backgroundColor: COLORS.white,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    marginTop: SPACING.md,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  viewButtonText: {
    color: COLORS.primary,
    fontSize: 12,
    fontWeight: "700",
  },
  addButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: RADIUS.sm,
    marginTop: SPACING.sm,
    alignItems: "center",
  },
  addButtonText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  disabledAddButton: {
    backgroundColor: COLORS.disabled,
  },
  disabledAddButtonText: {
    color: COLORS.disabledText,
  },

  /* Refresh */
  refreshButton: {
    backgroundColor: COLORS.tint,
    marginHorizontal: SPACING.xl,
    marginTop: SPACING.xs,
    paddingVertical: 13,
    borderRadius: RADIUS.sm,
    alignItems: "center",
  },
  refreshButtonText: {
    color: COLORS.primary,
    fontWeight: "700",
    fontSize: 13,
  },

  /* Account rows */
  ordersButton: {
    backgroundColor: COLORS.primary,
    marginHorizontal: SPACING.xl,
    paddingVertical: 16,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...SHADOW,
  },
  ordersButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  ordersButtonArrow: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
  },
  myServicesButton: {
    backgroundColor: COLORS.secondary,
    marginHorizontal: SPACING.xl,
    marginTop: SPACING.md,
    paddingVertical: 16,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    ...SHADOW,
  },
  myServicesButtonText: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  myServicesButtonArrow: {
    color: COLORS.white,
    fontSize: 18,
    fontWeight: "700",
  },
  profileButton: {
    backgroundColor: COLORS.white,
    marginHorizontal: SPACING.xl,
    marginTop: SPACING.md,
    paddingVertical: 16,
    paddingHorizontal: SPACING.xl,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.secondary,
  },
  profileButtonText: {
    color: COLORS.primary,
    fontSize: 15,
    fontWeight: "800",
  },
  profileButtonArrow: {
    color: COLORS.primary,
    fontSize: 18,
    fontWeight: "700",
  },

  /* Service card */
  serviceCard: {
    backgroundColor: COLORS.tint,
    margin: SPACING.xl,
    padding: 22,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.tintStrong,
  },
  serviceTitle: {
    color: COLORS.primary,
    fontSize: 17,
    fontWeight: "800",
  },
  serviceDescription: {
    color: COLORS.text,
    fontSize: 13,
    marginTop: SPACING.sm,
    lineHeight: 19,
  },
  serviceButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    alignSelf: "flex-start",
    marginTop: SPACING.lg,
  },
  serviceButtonText: {
    color: COLORS.white,
    fontWeight: "700",
    fontSize: 13,
  },

  /* Footer */
  logoutButton: {
    alignItems: "center",
    padding: SPACING.lg,
  },
  logoutText: {
    color: COLORS.red,
    fontWeight: "700",
    fontSize: 14,
  },
  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginBottom: 25,
    fontSize: 11,
    letterSpacing: 0.5,
  },
});