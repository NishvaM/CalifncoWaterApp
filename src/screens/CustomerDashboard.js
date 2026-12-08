import React, { useEffect, useRef, useState } from "react";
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
  Modal,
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
  { icon: "ALL", name: "All" },
  { icon: "PU", name: "Purifiers" },
  { icon: "DI", name: "Dispensers" },
  { icon: "PM", name: "Pumps" },
  { icon: "FL", name: "Filters" },
  { icon: "SP", name: "Spare Parts" },
];

const normalizeText = (value = "") =>
  String(value).toLowerCase().trim().replace(/\s+/g, " ");

const getInitials = (fullName) => {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (
    parts[0].charAt(0) + parts[parts.length - 1].charAt(0)
  ).toUpperCase();
};

export default function CustomerDashboard({
  user,
  cart = [],
  onProductsLoaded,
  onAddToCart,
  onIncrease,
  onDecrease,
  onOpenCart,
  onOpenAllProducts,
  onBookService,
  onOpenOrders,
  onOpenServices,
  onOpenProfile,
}) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const menuScale = useRef(new Animated.Value(0.9)).current;
  const menuOpacity = useRef(new Animated.Value(0)).current;

  const cartCount = cart.reduce((total, item) => total + item.quantity, 0);
  const cartPopScale = usePopAnimation(cartCount);

  useEffect(() => {
    if (moreMenuOpen) {
      menuScale.setValue(0.92);
      menuOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(menuScale, {
          toValue: 1,
          friction: 7,
          tension: 140,
          useNativeDriver: true,
        }),
        Animated.timing(menuOpacity, {
          toValue: 1,
          duration: 160,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [moreMenuOpen, menuScale, menuOpacity]);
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
      console.log("Product loading error:", error);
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

  const isAllCategory = selectedCategory === "All";
  const displayedProducts = isAllCategory
    ? filteredProducts.slice(0, 4)
    : filteredProducts;
  const hasMoreInAll = isAllCategory && filteredProducts.length > 4;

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
        delay={Math.min(index, 5) * 55}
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

      {/* FIXED TOP BAR */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <View style={styles.brandCrest}>
            <Text style={styles.brandCrestText}>C</Text>
          </View>
          <View>
            <Text style={styles.logo}>CALIFNCO.</Text>
            <Text style={styles.tagline}>Pure Water. Better Living.</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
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

          <TouchableOpacity
            style={styles.avatarButton}
            onPress={onOpenProfile}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <Text style={styles.avatarButtonText}>
              {getInitials(user?.name)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.dotsButton}
            onPress={() => setMoreMenuOpen(true)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="More options"
          >
            <Text style={styles.dotsButtonText}>⋮</Text>
          </TouchableOpacity>
        </View>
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
        {/* GREETING */}
        <View style={styles.welcome}>
          <Text style={styles.greetingLabel}>RETAIL STOREFRONT</Text>
          <Text style={styles.greeting}>
            Hello, {user?.name || "Customer"}
          </Text>
          <Text style={styles.welcomeText}>
            Purifiers, dispensers, filters &amp; certified service at your door.
          </Text>
        </View>

        {/* SEARCH */}
        <View style={styles.searchWrapper}>
          <View style={styles.searchBox}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              style={styles.search}
              placeholder="Search purifiers, membranes, spare parts..."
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

        {/* HERO BANNER */}
        <FadeInView delay={60} offsetY={12} style={styles.hero}>
          <View style={styles.heroPill}>
            <View style={styles.heroDot} />
            <Text style={styles.heroSmall}>PURE WATER · HEALTHY LIFE</Text>
          </View>

          <Text style={styles.heroTitle}>Discover the purity of life.</Text>

          <Text style={styles.heroDescription}>
            Explore engineered RO, UV &amp; alkaline systems built for Indian
            homes.
          </Text>

          <ScalePressable
            style={styles.heroButton}
            onPress={() => onOpenAllProducts?.("All", "")}
          >
            <Text style={styles.heroButtonText}>Explore Collection →</Text>
          </ScalePressable>
        </FadeInView>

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
              <ScalePressable
                key={category.name}
                style={[
                  styles.category,
                  isSelected && styles.selectedCategory,
                ]}
                onPress={() => {
                  triggerLayoutEase();
                  setSelectedCategory(category.name);
                }}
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
              </ScalePressable>
            );
          })}
        </ScrollView>

        {/* PRODUCTS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            {selectedCategory === "All" ? "Featured Products" : selectedCategory}
          </Text>

          <View style={styles.countPill}>
            <Text style={styles.viewAll}>
              {hasMoreInAll
                ? `4 of ${filteredProducts.length} items`
                : `${filteredProducts.length} items`}
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.forest} />
            <Text style={styles.loadingText}>Loading catalog...</Text>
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
          <>
            <View style={styles.productGrid}>
              {displayedProducts.map((product, index) =>
                renderProduct(product, index)
              )}
            </View>

            {hasMoreInAll && (
              <ScalePressable
                style={styles.seeMoreButton}
                onPress={() => onOpenAllProducts?.("All", search)}
              >
                <Text style={styles.seeMoreText}>
                  See More Products ({filteredProducts.length}) →
                </Text>
              </ScalePressable>
            )}
          </>
        )}

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => fetchProducts(false)}
          disabled={loading}
          activeOpacity={0.8}
        >
          <Text style={styles.refreshButtonText}>↻  Refresh Catalog</Text>
        </TouchableOpacity>

        {/* SERVICE BOOKING CTA */}
        <View style={styles.serviceCard}>
          <Text style={styles.serviceEyebrow}>FIELD SUPPORT</Text>
          <Text style={styles.serviceTitle}>Need purifier servicing?</Text>
          <Text style={styles.serviceDescription}>
            Book maintenance, repair, installation, or filter replacement with a
            certified technician.
          </Text>

          <TouchableOpacity
            style={styles.serviceButton}
            onPress={onBookService}
            activeOpacity={0.85}
          >
            <Text style={styles.serviceButtonText}>Book a Service →</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.footer}>CALIFNCO WATER SOLUTIONS · © 2026</Text>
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

      {/* 3-DOTS MENU POPOVER */}
      <Modal
        visible={moreMenuOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreMenuOpen(false)}
      >
        <TouchableOpacity
          style={styles.menuOverlay}
          activeOpacity={1}
          onPress={() => setMoreMenuOpen(false)}
        >
          <Animated.View
            style={[
              styles.menuSheet,
              {
                opacity: menuOpacity,
                transform: [{ scale: menuScale }],
              },
            ]}
            onStartShouldSetResponder={() => true}
          >
            {[
              {
                icon: "📦",
                label: "Order History",
                sub: "Track orders & deliveries",
                action: onOpenOrders,
              },
              {
                icon: "🛠️",
                label: "Service History",
                sub: "View booked service status",
                action: onOpenServices,
              },
              {
                icon: "📅",
                label: "Service Request",
                sub: "Book maintenance or repair",
                action: onBookService,
              },
            ].map((item, idx, arr) => (
              <TouchableOpacity
                key={item.label}
                style={[
                  styles.menuRow,
                  idx === arr.length - 1 && { borderBottomWidth: 0 },
                ]}
                activeOpacity={0.75}
                onPress={() => {
                  setMoreMenuOpen(false);
                  item.action?.();
                }}
              >
                <View style={styles.menuRowBadge}>
                  <Text style={styles.menuRowIcon}>{item.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.menuRowTitle}>{item.label}</Text>
                  <Text style={styles.menuRowSub}>{item.sub}</Text>
                </View>
                <Text style={styles.menuRowArrow}>›</Text>
              </TouchableOpacity>
            ))}
          </Animated.View>
        </TouchableOpacity>
      </Modal>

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
    paddingBottom: SPACING.xl,
  },

  /* Header */
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: SPACING.xl,
    paddingTop: HEADER_TOP,
    paddingBottom: SPACING.lg,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.08)",
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  brandCrest: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  brandCrestText: {
    color: COLORS.forest,
    fontSize: 19,
    fontWeight: "900",
  },
  logo: {
    color: COLORS.surface,
    fontSize: 19,
    fontWeight: "900",
    letterSpacing: 2,
  },
  tagline: {
    color: COLORS.headerMuted,
    fontSize: 10.5,
    marginTop: 2,
    letterSpacing: 0.4,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
  avatarButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cream,
    borderWidth: 1.5,
    borderColor: COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarButtonText: {
    color: COLORS.forestDeep,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.4,
    includeFontPadding: false,
  },
  dotsButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotsButtonText: {
    color: COLORS.surface,
    fontSize: 20,
    fontWeight: "800",
    lineHeight: 22,
    includeFontPadding: false,
  },

  /* Welcome */
  welcome: {
    paddingHorizontal: SPACING.xl,
    paddingTop: SPACING.xl,
  },
  greetingLabel: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.6,
  },
  greeting: {
    fontSize: 25,
    fontWeight: "800",
    color: COLORS.forest,
    marginTop: 3,
    letterSpacing: -0.3,
  },
  welcomeText: {
    color: COLORS.muted,
    marginTop: 5,
    fontSize: 13.5,
    lineHeight: 19,
  },

  /* Search */
  searchWrapper: {
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.lg,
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
    paddingVertical: 13,
    color: COLORS.ink,
    fontSize: 14,
  },
  clearSearch: {
    color: COLORS.muted,
    fontSize: 15,
    padding: 4,
  },

  /* Hero */
  hero: {
    backgroundColor: COLORS.forest,
    marginHorizontal: SPACING.xl,
    padding: 22,
    borderRadius: RADIUS.xl,
    ...SHADOW_LG,
  },
  heroPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.mint,
  },
  heroSmall: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  heroTitle: {
    color: COLORS.surface,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 14,
    lineHeight: 31,
    letterSpacing: -0.3,
  },
  heroDescription: {
    color: COLORS.headerMuted,
    fontSize: 13.5,
    marginTop: 7,
    lineHeight: 19,
  },
  heroButton: {
    backgroundColor: COLORS.cream,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    alignSelf: "flex-start",
    marginTop: 18,
  },
  heroButtonText: {
    color: COLORS.forest,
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
    color: COLORS.forest,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  countPill: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  viewAll: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 11.5,
  },

  /* Categories */
  categories: {
    paddingHorizontal: SPACING.xl,
    paddingBottom: SPACING.xs,
    gap: 10,
  },
  category: {
    alignItems: "center",
    backgroundColor: COLORS.surface,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
    minWidth: 82,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  selectedCategory: {
    backgroundColor: COLORS.forest,
    borderColor: COLORS.forest,
  },
  categoryBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.sageSoft,
    justifyContent: "center",
    alignItems: "center",
  },
  selectedCategoryBadge: {
    backgroundColor: "rgba(255,255,255,0.16)",
  },
  categoryIcon: {
    fontSize: 11,
    fontWeight: "800",
    color: COLORS.forest,
    letterSpacing: 0.5,
  },
  selectedCategoryIcon: {
    color: COLORS.mint,
  },
  categoryName: {
    color: COLORS.ink,
    fontSize: 11.5,
    marginTop: 7,
    textAlign: "center",
    fontWeight: "600",
  },
  selectedCategoryName: {
    color: COLORS.surface,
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

  /* See More & Refresh */
  seeMoreButton: {
    backgroundColor: COLORS.forest,
    marginHorizontal: SPACING.xl,
    marginBottom: 10,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
    alignItems: "center",
    ...SHADOW,
  },
  seeMoreText: {
    color: COLORS.surface,
    fontWeight: "800",
    fontSize: 14,
  },
  refreshButton: {
    backgroundColor: COLORS.surface,
    marginHorizontal: SPACING.xl,
    marginTop: 2,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    alignItems: "center",
  },
  refreshButtonText: {
    color: COLORS.forest,
    fontWeight: "700",
    fontSize: 13,
  },

  /* Service CTA */
  serviceCard: {
    backgroundColor: COLORS.forestDeep,
    margin: SPACING.xl,
    padding: 22,
    borderRadius: RADIUS.xl,
    ...SHADOW_LG,
  },
  serviceEyebrow: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 6,
  },
  serviceTitle: {
    color: COLORS.surface,
    fontSize: 19,
    fontWeight: "800",
  },
  serviceDescription: {
    color: COLORS.headerMuted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  serviceButton: {
    backgroundColor: COLORS.cream,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: RADIUS.sm,
    alignSelf: "flex-start",
    marginTop: 16,
  },
  serviceButtonText: {
    color: COLORS.forest,
    fontWeight: "800",
    fontSize: 13,
  },

  footer: {
    textAlign: "center",
    color: COLORS.muted,
    marginVertical: 18,
    fontSize: 10.5,
    fontWeight: "600",
    letterSpacing: 1.4,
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

  /* 3-Dots Dropdown Menu */
  menuOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 43, 36, 0.35)",
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: HEADER_TOP + 52,
    paddingRight: 16,
    paddingLeft: 48,
  },
  menuSheet: {
    width: 268,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW_LG,
  },
  menuRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  menuRowBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  menuRowIcon: {
    fontSize: 16,
  },
  menuRowTitle: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  menuRowSub: {
    color: COLORS.muted,
    fontSize: 11.5,
    marginTop: 1,
  },
  menuRowArrow: {
    color: COLORS.sage,
    fontSize: 20,
    fontWeight: "700",
  },
});
