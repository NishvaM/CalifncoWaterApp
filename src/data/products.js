
const PRODUCT_IMAGES = {
  Purifiers: [
    "https://img-prd-pim.poorvika.com/cdn-cgi/image/width%3D500%2Cheight%3D500%2Cquality%3D75/product/AO-smith-cabinet-z2-pro-water-purifier-6-litre-white-Front-Right-View-right-view.png",
    "https://www.pngmart.com/files/22/Aquaguard-PNG-Isolated-File.png",
    "https://image.made-in-china.com/2f0j00BebESTKJLnqQ/RO-Water-Purifier-KK-RO50G-C-.jpg",
  ],

  Dispensers: [
    "https://static-01.daraz.com.np/p/17ec01bfe6323ea25a090f49eebf6eea.jpg",
  ],

  Pumps: [
    "https://www.lefoogroup.com/uploads/image/20220901/13/06.jpg",
  ],

  Filters: [
    "https://allflow.co.nz/cdn/shop/products/10InchJumboPolypleatedFilterCartridge.jpg?v=1736323162",
    "https://www.filtersystemsaustralia.com.au/media/catalog/product/g/t/gt4-4ctop.png?canvas=120%3A120&fit=bounds&format=jpeg&height=120&optimize=high&width=120",
  ],

  "Spare Parts": [
    "https://i.ebayimg.com/images/g/AnMAAOSwzmtnzn1H/s-l960.jpg",
    "https://cdn.shopify.com/s/files/1/0407/1692/7132/products/T1accessory_1600x.jpg?v=1636076183",
  ],
};

const products = [
  // WATER PURIFIERS
  { id: "P001", name: "RO Water Purifier", category: "Purifiers", price: 8990, description: "Multi-stage RO water purification system." },
  { id: "P002", name: "UV Water Purifier", category: "Purifiers", price: 6990, description: "UV technology for safer drinking water." },
  { id: "P003", name: "RO + UV Purifier", category: "Purifiers", price: 10990, description: "Combined RO and UV purification." },
  { id: "P004", name: "Copper RO Purifier", category: "Purifiers", price: 12990, description: "RO purifier with copper enrichment." },
  { id: "P005", name: "Alkaline Water Purifier", category: "Purifiers", price: 14990, description: "Alkaline water purification system." },
  { id: "P006", name: "UF Water Purifier", category: "Purifiers", price: 4990, description: "Ultrafiltration water purifier." },
  { id: "P007", name: "Wall Mount RO Purifier", category: "Purifiers", price: 9990, description: "Space-saving wall-mounted purifier." },
  { id: "P008", name: "Smart RO Purifier", category: "Purifiers", price: 15990, description: "Smart monitoring RO purification." },
  { id: "P009", name: "Commercial RO Purifier", category: "Purifiers", price: 25990, description: "High-capacity commercial purifier." },
  { id: "P010", name: "Under Sink RO Purifier", category: "Purifiers", price: 11990, description: "Compact under-sink purification." },

  // WATER DISPENSERS
  { id: "D001", name: "Hot and Cold Dispenser", category: "Dispensers", price: 8990, description: "Hot and cold water dispenser." },
  { id: "D002", name: "Table Top Dispenser", category: "Dispensers", price: 3990, description: "Compact tabletop water dispenser." },
  { id: "D003", name: "Bottom Loading Dispenser", category: "Dispensers", price: 12990, description: "Convenient bottom-loading dispenser." },
  { id: "D004", name: "Stainless Steel Dispenser", category: "Dispensers", price: 6990, description: "Durable stainless steel dispenser." },
  { id: "D005", name: "Office Water Dispenser", category: "Dispensers", price: 9990, description: "Water dispenser for office use." },
  { id: "D006", name: "Mini Water Dispenser", category: "Dispensers", price: 2990, description: "Small dispenser for home use." },
  { id: "D007", name: "Floor Standing Dispenser", category: "Dispensers", price: 7490, description: "Floor-standing water dispenser." },
  { id: "D008", name: "Three Tap Dispenser", category: "Dispensers", price: 10990, description: "Hot, cold and normal water taps." },
  { id: "D009", name: "Non Electric Dispenser", category: "Dispensers", price: 1490, description: "Manual water dispenser." },
  { id: "D010", name: "Premium Water Dispenser", category: "Dispensers", price: 13990, description: "Premium dispenser for home and office." },

  // WATER PUMPS
  { id: "W001", name: "RO Booster Pump", category: "Pumps", price: 2490, description: "Booster pump for RO systems." },
  { id: "W002", name: "Domestic Water Pump", category: "Pumps", price: 3490, description: "Water pump for domestic applications." },
  { id: "W003", name: "Commercial RO Pump", category: "Pumps", price: 5990, description: "High-pressure commercial RO pump." },
  { id: "W004", name: "24V RO Pump", category: "Pumps", price: 2990, description: "24V pump for RO purifiers." },
  { id: "W005", name: "Pressure Pump", category: "Pumps", price: 3990, description: "Pressure boosting pump." },
  { id: "W006", name: "Mini Booster Pump", category: "Pumps", price: 1990, description: "Compact booster pump." },
  { id: "W007", name: "Self Priming Pump", category: "Pumps", price: 4490, description: "Self-priming water pump." },
  { id: "W008", name: "Industrial Water Pump", category: "Pumps", price: 8990, description: "Industrial water pumping solution." },
  { id: "W009", name: "Pump Adapter", category: "Pumps", price: 590, description: "Compatible pump power adapter." },
  { id: "W010", name: "Pump Repair Kit", category: "Pumps", price: 790, description: "Replacement parts for pump servicing." },

  // FILTERS AND CARTRIDGES
  { id: "F001", name: "Sediment Filter", category: "Filters", price: 350, description: "Sediment removal filter cartridge." },
  { id: "F002", name: "Carbon Filter", category: "Filters", price: 550, description: "Activated carbon filter cartridge." },
  { id: "F003", name: "RO Membrane 75 GPD", category: "Filters", price: 1490, description: "75 GPD RO membrane." },
  { id: "F004", name: "RO Membrane 100 GPD", category: "Filters", price: 1890, description: "100 GPD RO membrane." },
  { id: "F005", name: "UF Filter Cartridge", category: "Filters", price: 690, description: "UF replacement filter cartridge." },
  { id: "F006", name: "Alkaline Filter", category: "Filters", price: 990, description: "Alkaline mineral filter cartridge." },
  { id: "F007", name: "Mineral Cartridge", category: "Filters", price: 750, description: "Mineral enrichment cartridge." },
  { id: "F008", name: "Post Carbon Filter", category: "Filters", price: 490, description: "Post-carbon polishing filter." },
  { id: "F009", name: "Pre Filter Housing", category: "Filters", price: 650, description: "Pre-filter housing unit." },
  { id: "F010", name: "Filter Replacement Set", category: "Filters", price: 1990, description: "Replacement filter set for RO systems." },

  // SPARE PARTS
  { id: "S001", name: "RO Solenoid Valve", category: "Spare Parts", price: 450, description: "Replacement solenoid valve." },
  { id: "S002", name: "RO Flow Restrictor", category: "Spare Parts", price: 150, description: "Flow restrictor for RO systems." },
  { id: "S003", name: "Float Valve", category: "Spare Parts", price: 250, description: "Automatic water level float valve." },
  { id: "S004", name: "RO SMPS Adapter", category: "Spare Parts", price: 690, description: "Power supply for RO purifiers." },
  { id: "S005", name: "RO Faucet Tap", category: "Spare Parts", price: 350, description: "Replacement drinking water faucet." },
  { id: "S006", name: "RO Pipe Set", category: "Spare Parts", price: 290, description: "Food-grade RO tubing set." },
  { id: "S007", name: "RO Connector Set", category: "Spare Parts", price: 190, description: "Quick-connect fittings set." },
  { id: "S008", name: "Storage Tank 8L", category: "Spare Parts", price: 1490, description: "Eight-litre RO storage tank." },
  { id: "S009", name: "TDS Controller", category: "Spare Parts", price: 390, description: "TDS adjustment controller." },
  { id: "S010", name: "Leakage Detector", category: "Spare Parts", price: 590, description: "Water leakage detection accessory." },
];

