import React from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from "react-native";

import SafeImage from "./SafeImage";
import { COLORS, RADIUS, formatINR } from "../theme/theme";

const CATEGORY_DEFAULT_SPECS = {
  Purifiers: {
    capacity: "1 Unit (8L – 12L Storage)",
    height: "48 cm",
    weight: "7.8 kg",
    dimensions: "32 × 24 × 48 cm",
    material: "Food-Grade ABS Plastic",
    warranty: "1 Year Manufacturer Warranty",
  },
  Dispensers: {
    capacity: "1 Unit (20L Bottle Compatible)",
    height: "96 cm",
    weight: "11.5 kg",
    dimensions: "31 × 33 × 96 cm",
    material: "ABS & Stainless Steel Tank",
    warranty: "1 Year Manufacturer Warranty",
  },
  Pumps: {
    capacity: "1 Unit (75–100 GPD Output)",
    height: "18 cm",
    weight: "1.9 kg",
    dimensions: "20 × 12 × 18 cm",
    material: "Heavy-Duty Copper Motor & Alloy",
    warranty: "6 Months Replacement Warranty",
  },
  Filters: {
    capacity: "1 Cartridge (10 Inch Standard)",
    height: "25.4 cm",
    weight: "0.45 kg",
    dimensions: "25.4 × 7 × 7 cm",
    material: "Polypropylene & Activated Carbon",
    warranty: "3 Months Quality Assurance",
  },
  "Spare Parts": {
    capacity: "1 Pack / Unit",
    height: "12 cm",
    weight: "0.3 kg",
    dimensions: "15 × 10 × 12 cm",
    material: "Food-Grade Polymer & Brass",
    warranty: "3 Months Replacement Warranty",
  },
};

export function getProductSpecs(product) {
  const defaults =
    CATEGORY_DEFAULT_SPECS[product?.category] ||
    CATEGORY_DEFAULT_SPECS.Purifiers;

  return [
    {
      label: "Quantity / Capacity",
      value: product?.capacity || product?.quantityLabel || defaults.capacity,
    },
    {
      label: "Height",
      value: product?.height || defaults.height,
    },
    {
      label: "Weight",
      value: product?.weight || defaults.weight,
    },
    {
      label: "Dimensions",
      value: product?.dimensions || defaults.dimensions,
    },
    {
      label: "Material",
      value: product?.material || defaults.material,
    },
    {
      label: "Warranty",
      value: product?.warranty || defaults.warranty,
    },
    {
      label: "Product Code",
      value: product?.id ? String(product.id).slice(0, 12) : "Standard",
    },
  ];
}

