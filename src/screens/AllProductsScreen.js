import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  StatusBar,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Animated,
} from "react-native";

import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import ProductDetailModal from "../components/ProductDetailModal";
import SafeImage from "../components/SafeImage";
import {
  FadeInView,
  ScalePressable,
  triggerLayoutEase,
  usePopAnimation,
} from "../components/AnimatedViews";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  SHADOW_LG,
  SPACING,
  formatINR,
} from "../theme/theme";

const categories = [
  "All",
  "Purifiers",
  "Dispensers",
  "Pumps",
  "Filters",
  "Spare Parts",
];

const normalizeText = (value = "") =>
  String(value).toLowerCase().trim().replace(/\s+/g, " ");

export default function AllProductsScreen({
  initialCategory = "All",
  initialSearch = "",
  cart = [],
  onProductsLoaded,
  onAddToCart,
  onIncrease,
  onDecrease,
  onOpenCart,
  onBack,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedProduct, setSelectedProduct] = useState(null);

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartPopScale = usePopAnimation(cartCount);
  const cartTotal = cart.reduce(
    (total, item) => total + Number(item.price || 0) * item.quantity,
    0
  );

  const getStock = (product) => Math.max(0, Number(product?.stock ?? 0));
  const isOutOfStock = (product) => getStock(product) <= 0;
  const getCartQuantity = (productId) =>
    cart.find((item) => item.id === productId)?.quantity || 0;

  useEffect(() => {
    fetchProducts();
  }, []);

  const fetchProducts = async (isPullRefresh = false) => {
    try {
      if (isPullRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const snapshot = await getDocs(collection(db, "products"));
      const productList = snapshot.docs
        .map((document) => ({
          ...document.data(),
          id: document.id,
        }))
        .filter((product) => product.available !== false);

      setProducts(productList);
      onProductsLoaded?.(productList);
    } catch (error) {
      console.log("All products loading error:", error);
      Alert.alert(
        "Unable to load products",
        "Please check your internet connection and try again."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const filteredProducts = products.filter((product) => {
    const matchesCategory =
      selectedCategory === "All" || product.category === selectedCategory;

    const queryText = normalizeText(search);
    const matchesSearch =
      !queryText ||
      normalizeText(product.name).includes(queryText) ||
      normalizeText(product.category).includes(queryText) ||
      normalizeText(product.description).includes(queryText);

    return matchesCategory && matchesSearch;
  });

  const handleAddToCart = (product) => {
    if (isOutOfStock(product)) {
      Alert.alert(
        "Out of Stock",
        "Sorry! This product is currently unavailable."
      );
      return;
    }

    if (typeof onAddToCart === "function") {
      triggerLayoutEase();
      onAddToCart(product);
    }
  };

  const renderProduct = (product, index) => {
    const outOfStock = isOutOfStock(product);
    const inCartQty = getCartQuantity(product.id);
    const stock = getStock(product);
    const remainingStock = Math.max(0, stock - inCartQty);

    return (
      <FadeInView
        key={product.id}
        delay={Math.min(index, 6) * 45}
        offsetY={16}
        style={styles.productCard}
      >
        <TouchableOpacity
          style={styles.productImage}
          onPress={() => setSelectedProduct(product)}
          activeOpacity={0.85}
        >
          <SafeImage
            uri={product.image}
            style={styles.productPhoto}
            resizeMode="contain"
          />

          {outOfStock && (
            <View style={styles.outOfStockBadge}>
              <Text style={styles.outOfStockBadgeText}>OUT OF STOCK</Text>
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.productCat} numberOfLines={1}>
          {product.category || "Water Solution"}
        </Text>

        <Text style={styles.productName} numberOfLines={2}>
          {product.name}
        </Text>

        <Text style={styles.productPrice}>{formatINR(product.price)}</Text>

        <View
          style={[
            styles.stockPill,
            remainingStock <= 0
              ? styles.stockPillUnavailable
              : styles.stockPillAvailable,
          ]}
        >
          <View
            style={[
              styles.stockDot,
              {
                backgroundColor:
                  remainingStock <= 0 ? COLORS.red : COLORS.green,
              },
            ]}
          />
          <Text
            style={[
              styles.stockStatus,
              remainingStock <= 0
                ? styles.stockUnavailable
                : styles.stockAvailable,
            ]}
            numberOfLines={1}
          >
            {outOfStock
              ? "Unavailable"
              : remainingStock === 0
              ? "0 left (In cart)"
              : `${remainingStock} left in stock`}
          </Text>
        </View>

        <View style={styles.cardActions}>
          <TouchableOpacity
            style={styles.viewButton}
            onPress={() => setSelectedProduct(product)}
            activeOpacity={0.75}
          >
            <Text style={styles.viewButtonText}>Details</Text>
          </TouchableOpacity>

          {inCartQty > 0 && !outOfStock ? (
            <View style={styles.inlineStepper}>
              <TouchableOpacity
                style={styles.stepperBtn}
                onPress={() => {
                  triggerLayoutEase();
                  onDecrease?.(product.id);
                }}
                activeOpacity={0.75}
              >
                <Text style={styles.stepperBtnText}>−</Text>
              </TouchableOpacity>

              <Text style={styles.stepperCount}>{inCartQty}</Text>

              <TouchableOpacity
                style={[
                  styles.stepperBtn,
                  remainingStock <= 0 && styles.stepperBtnDisabled,
                ]}
                onPress={() => {
                  triggerLayoutEase();
                  onIncrease?.(product.id);
                }}
                disabled={remainingStock <= 0}
                activeOpacity={0.75}
              >
                <Text style={styles.stepperBtnText}>+</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <ScalePressable
              style={[
                styles.addButton,
                outOfStock && styles.disabledAddButton,
              ]}
              onPress={() => handleAddToCart(product)}
              disabled={outOfStock}
            >
              <Text
                style={[
                  styles.addButtonText,
                  outOfStock && styles.disabledAddButtonText,
                ]}
              >
                {outOfStock ? "Out of Stock" : "+ Add"}
              </Text>
            </ScalePressable>
          )}
        </View>
      </FadeInView>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar backgroundColor={COLORS.forestDeep} barStyle="light-content" />

      {/* HEADER */}
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            onPress={onBack}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cartIconButton}
            onPress={onOpenCart}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Open cart"
          >
            <Text style={styles.cartIconText}>🛒</Text>
            {cartCount > 0 && (
              <Animated.View
                style={[
                  styles.cartBadge,
                  { transform: [{ scale: cartPopScale }] },
                ]}
              >
                <Text style={styles.cartBadgeText}>
                  {cartCount > 99 ? "99+" : cartCount}
                </Text>
              </Animated.View>
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.eyebrow}>FULL COLLECTION</Text>
        <Text style={styles.heading}>All Products</Text>
        <Text style={styles.subtitle}>
          {filteredProducts.length}{" "}
          {filteredProducts.length === 1 ? "product" : "products"} available
        </Text>
      </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          cartCount > 0 && { paddingBottom: 100 },
        ]}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchProducts(true)}
            colors={[COLORS.forest]}
            tintColor={COLORS.forest}
          />
        }
      >
        {/* SEARCH */}
        <View style={styles.searchWrapper}>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              style={styles.search}
              placeholder="Search purifiers, dispensers, filters..."
              placeholderTextColor={COLORS.muted}
              value={search}
              onChangeText={setSearch}
              returnKeyType="search"
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.clearSearch}>✕</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* CATEGORY FILTER PILLS */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <ScalePressable
                key={cat}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => {
                  triggerLayoutEase();
                  setSelectedCategory(cat);
                }}
              >
                <Text
                  style={[
                    styles.catPillText,
                    active && styles.catPillTextActive,
                  ]}
                >
                  {cat}
                </Text>
              </ScalePressable>
            );
          })}
        </ScrollView>

        {/* PRODUCTS GRID */}
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.forest} />
            <Text style={styles.loadingText}>Loading all products...</Text>
          </View>
        ) : filteredProducts.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconWrapper}>
              <Text style={styles.emptyIcon}>?</Text>
            </View>
            <Text style={styles.emptyText}>No matching products found.</Text>
            {(search || selectedCategory !== "All") && (
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={() => {
                  setSearch("");
                  setSelectedCategory("All");
                }}
              >
                <Text style={styles.resetFilterText}>Clear Filters</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.productGrid}>
            {filteredProducts.map((product, index) =>
              renderProduct(product, index)
            )}
          </View>
        )}
      </ScrollView>

      {/* FLOATING CART BAR */}
      {cartCount > 0 && (
        <Animated.View
          style={[
            styles.floatingCartWrap,
            { transform: [{ scale: cartPopScale }] },
          ]}
        >
          <TouchableOpacity
            style={styles.floatingCartBar}
            onPress={onOpenCart}
            activeOpacity={0.9}
          >
            <View>
              <Text style={styles.floatingCartCount}>
                {cartCount} {cartCount === 1 ? "ITEM" : "ITEMS"} IN CART
              </Text>
              <Text style={styles.floatingCartTotal}>
                {formatINR(cartTotal)}
              </Text>
            </View>
            <View style={styles.floatingCartCta}>
              <Text style={styles.floatingCartAction}>View Cart →</Text>
            </View>
          </TouchableOpacity>
        </Animated.View>
      )}

      {/* PRODUCT DETAIL MODAL */}
      <ProductDetailModal
        product={selectedProduct}
        visible={Boolean(selectedProduct)}
        inCartQty={
          selectedProduct ? getCartQuantity(selectedProduct.id) : 0
        }
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
        onIncrease={onIncrease}
        onDecrease={onDecrease}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },
  scrollContent: {
    paddingBottom: SPACING.xxl,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 20,
    paddingTop: HEADER_TOP,
    paddingBottom: 22,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  headerTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  backText: {
    color: COLORS.headerMuted,
    fontSize: 15,
    fontWeight: "700",
  },
  cartIconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  cartIconText: {
    fontSize: 17,
    includeFontPadding: false,
  },
  cartBadge: {
    position: "absolute",
    top: -5,
    right: -5,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.mint,
    borderWidth: 1.5,
    borderColor: COLORS.forestDeep,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  cartBadgeText: {
    color: COLORS.forestDeep,
    fontSize: 9.5,
    fontWeight: "900",
    includeFontPadding: false,
  },
  eyebrow: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 3,
  },
  heading: {
    color: COLORS.surface,
    fontSize: 25,
    fontWeight: "800",
  },
  subtitle: {
    color: COLORS.headerMuted,
    fontSize: 13,
    marginTop: 4,
  },

  /* Search */
  searchWrapper: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.md,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.surface,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    ...SHADOW,
  },
  searchIcon: {
    fontSize: 19,
    color: COLORS.sage,
    marginRight: 8,
  },
  search: {
    flex: 1,
    paddingVertical: 12,
    color: COLORS.ink,
    fontSize: 14,
  },
  clearSearch: {
    color: COLORS.muted,
    fontSize: 15,
    padding: 4,
  },

  /* Category pills */
  categoryRow: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.lg,
    gap: 8,
  },
  catPill: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.line,
    borderRadius: RADIUS.pill,
    paddingVertical: 8,
    paddingHorizontal: 15,
  },
  catPillActive: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  catPillText: {
    color: COLORS.ink,
    fontSize: 12.5,
    fontWeight: "600",
  },
  catPillTextActive: {
    color: COLORS.surface,
    fontWeight: "700",
  },

  /* Loading / empty */
  loadingContainer: {
    padding: 50,
    alignItems: "center",
  },
  loadingText: {
    color: COLORS.muted,
    marginTop: 12,
    fontWeight: "600",
  },
  emptyContainer: {
    marginHorizontal: SPACING.xl,
    padding: 32,
    alignItems: "center",
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  emptyIconWrapper: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: COLORS.sageSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyIcon: {
    fontSize: 22,
    fontWeight: "800",
    color: COLORS.forest,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 12,
    fontSize: 14,
    fontWeight: "600",
  },
  resetFilterBtn: {
    marginTop: 14,
    backgroundColor: COLORS.forest,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  resetFilterText: {
    color: COLORS.surface,
    fontWeight: "700",
    fontSize: 12.5,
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
    backgroundColor: COLORS.surface,
    padding: 12,
    borderRadius: RADIUS.lg,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  productImage: {
    height: 112,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
    padding: 8,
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
    paddingVertical: 4,
    alignItems: "center",
  },
  outOfStockBadgeText: {
    color: COLORS.surface,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.8,
  },
  productCat: {
    color: COLORS.sage,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    marginTop: 10,
  },
  productName: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 13.5,
    marginTop: 3,
    minHeight: 36,
    lineHeight: 18,
  },
  productPrice: {
    color: COLORS.ink,
    fontWeight: "900",
    fontSize: 16,
    marginTop: 4,
  },
  stockPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: RADIUS.pill,
    marginTop: 7,
    maxWidth: "100%",
  },
  stockPillAvailable: {
    backgroundColor: COLORS.greenBg,
  },
  stockPillUnavailable: {
    backgroundColor: COLORS.redBg,
  },
  stockDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 5,
  },
  stockStatus: {
    fontSize: 10,
    fontWeight: "700",
    flexShrink: 1,
  },
  stockAvailable: {
    color: COLORS.green,
  },
  stockUnavailable: {
    color: COLORS.red,
  },
  cardActions: {
    flexDirection: "row",
    gap: 6,
    marginTop: 11,
    alignItems: "center",
  },
  viewButton: {
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    backgroundColor: COLORS.surfaceAlt,
  },
  viewButtonText: {
    color: COLORS.forest,
    fontSize: 11.5,
    fontWeight: "700",
  },
  addButton: {
    flex: 1,
    backgroundColor: COLORS.forest,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
    alignItems: "center",
  },
  addButtonText: {
    color: COLORS.surface,
    fontSize: 11.5,
    fontWeight: "800",
  },
  disabledAddButton: {
    backgroundColor: COLORS.disabled,
  },
  disabledAddButtonText: {
    color: COLORS.disabledText,
  },
  inlineStepper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.sm,
    padding: 3,
  },
  stepperBtn: {
    width: 24,
    height: 26,
    borderRadius: 7,
    backgroundColor: COLORS.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnDisabled: {
    opacity: 0.4,
  },
  stepperBtnText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: "800",
    lineHeight: 16,
  },
  stepperCount: {
    color: COLORS.forest,
    fontSize: 12,
    fontWeight: "800",
  },

  /* Floating Cart Bar */
  floatingCartWrap: {
    position: "absolute",
    bottom: 14,
    left: 16,
    right: 16,
  },
  floatingCartBar: {
    backgroundColor: COLORS.forestDeep,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 18,
    paddingVertical: 13,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
    ...SHADOW_LG,
  },
  floatingCartCount: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  floatingCartTotal: {
    color: COLORS.surface,
    fontSize: 17,
    fontWeight: "900",
    marginTop: 1,
  },
  floatingCartCta: {
    backgroundColor: COLORS.cream,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  floatingCartAction: {
    color: COLORS.forest,
    fontSize: 13,
    fontWeight: "800",
  },
});