const CATEGORY_SPECS = {
  Purifiers: {
    capacity: "1 Unit (10L Tank)",
    height: "48 cm",
    weight: "7.8 kg",
    dimensions: "32 × 24 × 48 cm",
    material: "Food-Grade ABS Plastic",
    warranty: "1 Year Manufacturer Warranty",
  },
  Dispensers: {
    capacity: "1 Unit (20L Support)",
    height: "96 cm",
    weight: "11.5 kg",
    dimensions: "31 × 33 × 96 cm",
    material: "ABS & Stainless Steel Tank",
    warranty: "1 Year Manufacturer Warranty",
  },
  Pumps: {
    capacity: "1 Unit (75–100 GPD)",
    height: "18 cm",
    weight: "1.9 kg",
    dimensions: "20 × 12 × 18 cm",
    material: "Copper Motor & Alloy Body",
    warranty: "6 Months Replacement Warranty",
  },
  Filters: {
    capacity: "1 Cartridge (10 Inch)",
    height: "25.4 cm",
    weight: "0.45 kg",
    dimensions: "25.4 × 7 × 7 cm",
    material: "Polypropylene & Carbon",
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

// Assign images & specs by category
const imageIndexes = {};

const productsWithImages = products.map((product) => {
  const images = PRODUCT_IMAGES[product.category] || [];
  const specs = CATEGORY_SPECS[product.category] || CATEGORY_SPECS.Purifiers;

  if (images.length === 0) {
    return {
      ...specs,
      ...product,
      image: "",
    };
  }

  const index = imageIndexes[product.category] || 0;

  imageIndexes[product.category] = index + 1;

  return {
    ...specs,
    ...product,
    image: images[index % images.length],
  };
});

export default productsWithImages;
