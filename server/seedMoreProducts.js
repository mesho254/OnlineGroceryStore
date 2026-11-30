import dns from "node:dns";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { v4 as uuidv4 } from "uuid";
import Products from "./model/Products.js";

dotenv.config({ path: new URL("./.env", import.meta.url) });
dns.setServers(["8.8.8.8", "8.8.4.4", "1.1.1.1"]);

const mealDbImg = (ingredient) =>
  `https://www.themealdb.com/images/ingredients/${encodeURIComponent(ingredient)}.png`;

const unsplash = (id, crop = "center") =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&h=640&crop=${crop}&q=80`;

// Curated visual pools by product sub-type so every product gets 4 distinct, relevant images
const SUBTYPE_GALLERIES = {
  leafy_greens: [
    unsplash("1540420773420-3366772f4999"),
    unsplash("1576045057995-568f588f82fb"),
    unsplash("1524179091875-bf99a9a6af57"),
    mealDbImg("Kale"),
    mealDbImg("Spinach"),
  ],
  peppers_chillies: [
    unsplash("1563565375-f3fdfdbefa83"),
    unsplash("1525607551316-4a8e16d1f9ba"),
    unsplash("1588252303782-cb80119abd6d"),
    mealDbImg("Red Pepper"),
    mealDbImg("Yellow Pepper"),
  ],
  gourds_veggies: [
    unsplash("1597362925123-77861d3fbac7"),
    unsplash("1566385101042-1a0aa0c1268c"),
    unsplash("1518977676601-b53f82aba655"),
    mealDbImg("Courgettes"),
    mealDbImg("Cucumber"),
  ],
  roots_tubers: [
    unsplash("1518977676601-b53f82aba655"),
    unsplash("1598170845058-32b9d6a5da37"),
    unsplash("1590165482129-1b8b27698780"),
    mealDbImg("Potatoes"),
    mealDbImg("Sweet Potatoes"),
  ],
  tomatoes_alliums: [
    unsplash("1592924357228-91a4daadcfea"),
    unsplash("1546094096-0df4bcaaa337"),
    unsplash("1618512496248-a07fe83aa8cb"),
    mealDbImg("Cherry Tomatoes"),
    mealDbImg("Garlic"),
  ],
  mushrooms_herbs: [
    unsplash("1504545102780-26774c1bb073"),
    unsplash("1515543237350-b3eea1ec8082"),
    unsplash("1540420773420-3366772f4999"),
    mealDbImg("Mushrooms"),
    mealDbImg("Basil"),
  ],
  tropical_fruits: [
    unsplash("1553279768-865429fa0078"),
    unsplash("1550258987-190a2d41a8ba"),
    unsplash("1587049352847-4a222e784d38"),
    unsplash("1619566636858-adf3ef46400b"),
    mealDbImg("Mango"),
  ],
  citrus_berries: [
    unsplash("1611080626919-7cf5a9dbab5b"),
    unsplash("1582979512210-99b6a53386f9"),
    unsplash("1464965911861-746a04b4bca6"),
    mealDbImg("Orange"),
    mealDbImg("Strawberries"),
  ],
  poultry: [
    unsplash("1604503468506-a8da13d82791"),
    unsplash("1587593810167-a84920ea0781"),
    unsplash("1518492104633-130d0cc84637"),
    mealDbImg("Chicken"),
    mealDbImg("Chicken Legs"),
  ],
  beef_red_meat: [
    unsplash("1603048297172-c92544798d5a"),
    unsplash("1558030006-450675393462"),
    unsplash("1544025162-d76694265947"),
    mealDbImg("Beef"),
    mealDbImg("Beef Fillet"),
  ],
  lamb_goat_pork: [
    unsplash("1544025162-d76694265947"),
    unsplash("1602470520998-f4a52199a3d6"),
    unsplash("1603048297172-c92544798d5a"),
    mealDbImg("Lamb"),
    mealDbImg("Pork"),
  ],
  seafood_fish: [
    unsplash("1519708227418-c8fd9a32b7a2"),
    unsplash("1534422298391-e4f8c172dddb"),
    unsplash("1565680018434-b513d5e5fd47"),
    mealDbImg("Salmon"),
    mealDbImg("King Prawns"),
  ],
  milk_cream: [
    unsplash("1563636619-e9143da7973b"),
    unsplash("1550583724-b2692b85b150"),
    unsplash("1628088062854-d1870b4553da"),
    mealDbImg("Milk"),
    mealDbImg("Double Cream"),
  ],
  eggs_butter: [
    unsplash("1582722872445-44dc5f7e3c8f"),
    unsplash("1589985270826-4b7bb135bc9d"),
    unsplash("1506976785307-8732e854ad03"),
    mealDbImg("Eggs"),
    mealDbImg("Butter"),
  ],
  yogurt_cheese: [
    unsplash("1486297678162-eb2a19b0a32d"),
    unsplash("1452195100486-9cc805987862"),
    unsplash("1488477181946-6428a0291777"),
    mealDbImg("Cheddar Cheese"),
    mealDbImg("Greek Yogurt"),
  ],
  cereals_oats: [
    unsplash("1517673132405-a56a62b18caf"),
    unsplash("1495214783159-3503fd1b572d"),
    unsplash("1509440159596-0249088772ff"),
    mealDbImg("Rolled Oats"),
    mealDbImg("Oats"),
  ],
  bakery_bread: [
    unsplash("1509440159596-0249088772ff"),
    unsplash("1549931319-a545dcf3bc73"),
    unsplash("1555507036-ab1f4038808a"),
    mealDbImg("Bread"),
    mealDbImg("Wholegrain Bread"),
  ],
  spreads_nuts_seeds: [
    unsplash("1558642452-9d2a7deb7f62"),
    unsplash("1587049352851-8d4e89133924"),
    unsplash("1508747703725-719777637510"),
    mealDbImg("Honey"),
    mealDbImg("Peanut Butter"),
  ],
  coffee_tea: [
    unsplash("1514432324607-a09d9b4aefdd"),
    unsplash("1559056199-641a0ac8b55e"),
    unsplash("1544787219-7f47ccb76574"),
    unsplash("1495474472287-4d71bcdd2085"),
  ],
  juices_smoothies: [
    unsplash("1600271886742-f049cd451bba"),
    unsplash("1621506289937-a8e4df240d0b"),
    unsplash("1546173159-315724a31696"),
    unsplash("1613478223719-2ab802602423"),
  ],
  water_sodas_plantmilk: [
    unsplash("1548839140-29a749e1cf4d"),
    unsplash("1556881286-fc6915169721"),
    unsplash("1600271886742-f049cd451bba"),
    unsplash("1513558161293-cdaf765ed2fd"),
  ],
  dark_milk_chocolate: [
    unsplash("1549007994-cb92caebd54b"),
    unsplash("1511381939415-e44015466834"),
    unsplash("1606312619070-d48b4c652a52"),
    mealDbImg("Dark Chocolate"),
    mealDbImg("Milk Chocolate"),
  ],
  candies_truffles: [
    unsplash("1582058091505-f87a2e55a40f"),
    unsplash("1548907040-4baa42d10919"),
    unsplash("1549007994-cb92caebd54b"),
    unsplash("1511381939415-e44015466834"),
  ],
  chips_crisps: [
    unsplash("1566478989037-eec170784d0b"),
    unsplash("1613919113640-25732ec5e61f"),
    unsplash("1599490659213-e2b9527bd087"),
    unsplash("1621447504864-d8686e12698c"),
  ],
  crackers_popcorn_nuts: [
    unsplash("1578849278619-e73505e9610f"),
    unsplash("1508747703725-719777637510"),
    unsplash("1599490659213-e2b9527bd087"),
    unsplash("1566478989037-eec170784d0b"),
  ],
  gelato_ice_cream: [
    unsplash("1563805042-7684c019e1cb"),
    unsplash("1497034825429-c343d7c6a68f"),
    unsplash("1501443762994-82bd5dace89a"),
    unsplash("1570197788417-0e82375c9371"),
    unsplash("1557142046-c704a3adf364"),
    unsplash("1576506295286-5cda18df43e7"),
  ],
  sorbet_bars: [
    unsplash("1488900128323-21503983a07e"),
    unsplash("1505394033641-40c6ad1178d7"),
    unsplash("1557142046-c704a3adf364"),
    unsplash("1576506295286-5cda18df43e7"),
    unsplash("1501443762994-82bd5dace89a"),
    unsplash("1563805042-7684c019e1cb"),
    unsplash("1497034825429-c343d7c6a68f"),
  ],
};

const categoryProfiles = {
  "Fruits and Vegetables": {
    seller: {
      name: "Limuru Highlands Organic Farm",
      verified: true,
      rating: 4.9,
      location: "Limuru, Kiambu County",
    },
    brand: "Highland Harvest Organics",
    origin: "Kiambu & Nyandarua Highlands, Kenya",
    is_organic: true,
    storage_tips:
      "Keep refrigerated in the crisper drawer at 4°C. Wash thoroughly with clean water before cooking or eating.",
    shelf_life: "5–7 Days",
    nutrition: {
      calories: "48 kcal / 100g",
      protein: "2.9g",
      carbs: "8.4g",
      fat: "0.4g",
      fiber: "3.8g",
      vitamins: ["Vitamin A", "Vitamin C", "Vitamin K", "Iron", "Folate"],
    },
    tags: ["100% Organic", "Daily Harvest", "Pesticide Free", "Farm Direct"],
  },
  "Meat Poultry and Seafood": {
    seller: {
      name: "Prime Cuts & Coastal Catch Kenya",
      verified: true,
      rating: 4.9,
      location: "Nairobi & Kilifi Creek, Kenya",
    },
    brand: "PrimeSelect Butchery",
    origin: "Laikipia Ranches & Kenyan Coast",
    is_organic: true,
    storage_tips:
      "Keep chilled at 0°C–3°C or freeze immediately at -18°C. Cook thoroughly before serving.",
    shelf_life: "4 Days Chilled / 3 Months Frozen",
    nutrition: {
      calories: "198 kcal / 100g",
      protein: "26.8g",
      carbs: "0g",
      fat: "8.4g",
      fiber: "0g",
      vitamins: ["Vitamin B12", "Iron", "Zinc", "Omega-3"],
    },
    tags: ["Prime Cut", "Cold-Chain Certified", "High Protein", "Hormone Free"],
  },
  "Dairy and Eggs": {
    seller: {
      name: "Naivasha Valley Dairy Co-op",
      verified: true,
      rating: 4.8,
      location: "Naivasha, Nakuru County",
    },
    brand: "ValleyFresh Creamery",
    origin: "Rift Valley Pastures, Kenya",
    is_organic: true,
    storage_tips:
      "Keep refrigerated at 2°C–5°C at all times. Once opened, consume within 4 days.",
    shelf_life: "10–14 Days",
    nutrition: {
      calories: "148 kcal / 100g",
      protein: "8.6g",
      carbs: "4.6g",
      fat: "7.9g",
      fiber: "0g",
      vitamins: ["Calcium", "Vitamin D", "Vitamin B2", "Phosphorus"],
    },
    tags: ["Pasture Raised", "Rich in Calcium", "Farm Fresh Dairy", "Chilled Delivery"],
  },
  Breakfast: {
    seller: {
      name: "Artisan Pantry & Bakery Nairobi",
      verified: true,
      rating: 4.8,
      location: "Westlands, Nairobi",
    },
    brand: "MorningGold Pantry",
    origin: "Nairobi & Mau Narok, Kenya",
    is_organic: true,
    storage_tips:
      "Store in an airtight container in a cool, dry cupboard away from direct sunlight.",
    shelf_life: "3–6 Months",
    nutrition: {
      calories: "315 kcal / 100g",
      protein: "10.4g",
      carbs: "53.5g",
      fat: "6.4g",
      fiber: "7.8g",
      vitamins: ["Vitamin B1", "Magnesium", "Dietary Fiber", "Iron"],
    },
    tags: ["Morning Essential", "Wholegrain Energy", "No Artificial Preservatives"],
  },
  Beverages: {
    seller: {
      name: "Mt. Kenya Roasters & Orchards",
      verified: true,
      rating: 4.9,
      location: "Nyeri & Kericho, Kenya",
    },
    brand: "PureSip Kenya",
    origin: "Nyeri & Kericho Highlands, Kenya",
    is_organic: true,
    storage_tips:
      "Serve chilled. Refrigerate juices after opening and keep coffee/tea sealed in a dry container.",
    shelf_life: "30–180 Days",
    nutrition: {
      calories: "46 kcal / 100ml",
      protein: "0.8g",
      carbs: "10.5g",
      fat: "0.1g",
      fiber: "0.6g",
      vitamins: ["Vitamin C", "Antioxidants", "Potassium"],
    },
    tags: ["100% Natural", "No Added Sugar", "Kenyan Highland Origin"],
  },
  "Chocolate and Candy": {
    seller: {
      name: "SweetCraft Confectionery House",
      verified: true,
      rating: 4.7,
      location: "Karen, Nairobi",
    },
    brand: "CocoaCraft Artisan",
    origin: "East African Cocoa & Confectionery",
    is_organic: false,
    storage_tips:
      "Store in a cool, dry place between 15°C and 20°C away from heat to prevent melting.",
    shelf_life: "9 Months",
    nutrition: {
      calories: "512 kcal / 100g",
      protein: "6.8g",
      carbs: "55.0g",
      fat: "29.5g",
      fiber: "4.4g",
      vitamins: ["Magnesium", "Iron", "Cocoa Flavonoids"],
    },
    tags: ["Artisan Sweet", "Rich Cocoa", "Treat Yourself"],
  },
  "Chips and Crackers": {
    seller: {
      name: "CrunchTime Snack Co.",
      verified: true,
      rating: 4.8,
      location: "Industrial Area, Nairobi",
    },
    brand: "CrispyKettle Snacks",
    origin: "Nakuru & Nairobi, Kenya",
    is_organic: false,
    storage_tips: "Reseal bag tightly after opening to keep snacks crisp and crunchy.",
    shelf_life: "6 Months",
    nutrition: {
      calories: "480 kcal / 100g",
      protein: "7.0g",
      carbs: "57.0g",
      fat: "23.5g",
      fiber: "4.6g",
      vitamins: ["Potassium", "Vitamin E"],
    },
    tags: ["Kettle Cooked", "Sea Salt", "Party Favorite"],
  },
  "Ice Cream": {
    seller: {
      name: "Frosty Gelato & Creamery",
      verified: true,
      rating: 4.9,
      location: "Lavington, Nairobi",
    },
    brand: "DolceVita Gelato",
    origin: "Nairobi Artisan Creamery",
    is_organic: false,
    storage_tips:
      "Keep frozen at -18°C or below. Let soften for 3 minutes at room temperature before scooping.",
    shelf_life: "4 Months Frozen",
    nutrition: {
      calories: "218 kcal / 100g",
      protein: "4.4g",
      carbs: "23.0g",
      fat: "11.8g",
      fiber: "0.5g",
      vitamins: ["Calcium", "Vitamin A", "Vitamin B12"],
    },
    tags: ["Real Dairy Cream", "Insulated Cold-Bag Delivery", "Artisan Batch"],
  },
};

// 312 Expansion Products across all 8 categories
const EXPANSION_CATALOG = [
  // ==================== 1. Fruits and Vegetables (52 items) ====================
  ["Fresh Terere (Amaranth Greens)", "Fruits and Vegetables", "leafy_greens", 55, 400, "g", "Spinach", "Tender organic Kenyan terere (amaranth leaves) harvested at dawn in Limuru—rich in iron, calcium, and folate."],
  ["Organic Managu (African Nightshade)", "Fruits and Vegetables", "leafy_greens", 65, 400, "g", "Kale", "Traditional highland managu greens handpicked from chemical-free family plots, delicious sautéed with onions and cream."],
  ["Fresh Kunde (Cowpea Leaves)", "Fruits and Vegetables", "leafy_greens", 60, 400, "g", "Spinach", "Young, nutrient-dense kunde leaves packed with plant protein and dietary fiber for authentic Kenyan accompaniments."],
  ["Highland Saga (Spider Plant Greens)", "Fruits and Vegetables", "leafy_greens", 70, 400, "g", "Kale", "Farm-fresh saga greens with a rich, earthy flavor profile and high antioxidant content."],
  ["Sweet Red Bell Peppers (Hoho)", "Fruits and Vegetables", "peppers_chillies", 160, 500, "g", "Red Pepper", "Glossy, thick-walled red sweet bell peppers bursting with Vitamin C for salads, fajitas, and roasting."],
  ["Golden Yellow Bell Peppers", "Fruits and Vegetables", "peppers_chillies", 165, 500, "g", "Yellow Pepper", "Crisp and honey-sweet yellow bell peppers grown in greenhouse-protected Naivasha farms."],
  ["Sweet Orange Bell Peppers", "Fruits and Vegetables", "peppers_chillies", 170, 500, "g", "Red Pepper", "Vibrant orange sweet peppers ideal for colorful stir-fries, kebabs, and fresh crudité platters."],
  ["English Seedless Cucumber", "Fruits and Vegetables", "gourds_veggies", 85, 400, "g", "Cucumber", "Cool, thin-skinned English seedless cucumbers with zero bitterness and refreshing crunch."],
  ["Organic Green Zucchini Courgettes", "Fruits and Vegetables", "gourds_veggies", 130, 500, "g", "Courgettes", "Tender baby courgettes harvested young for grilling, spiralizing into zoodles, or baking."],
  ["Sweet Highland Butternut Squash", "Fruits and Vegetables", "gourds_veggies", 140, 1, "kg", "Butternut Squash", "Creamy, nutty orange-fleshed butternut squash perfect for velvety soups, roasting, and baby puree."],
  ["Glossy Purple Eggplant (Brinjal)", "Fruits and Vegetables", "gourds_veggies", 110, 500, "g", "Aubergine", "Firm, satin-skinned purple aubergines with tender flesh that absorbs spices and olive oil beautifully."],
  ["Tender Green Okra (Lady Fingers)", "Fruits and Vegetables", "gourds_veggies", 120, 400, "g", "Green Beans", "Snap-fresh young okra pods free from toughness—ideal for curries, stews, and crispy frying."],
  ["Fine Kenyan French Beans", "Fruits and Vegetables", "gourds_veggies", 135, 500, "g", "Green Beans", "Export-grade extra-fine Kenyan green beans with a delicate snap and naturally sweet garden flavor."],
  ["Crisp Snow Peas (Mange Tout)", "Fruits and Vegetables", "gourds_veggies", 180, 300, "g", "Sugar Snap Peas", "Flat, edible-pod snow peas from Mt. Kenya slopes—sweet and tender raw or flash-tossed in a wok."],
  ["Crunchy Sugar Snap Peas", "Fruits and Vegetables", "gourds_veggies", 185, 300, "g", "Sugar Snap Peas", "Plump, juicy sugar snap peas that combine the sweetness of garden peas with a crisp edible pod."],
  ["Sweet Corn on the Cob (4 Pack)", "Fruits and Vegetables", "gourds_veggies", 190, 800, "g", "Sweetcorn", "Four husked golden sweet corn ears with milky, tender kernels ready for boiling, grilling, or roasting."],
  ["Red Kerr's Pink Irish Potatoes", "Fruits and Vegetables", "roots_tubers", 175, 2, "kg", "Potatoes", "Fluffy, high-dry-matter red-skinned highlands potatoes prized for crispy chips, wedges, and creamy mash."],
  ["Orange-Flesh Sweet Potatoes", "Fruits and Vegetables", "roots_tubers", 150, 1, "kg", "Sweet Potatoes", "Beta-carotene-rich sweet potatoes harvested in Kabondo—naturally sweet for boiling, baking, or air-frying."],
  ["Traditional Highland Arrowroots (Nduma)", "Fruits and Vegetables", "roots_tubers", 220, 1, "kg", "Potatoes", "Authentic upland river-bank nduma (taro root) with a dense, starchy texture for a hearty Kenyan breakfast."],
  ["Fresh White Cassava Tubers", "Fruits and Vegetables", "roots_tubers", 145, 1, "kg", "Potatoes", "Peeled-ready farm cassava roots great for boiling, deep-frying into crispy mogo, or coconut stew."],
  ["Roma Red Plum Tomatoes", "Fruits and Vegetables", "tomatoes_alliums", 135, 1, "kg", "Plum Tomatoes", "Meaty, low-seed Roma plum tomatoes with concentrated richness for homemade Marinara and nyama choma salsa."],
  ["Sweet Vine Cherry Tomatoes Punnet", "Fruits and Vegetables", "tomatoes_alliums", 160, 350, "g", "Cherry Tomatoes", "Bite-sized ruby cherry tomatoes still on the fragrant green vine—pop-in-your-mouth sweet."],
  ["Aromatic Garlic Bulbs Pack", "Fruits and Vegetables", "tomatoes_alliums", 195, 250, "g", "Garlic", "Cured, tight-cloved white and purple-streaked garlic bulbs with bold aromatic allicin punch."],
  ["Organic Fresh Ginger Root", "Fruits and Vegetables", "roots_tubers", 160, 350, "g", "Ginger", "Juicy, low-fiber young ginger rhizomes perfect for masala chai, dawa tea, marinades, and stir-fries."],
  ["Fresh Golden Turmeric Root", "Fruits and Vegetables", "roots_tubers", 175, 250, "g", "Turmeric", "Deep-orange whole turmeric fingers rich in natural curcumin for golden milk, juices, and curries."],
  ["Fresh Spring Onions (Scallions) Bunch", "Fruits and Vegetables", "tomatoes_alliums", 55, 200, "g", "Spring Onions", "Crisp green tops and mild white bulbs harvested daily for garnishes, omelettes, and fried rice."],
  ["Highland Baby Leeks Bundle", "Fruits and Vegetables", "tomatoes_alliums", 125, 400, "g", "Leek", "Sweet, mild-flavored leeks washed and trimmed for potato-leek soup, quiches, and braises."],
  ["Crisp Green Celery Stalks", "Fruits and Vegetables", "leafy_greens", 130, 500, "g", "Celery", "Crunchy, hydrating green celery bunches ideal for morning green juices, mirepoix bases, and salads."],
  ["Crisp Iceberg Lettuce Head", "Fruits and Vegetables", "leafy_greens", 95, 450, "g", "Lettuce", "Tightly folded, ultra-crunchy iceberg lettuce leaves chilled immediately after harvest."],
  ["Romaine Cos Salad Lettuce", "Fruits and Vegetables", "leafy_greens", 105, 400, "g", "Lettuce", "Sturdy, sweet-ribbed Romaine lettuce hearts tailored for classic Caesar salads and wraps."],
  ["Vibrant Purple Red Cabbage", "Fruits and Vegetables", "leafy_greens", 115, 1, "kg", "Cabbage", "Antioxidant-rich purple cabbage head that adds jewel color and crunch to slaws and tacos."],
  ["Farm Fresh White Green Cabbage", "Fruits and Vegetables", "leafy_greens", 85, 1, "kg", "Cabbage", "Compact, sweet-leaved highland green cabbage ideal for steaming, stir-frying, and coleslaw."],
  ["Snow-White Cauliflower Head", "Fruits and Vegetables", "gourds_veggies", 145, 700, "g", "Cauliflower", "Dense, tightly packed white cauliflower florets surrounded by protective outer jacket leaves."],
  ["Organic Ruby Beetroot Bunch", "Fruits and Vegetables", "roots_tubers", 120, 500, "g", "Beetroot", "Earth-sweet ruby red beetroots loaded with natural nitrates for juicing, roasting, and salads."],
  ["Fresh White Button Mushrooms", "Fruits and Vegetables", "mushrooms_herbs", 240, 250, "g", "Mushrooms", "Plump, firm white button mushrooms cultivated in sterile temperature-controlled highland chambers."],
  ["Gourmet Cremini & Portobello Mushrooms", "Fruits and Vegetables", "mushrooms_herbs", 290, 250, "g", "Chestnut Mushroom", "Meaty brown mushrooms with deep umami flavor for pasta sauces, risottos, and grilling."],
  ["Fresh Coriander (Dhania) Extra-Big Bunch", "Fruits and Vegetables", "mushrooms_herbs", 40, 150, "g", "Coriander", "Fragrant, broad-leaved Kenyan dhania bunch essential for kachumbari, stews, and chutneys."],
  ["Fresh Garden Mint Leaves Bunch", "Fruits and Vegetables", "mushrooms_herbs", 50, 100, "g", "Mint", "Cooling spearmint and peppermint sprigs for mojitos, iced teas, lamb marinades, and raita."],
  ["Sweet Genovese Basil Leaves", "Fruits and Vegetables", "mushrooms_herbs", 75, 100, "g", "Basil", "Aromatic Italian sweet basil leaves picked fresh for homemade pesto, Caprese salad, and pizza."],
  ["Fresh Rosemary Herb Sprigs", "Fruits and Vegetables", "mushrooms_herbs", 65, 100, "g", "Rosemary", "Woody, pine-fragrant rosemary needles that elevate roasted potatoes, nyama choma, and focaccia."],
  ["Aromatic Lemon Thyme Bundle", "Fruits and Vegetables", "mushrooms_herbs", 65, 100, "g", "Thyme", "Delicate thyme sprigs with warm herbal notes for poultry stuffings, stocks, and mushroom dishes."],
  ["Flat-Leaf Italian Parsley Bunch", "Fruits and Vegetables", "mushrooms_herbs", 55, 120, "g", "Parsley", "Bright, clean-tasting flat-leaf parsley for chimichurri, tabbouleh, garlic butter, and garnishes."],
  ["Fiery Green Bird's Eye Chillies", "Fruits and Vegetables", "peppers_chillies", 70, 150, "g", "Red Chilli", "Punchy Kenyan bird's eye chillies for authentic pilipili sauces, marinades, and spicy curries."],
  ["Sweet Coastal Ngowe Mangoes (3 Pack)", "Fruits and Vegetables", "tropical_fruits", 210, 1, "kg", "Mango", "Fiber-free, golden-fleshed coastal Ngowe mangoes ripened naturally on the tree."],
  ["Kilifi Apple Mangoes (4 Pack)", "Fruits and Vegetables", "tropical_fruits", 240, 1, "kg", "Mango", "Blushed red-and-gold Apple mangoes prized for their aromatic tropical sweetness and firm bite."],
  ["Golden Thika Pineapple (Whole)", "Fruits and Vegetables", "tropical_fruits", 180, 1, "kg", "Pineapple", "Sun-drenched Thika honey pineapple with low acidity and golden, juice-dripping core."],
  ["Sweet Red Sugar-Baby Watermelon", "Fruits and Vegetables", "tropical_fruits", 320, 3, "kg", "Watermelon", "Crisp, deep-crimson watermelon grown in warm Makueni plains—hydrating and naturally sweet."],
  ["Solo Sunrise Ripe Papaya (Pawpaw)", "Fruits and Vegetables", "tropical_fruits", 150, 800, "g", "Papaya", "Salmon-orange Solo papaya rich in digestive papain enzymes and Vitamin A."],
  ["Aromatic Purple Passion Fruits", "Fruits and Vegetables", "tropical_fruits", 190, 500, "g", "Passion Fruit", "Tangy, perfumed highland purple passion fruits packed with golden pulp for juices and desserts."],
  ["Highland Tree Tomatoes (Tamarillo)", "Fruits and Vegetables", "tropical_fruits", 200, 500, "g", "Tomatoes", "Nutrient-packed red tree tomatoes renowned for boosting blood iron and crafting rich smoothies."],
  ["Juicy Valencia Sweet Oranges (6 Pack)", "Fruits and Vegetables", "citrus_berries", 250, 1, "kg", "Orange", "Thin-skinned, ultra-juicy Valencia oranges ideal for fresh morning squeezing or snacking."],
  ["Seedless Crisp Green Table Grapes", "Fruits and Vegetables", "citrus_berries", 390, 500, "g", "Grapes", "Plump, translucent green seedless grapes with a honeyed crunch and refreshing finish."],

  // ==================== 2. Meat Poultry and Seafood (40 items) ====================
  ["Free-Range Kienyeji Whole Chicken", "Meat Poultry and Seafood", "poultry", 1150, 1, "kg", "Chicken", "Authentic free-range Kenyan Kienyeji chicken raised on natural grains for rich, traditional broth and stew."],
  ["Fresh Chicken Drumsticks Family Pack", "Meat Poultry and Seafood", "poultry", 590, 1, "kg", "Chicken Legs", "Meaty, skin-on chicken drumsticks ready for oven baking, air-frying, or backyard grilling."],
  ["Marinated Peri-Peri Chicken Wings", "Meat Poultry and Seafood", "poultry", 560, 750, "g", "Chicken", "Three-joint prime chicken wings pre-marinated in citrus, garlic, and mild peri-peri herbs."],
  ["Boneless Skinless Chicken Thigh Fillets", "Meat Poultry and Seafood", "poultry", 680, 750, "g", "Chicken Thighs", "Juicy, tender boneless thigh fillets that stay succulent in curries, stir-fries, and teriyaki bowls."],
  ["Lean Turkey Breast Escalopes", "Meat Poultry and Seafood", "poultry", 890, 500, "g", "Turkey", "Ultra-lean turkey breast steaks sliced ready for pan-searing, schnitzels, or healthy meal prep."],
  ["Prime Marbled Beef Ribeye Steak", "Meat Poultry and Seafood", "beef_red_meat", 1180, 500, "g", "Beef", "21-day dry-aged Laikipia grass-fed ribeye steak with rich marbling for a buttery sear."],
  ["Classic Beef T-Bone Steakhouse Cut", "Meat Poultry and Seafood", "beef_red_meat", 1120, 550, "g", "Beef Fillet", "Generous T-bone steak combining tenderloin fillet on one side and flavorful strip loin on the other."],
  ["Lean Diced Stewing Beef Cubes", "Meat Poultry and Seafood", "beef_red_meat", 620, 750, "g", "Diced Beef", "Hand-trimmed chuck and shin beef cubes that braise to fork-tender perfection in Kenyan beef stew."],
  ["Beef Short Ribs (Nyama Choma Cut)", "Meat Poultry and Seafood", "beef_red_meat", 780, 1, "kg", "Beef Brisket", "Meaty bone-in beef short ribs cut crosswise for slow charcoal grilling or sticky oven glazing."],
  ["Center-Cut Beef Fillet Tenderloin", "Meat Poultry and Seafood", "beef_red_meat", 1350, 500, "g", "Beef Fillet", "Our most tender, zero-gristle beef tenderloin cut—melt-in-your-mouth quality for medallions and steaks."],
  ["Gourmet Prime Beef Burger Patties (4 Pack)", "Meat Poultry and Seafood", "beef_red_meat", 580, 500, "g", "Minced Beef", "Four thick quarter-pounder patties crafted from 100% chuck and brisket beef with cracked black pepper."],
  ["Artisan Spiced Beef Boerewors Coil", "Meat Poultry and Seafood", "beef_red_meat", 690, 600, "g", "Sausages", "Coarse-ground prime beef sausage seasoned with roasted coriander seed, nutmeg, and cloves."],
  ["Kenyan Goat Meat (Mbuzi Choma Cut)", "Meat Poultry and Seafood", "lamb_goat_pork", 850, 1, "kg", "Lamb", "Fresh young pastures-raised goat shoulder and leg cuts tailored for nyama choma, wet fry, or pilau."],
  ["Tender Goat Ribs & Loin Chops", "Meat Poultry and Seafood", "lamb_goat_pork", 890, 1, "kg", "Lamb Loin Chops", "Succulent bone-in mbuzi ribs and loin chops trimmed for fast pan-searing or charcoal roasting."],
  ["Highland Spring Lamb Loin Chops", "Meat Poultry and Seafood", "lamb_goat_pork", 1050, 600, "g", "Lamb Loin Chops", "Pasture-raised Molo highland lamb chops with delicate sweetness and tender pink meat."],
  ["Boneless Rolled Leg of Lamb Roast", "Meat Poultry and Seafood", "lamb_goat_pork", 1450, 1, "kg", "Lamb", "Netted boneless lamb leg ready to stud with garlic and rosemary for Sunday family roasts."],
  ["Spiced Moroccan Lamb Kofta Mince", "Meat Poultry and Seafood", "lamb_goat_pork", 760, 500, "g", "Lamb Mince", "Finely ground lamb shoulder blended with cumin, coriander, parsley, and mild paprika for skewers."],
  ["Center-Cut Pork Loin Chops", "Meat Poultry and Seafood", "lamb_goat_pork", 690, 600, "g", "Pork Chops", "Thick-cut bone-in pork loin chops from quality-assured Tigoni farms—juicy when pan-seared with apple."],
  ["Meaty BBQ Pork Spare Ribs Rack", "Meat Poultry and Seafood", "lamb_goat_pork", 880, 1, "kg", "Pork", "Full rack of meaty pork ribs ready for slow smoking or baking with sticky honey-bourbon BBQ sauce."],
  ["Herb & Garlic Pork Breakfast Sausages", "Meat Poultry and Seafood", "lamb_goat_pork", 520, 500, "g", "Sausages", "Plump, juicy pork links seasoned with sage, thyme, and cracked pepper—zero artificial fillers."],
  ["Beechwood Smoked Back Bacon Rashers", "Meat Poultry and Seafood", "lamb_goat_pork", 590, 400, "g", "Back Bacon", "Lean center-cut back bacon dry-cured and naturally smoked over beechwood chips."],
  ["Lake Victoria Fresh Tilapia Fillets", "Meat Poultry and Seafood", "seafood_fish", 790, 500, "g", "White Fish", "Boneless, skinless fresh tilapia fillets flown in chilled from Kisumu—mild, flaky, and kid-friendly."],
  ["Whole Cleaned Lake Victoria Tilapia", "Meat Poultry and Seafood", "seafood_fish", 640, 800, "g", "Fish", "Gutted, descaled whole fresh tilapia scored and ready for deep-frying and ugali samaki."],
  ["Fresh Nile Perch Supreme Fillets", "Meat Poultry and Seafood", "seafood_fish", 750, 600, "g", "White Fish Fillets", "Thick, snow-white Nile perch steaks that hold their shape in coconut fish curry, fish & chips, or baking."],
  ["Indian Ocean Red Snapper Fillet", "Meat Poultry and Seafood", "seafood_fish", 1150, 500, "g", "Red Snapper", "Wild-caught Kilifi red snapper fillet with firm, sweet flesh and crispy-searing skin."],
  ["Sashimi-Grade Yellowfin Tuna Steaks", "Meat Poultry and Seafood", "seafood_fish", 1250, 500, "g", "Tuna", "Ruby-red coastal yellowfin tuna loin steaks ideal for sesame crusting and searing rare."],
  ["Fresh Coastal Kingfish (Nguru) Steaks", "Meat Poultry and Seafood", "seafood_fish", 980, 600, "g", "Fish", "Meaty Swahili coast kingfish cutlets prized for tamarind & coconut samaki wa kupaka."],
  ["Wild Caught Sea Bass Fillets", "Meat Poultry and Seafood", "seafood_fish", 1290, 500, "g", "Sea Bass", "Delicate, buttery sea bass fillets that pan-roast in 6 minutes with lemon and capers."],
  ["Peeled & Deveined Jumbo Tiger Prawns", "Meat Poultry and Seafood", "seafood_fish", 1380, 500, "g", "Tiger Prawns", "Tail-on jumbo coastal tiger prawns cleaned and ready for garlic-butter pasta or coconut curry."],
  ["Tender Calamari Squid Rings", "Meat Poultry and Seafood", "seafood_fish", 920, 500, "g", "Squid", "Cleaned white squid tubes cut into uniform rings for crispy golden salt-and-pepper calamari."],
  ["Kilifi Creek Blue Swimmer Crab Meat", "Meat Poultry and Seafood", "seafood_fish", 1420, 400, "g", "Prawns", "Hand-picked sweet lump crab meat from Kilifi mangroves—ready for crab cakes, linguine, or salads."],
  ["Oak-Smoked Norwegian Salmon Slices", "Meat Poultry and Seafood", "seafood_fish", 1490, 200, "g", "Smoked Salmon", "Silky cold-smoked Atlantic salmon ribbons ready for cream cheese bagels, blinis, and eggs Royale."],
  ["Atlantic Cod Loin Thick Fillets", "Meat Poultry and Seafood", "seafood_fish", 1190, 500, "g", "Cod", "Flaky, pearlescent cod loins ideal for beer-battered fish and chips or miso glazing."],
  ["Chicken & Herb Chipolata Sausages", "Meat Poultry and Seafood", "poultry", 480, 500, "g", "Sausages", "Slender, tender chicken breakfast sausages seasoned with parsley and roasted garlic."],
  ["Peppered Smoked Beef Pastrami Slices", "Meat Poultry and Seafood", "beef_red_meat", 560, 250, "g", "Beef", "Deli-sliced cured beef brisket coated in cracked coriander and black pepper for gourmet sandwiches."],
  ["Honey-Glazed Roast Gammon Ham", "Meat Poultry and Seafood", "lamb_goat_pork", 540, 250, "g", "Ham", "Thinly shaved roast pork leg glazed with highland acacia honey—ready for school lunches and toasties."],
  ["Free-Range Duck Breast Fillets", "Meat Poultry and Seafood", "poultry", 1320, 450, "g", "Duck", "Rich, scored duck breasts that render a crispy golden skin and pair wonderfully with orange glaze."],
  ["Extra-Lean Minced Chicken Breast", "Meat Poultry and Seafood", "poultry", 590, 500, "g", "Chicken Breast", "98% fat-free ground chicken breast for healthy meatballs, lettuce wraps, and burgers."],
  ["Highland Minced Lamb Shoulder", "Meat Poultry and Seafood", "lamb_goat_pork", 780, 500, "g", "Lamb Mince", "Flavorful ground lamb ideal for shepherd's pie, moussaka, and spiced kebabs."],
  ["Rich Braising Beef Oxtail Cuts", "Meat Poultry and Seafood", "beef_red_meat", 840, 1, "kg", "Oxtail", "Collagen-rich center oxtail medallions trimmed for slow-cooked, velvety oxtail stew."],

  // ==================== 3. Dairy and Eggs (40 items) ====================
  ["Traditional Fermented Maziwa Mala", "Dairy and Eggs", "milk_cream", 145, 1, "L", "Milk", "Thick, naturally cultured Kenyan maziwa mala with live probiotic cultures—classic accompaniment to ugali."],
  ["Low-Fat Semi-Skimmed Fresh Milk", "Dairy and Eggs", "milk_cream", 125, 1, "L", "Semi-Skimmed Milk", "1.5% reduced-fat pasteurized Naivasha cow milk offering full calcium and creamy taste with lighter calories."],
  ["Lactose-Free Easy-Digest Dairy Milk", "Dairy and Eggs", "milk_cream", 175, 1, "L", "Whole Milk", "Real Rift Valley cow's milk gently treated with lactase enzyme for 100% dairy goodness without discomfort."],
  ["UHT Long-Life Whole Milk (6 x 1L Pack)", "Dairy and Eggs", "milk_cream", 780, 6, "L", "Milk", "Convenient pantry value pack of six 1-liter UHT whole milk cartons for tea, coffee, and family cereals."],
  ["Kienyeji Free-Range Yellow-Yolk Eggs (12 Pack)", "Dairy and Eggs", "eggs_butter", 360, 12, "pcs", "Free-range Eggs", "Dozen farm-fresh Kienyeji eggs laid by foraging hens—deep orange yolks rich in Omega-3."],
  ["Family Tray Jumbo Brown Eggs (30 Eggs)", "Dairy and Eggs", "eggs_butter", 650, 30, "pcs", "Eggs", "Full 30-egg crate of Grade-A large brown eggs inspected and cushioned for safe express delivery."],
  ["Organic Speckled Quail Eggs (18 Pack)", "Dairy and Eggs", "eggs_butter", 320, 18, "pcs", "Free-range Egg", "Delicate, nutrient-dense quail eggs prized for salads, ramen bowls, and children's nutrition."],
  ["Unsalted Sweet Cream Baking Butter", "Dairy and Eggs", "eggs_butter", 390, 500, "g", "Unsalted Butter", "82% butterfat unsalted creamery butter churned for flaky pastries, frostings, and French cooking."],
  ["Pure Clarified Golden Cow Ghee", "Dairy and Eggs", "eggs_butter", 680, 500, "g", "Ghee", "Slow-simmered aromatic pure cow ghee with a high smoke point for chapatis, pilau, and biryanis."],
  ["Roasted Garlic & Parsley Compound Butter", "Dairy and Eggs", "eggs_butter", 340, 250, "g", "Salted Butter", "Artisan butter log whipped with roasted garlic, lemon zest, and flat-leaf parsley for steaks and garlic bread."],
  ["Madagascar Vanilla Bean Greek Yogurt", "Dairy and Eggs", "yogurt_cheese", 280, 500, "g", "Greek Yogurt", "Strained thick Greek yogurt infused with real Madagascar vanilla bean specks and a touch of honey."],
  ["Highland Strawberry Real-Fruit Yogurt", "Dairy and Eggs", "yogurt_cheese", 265, 500, "g", "Full Fat Yogurt", "Creamy probiotic yogurt swirled with chunky Limuru strawberry compote—zero artificial dyes."],
  ["Tropical Mango & Passion Fruit Yogurt", "Dairy and Eggs", "yogurt_cheese", 265, 500, "g", "Natural Yoghurt", "Velvety dairy yogurt blended with sun-ripened coastal mango and tangy purple passion fruit."],
  ["Blueberry Probiotic Kefir Cultured Drink", "Dairy and Eggs", "yogurt_cheese", 290, 500, "ml", "Greek Yogurt", "12-strain live probiotic kefir smoothie blended with antioxidant-rich wild blueberries."],
  ["Aged Parmigiano Reggiano Cheese Wedge", "Dairy and Eggs", "yogurt_cheese", 790, 200, "g", "Parmesan", "24-month aged crystalline Parmesan wedge with intense nutty umami for grating over pasta and risotto."],
  ["Traditional Red Leicester Cheese Block", "Dairy and Eggs", "yogurt_cheese", 520, 300, "g", "Red Leicester", "Mellow, nutty orange cheese with a smooth melt—fantastic for gourmet Welsh rarebit and toasties."],
  ["Dutch-Style Creamy Gouda Cheese Slices", "Dairy and Eggs", "yogurt_cheese", 490, 250, "g", "Gouda Cheese", "Pre-sliced buttery Gouda cheese aged in wax wheels for effortless sandwiches and burgers."],
  ["Naturally Smoked Provolone Cheese", "Dairy and Eggs", "yogurt_cheese", 540, 250, "g", "Cheese", "Semi-hard Italian-style provolone gently smoked over applewood for paninis and antipasto boards."],
  ["Creamy Danish Blue Cheese Wedge", "Dairy and Eggs", "yogurt_cheese", 580, 200, "g", "Blue Cheese", "Marbled blue-veined cow's milk cheese with a piquant tang for steak sauces, pear salads, and cheeseboards."],
  ["Double-Cream French-Style Brie Wheel", "Dairy and Eggs", "yogurt_cheese", 560, 200, "g", "Brie", "Soft-ripened white mold cheese with a decadent, runny interior—serve at room temperature with grapes."],
  ["Normandy-Style Camembert Baking Cheese", "Dairy and Eggs", "yogurt_cheese", 570, 200, "g", "Camembert", "Whole wooden-boxed Camembert wheel ready to bake with honey, rosemary, and crusty baguette."],
  ["Mediterranean Feta Cheese in Brine", "Dairy and Eggs", "yogurt_cheese", 460, 250, "g", "Feta", "Crumbly, tangy brined white feta cheese blocks tailored for Greek salads, shakshuka, and pastries."],
  ["Cypriot-Style Halloumi Grilling Cheese", "Dairy and Eggs", "yogurt_cheese", 550, 250, "g", "Halloumi", "Squeaky, high-melting-point halloumi cheese that sears to a golden crust on the grill or skillet."],
  ["Fresh Creamy Whey Ricotta Tub", "Dairy and Eggs", "yogurt_cheese", 380, 250, "g", "Ricotta", "Light, snow-white fresh ricotta cheese for stuffing ravioli, layering lasagna, or topping lemon pancakes."],
  ["Italian Mascarpone Velvet Cream Cheese", "Dairy and Eggs", "yogurt_cheese", 520, 250, "g", "Mascarpone", "Ultra-rich triple-cream Italian mascarpone essential for authentic tiramisu and creamy pasta sauces."],
  ["Classic Spreadable Original Cream Cheese", "Dairy and Eggs", "yogurt_cheese", 360, 250, "g", "Cream Cheese", "Smooth, tangy cultured cream cheese tub for morning bagels, cheesecakes, and smoked salmon rolls."],
  ["Shredded Four-Cheese Pizza & Pasta Mix", "Dairy and Eggs", "yogurt_cheese", 510, 350, "g", "Grated Cheese", "Ready-grated blend of low-moisture mozzarella, mature cheddar, provolone, and Parmesan."],
  ["Extra-Thick Jersey Double Cream", "Dairy and Eggs", "milk_cream", 340, 300, "ml", "Double Cream", "48% butterfat rich Jersey cow double cream that whips into clouds or pours luxuriously over berries."],
  ["Cultured Tangy Sour Cream Tub", "Dairy and Eggs", "milk_cream", 270, 250, "g", "Sour Cream", "Thick cultured sour cream for loaded baked potatoes, beef stroganoff, nachos, and dips."],
  ["Artisan French Crème Fraîche", "Dairy and Eggs", "milk_cream", 310, 250, "g", "Creme Fraiche", "Velvety, non-curdling cultured cream that enriches hot soups, tartiflette, and fruit tarts."],
  ["Sweetened Condensed Milk Baking Tin", "Dairy and Eggs", "milk_cream", 240, 397, "g", "Condensed Milk", "Rich caramelized dairy milk and sugar blend for tres leches cake, key lime pie, and Vietnamese iced coffee."],
  ["Rich Evaporated Cooking & Tea Milk", "Dairy and Eggs", "milk_cream", 190, 410, "g", "Evaporated Milk", "Unsweetened concentrated whole milk that makes extra-creamy Kenyan chai and macaroni cheese."],
  ["Creamy Pasteurized Fresh Goat Milk", "Dairy and Eggs", "milk_cream", 230, 500, "ml", "Milk", "Gentle, naturally homogenized A2 goat milk from Aberdare pastures—easy on sensitive stomachs."],
  ["Probiotic Natural Goat Milk Yogurt", "Dairy and Eggs", "yogurt_cheese", 310, 400, "g", "Natural Yoghurt", "Silky, lightly tangy yogurt cultured from 100% pure highland goat milk."],
  ["Low-Fat Cottage Cheese with Chives", "Dairy and Eggs", "yogurt_cheese", 320, 250, "g", "Cheese", "High-protein fresh cheese curds folded with light cream and snip-fresh garden chives."],
  ["Sliced Swiss Emmental Cheese", "Dairy and Eggs", "yogurt_cheese", 530, 200, "g", "Cheese", "Classic nutty Swiss cheese slices with signature eyes—melts effortlessly in Reuben sandwiches and fondue."],
  ["Fresh Indian Paneer Cooking Cheese", "Dairy and Eggs", "yogurt_cheese", 440, 250, "g", "Paneer", "Firm, non-melting fresh dairy paneer block ready to cube for palak paneer, tikka skewers, and curries."],
  ["Sea-Salt Cultured Farmhouse Butter", "Dairy and Eggs", "eggs_butter", 410, 250, "g", "Salted Butter", "Slow-ripened cultured cream butter finished with crunchy Maldon-style sea salt crystals."],
  ["Kids Organic Berry Yogurt Pouches (4 Pack)", "Dairy and Eggs", "yogurt_cheese", 340, 400, "g", "Full Fat Yogurt", "Four mess-free lunchbox squeeze pouches filled with calcium-rich strawberry & raspberry whole-milk yogurt."],
  ["High-Protein Icelandic Skyr Natural Yogurt", "Dairy and Eggs", "yogurt_cheese", 330, 450, "g", "Greek Yogurt", "Fat-free, spoon-standing Icelandic-style skyr packing 18g of dairy protein per serving."],

  // ==================== 4. Breakfast (40 items) ====================
  ["Toasted Almond & Highland Honey Granola", "Breakfast", "cereals_oats", 490, 500, "g", "Rolled Oats", "Oven-baked oat clusters tossed with slivered almonds, pumpkin seeds, coconut, and raw acacia honey."],
  ["Crispy Golden Sunshine Corn Flakes", "Breakfast", "cereals_oats", 340, 500, "g", "Corn Flakes", "Light, golden toasted maize flakes fortified with 8 essential B-vitamins and iron."],
  ["Wholegrain Wheat Breakfast Biscuits (24 Pack)", "Breakfast", "cereals_oats", 460, 430, "g", "Oats", "95% wholegrain compacted wheat biscuits that soften instantly in warm or cold milk."],
  ["Alpine Fruit, Nut & Seed Swiss Muesli", "Breakfast", "cereals_oats", 520, 750, "g", "Oatmeal", "No-added-sugar blend of rolled oats, toasted hazelnuts, flame raisins, dried apricots, and sunflower seeds."],
  ["Organic Steel-Cut Pinhead Irish Oats", "Breakfast", "cereals_oats", 410, 500, "g", "Oats", "Whole toasted oat groats chopped with steel blades for a nutty, chewy slow-simmered porridge."],
  ["Quick-Cook Creamy Porridge Oats", "Breakfast", "cereals_oats", 290, 500, "g", "Rolled Oats", "Finely rolled highland oats that cook into a velvety breakfast bowl in just 2 minutes."],
  ["Pure Fermented Wimbi (Finger Millet) Flour", "Breakfast", "cereals_oats", 210, 1, "kg", "Flour", "Stone-milled Kenyan red finger millet uji flour naturally rich in calcium, iron, and amino acids."],
  ["Nutrient-Rich Sorghum & Maize Uji Flour", "Breakfast", "cereals_oats", 195, 1, "kg", "Flour", "Traditional roasted sorghum and whole maize blend for smooth, energizing morning porridge."],
  ["Artisan Crusty Sourdough Country Loaf", "Breakfast", "bakery_bread", 280, 600, "g", "Crusty Bread", "36-hour naturally leavened wild-yeast sourdough bread with a blistered crust and open, chewy crumb."],
  ["100% Wholemeal Brown Sliced Bread", "Breakfast", "bakery_bread", 110, 400, "g", "Wholegrain Bread", "Soft, fiber-packed wholewheat sandwich loaf baked fresh every morning with zero bromate."],
  ["7-Seed & Multigrain Farmhouse Loaf", "Breakfast", "bakery_bread", 180, 500, "g", "Bread", "Hearty sliced loaf studded with flaxseeds, sesame, poppy, millet, and sunflower kernels."],
  ["Glazed Brioche Gourmet Burger Buns (6 Pack)", "Breakfast", "bakery_bread", 240, 360, "g", "Bread", "Pillow-soft butter and egg brioche buns perfect for breakfast egg sliders or weekend burgers."],
  ["All-Butter Flaky French Croissants (4 Pack)", "Breakfast", "bakery_bread", 380, 260, "g", "Bread", "Laminated golden pastries baked with pure cultured butter for 27 honeycomb layers."],
  ["Cinnamon & Sultana Raisin Toasting Bagels (4 Pack)", "Breakfast", "bakery_bread", 290, 340, "g", "Bread", "Kettle-boiled chewy New York-style bagels swirled with Ceylon cinnamon and plump sultanas."],
  ["Classic Semolina English Breakfast Muffins (4 Pack)", "Breakfast", "bakery_bread", 250, 260, "g", "Bread", "Griddle-baked English muffins with signature nooks and crannies that trap melted butter and poached eggs."],
  ["Soft Wholewheat Tortilla Breakfast Wraps (8 Pack)", "Breakfast", "bakery_bread", 260, 320, "g", "Flour Tortilla", "Flexible wholegrain flatbread wraps for scrambled egg burritos, quesadillas, and lunch rolls."],
  ["Extra-Crunchy Roasted Peanut Butter", "Breakfast", "spreads_nuts_seeds", 360, 400, "g", "Peanut Butter", "100% hi-oleic roasted peanuts stone-ground with crunchy peanut pieces and a pinch of sea salt."],
  ["100% Pure Smooth Roasted Almond Butter", "Breakfast", "spreads_nuts_seeds", 780, 300, "g", "Almonds", "Velvety single-ingredient butter crafted from lightly toasted sweet almonds—keto and vegan friendly."],
  ["Creamy Coastal Cashew Nut Butter", "Breakfast", "spreads_nuts_seeds", 720, 300, "g", "Cashew Nuts", "Naturally sweet, ultra-smooth butter blended from roasted Kilifi cashews with zero palm oil."],
  ["Rich Hazelnut & Cocoa Chocolate Spread", "Breakfast", "spreads_nuts_seeds", 540, 350, "g", "Milk Chocolate", "Decadent toasted hazelnut and East African cocoa spread for crepes, waffles, and warm toast."],
  ["Highland Whole-Fruit Strawberry Preserve", "Breakfast", "spreads_nuts_seeds", 340, 370, "g", "Strawberry Jam", "Small-batch copper-pan strawberry jam packed with 65% real highland fruit and citrus pectin."],
  ["Tangy Seville Orange Breakfast Marmalade", "Breakfast", "spreads_nuts_seeds", 330, 370, "g", "Apricot Jam", "Bright, zesty fine-cut orange peel marmalade with a bittersweet morning citrus kick."],
  ["Mixed Forest Berry & Chia Seed Jam", "Breakfast", "spreads_nuts_seeds", 380, 320, "g", "Raspberries", "Raspberries, blackberries, and blueberries thickened naturally with Omega-3 chia seeds and less sugar."],
  ["Raw Mau Forest Wildflower Honey", "Breakfast", "spreads_nuts_seeds", 620, 500, "g", "Clear Honey", "Unfiltered, cold-extracted multifloral forest honey bursting with natural pollen and enzymes."],
  ["Pure Acacia Honeycomb Jar", "Breakfast", "spreads_nuts_seeds", 750, 500, "g", "Honey", "Crystal-clear acacia liquid honey containing a generous cut of edible golden beeswax honeycomb."],
  ["100% Pure Canadian Grade-A Maple Syrup", "Breakfast", "spreads_nuts_seeds", 980, 250, "ml", "Maple Syrup", "Amber-rich tapped sugar maple syrup from Quebec—unbeatable over fluffy pancakes and bacon."],
  ["Organic Raw Blue Agave Nectar", "Breakfast", "spreads_nuts_seeds", 560, 350, "ml", "Honey", "Low-glycemic natural plant sweetener that dissolves instantly in cold brew coffee, tea, and oatmeal."],
  ["Fluffy Buttermilk Pancake & Waffle Mix", "Breakfast", "cereals_oats", 350, 500, "g", "Self-raising Flour", "Just add milk and an egg for diner-style tall, golden buttermilk pancakes and crispy waffles."],
  ["Organic Black Chia Seeds Superfood", "Breakfast", "spreads_nuts_seeds", 390, 250, "g", "Sesame Seed", "High-fiber, Omega-3 rich chia seeds for overnight chia puddings, smoothies, and yogurt bowls."],
  ["Golden Whole Flaxseeds (Linseeds)", "Breakfast", "spreads_nuts_seeds", 280, 300, "g", "Sesame Seed", "Nutty golden flaxseeds rich in lignans and plant Omega-3s—sprinkle over oats or blend into smoothies."],
  ["Shelled Hemp Hearts Superfood Seeds", "Breakfast", "spreads_nuts_seeds", 640, 200, "g", "Pine Nuts", "Soft, nutty hulled hemp seeds delivering all 9 essential amino acids and 10g protein per 3 tablespoons."],
  ["Raw Green Pumpkin Seeds (Pepitas)", "Breakfast", "spreads_nuts_seeds", 450, 250, "g", "Pumpkin", "Zinc- and magnesium-packed hulless green pumpkin seeds for toasting, granola, and baking."],
  ["Roasted & Lightly Salted Sunflower Kernels", "Breakfast", "spreads_nuts_seeds", 290, 250, "g", "Pine Nuts", "Crunchy Vitamin-E rich sunflower seed kernels ready to top breakfast bowls and salads."],
  ["California Walnut Halves & Pieces", "Breakfast", "spreads_nuts_seeds", 690, 250, "g", "Walnuts", "Brain-boosting raw walnut halves with a mild, buttery crunch for banana bread and oatmeal."],
  ["Raw Whole Nonpareil Almonds", "Breakfast", "spreads_nuts_seeds", 660, 250, "g", "Almonds", "Crisp, sweet raw whole almonds ideal for snacking, homemade almond milk, or slicing over porridge."],
  ["Kilifi Jumbo Roasted Cashew Nuts", "Breakfast", "spreads_nuts_seeds", 620, 250, "g", "Cashew Nuts", "Whole Grade-W240 Kenyan coastal cashews dry-roasted to a buttery golden crunch."],
  ["Juicy Pitted Medjool Dates Box", "Breakfast", "spreads_nuts_seeds", 580, 400, "g", "Raisins", "Caramel-like jumbo Medjool dates pitted for natural pre-workout energy, smoothies, and stuffing with almond butter."],
  ["Sun-Dried Golden Sultana Raisins", "Breakfast", "spreads_nuts_seeds", 290, 350, "g", "Sultanas", "Plump, seedless golden sultanas that add natural sweetness to muesli, scones, and cinnamon rolls."],
  ["Fine Unsweetened Desiccated Coconut", "Breakfast", "spreads_nuts_seeds", 240, 250, "g", "Desiccated Coconut", "Snow-white shredded coastal coconut dried without sulfites for mandazi, granola, and curries."],
  ["Bourbon Vanilla Extract & Baking Powder Kit", "Breakfast", "cereals_oats", 420, 200, "g", "Vanilla Extract", "Home breakfast baker's duo featuring real Madagascar vanilla extract and aluminum-free double-acting baking powder."],

  // ==================== 5. Beverages (40 items) ====================
  ["Mt. Kenya AA Single-Origin Ground Coffee", "Beverages", "coffee_tea", 680, 250, "g", "Water", "Specialty Grade-AA Arabica coffee grown on volcanic Nyeri slopes—notes of blackcurrant, citrus, and dark cocoa."],
  ["Whole Bean Medium-Dark Espresso Blend", "Beverages", "coffee_tea", 1190, 500, "g", "Water", "Freshly roasted 100% Kenyan Arabica whole beans with a velvety crema and caramel-chocolate finish."],
  ["Swiss-Water Decaf Highland Ground Coffee", "Beverages", "coffee_tea", 720, 250, "g", "Water", "99.9% caffeine-free chemical-free decaf Arabica that retains all the bright aroma of Mt. Kenya coffee."],
  ["Kericho Gold Pure Loose-Leaf Black Tea", "Beverages", "coffee_tea", 310, 500, "g", "Water", "Rich, brisk golden-liquoring Kenyan CTC black tea leaves picked from high-altitude Kericho estates."],
  ["Mt. Kenya Antioxidant Purple Tea Leaves", "Beverages", "coffee_tea", 490, 150, "g", "Water", "Rare Kenyan highland purple tea rich in anthocyanins with low caffeine and a smooth, delicate finish."],
  ["Ceremonial Grade Organic Matcha Green Tea", "Beverages", "coffee_tea", 890, 100, "g", "Water", "Stone-ground shade-grown green tea powder for vibrant hot matcha lattes and clean, focused energy."],
  ["Lemongrass & Fiery Ginger Herbal Tea (40 Bags)", "Beverages", "coffee_tea", 340, 100, "g", "Ginger", "Zesty caffeine-free infusion of crushed Kenyan lemongrass stalks and warming dried ginger root."],
  ["Pure Chamomile Whole Blossom Night Tea", "Beverages", "coffee_tea", 380, 80, "g", "Water", "Soothing whole golden chamomile flowers that brew a honey-scented bedtime infusion."],
  ["Authentic Kenyan Masala Chai Spiced Tea", "Beverages", "coffee_tea", 360, 250, "g", "Cinnamon", "Premium black tea blended with crushed green cardamom, cinnamon bark, cloves, ginger, and black pepper."],
  ["Cold-Pressed Mango & Passion Fruit Nectar", "Beverages", "juices_smoothies", 310, 1, "L", "Mango", "100% pure cold-pressed coastal mango and highland purple passion juice—never from concentrate."],
  ["100% Pure Thika Pineapple Juice", "Beverages", "juices_smoothies", 290, 1, "L", "Pineapple", "Naturally sweet pressed golden pineapple juice packed with Vitamin C and zero added sugar."],
  ["Cold-Pressed Apple, Beetroot & Ginger Juice", "Beverages", "juices_smoothies", 360, 750, "ml", "Beetroot", "Revitalizing raw cold-pressed root and orchard blend for natural stamina and circulation."],
  ["Ruby Red Pink Grapefruit Fresh Juice", "Beverages", "juices_smoothies", 320, 1, "L", "Orange", "Crisp, tangy-sweet ruby grapefruit juice pressed fresh and flash-chilled."],
  ["Antioxidant Pomegranate & Mixed Berry Juice", "Beverages", "juices_smoothies", 390, 1, "L", "Blueberries", "Deep crimson superfruit juice combining pressed pomegranate arils, raspberries, and blueberries."],
  ["Fresh Sugarcane, Lime & Ginger Cooler", "Beverages", "juices_smoothies", 250, 500, "ml", "Lime", "Cold-extracted raw Kenyan sugarcane juice balanced with a squeeze of coastal lime and fresh ginger."],
  ["100% Tender Young Coastal Coconut Water", "Beverages", "water_sodas_plantmilk", 240, 1, "L", "Coconut Milk", "Naturally isotonic madafu coconut water rich in potassium and electrolytes with zero fat."],
  ["Unsweetened Roasted Almond Barista Milk", "Beverages", "water_sodas_plantmilk", 390, 1, "L", "Almonds", "Creamy dairy-free almond milk formulated to steam and micro-foam smoothly for lattes and cappuccinos."],
  ["Creamy Barista Edition Wholegrain Oat Milk", "Beverages", "water_sodas_plantmilk", 410, 1, "L", "Oats", "Naturally sweet, velvety oat milk that pairs seamlessly with Kenyan espresso and morning cereal."],
  ["Calcium-Enriched Organic Soy Milk", "Beverages", "water_sodas_plantmilk", 350, 1, "L", "Soy Sauce", "Smooth non-GMO plant protein milk fortified with Calcium, Vitamin D2, and Vitamin B12."],
  ["Luxury Belgian Hot Drinking Chocolate Tin", "Beverages", "coffee_tea", 580, 400, "g", "Cocoa", "Velvety 40% cocoa drinking chocolate flakes that melt into steamed milk for café-style hot cocoa."],
  ["Sparkling Aberdare Highland Spring Water (1.5L)", "Beverages", "water_sodas_plantmilk", 140, 1500, "ml", "Water", "Crisp, naturally filtered volcanic spring water with fine effervescent bubbles."],
  ["Natural Still Highland Mineral Water (6 x 1.5L)", "Beverages", "water_sodas_plantmilk", 480, 9, "L", "Water", "Shrink-wrapped family pack of six 1.5-liter still mineral water bottles balanced at pH 7.4."],
  ["Fiery Craft Non-Alcoholic Ginger Beer (4 Pack)", "Beverages", "water_sodas_plantmilk", 490, 1320, "ml", "Ginger", "Brewed with real crushed ginger root and cane sugar for a bold, refreshing fiery kick."],
  ["Botanical Indian Tonic Water with Quinine (4 Pack)", "Beverages", "water_sodas_plantmilk", 460, 1320, "ml", "Lemon", "Crisp sparkling mixer crafted with natural cinchona bark quinine and African lemongrass."],
  ["Sparkling Italian Blood Orange Craft Soda", "Beverages", "juices_smoothies", 190, 330, "ml", "Orange", "Lightly carbonated refresher made with 18% real blood orange juice and zero artificial sweeteners."],
  ["Elderflower & Garden Mint Sparkling Pressé", "Beverages", "water_sodas_plantmilk", 290, 750, "ml", "Mint", "Elegant botanical sparkling drink infused with wild elderflower blossoms and crushed mint."],
  ["Live Probiotic Ginger & Lemon Kombucha", "Beverages", "water_sodas_plantmilk", 320, 400, "ml", "Lemon", "Small-batch raw fermented green tea kombucha teeming with live gut-friendly cultures and organic acids."],
  ["Hibiscus Roselle & Rosehip Iced Tea", "Beverages", "juices_smoothies", 220, 500, "ml", "Raspberries", "Ruby-red brewed hibiscus petals lightly sweetened with agave and infused with Vitamin-C rosehips."],
  ["Sun-Ripened Peach & White Tea Cold Brew", "Beverages", "juices_smoothies", 230, 500, "ml", "Peach", "Cold-steeped silver needle white tea blended with fragrant orchard peach nectar."],
  ["Chilled Vanilla Bean Arabica Iced Latte", "Beverages", "coffee_tea", 260, 330, "ml", "Milk", "Ready-to-drink cold-brewed Kenyan espresso shaken with fresh Naivasha milk and Madagascar vanilla."],
  ["Dark Chocolate Mocha Cold Brew Bottle", "Beverages", "coffee_tea", 280, 330, "ml", "Cocoa", "16-hour slow-steeped cold brew coffee blended with creamy milk and Dutch-process cocoa."],
  ["Turmeric, Ginger & Black Pepper Immunity Shot", "Beverages", "juices_smoothies", 180, 100, "ml", "Turmeric", "Concentrated cold-pressed wellness shot delivering 15g of raw turmeric and ginger root with piperine."],
  ["Refreshing Aloe Vera Pulp & Honey Drink", "Beverages", "water_sodas_plantmilk", 210, 500, "ml", "Water", "Hydrating beverage filled with real diced aloe vera leaf cubes and natural blossom honey."],
  ["Tart Ruby Cranberry Classic Fruit Drink", "Beverages", "juices_smoothies", 330, 1, "L", "Cranberries", "Crisp, cleansing cranberry fruit drink rich in proanthocyanidins—delicious chilled or in mocktails."],
  ["Tropical Pink Guava Fruit Nectar", "Beverages", "juices_smoothies", 295, 1, "L", "Peach", "Smooth, fragrant pink guava puree nectar bursting with more Vitamin C than oranges."],
  ["Swahili Coast Tamarind (Ukwaju) Cooler", "Beverages", "juices_smoothies", 220, 500, "ml", "Lime", "Traditional Mombasa-style tangy tamarind refreshment lightly spiced with cardamom and raw cane sugar."],
  ["Kilifi Baobab (Mbuyu) & Mango Super Smoothie", "Beverages", "juices_smoothies", 290, 500, "ml", "Mango", "Velvety superfruit smoothie blending wild-harvested baobab fruit powder with ripe coastal mangoes."],
  ["Citrus & Sea-Salt Isotonic Hydration Drink", "Beverages", "water_sodas_plantmilk", 190, 500, "ml", "Lemon", "Clean sports hydration formulated with real lemon juice, coconut water electrolytes, and pink salt."],
  ["Cooling Peppermint Leaf Herbal Tea (40 Bags)", "Beverages", "coffee_tea", 340, 80, "g", "Mint", "100% pure crushed peppermint leaves for an uplifting, digestive-soothing after-dinner cup."],
  ["Organic Cederberg Rooibos Red Bush Tea", "Beverages", "coffee_tea", 360, 100, "g", "Water", "Naturally caffeine-free South African red bush tea with a smooth, vanilla-honey character."],

  // ==================== 6. Chocolate and Candy (34 items) ====================
  ["85% Extra-Dark East African Single-Origin Bar", "Chocolate and Candy", "dark_milk_chocolate", 420, 100, "g", "Dark Chocolate", "Intense, low-sugar 85% dark chocolate crafted from single-estate Ugandan and Tanzanian cacao beans."],
  ["Sea-Salt & Liquid Caramel Dark Chocolate Bar", "Chocolate and Candy", "dark_milk_chocolate", 390, 100, "g", "Plain Chocolate", "60% dark chocolate squares filled with flowing golden salted caramel and Maldon sea salt."],
  ["Whole Roasted Hazelnut Milk Chocolate Bar", "Chocolate and Candy", "dark_milk_chocolate", 440, 120, "g", "Milk Chocolate", "Creamy alpine-style milk chocolate packed with whole crunchy Piedmont-style roasted hazelnuts."],
  ["Classic Fruit & Almond Milk Chocolate Block", "Chocolate and Candy", "dark_milk_chocolate", 410, 120, "g", "Milk Chocolate", "Velvety milk chocolate studded with California almonds and plump golden sultana raisins."],
  ["Madagascar Bourbon Vanilla White Chocolate", "Chocolate and Candy", "dark_milk_chocolate", 380, 100, "g", "White Chocolate", "Crafted with pure cocoa butter, whole milk powder, and real black vanilla bean seeds—zero vegetable fats."],
  ["Peppermint Crisp Dark Chocolate Bar", "Chocolate and Candy", "dark_milk_chocolate", 370, 100, "g", "Dark Chocolate", "Rich dark chocolate infused with pure peppermint oil and crunchy green honeycomb mint crystals."],
  ["Candied Orange Zest & Almond Dark Chocolate", "Chocolate and Candy", "dark_milk_chocolate", 395, 100, "g", "Dark Chocolate", "70% dark chocolate paired with aromatic Valencia orange peel and toasted almond slivers."],
  ["Belgian Hazelnut Gianduja Pralines Gift Box", "Chocolate and Candy", "candies_truffles", 950, 200, "g", "Milk Chocolate", "Sixteen sculpted Belgian chocolate shells filled with silky hazelnut gianduja praline paste."],
  ["Dusted Salted-Caramel Dark Cocoa Truffles", "Chocolate and Candy", "candies_truffles", 780, 180, "g", "Dark Chocolate Chips", "Melt-in-the-mouth chocolate ganache truffles rolled in bitter Dutch-process cocoa powder."],
  ["Dark Chocolate Coated Kenyan Espresso Beans", "Chocolate and Candy", "candies_truffles", 460, 150, "g", "Dark Chocolate", "Crunchy roasted Mt. Kenya AA coffee beans enrobed in glossy 70% dark chocolate."],
  ["Milk Chocolate Drenched Roasted Almonds", "Chocolate and Candy", "candies_truffles", 520, 180, "g", "Almonds", "Whole toasted almonds tumbled in thick layers of creamy milk chocolate."],
  ["Dark Chocolate Covered Juicy Sultana Raisins", "Chocolate and Candy", "candies_truffles", 430, 180, "g", "Raisins", "Sun-dried golden raisins coated in rich dark chocolate for movie nights and snacking."],
  ["Milk Chocolate Coated Kenyan Macadamia Nuts", "Chocolate and Candy", "candies_truffles", 590, 180, "g", "Macadamia", "Buttery roasted highland macadamias generously coated in smooth milk chocolate."],
  ["Artisan Sea-Salt Peanut Butter Cups (6 Pack)", "Chocolate and Candy", "dark_milk_chocolate", 490, 150, "g", "Peanut Butter", "Six gourmet dark chocolate cups filled with creamy stone-ground salted peanut butter."],
  ["Real Dairy Butter English Toffee Squares", "Chocolate and Candy", "candies_truffles", 360, 200, "g", "Butter", "Slow-cooked golden butter toffee individually wrapped for a rich, nostalgic caramel crunch."],
  ["Creamy Scottish-Style Vanilla Fudge Cubes", "Chocolate and Candy", "candies_truffles", 380, 200, "g", "Condensed Milk", " crumbly, melt-on-the-tongue handmade vanilla bean fudge crafted with fresh Naivasha cream."],
  ["Real-Fruit Juice Organic Gummy Bears", "Chocolate and Candy", "candies_truffles", 290, 175, "g", "Strawberries", "Chewy fruit gummies colored and flavored exclusively with organic berry, orange, and apple juices."],
  ["Tangy Sour Berry & Citrus Chew Candies", "Chocolate and Candy", "candies_truffles", 280, 175, "g", "Raspberries", "Fruit-packed soft chews dusted in a mouth-watering tangy citrus sugar crystal coating."],
  ["Sugar-Free Cool Peppermint Breath Mints Tin", "Chocolate and Candy", "candies_truffles", 220, 50, "g", "Mint", "Pocket metal tin of xylitol-sweetened peppermint pastilles for instant fresh breath."],
  ["Manuka & Acacia Honey Lemon Throat Drops", "Chocolate and Candy", "candies_truffles", 260, 120, "g", "Honey", "Soothing hard lozenges crafted with raw honey, lemon oil, and Vitamin C."],
  ["Strawberries & Cream Swirl Hard Candies", "Chocolate and Candy", "candies_truffles", 240, 150, "g", "Strawberries", "Marbled red-and-white hard candies blending ripe strawberry flavor with sweet dairy cream."],
  ["Rosewater & Pistachio Turkish Delight Box", "Chocolate and Candy", "candies_truffles", 540, 250, "g", "Sugar", "Authentic jewel-soft lokum cubes infused with Damask rosewater and studded with green pistachios."],
  ["Provençal Honey & Roasted Almond Nougat Bars", "Chocolate and Candy", "candies_truffles", 480, 150, "g", "Almonds", "Chewy white nougat whipped with egg whites, wildflower honey, and 35% toasted almonds."],
  ["Crispy Hazelnut Wafer Chocolate Fingers (8 Pack)", "Chocolate and Candy", "dark_milk_chocolate", 350, 160, "g", "Milk Chocolate", "Light, multi-layered crispy wafers filled with hazelnut cream and enrobed in milk chocolate."],
  ["Crunchy Honeycomb Malt Balls in Milk Chocolate", "Chocolate and Candy", "candies_truffles", 390, 175, "g", "Milk Chocolate", "Airy malted honeycomb centers coated in smooth, melt-in-your-mouth milk chocolate."],
  ["Crystallized Stem Ginger in Dark Chocolate", "Chocolate and Candy", "dark_milk_chocolate", 470, 150, "g", "Ginger", "Tender pieces of spicy candied ginger root dipped in 65% dark couverture chocolate."],
  ["Uji Matcha Green Tea & White Chocolate Bar", "Chocolate and Candy", "dark_milk_chocolate", 430, 100, "g", "White Chocolate", "Earthy Japanese ceremonial matcha blended into creamy white chocolate for an emerald bar."],
  ["Freeze-Dried Raspberry & Cocoa Nib Dark Bar", "Chocolate and Candy", "dark_milk_chocolate", 425, 100, "g", "Raspberries", "72% dark chocolate topped with tart crimson raspberry pieces and crunchy roasted cacao nibs."],
  ["Tropical Coconut Cream Filled Chocolate Bar", "Chocolate and Candy", "dark_milk_chocolate", 340, 110, "g", "Desiccated Coconut", "Moist coastal coconut center wrapped in a thick coat of milk chocolate."],
  ["Toasted White Sesame Crunch Milk Chocolate", "Chocolate and Candy", "dark_milk_chocolate", 385, 100, "g", "Sesame Seed", "Caramelized sesame brittle folded into 42% high-cocoa milk chocolate."],
  ["Roasted Pistachio & Green Cardamom Luxury Bar", "Chocolate and Candy", "dark_milk_chocolate", 490, 100, "g", "Dark Chocolate", "Aromatic Swahili-inspired dark chocolate bar studded with salted pistachios and fragrant cardamom."],
  ["Pink Ruby Chocolate & Berry Ganache Bar", "Chocolate and Candy", "dark_milk_chocolate", 530, 100, "g", "Strawberries", "Naturally pink fourth-type ruby cocoa chocolate with fruity berry notes and zero added colorants."],
  ["No-Added-Sugar Stevia 72% Dark Chocolate", "Chocolate and Candy", "dark_milk_chocolate", 450, 100, "g", "Dark Chocolate", "Diabetic- and keto-friendly rich dark chocolate sweetened naturally with plant-based stevia leaf."],
  ["Grand Connoisseur 24-Piece Assorted Chocolates", "Chocolate and Candy", "candies_truffles", 1350, 300, "g", "Dark Chocolate", "Ribbon-tied gift box of 24 handcrafted dark, milk, and white chocolate pralines, caramels, and truffles."],

  // ==================== 7. Chips and Crackers (34 items) ====================
  ["Mature Cheddar & Red Onion Kettle Chips", "Chips and Crackers", "chips_crisps", 220, 150, "g", "Cheddar Cheese", "Batch-cooked skin-on highland potato crisps seasoned with sharp cheddar cheese and sweet red onion."],
  ["Thai Sweet Chili & Sour Cream Potato Crisps", "Chips and Crackers", "chips_crisps", 220, 150, "g", "Red Chilli", "Crunchy golden potato chips balanced between warm sweet chili heat and cool sour cream."],
  ["Sea Salt & Cider Malt Vinegar Kettle Chips", "Chips and Crackers", "chips_crisps", 215, 150, "g", "Potatoes", "Bold, tangy malt vinegar and coastal sea salt on extra-crunchy kettle-cooked potato crisps."],
  ["Hickory Smoky BBQ Crinkle-Cut Potato Chips", "Chips and Crackers", "chips_crisps", 220, 150, "g", "Paprika", "Deep-ridged crinkle potato chips coated in smoky paprika, tomato, and brown sugar barbecue seasoning."],
  ["Roasted Jalapeño & Lime Tortilla Corn Chips", "Chips and Crackers", "chips_crisps", 250, 200, "g", "Lime", "Stone-ground white corn tortilla triangles dusted with zesty lime and smoky green jalapeño."],
  ["Organic Blue Corn Nacho Tortilla Chips", "Chips and Crackers", "chips_crisps", 290, 200, "g", "Sweetcorn", "Antioxidant-rich heirloom blue corn tortilla chips—sturdy enough for heavy guacamole and queso scooping."],
  ["Chili & Lime Crispy Cassava Chips (Mogo Crisps)", "Chips and Crackers", "chips_crisps", 180, 150, "g", "Lime", "Thinly shaved Kenyan coastal cassava crisps tossed in fiery chili powder and tangy lime."],
  ["Lightly Salted Sweet Ripe Plantain Crisps", "Chips and Crackers", "chips_crisps", 190, 150, "g", "Banana", "Caramelized ripe yellow plantain coins fried to a golden crunch and finished with sea salt."],
  ["Savory Green Banana & Garlic Kettle Crisps", "Chips and Crackers", "chips_crisps", 185, 150, "g", "Garlic", "Crunchy green matoke banana slices seasoned with roasted garlic and cracked black pepper."],
  ["Highland Sweet Potato & Rosemary Crisps", "Chips and Crackers", "chips_crisps", 230, 140, "g", "Sweet Potatoes", "Orange sweet potato kettle chips infused with fragrant crushed rosemary needles."],
  ["Root Vegetable Medley Crisps (Beet, Carrot & Parsnip)", "Chips and Crackers", "chips_crisps", 280, 140, "g", "Beetroot", "Jewel-toned artisan vegetable chips batch-cooked in high-oleic sunflower oil."],
  ["Rosemary & Extra-Virgin Olive Oil Water Crackers", "Chips and Crackers", "crackers_popcorn_nuts", 260, 180, "g", "Olive Oil", "Wafer-thin, blistered table crackers baked with olive oil and rosemary to pair with Brie and cheddar."],
  ["Scandinavian Wholegrain Rye Crispbread", "Chips and Crackers", "crackers_popcorn_nuts", 295, 250, "g", "Bread", "High-fiber 100% whole-rye flatbread crackers ideal for avocado toast, cream cheese, or smoked salmon."],
  ["Baked Real-Cheddar Cheese Snack Crackers", "Chips and Crackers", "crackers_popcorn_nuts", 240, 180, "g", "Cheddar Cheese", "Bite-sized square oven-baked crackers made with 100% real aged cheddar cheese in the dough."],
  ["Cracked Black Pepper & Sea Salt Rice Crackers", "Chips and Crackers", "crackers_popcorn_nuts", 235, 120, "g", "Rice", "Gluten-free oven-baked jasmine rice thins with a snappy crunch and peppery finish."],
  ["Organic Wholegrain Brown Rice Cakes (14 Cakes)", "Chips and Crackers", "crackers_popcorn_nuts", 250, 130, "g", "Rice", "Light, airy puffed brown rice cakes with only 35 calories per cake—top with peanut butter or banana."],
  ["Sweet & Salty Kettle-Popped Corn", "Chips and Crackers", "crackers_popcorn_nuts", 175, 100, "g", "Sweetcorn", "Butterfly wholegrain popcorn popped in small kettles with a thin cane-sugar and sea-salt glaze."],
  ["Aged White Cheddar Gourmet Popcorn", "Chips and Crackers", "crackers_popcorn_nuts", 195, 100, "g", "Cheese", "Fluffy air-popped popcorn tumbled in real savory white cheddar cheese powder."],
  ["Rich Butter Caramel Cinema Popcorn", "Chips and Crackers", "crackers_popcorn_nuts", 230, 140, "g", "Butter", "Mushroom-kernel popcorn coated in crunchy, golden real-butter toffee caramel."],
  ["Dry-Roasted & Salted Kenyan Macadamia Nuts", "Chips and Crackers", "crackers_popcorn_nuts", 490, 200, "g", "Macadamia", "Export-grade whole highland macadamia nuts slow-roasted and lightly dusted with fine sea salt."],
  ["Spicy Peri-Peri Roasted Coastal Cashews", "Chips and Crackers", "crackers_popcorn_nuts", 480, 200, "g", "Cashew Nuts", "Crunchy jumbo cashews tumbled in a zesty African bird's-eye chili and lemon peri-peri rub."],
  ["Honey-Toasted Crunchy Peanuts Tin", "Chips and Crackers", "crackers_popcorn_nuts", 260, 250, "g", "Peanuts", "Red-skin peanuts roasted in a sweet golden highland honey and sea-salt crust."],
  ["Nairobi Masala Chebyshev & Lentil Bombay Mix", "Chips and Crackers", "crackers_popcorn_nuts", 210, 250, "g", "Peanuts", "Classic Kenyan tea-time spicy mix of crispy chickpea noodles, fried lentils, peanuts, and curry leaves."],
  ["Crunchy Roasted Chickpea Protein Snacks", "Chips and Crackers", "crackers_popcorn_nuts", 240, 150, "g", "Chickpeas", "Oven-roasted garbanzo beans seasoned with cumin, smoked paprika, and garlic—high fiber and plant protein."],
  ["Roasted & Salted California Pistachios in Shell", "Chips and Crackers", "crackers_popcorn_nuts", 640, 200, "g", "Pine Nuts", "Naturally opened green pistachios roasted in their shells with a savory sea-salt crystal finish."],
  ["Smoked Spanish Paprika Roasted Almonds", "Chips and Crackers", "crackers_popcorn_nuts", 520, 200, "g", "Almonds", "Crunchy California almonds seasoned with smoky Pimentón de la Vera paprika."],
  ["Italian Sesame Seed Grissini Breadsticks", "Chips and Crackers", "crackers_popcorn_nuts", 270, 180, "g", "Sesame Seed", "Pencil-thin Torino-style hand-stretched breadsticks rolled in toasted sesame seeds."],
  ["Roasted Garlic & Herb Bruschetta Crostini", "Chips and Crackers", "crackers_popcorn_nuts", 265, 160, "g", "Bread", "Twice-baked baguette slices brushed with extra-virgin olive oil, garlic, and oregano."],
  ["Oven-Baked Pita Chips with Za'atar & Sea Salt", "Chips and Crackers", "crackers_popcorn_nuts", 255, 170, "g", "Bread", "Crunchy triangle pita chips seasoned with Middle Eastern thyme, sumac, and toasted sesame."],
  ["5-Seed Gluten-Free Artisan Crackers", "Chips and Crackers", "crackers_popcorn_nuts", 320, 150, "g", "Sesame Seed", "Crisp, nutty crackers baked entirely from flax, chia, pumpkin, sunflower, and sesame seeds."],
  ["Wasabi-Coated Crunchy Green Marrowfat Peas", "Chips and Crackers", "crackers_popcorn_nuts", 225, 140, "g", "Peas", "Whole roasted green peas in a crispy batter shell with a zesty, sinus-clearing Japanese wasabi kick."],
  ["Baked Aged-Cheese Corn Puff Snacks", "Chips and Crackers", "chips_crisps", 190, 120, "g", "Cheese", "Melt-in-your-mouth baked corn puffs coated in real cheddar cheese—never fried."],
  ["Crispy Pretzel Thins with Everything Bagel Seasoning", "Chips and Crackers", "crackers_popcorn_nuts", 275, 175, "g", "Sesame Seed", "Flat, dip-friendly pretzel crisps topped with poppy seeds, sesame, dried garlic, onion, and salt."],
  ["Hiker's Energy Trail Mix (Nuts, Seeds & Berries)", "Chips and Crackers", "crackers_popcorn_nuts", 490, 300, "g", "Almonds", "Balanced adventure mix of almonds, cashews, pumpkin seeds, dark chocolate drops, and dried cranberries."],

  // ==================== 8. Ice Cream (32 items) ====================
  ["Salted Caramel & Roasted Pecan Ice Cream", "Ice Cream", "gelato_ice_cream", 610, 500, "ml", "Pecan Nuts", "Rich caramel dairy ice cream ribboned with sea-salt caramel sauce and butter-roasted pecan halves."],
  ["Cookies & Cream Chocolate Wafer Crunch Tub", "Ice Cream", "gelato_ice_cream", 580, 500, "ml", "Milk", "Sweet cream vanilla ice cream loaded with crushed dark chocolate sandwich cookies."],
  ["Fresh Mint & Belgian Chocolate Chip Gelato", "Ice Cream", "gelato_ice_cream", 590, 500, "ml", "Mint", "Cool garden-mint infused gelato speckled with bittersweet dark Belgian chocolate flakes."],
  ["Piedmont Roasted Hazelnut Gianduja Gelato", "Ice Cream", "gelato_ice_cream", 640, 500, "ml", "Hazelnuts", "Velvety Italian gelato churned with slow-roasted hazelnut paste and chocolate-hazelnut ribbons."],
  ["Tiramisu Mascarpone & Espresso Gelato", "Ice Cream", "gelato_ice_cream", 630, 500, "ml", "Mascarpone", "Mascarpone cream gelato layered with Mt. Kenya espresso-soaked sponge pieces and dusting of cocoa."],
  ["Alphonso & Ngowe Mango Sorbet (Dairy-Free)", "Ice Cream", "sorbet_bars", 540, 500, "ml", "Mango", "100% plant-based fruit sorbet crafted with 60% ripe mango puree—fat-free and intensely tropical."],
  ["Highland Passion Fruit & Coastal Lime Sorbet", "Ice Cream", "sorbet_bars", 540, 500, "ml", "Passion Fruit", "Zesty, palate-cleansing sorbet bursting with real purple passion fruit juice and fresh lime zest."],
  ["Forest Raspberry & Hibiscus Sorbet", "Ice Cream", "sorbet_bars", 560, 500, "ml", "Raspberries", "Jewel-red seedless raspberry sorbet infused with aromatic hibiscus blossom extract."],
  ["Amalfi Lemon Zest & Limoncello-Style Sorbet", "Ice Cream", "sorbet_bars", 530, 500, "ml", "Lemon", "Bright, refreshing citrus sorbet churned from whole pressed lemons and aromatic yellow zest."],
  ["Double Dark Chocolate Fudge Brownie Tub", "Ice Cream", "gelato_ice_cream", 620, 500, "ml", "Dark Chocolate", "Dutch-cocoa ice cream packed with chewy baked fudge brownie chunks and dark chocolate swirl."],
  ["Vanilla Bean Chocolate-Chip Cookie Dough Tub", "Ice Cream", "gelato_ice_cream", 620, 500, "ml", "Chocolate Chips", "Madagascar vanilla ice cream loaded with gobs of safe-to-eat brown-sugar chocolate chip cookie dough."],
  ["Butterscotch & Toasted Almond Brittle Ice Cream", "Ice Cream", "gelato_ice_cream", 595, 500, "ml", "Almonds", "Brown-butter butterscotch ice cream studded with crunchy caramelized almond praline brittle."],
  ["Old-Fashioned Rum & Plump Raisin Ice Cream", "Ice Cream", "gelato_ice_cream", 610, 500, "ml", "Raisins", "Classic creamery ice cream folded with golden sultana raisins macerated in warm spiced cane rum flavor."],
  ["Coastal Coconut & Roasted Pineapple Gelato", "Ice Cream", "gelato_ice_cream", 590, 500, "ml", "Pineapple", "Creamy coconut milk and dairy gelato swirled with caramelized Thika pineapple chunks."],
  ["Mt. Kenya Arabica Coffee & Caramel Ripple Tub", "Ice Cream", "gelato_ice_cream", 600, 500, "ml", "Double Cream", "Bold espresso ice cream brewed from freshly ground Kenyan AA beans with a golden caramel ribbon."],
  ["Japanese Uji Matcha Green Tea Ice Cream", "Ice Cream", "gelato_ice_cream", 650, 500, "ml", "Milk", "Authentic ceremonial matcha green tea churned with sweet Naivasha cream for a balanced earthy-sweet scoop."],
  ["Wild Blueberry Cheesecake Swirl Gelato", "Ice Cream", "gelato_ice_cream", 630, 500, "ml", "Blueberries", "Mascarpone and cream cheese gelato marbled with wild blueberry compote and buttery biscuit crumbs."],
  ["Red Velvet Cake & Cream Cheese Frosting Tub", "Ice Cream", "gelato_ice_cream", 625, 500, "ml", "Cream Cheese", "Cocoa-kissed crimson ice cream with red velvet cake pieces and a tangy cream cheese frosting swirl."],
  ["Peanut Butter Cup & Dark Fudge Ripple Tub", "Ice Cream", "gelato_ice_cream", 635, 500, "ml", "Peanut Butter", "Creamy peanut butter ice cream loaded with mini chocolate peanut butter cups and thick fudge."],
  ["Argentine Dulce de Leche Milk Caramel Gelato", "Ice Cream", "gelato_ice_cream", 615, 500, "ml", "Condensed Milk", "Slow-caramelized milk gelato swirled with ribbons of authentic Latin American dulce de leche."],
  ["Black Forest Morello Cherry & Dark Choc Gelato", "Ice Cream", "gelato_ice_cream", 640, 500, "ml", "Cherries", "Rich chocolate and sweet cream gelato folded with whole dark cherries and shaved chocolate."],
  ["Golden Honeycomb Crunchie & Vanilla Pod Tub", "Ice Cream", "gelato_ice_cream", 590, 500, "ml", "Honey", "Real vanilla pod ice cream studded with chocolate-coated golden honeycomb toffee nuggets."],
  ["Probiotic Greek Frozen Yogurt & Mixed Berries", "Ice Cream", "gelato_ice_cream", 570, 500, "ml", "Greek Yogurt", "Lighter, tangy live-culture Greek frozen yogurt swirled with strawberry, raspberry, and blackberry puree."],
  ["Vegan Creamy Coconut Dark Chocolate Ice Cream", "Ice Cream", "sorbet_bars", 640, 500, "ml", "Coconut Milk", "100% dairy-free, ultra-rich chocolate ice cream churned from first-press organic coconut cream and 70% cocoa."],
  ["Vegan Oat-Milk Salted Caramel & Almond Brittle", "Ice Cream", "sorbet_bars", 640, 500, "ml", "Almonds", "Plant-based barista oat cream churned with sea-salt caramel and crunchy roasted almond pieces."],
  ["Belgian Milk Chocolate Almond Dip Bars (4 Pack)", "Ice Cream", "sorbet_bars", 680, 360, "ml", "Milk Chocolate", "Four vanilla bean ice cream bars dipped in thick cracking Belgian milk chocolate and toasted almonds."],
  ["Salted Caramel Double-Coat Ice Cream Bars (4 Pack)", "Ice Cream", "sorbet_bars", 690, 360, "ml", "Dark Chocolate", "Four caramel ice cream bars coated in gooey salted caramel sauce and a dark chocolate shell."],
  ["Classic Vanilla Wafer Ice Cream Sandwiches (6 Pack)", "Ice Cream", "sorbet_bars", 620, 480, "ml", "Milk", "Six nostalgic soft chocolate-wafer cookies sandwiching thick slabs of creamy vanilla ice cream."],
  ["Strawberry & White Choc Crispy Cones (4 Pack)", "Ice Cream", "sorbet_bars", 650, 440, "ml", "Strawberries", "Four chocolate-lined waffle cones filled with strawberry & cream ice cream and white chocolate curls."],
  ["Roasted Sicilian Pistachio & White Choc Tub", "Ice Cream", "gelato_ice_cream", 670, 500, "ml", "White Chocolate", "Emerald pistachio gelato marbled with velvety white chocolate ganache and crushed pistachio kernels."],
  ["Banoffee Ripe Banana & Toffee Biscuit Tub", "Ice Cream", "gelato_ice_cream", 585, 500, "ml", "Banana", "Fresh banana puree ice cream swirled with English toffee sauce and buttery digestive biscuit pieces."],
  ["Kenyan Spiced Masala Chai Latte Ice Cream", "Ice Cream", "gelato_ice_cream", 595, 500, "ml", "Cinnamon", "Slow-steeped Kericho black tea, cardamom, cinnamon, and ginger churned into rich highland cream."],
];

const REVIEWERS = [
  { name: "Wanjiku M.", area: "Kilimani, Nairobi" },
  { name: "Brian O.", area: "Westlands, Nairobi" },
  { name: "Amina H.", area: "Lavington, Nairobi" },
  { name: "Kevin K.", area: "Kileleshwa, Nairobi" },
  { name: "Grace N.", area: "Karen, Nairobi" },
  { name: "David M.", area: "South C, Nairobi" },
  { name: "Faith W.", area: "Runda, Nairobi" },
  { name: "Samuel T.", area: "Parklands, Nairobi" },
];

function buildGalleryImages(subtype, ingredient, idx) {
  const pool = SUBTYPE_GALLERIES[subtype] || SUBTYPE_GALLERIES.leafy_greens;
  const ingUrl = ingredient ? mealDbImg(ingredient) : null;
  const ingSmallUrl = ingredient
    ? `https://www.themealdb.com/images/ingredients/${encodeURIComponent(ingredient)}-Small.png`
    : null;

  // Rotate pool by idx so neighboring cards in the same aisle have distinct cover images
  const rotated = pool.map((_, i) => pool[(idx + i) % pool.length]);
  const combined = Array.from(
    new Set([...rotated.slice(0, 3), ingUrl, ingSmallUrl, ...rotated].filter(Boolean))
  );

  return combined.slice(0, 4);
}

