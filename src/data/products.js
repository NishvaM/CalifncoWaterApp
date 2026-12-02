
const products = [
  // WATER PURIFIERS
  { id: "P001", name: "RO Water Purifier", category: "Purifiers", price: 8990, image: "https://placehold.co/400x400?text=RO+Purifier", description: "Multi-stage RO water purification system." },
  { id: "P002", name: "UV Water Purifier", category: "Purifiers", price: 6990, image: "https://placehold.co/400x400?text=UV+Purifier", description: "UV technology for safer drinking water." },
  { id: "P003", name: "RO + UV Purifier", category: "Purifiers", price: 10990, image: "https://placehold.co/400x400?text=RO+UV", description: "Combined RO and UV purification." },
  { id: "P004", name: "Copper RO Purifier", category: "Purifiers", price: 12990, image: "https://placehold.co/400x400?text=Copper+RO", description: "RO purifier with copper enrichment." },
  { id: "P005", name: "Alkaline Water Purifier", category: "Purifiers", price: 14990, image: "https://placehold.co/400x400?text=Alkaline", description: "Alkaline water purification system." },
  { id: "P006", name: "UF Water Purifier", category: "Purifiers", price: 4990, image: "https://placehold.co/400x400?text=UF+Purifier", description: "Ultrafiltration water purifier." },
  { id: "P007", name: "Wall Mount RO Purifier", category: "Purifiers", price: 9990, image: "https://placehold.co/400x400?text=Wall+Mount", description: "Space-saving wall-mounted purifier." },
  { id: "P008", name: "Smart RO Purifier", category: "Purifiers", price: 15990, image: "https://placehold.co/400x400?text=Smart+RO", description: "Smart monitoring RO purification." },
  { id: "P009", name: "Commercial RO Purifier", category: "Purifiers", price: 25990, image: "https://placehold.co/400x400?text=Commercial+RO", description: "High-capacity commercial purifier." },
  { id: "P010", name: "Under Sink RO Purifier", category: "Purifiers", price: 11990, image: "https://placehold.co/400x400?text=Under+Sink", description: "Compact under-sink purification." },

  // WATER DISPENSERS
  { id: "D001", name: "Hot and Cold Dispenser", category: "Dispensers", price: 8990, image: "https://placehold.co/400x400?text=Hot+Cold", description: "Hot and cold water dispenser." },
  { id: "D002", name: "Table Top Dispenser", category: "Dispensers", price: 3990, image: "https://placehold.co/400x400?text=Table+Top", description: "Compact tabletop water dispenser." },
  { id: "D003", name: "Bottom Loading Dispenser", category: "Dispensers", price: 12990, image: "https://placehold.co/400x400?text=Bottom+Loading", description: "Convenient bottom-loading dispenser." },
  { id: "D004", name: "Stainless Steel Dispenser", category: "Dispensers", price: 6990, image: "https://placehold.co/400x400?text=Steel+Dispenser", description: "Durable stainless steel dispenser." },
  { id: "D005", name: "Office Water Dispenser", category: "Dispensers", price: 9990, image: "https://placehold.co/400x400?text=Office", description: "Water dispenser for office use." },
  { id: "D006", name: "Mini Water Dispenser", category: "Dispensers", price: 2990, image: "https://placehold.co/400x400?text=Mini", description: "Small dispenser for home use." },
  { id: "D007", name: "Floor Standing Dispenser", category: "Dispensers", price: 7490, image: "https://placehold.co/400x400?text=Floor+Standing", description: "Floor-standing water dispenser." },
  { id: "D008", name: "Three Tap Dispenser", category: "Dispensers", price: 10990, image: "https://placehold.co/400x400?text=Three+Tap", description: "Hot, cold and normal water taps." },
  { id: "D009", name: "Non Electric Dispenser", category: "Dispensers", price: 1490, image: "https://placehold.co/400x400?text=Non+Electric", description: "Manual water dispenser." },
  { id: "D010", name: "Premium Water Dispenser", category: "Dispensers", price: 13990, image: "https://placehold.co/400x400?text=Premium", description: "Premium dispenser for home and office." },

  // WATER PUMPS
  { id: "W001", name: "RO Booster Pump", category: "Pumps", price: 2490, image: "https://placehold.co/400x400?text=Booster+Pump", description: "Booster pump for RO systems." },
  { id: "W002", name: "Domestic Water Pump", category: "Pumps", price: 3490, image: "https://placehold.co/400x400?text=Domestic+Pump", description: "Water pump for domestic applications." },
  { id: "W003", name: "Commercial RO Pump", category: "Pumps", price: 5990, image: "https://placehold.co/400x400?text=Commercial+Pump", description: "High-pressure commercial RO pump." },
  { id: "W004", name: "24V RO Pump", category: "Pumps", price: 2990, image: "https://placehold.co/400x400?text=24V+Pump", description: "24V pump for RO purifiers." },
  { id: "W005", name: "Pressure Pump", category: "Pumps", price: 3990, image: "https://placehold.co/400x400?text=Pressure+Pump", description: "Pressure boosting pump." },
  { id: "W006", name: "Mini Booster Pump", category: "Pumps", price: 1990, image: "https://placehold.co/400x400?text=Mini+Pump", description: "Compact booster pump." },
  { id: "W007", name: "Self Priming Pump", category: "Pumps", price: 4490, image: "https://placehold.co/400x400?text=Self+Priming", description: "Self-priming water pump." },
  { id: "W008", name: "Industrial Water Pump", category: "Pumps", price: 8990, image: "https://placehold.co/400x400?text=Industrial+Pump", description: "Industrial water pumping solution." },
  { id: "W009", name: "Pump Adapter", category: "Pumps", price: 590, image: "https://placehold.co/400x400?text=Pump+Adapter", description: "Compatible pump power adapter." },
  { id: "W010", name: "Pump Repair Kit", category: "Pumps", price: 790, image: "https://placehold.co/400x400?text=Pump+Kit", description: "Replacement parts for pump servicing." },

  // FILTERS AND CARTRIDGES
  { id: "F001", name: "Sediment Filter", category: "Filters", price: 350, image: "https://placehold.co/400x400?text=Sediment", description: "Sediment removal filter cartridge." },
  { id: "F002", name: "Carbon Filter", category: "Filters", price: 550, image: "https://placehold.co/400x400?text=Carbon", description: "Activated carbon filter cartridge." },
  { id: "F003", name: "RO Membrane 75 GPD", category: "Filters", price: 1490, image: "https://placehold.co/400x400?text=RO+Membrane", description: "75 GPD RO membrane." },
  { id: "F004", name: "RO Membrane 100 GPD", category: "Filters", price: 1890, image: "https://placehold.co/400x400?text=100+GPD", description: "100 GPD RO membrane." },
  { id: "F005", name: "UF Filter Cartridge", category: "Filters", price: 690, image: "https://placehold.co/400x400?text=UF+Filter", description: "UF replacement filter cartridge." },
  { id: "F006", name: "Alkaline Filter", category: "Filters", price: 990, image: "https://placehold.co/400x400?text=Alkaline+Filter", description: "Alkaline mineral filter cartridge." },
  { id: "F007", name: "Mineral Cartridge", category: "Filters", price: 750, image: "https://placehold.co/400x400?text=Mineral", description: "Mineral enrichment cartridge." },
  { id: "F008", name: "Post Carbon Filter", category: "Filters", price: 490, image: "https://placehold.co/400x400?text=Post+Carbon", description: "Post-carbon polishing filter." },
  { id: "F009", name: "Pre Filter Housing", category: "Filters", price: 650, image: "https://placehold.co/400x400?text=Housing", description: "Pre-filter housing unit." },
  { id: "F010", name: "Filter Replacement Set", category: "Filters", price: 1990, image: "https://placehold.co/400x400?text=Filter+Set", description: "Replacement filter set for RO systems." },

  // SPARE PARTS
  { id: "S001", name: "RO Solenoid Valve", category: "Spare Parts", price: 450, image: "https://placehold.co/400x400?text=Solenoid", description: "Replacement solenoid valve." },
  { id: "S002", name: "RO Flow Restrictor", category: "Spare Parts", price: 150, image: "https://placehold.co/400x400?text=Flow+Restrictor", description: "Flow restrictor for RO systems." },
  { id: "S003", name: "Float Valve", category: "Spare Parts", price: 250, image: "https://placehold.co/400x400?text=Float+Valve", description: "Automatic water level float valve." },
  { id: "S004", name: "RO SMPS Adapter", category: "Spare Parts", price: 690, image: "https://placehold.co/400x400?text=SMPS", description: "Power supply for RO purifiers." },
  { id: "S005", name: "RO Faucet Tap", category: "Spare Parts", price: 350, image: "https://placehold.co/400x400?text=Faucet", description: "Replacement drinking water faucet." },
  { id: "S006", name: "RO Pipe Set", category: "Spare Parts", price: 290, image: "https://placehold.co/400x400?text=RO+Pipe", description: "Food-grade RO tubing set." },
  { id: "S007", name: "RO Connector Set", category: "Spare Parts", price: 190, image: "https://placehold.co/400x400?text=Connectors", description: "Quick-connect fittings set." },
  { id: "S008", name: "Storage Tank 8L", category: "Spare Parts", price: 1490, image: "https://placehold.co/400x400?text=Storage+Tank", description: "Eight-litre RO storage tank." },
  { id: "S009", name: "TDS Controller", category: "Spare Parts", price: 390, image: "https://placehold.co/400x400?text=TDS", description: "TDS adjustment controller." },
  { id: "S010", name: "Leakage Detector", category: "Spare Parts", price: 590, image: "https://placehold.co/400x400?text=Leakage+Detector", description: "Water leakage detection accessory." }
];

export default products;
