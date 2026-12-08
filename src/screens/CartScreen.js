import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  StatusBar,
} from "react-native";

import SafeImage from "../components/SafeImage";

import {
  FadeInView,
  ScalePressable,
  triggerLayoutEase,
} from "../components/AnimatedViews";
import {
  COLORS,
  HEADER_TOP,
  RADIUS,
  SHADOW,
  SHADOW_LG,
  formatINR,
} from "../theme/theme";

export default function CartScreen({
  cart,
  onIncrease,
  onDecrease,
  onRemove,
  onCheckout,
  onContinueShopping,
}) {
  const total = cart.reduce(
    (sum, item) => sum + Number(item.price) * item.quantity,
    0
  );

  const totalUnits = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.forestDeep} />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={onContinueShopping}
          style={styles.backButton}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.backText}>‹ Back to Store</Text>
        </TouchableOpacity>
        <Text style={styles.eyebrow}>SHOPPING BAG</Text>
        <Text style={styles.title}>My Cart</Text>
        <Text style={styles.subtitle}>
          {cart.length} {cart.length === 1 ? "product" : "products"} ·{" "}
          {totalUnits} {totalUnits === 1 ? "unit" : "units"}
        </Text>
      </View>

      {cart.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrap}>
              <Text style={styles.emptyIcon}>🛒</Text>
            </View>
            <Text style={styles.emptyTitle}>Your cart is empty</Text>
            <Text style={styles.emptyText}>
              Explore our water purifiers, dispensers, and spare parts to get
              started.
            </Text>

            <TouchableOpacity
              activeOpacity={0.85}
              style={styles.primaryButton}
              onPress={onContinueShopping}
            >
              <Text style={styles.buttonText}>Explore Products →</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          <ScrollView
            style={styles.list}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {cart.map((item, idx) => {
              const maxStock =
                item.stock != null ? Math.max(0, Number(item.stock)) : Infinity;
              const remainingStock = Number.isFinite(maxStock)
                ? Math.max(0, maxStock - item.quantity)
                : Infinity;
              const atMaxStock = item.quantity >= maxStock;

              return (
                <FadeInView
                  key={item.id}
                  delay={Math.min(idx, 5) * 45}
                  offsetY={12}
                  style={styles.card}
                >
                  <SafeImage
                    uri={item.image}
                    style={styles.thumb}
                    resizeMode="contain"
                    placeholderText="C"
                  />

                  <View style={styles.productInfo}>
                    {!!item.category && (
                      <Text style={styles.catTag}>{item.category}</Text>
                    )}
                    <Text style={styles.productName} numberOfLines={2}>
                      {item.name}
                    </Text>
                    <Text style={styles.price}>
                      {formatINR(item.price)} × {item.quantity} ={" "}
                      <Text style={styles.lineTotal}>
                        {formatINR(Number(item.price) * item.quantity)}
                      </Text>
                    </Text>

                    {Number.isFinite(remainingStock) && (
                      <Text
                        style={[
                          styles.stockCap,
                          atMaxStock && { color: COLORS.red },
                        ]}
                      >
                        {atMaxStock
                          ? `Max stock selected (${maxStock})`
                          : `${remainingStock} left in stock`}
                      </Text>
                    )}

                    <TouchableOpacity
                      style={styles.removeButton}
                      onPress={() => {
                        triggerLayoutEase();
                        onRemove(item.id);
                      }}
                    >
                      <Text style={styles.remove}>Remove</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.quantity}>
                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={styles.quantityButton}
                      onPress={() => {
                        triggerLayoutEase();
                        onDecrease(item.id);
                      }}
                    >
                      <Text style={styles.quantityText}>−</Text>
                    </TouchableOpacity>

                    <Text style={styles.count}>{item.quantity}</Text>

                    <TouchableOpacity
                      activeOpacity={0.8}
                      style={[
                        styles.quantityButton,
                        atMaxStock && styles.quantityButtonDisabled,
                      ]}
                      disabled={atMaxStock}
                      onPress={() => {
                        triggerLayoutEase();
                        onIncrease(item.id);
                      }}
                    >
                      <Text style={styles.quantityText}>+</Text>
                    </TouchableOpacity>
                  </View>
                </FadeInView>
              );
            })}
          </ScrollView>

          <View style={styles.summary}>
            <View style={styles.totalRow}>
              <View>
                <Text style={styles.totalLabel}>ORDER TOTAL</Text>
                <Text style={styles.totalSub}>
                  {totalUnits} {totalUnits === 1 ? "item" : "items"} selected
                </Text>
              </View>
              <Text style={styles.total}>{formatINR(total)}</Text>
            </View>

            <ScalePressable
              style={styles.checkoutButton}
              onPress={onCheckout}
            >
              <Text style={styles.buttonText}>Proceed to Checkout →</Text>
            </ScalePressable>

            <TouchableOpacity
              style={styles.continueButton}
              onPress={onContinueShopping}
            >
              <Text style={styles.continueText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.cream,
  },

  // HEADER
  header: {
    backgroundColor: COLORS.forestDeep,
    paddingHorizontal: 22,
    paddingTop: HEADER_TOP,
    paddingBottom: 24,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  backButton: {
    alignSelf: "flex-start",
    marginBottom: 14,
  },
  backText: {
    color: COLORS.headerMuted,
    fontSize: 14,
    fontWeight: "700",
  },
  eyebrow: {
    color: COLORS.mint,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  title: {
    color: COLORS.surface,
    fontSize: 26,
    fontWeight: "800",
    letterSpacing: -0.2,
  },
  subtitle: {
    color: COLORS.headerMuted,
    marginTop: 5,
    fontSize: 13,
  },

  // LIST
  list: {
    flex: 1,
  },
  listContent: {
    padding: 18,
    paddingBottom: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  thumb: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    marginRight: 12,
  },
  thumbPlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 12,
    backgroundColor: COLORS.sageSoft,
    marginRight: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbPlaceholderText: {
    color: COLORS.forest,
    fontWeight: "900",
    fontSize: 18,
  },
  productInfo: {
    flex: 1,
    paddingRight: 10,
  },
  catTag: {
    color: COLORS.sage,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  productName: {
    color: COLORS.forest,
    fontSize: 14.5,
    fontWeight: "700",
    lineHeight: 19,
  },
  price: {
    color: COLORS.muted,
    fontWeight: "600",
    fontSize: 12.5,
    marginTop: 4,
  },
  lineTotal: {
    color: COLORS.ink,
    fontWeight: "800",
  },
  stockCap: {
    color: COLORS.amber,
    fontSize: 11,
    fontWeight: "700",
    marginTop: 4,
  },
  removeButton: {
    alignSelf: "flex-start",
    marginTop: 8,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 7,
    backgroundColor: COLORS.redBg,
  },
  remove: {
    color: COLORS.red,
    fontSize: 11,
    fontWeight: "800",
  },

  // QUANTITY
  quantity: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: COLORS.sageSoft,
    borderRadius: 12,
    padding: 4,
  },
  quantityButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: COLORS.surface,
    justifyContent: "center",
    alignItems: "center",
  },
  quantityButtonDisabled: {
    opacity: 0.4,
  },
  quantityText: {
    color: COLORS.forest,
    fontSize: 18,
    fontWeight: "800",
  },
  count: {
    color: COLORS.forest,
    fontWeight: "800",
    fontSize: 14,
    minWidth: 26,
    textAlign: "center",
  },

  // SUMMARY
  summary: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 14,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    ...SHADOW_LG,
  },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingBottom: 14,
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  totalLabel: {
    color: COLORS.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1,
  },
  totalSub: {
    color: COLORS.sage,
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
  },
  total: {
    color: COLORS.forest,
    fontSize: 23,
    fontWeight: "900",
  },
  checkoutButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  buttonText: {
    color: COLORS.surface,
    fontWeight: "800",
    fontSize: 14.5,
  },
  continueButton: {
    alignItems: "center",
    padding: 13,
  },
  continueText: {
    color: COLORS.sage,
    fontWeight: "700",
    fontSize: 13.5,
  },

  // EMPTY STATE
  empty: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  emptyCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: 28,
    alignItems: "center",
    borderWidth: 1,
    borderColor: COLORS.line,
    ...SHADOW,
  },
  emptyIconWrap: {
    width: 82,
    height: 82,
    borderRadius: 24,
    backgroundColor: COLORS.sageSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    fontSize: 38,
  },
  emptyTitle: {
    color: COLORS.forest,
    fontSize: 20,
    fontWeight: "800",
    marginTop: 18,
  },
  emptyText: {
    color: COLORS.muted,
    marginTop: 8,
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 20,
  },
  primaryButton: {
    backgroundColor: COLORS.forest,
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: RADIUS.md,
    marginTop: 22,
  },
});