async function seedMoreProducts() {
  try {
    const now = Date.now();
    const flashSaleEnd = new Date(now + 20 * 60 * 60 * 1000); // 20 hours from now

    console.log(`Preparing ${EXPANSION_CATALOG.length} expansion products with multi-image galleries...`);

    const preparedProducts = EXPANSION_CATALOG.map((row, idx) => {
      const [name, category, subtype, price, weight, measurement, ingredient, description] = row;
      const profile = categoryProfiles[category] || categoryProfiles["Fruits and Vegetables"];

      // Assign discounts to ~35% of products and flash sales to ~10%
      const isFlash = idx % 11 === 0;
      const discount = isFlash
        ? [15, 20, 25][idx % 3]
        : idx % 3 === 0
        ? [5, 10, 12, 15][idx % 4]
        : 0;
      const discountedPrice =
        discount > 0
          ? Number((price * (1 - discount / 100)).toFixed(2))
          : Number(price.toFixed(2));

      const galleryImages = buildGalleryImages(subtype, ingredient, idx);
      const primaryImage = galleryImages[0];

      const harvestDate = new Date(now - (idx % 4) * 18 * 60 * 60 * 1000);
      const expiryDays =
        category === "Fruits and Vegetables"
          ? 7
          : category === "Dairy and Eggs"
          ? 14
          : category === "Meat Poultry and Seafood"
          ? 5
          : 120;
      const expiryDate = new Date(now + expiryDays * 24 * 60 * 60 * 1000);

      const reviewerA = REVIEWERS[idx % REVIEWERS.length];
      const reviewerB = REVIEWERS[(idx + 3) % REVIEWERS.length];

      const sampleReviews = [
        {
          user_name: reviewerA.name,
          product_rating: 5,
          seller_rating: 5,
          comment: `Top-quality ${name} from ${profile.seller.name}! Arrived chilled and well-packed in 19 minutes to ${reviewerA.area}.`,
          verified_purchase: true,
          created_at: new Date(now - ((idx % 6) + 1) * 24 * 60 * 60 * 1000),
        },
        {
          user_name: reviewerB.name,
          product_rating: idx % 4 === 0 ? 4 : 5,
          seller_rating: 5,
          comment: `Freshness and portion size (${weight}${measurement}) are spot on. Already added ${name} to my regular weekly basket.`,
          verified_purchase: true,
          created_at: new Date(now - ((idx % 9) + 3) * 24 * 60 * 60 * 1000),
        },
      ];

      const sku = `FM-EXP-${category
        .replace(/[^A-Za-z]/g, "")
        .slice(0, 3)
        .toUpperCase()}-${String(idx + 1).padStart(3, "0")}`;

      return {
        product_id: uuidv4(),
        name,
        description,
        category,
        price,
        discount,
        discounted_price: discountedPrice,
        flash_sale: isFlash,
        flash_sale_ends_at: isFlash ? flashSaleEnd : null,
        weight,
        measurement,
        stock: 25 + ((idx * 13) % 95),
        image: primaryImage,
        images: galleryImages,
        brand: profile.brand,
        sku,
        origin: profile.origin,
        is_organic: profile.is_organic,
        rating: Number((4.7 + (idx % 4) * 0.1).toFixed(1)),
        reviews_count: sampleReviews.length,
        reviews: sampleReviews,
        seller: profile.seller,
        nutrition: profile.nutrition,
        storage_tips: profile.storage_tips,
        shelf_life: profile.shelf_life,
        tags: isFlash
          ? ["⚡ Flash Sale", ...profile.tags]
          : discount > 0
          ? [`-${discount}% Deal`, ...profile.tags]
          : profile.tags,
        harvest_date: harvestDate,
        expiry_date: expiryDate,
        created_at: harvestDate,
        approval_status: "APPROVED",
        is_deleted: false,
      };
    });

    console.log("Connecting to MongoDB...");
    mongoose.set("strictQuery", true);
    await mongoose.connect(process.env.CONNECTION_URL, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log("Connected to MongoDB.");

    const existingCountBefore = await Products.countDocuments({ is_deleted: { $ne: true } });
    console.log(`Existing active products before expansion seed: ${existingCountBefore}`);

    // Remove only previous expansion-seeded items (FM-EXP-*) or duplicate names so original 50+ products remain untouched
    const expansionNames = preparedProducts.map((p) => p.name);
    const removedPrev = await Products.deleteMany({
      $or: [{ sku: /^FM-EXP-/ }, { name: { $in: expansionNames } }],
    });
    if (removedPrev.deletedCount > 0) {
      console.log(`Replaced ${removedPrev.deletedCount} previous expansion records.`);
    }

    await Products.insertMany(preparedProducts);

    const totalAfter = await Products.countDocuments({ is_deleted: { $ne: true } });
    const categoryBreakdown = await Products.aggregate([
      { $match: { is_deleted: { $ne: true } } },
      {
        $project: {
          category: 1,
          imagesCount: { $size: { $ifNull: ["$images", []] } },
        },
      },
      {
        $group: {
          _id: "$category",
          count: { $sum: 1 },
          avgImagesPerProduct: { $avg: "$imagesCount" },
        },
      },
      { $sort: { count: -1 } },
    ]);

    console.log(`\n=============================================================`);
    console.log(`SUCCESS! Seeded ${preparedProducts.length} new multi-image products.`);
    console.log(`Total Active Products in MongoDB Database: ${totalAfter}`);
    console.log(`=============================================================`);
    console.table(
      categoryBreakdown.map((c) => ({
        Category: c._id,
        Products: c.count,
        "Avg Gallery Images": Number(c.avgImagesPerProduct || 0).toFixed(1),
      }))
    );

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error("Expansion seeding failed:", error);
    process.exit(1);
  }
}

seedMoreProducts();
