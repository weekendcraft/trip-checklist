"use strict";

const isWaterTrip = s => s.activities.has("swim") || s.activities.has("beach");
const isTrailTrip = s => s.activities.has("hike") || s.activities.has("mountain");
const hasSunExposure = s => s.hot || isWaterTrip(s) || isTrailTrip(s);

const LIB = [
  // NEVER FORGET (always)
  { id: "passport", cat: "never", name: "Passport" },
  { id: "wallet",   cat: "never", name: "Wallet / cards" },
  { id: "meds",     cat: "never", name: "Medications" },
  { id: "charger",  cat: "never", name: "Phone charger" },
  { id: "powerbank",cat: "never", name: "Power bank" },
  { id: "keys",     cat: "never", name: "House keys" },

  // DOCUMENTS (always)
  { id: "id",       cat: "docs", name: "ID card" },
  { id: "insurance",cat: "docs", name: "Travel insurance" },
  { id: "tickets",  cat: "docs", name: "Flight / hotel bookings" },
  { id: "copies",   cat: "docs", name: "Document copies (photo)" },

  // INTERNATIONAL TRAVEL
  { id: "adapter", cat: "international", name: "Travel plug adapter, if needed", when: s => s.international },
  { id: "sim", cat: "international", name: "SIM / eSIM or roaming plan", when: s => s.international },
  { id: "offlinemaps", cat: "international", name: "Downloaded maps and bookings", when: s => s.international },

  // CLOTHING (scales with nights and activities)
  {
    id: "underwear", cat: "clothes", name: "Underwear",
    qty: s => s.nights + 1 + (isWaterTrip(s) ? 1 : 0)
  },
  { id: "socks",    cat: "clothes", name: "Socks",     qty: s => s.nights + 1 + (isTrailTrip(s) ? 1 : 0) },
  { id: "tshirts",  cat: "clothes", name: "T-shirts",  qty: s => Math.min(s.nights + 1, 7) + (s.hot ? 1 : 0) },
  { id: "pants",    cat: "clothes", name: "Pants / bottoms", qty: s => s.nights > 4 ? 3 : 2 },
  { id: "sleepwear",cat: "clothes", name: "Sleepwear" },
  { id: "jacket",   cat: "clothes", name: "Light jacket", when: s => !s.cold && !s.activities.has("mountain") },
  { id: "shoes",    cat: "clothes", name: "Comfortable shoes" },

  // WEATHER AND TERRAIN
  { id: "midlayer", cat: "weather", name: "Fleece / warm midlayer", when: s => s.cool },
  { id: "wintercoat", cat: "weather", name: "Insulated coat", when: s => s.cold && !s.activities.has("ski") },
  { id: "thermals", cat: "weather", name: "Thermal base layers", when: s => s.freezing || s.activities.has("ski") },
  { id: "gloves", cat: "weather", name: "Gloves + beanie", when: s => s.cold || s.activities.has("ski") },
  { id: "sunscreen", cat: "weather", name: "Sunscreen", when: hasSunExposure },
  { id: "sunglasses", cat: "weather", name: "Sunglasses", when: hasSunExposure },
  { id: "hat", cat: "weather", name: "Sun hat / cap", when: hasSunExposure },
  { id: "mountainshell", cat: "mountain", name: "Windproof / waterproof shell", when: s => s.activities.has("mountain") },
  { id: "mountainshoes", cat: "mountain", name: "Shoes with good grip", when: s => s.activities.has("mountain") && !s.activities.has("hike") },

  // TOILETRIES (always; gender-conditional)
  { id: "toothbrush", cat: "toiletries", name: "Toothbrush" },
  { id: "toothpaste", cat: "toiletries", name: "Toothpaste" },
  { id: "deodorant",  cat: "toiletries", name: "Deodorant" },
  { id: "shampoo",    cat: "toiletries", name: "Shampoo / soap (travel size)" },
  { id: "razor",      cat: "toiletries", name: "Razor", when: s => s.gender === "m" },
  { id: "skincare",   cat: "toiletries", name: "Skincare", when: s => s.gender === "f" },
  { id: "makeup",     cat: "toiletries", name: "Makeup + remover", when: s => s.gender === "f" },
  { id: "sanitary",   cat: "toiletries", name: "Sanitary products", when: s => s.gender === "f" },
  { id: "hairties",   cat: "toiletries", name: "Hair ties / brush", when: s => s.gender === "f" },

  // TECH (always)
  { id: "earphones", cat: "tech", name: "Earphones" },
  { id: "cables",    cat: "tech", name: "Cables & extras" },

  // MEDS (always)
  { id: "painkill", cat: "meds", name: "Painkillers / basics" },
  { id: "plasters", cat: "meds", name: "Plasters" },
  { id: "stomach",  cat: "meds", name: "Stomach meds" },

  // BUSINESS (purpose)
  { id: "shirts",   cat: "business", name: "Office shirts", qty: s => Math.min(s.nights, 4), when: s => s.purpose.has("business") },
  { id: "blazer",   cat: "business", name: "Blazer / suit", when: s => s.purpose.has("business") },
  { id: "dressshoes",cat: "business", name: "Formal shoes", when: s => s.purpose.has("business") },
  { id: "laptop",   cat: "business", name: "Laptop + bag", when: s => s.purpose.has("business") },
  { id: "cards",    cat: "business", name: "Name cards", when: s => s.purpose.has("business") },

  // FORMAL (activity)
  { id: "formaloutfit", cat: "formal", name: "Formal outfit", when: s => s.activities.has("formal") },
  { id: "formalshoes",  cat: "formal", name: "Dress shoes", when: s => s.activities.has("formal") },

  // SWIM (activity)
  { id: "trunks", cat: "water", name: "Swim trunks / swimsuit", when: isWaterTrip },
  { id: "goggles",cat: "swim", name: "Goggles", when: s => s.activities.has("swim") },
  { id: "swimcap",cat: "swim", name: "Swim cap", when: s => s.activities.has("swim") },
  { id: "towel",  cat: "water", name: "Quick-dry towel", when: isWaterTrip },
  { id: "wetbag", cat: "water", name: "Bag for wet clothes", when: isWaterTrip },

  // BEACH (activity)
  { id: "sandals",   cat: "beach", name: "Sandals / flip-flops", when: s => s.activities.has("beach") },

  // GYM (activity)
  { id: "gymwear", cat: "gym", name: "Gym outfit", when: s => s.activities.has("gym") },
  { id: "gymshoes",cat: "gym", name: "Gym shoes", when: s => s.activities.has("gym") },
  { id: "gymtowel",cat: "gym", name: "Gym towel", when: s => s.activities.has("gym") },

  // HIKE (activity)
  { id: "hikeshoes", cat: "hike", name: "Hiking shoes", when: s => s.activities.has("hike") },
  { id: "hikepants", cat: "hike", name: "Quick-dry pants", when: s => s.activities.has("hike") },
  { id: "bottle",    cat: "weather", name: "Water bottle", when: s => s.hot || isTrailTrip(s) },
  { id: "bugspray",  cat: "hike", name: "Insect repellent", when: s => s.activities.has("hike") },

  // SKI (activity)
  { id: "skijacket", cat: "ski", name: "Ski jacket", when: s => s.activities.has("ski") },
  { id: "skigoggles",cat: "ski", name: "Snow goggles", when: s => s.activities.has("ski") },

  // COOK (activity)
  { id: "spices", cat: "cook", name: "Basic spices / sauce", when: s => s.activities.has("cook") },
  { id: "sponge", cat: "cook", name: "Dish sponge + soap", when: s => s.activities.has("cook") },
  { id: "container", cat: "cook", name: "Food containers", when: s => s.activities.has("cook") },

  // PHOTO (activity)
  { id: "camera", cat: "photo", name: "Camera + batteries", when: s => s.activities.has("photo") },
  { id: "tripod", cat: "photo", name: "Tripod", when: s => s.activities.has("photo") },
  { id: "lenscloth", cat: "photo", name: "Lens cloth", when: s => s.activities.has("photo") }
];