export default function ProductDetailModal({
  product,
  visible,
  inCartQty = 0,
  onClose,
  onAddToCart,
  onIncrease,
  onDecrease,
}) {
  if (!product) return null;

  const totalStock = Math.max(0, Number(product?.stock ?? 0));
  const remainingStock = Math.max(0, totalStock - inCartQty);
  const outOfStock = totalStock <= 0;
  const specs = getProductSpecs(product);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.catPill}>
              <Text style={styles.category}>
                {product.category || "Water Solution"}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollBody}
          >
            <View style={styles.imageWrap}>
              <SafeImage
                uri={product.image}
                style={styles.image}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.title}>{product.name}</Text>

            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatINR(product.price)}</Text>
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
                    styles.stockText,
                    remainingStock <= 0
                      ? styles.stockUnavailable
                      : styles.stockAvailable,
                  ]}
                >
                  {outOfStock
                    ? "Out of Stock"
                    : remainingStock === 0
                    ? `0 left (${inCartQty} in cart)`
                    : `${remainingStock} left in stock`}
                </Text>
              </View>
            </View>

            <Text style={styles.description}>
              {product.description ||
                "Engineered water purification and filtration component by Califnco."}
            </Text>

            {/* SPECIFICATIONS */}
            <View style={styles.specCard}>
              <Text style={styles.specHeading}>PRODUCT SPECIFICATIONS</Text>

              {specs.map((spec, idx) => (
                <View
                  key={spec.label}
                  style={[
                    styles.specRow,
                    idx === specs.length - 1 && styles.specRowLast,
                  ]}
                >
                  <Text style={styles.specLabel}>{spec.label}</Text>
                  <Text style={styles.specValue}>{spec.value}</Text>
                </View>
              ))}
            </View>
          </ScrollView>

          {/* FOOTER CTA */}
          <View style={styles.footerBar}>
            {inCartQty > 0 && !outOfStock ? (
              <View style={styles.footerStepperRow}>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    style={styles.stepperBtn}
                    onPress={() => onDecrease?.(product.id)}
                  >
                    <Text style={styles.stepperBtnText}>−</Text>
                  </TouchableOpacity>
                  <Text style={styles.stepperQty}>{inCartQty} in cart</Text>
                  <TouchableOpacity
                    style={[
                      styles.stepperBtn,
                      remainingStock <= 0 && styles.stepperBtnDisabled,
                    ]}
                    disabled={remainingStock <= 0}
                    onPress={() => onIncrease?.(product.id)}
                  >
                    <Text style={styles.stepperBtnText}>+</Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
                  <Text style={styles.doneBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.addBtn,
                  outOfStock && styles.addBtnDisabled,
                ]}
                disabled={outOfStock}
                onPress={() => onAddToCart?.(product)}
              >
                <Text
                  style={[
                    styles.addBtnText,
                    outOfStock && styles.addBtnTextDisabled,
                  ]}
                >
                  {outOfStock ? "Out of Stock" : "Add to Cart →"}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 43, 36, 0.58)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: "88%",
    paddingTop: 18,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  catPill: {
    backgroundColor: COLORS.sageSoft,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: RADIUS.pill,
  },
  category: {
    color: COLORS.forest,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.surfaceAlt,
    borderWidth: 1,
    borderColor: COLORS.line,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  scrollBody: {
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  imageWrap: {
    height: 175,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.line,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    padding: 12,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  placeholder: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 2,
    color: COLORS.muted,
  },
  title: {
    color: COLORS.forest,
    fontSize: 21,
    fontWeight: "800",
  },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 10,
    gap: 8,
  },
  price: {
    color: COLORS.ink,
    fontSize: 22,
    fontWeight: "900",
  },
  stockPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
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
    marginRight: 6,
  },
  stockText: {
    fontSize: 11,
    fontWeight: "700",
  },
  stockAvailable: {
    color: COLORS.green,
  },
  stockUnavailable: {
    color: COLORS.red,
  },
  description: {
    color: COLORS.muted,
    fontSize: 14,
    lineHeight: 21,
    marginTop: 12,
  },
  specCard: {
    marginTop: 18,
    backgroundColor: COLORS.creamSoft,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "#E6E2D6",
    padding: 14,
  },
  specHeading: {
    color: COLORS.sage,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  specRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#EAE6DA",
    gap: 12,
  },
  specRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 2,
  },
  specLabel: {
    color: COLORS.muted,
    fontSize: 12.5,
    fontWeight: "600",
  },
  specValue: {
    color: COLORS.ink,
    fontSize: 12.5,
    fontWeight: "700",
    textAlign: "right",
    flexShrink: 1,
  },
  footerBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 22,
    borderTopWidth: 1,
    borderTopColor: COLORS.line,
    backgroundColor: COLORS.surface,
  },
  addBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 15,
    borderRadius: RADIUS.md,
    alignItems: "center",
  },
  addBtnDisabled: {
    backgroundColor: COLORS.disabled,
  },
  addBtnText: {
    color: COLORS.surface,
    fontSize: 15,
    fontWeight: "800",
  },
  addBtnTextDisabled: {
    color: COLORS.disabledText,
  },
  footerStepperRow: {
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  stepper: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: COLORS.sageSoft,
    borderRadius: RADIUS.md,
    padding: 6,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.forest,
    alignItems: "center",
    justifyContent: "center",
  },
  stepperBtnDisabled: {
    opacity: 0.4,
  },
  stepperBtnText: {
    color: COLORS.surface,
    fontSize: 18,
    fontWeight: "800",
  },
  stepperQty: {
    color: COLORS.forest,
    fontSize: 14,
    fontWeight: "800",
  },
  doneBtn: {
    backgroundColor: COLORS.forest,
    paddingVertical: 14,
    paddingHorizontal: 22,
    borderRadius: RADIUS.md,
  },
  doneBtnText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: "800",
  },
});