const CATS = {
  never:     { title: "Never forget" },
  international: { title: "Overseas essentials" },
  weather:   { title: "Weather & sun" },
  mountain:  { title: "Mountain" },
  water:     { title: "Swim & beach gear" },
  docs:      { title: "Documents" },
  business:  { title: "Business" },
  formal:    { title: "Formal" },
  swim:      { title: "Swim" },
  beach:     { title: "Beach" },
  gym:       { title: "Gym" },
  hike:      { title: "Hike" },
  ski:       { title: "Ski" },
  cook:      { title: "Cook" },
  photo:     { title: "Photo" },
  clothes:   { title: "Clothing" },
  toiletries:{ title: "Toiletries" },
  tech:      { title: "Electronics" },
  meds:      { title: "Health" }
};

const PURPOSE = ["business", "leisure"];
const GENDER  = ["m", "f", "any"];
const ACTIVITIES = ["swim", "beach", "gym", "hike", "mountain", "cook", "formal", "ski", "photo"];
var LABELS = {
  business: "Business", leisure: "Leisure", m: "Men", f: "Women", any: "Any",
  swim: "Swim", beach: "Beach", gym: "Gym", hike: "Hike", mountain: "Mountain",
  cook: "Cook", formal: "Formal", ski: "Ski", photo: "Photo"
};
const CAT_ORDER = [
  "never", "docs", "international", "clothes", "weather", "mountain", "toiletries", "tech", "meds",
  "business", "formal", "water", "swim", "beach", "gym", "hike", "ski", "cook", "photo"
];
