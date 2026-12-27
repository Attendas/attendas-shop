window.PRODUCTS_FALLBACK = [
  {
    slug: "canvas-tote",
    code: "AT-01",
    name: "Canvas Tote",
    category: "Carry",
    price: 2450,
    compareAt: 2900,
    image: "assets/img/tote.svg",
    tile: "#58DCFF",
    tag: "Sale",
    isNew: false,
    blurb: "16oz cotton canvas, boxed base, two inside pockets.",
    description:
      "A bag that holds more than it should. Cut from 16oz cotton canvas with a boxed base, two inside pockets and handles long enough to sit on a shoulder.",
    details: ["16oz cotton canvas", "38 × 42 cm, 12 cm base", "Two inside pockets", "Machine wash cold, line dry"],
    care: "Wash cold with like colours and line dry. The canvas will soften with use — that is the point.",
    variants: { label: "Colour", options: ["Natural", "Ink"] }
  },
  {
    slug: "stoneware-mug",
    code: "AT-02",
    name: "Stoneware Mug",
    category: "Drink",
    price: 1900,
    compareAt: null,
    image: "assets/img/mug.svg",
    tile: "#FFF0EB",
    tag: "Bestseller",
    isNew: false,
    blurb: "350 ml of stoneware with a handle that fits a whole hand.",
    description:
      "Stoneware, thrown in small batches and finished in a matte glaze. The handle fits a whole hand, which sounds obvious until you try most mugs.",
    details: ["350 ml", "Stoneware, matte glaze", "Dishwasher and microwave safe", "Made in Lahore"],
    care: "Dishwasher safe. Avoid sudden temperature changes — let it cool before washing.",
    variants: { label: "Glaze", options: ["Sand", "Sky"] }
  },
  {
    slug: "amber-candle",
    code: "AT-03",
    name: "Amber Soy Candle",
    category: "Home",
    price: 3200,
    compareAt: null,
    image: "assets/img/candle.svg",
    tile: "#58DCFF",
    tag: null,
    isNew: false,
    blurb: "Cedar, orange peel and a little smoke. 40-hour burn.",
    description:
      "Soy wax in an amber glass jar. Cedar, orange peel and a little smoke — the smell of a room someone actually lives in.",
    details: ["40-hour burn", "Soy wax, cotton wick", "Cedar, orange peel, vetiver", "Reusable glass jar"],
    care: "Trim the wick to 5 mm before each burn and let the wax pool reach the edge. Never burn for more than four hours at a time.",
    variants: { label: "Scent", options: ["Cedar", "Fig"] }
  },
  {
    slug: "linen-notebook",
    code: "AT-04",
    name: "Linen Notebook",
    category: "Desk",
    price: 1450,
    compareAt: null,
    image: "assets/img/notebook.svg",
    tile: "#F64974",
    tag: null,
    isNew: false,
    blurb: "A5, 160 pages of 100gsm paper that takes ink without bleeding.",
    description:
      "Linen-bound with 160 pages of 100gsm paper that takes ink without bleeding through. Lies flat, opens easy, survives the bottom of a bag.",
    details: ["A5, 148 × 210 mm", "160 pages, 100gsm", "Ruled or plain", "Linen cover, lay-flat binding"],
    care: "Keep it dry. If it gets wet, dry it flat with the pages fanned open.",
    variants: { label: "Pages", options: ["Ruled", "Plain"] }
  },
  {
    slug: "five-panel-cap",
    code: "AT-05",
    name: "Five-Panel Cap",
    category: "Carry",
    price: 2750,
    compareAt: null,
    image: "assets/img/cap.svg",
    tile: "#58DCFF",
    tag: "New",
    isNew: true,
    blurb: "Cotton twill, low crown, pre-curved brim, brass adjuster.",
    description:
      "Six-panel cotton twill with a soft, pre-curved brim and a brass adjuster. Low crown, so it sits like a cap and not a helmet.",
    details: ["100% cotton twill", "Low crown, pre-curved brim", "Brass adjuster", "One size, 54–60 cm"],
    care: "Spot clean with cold water. Air dry away from direct heat.",
    variants: { label: "Colour", options: ["Sand", "Ink"] }
  },
  {
    slug: "insulated-bottle",
    code: "AT-06",
    name: "Insulated Bottle",
    category: "Drink",
    price: 3600,
    compareAt: 4200,
    image: "assets/img/bottle.svg",
    tile: "#FFF0EB",
    tag: "Sale",
    isNew: false,
    blurb: "750 ml, double-walled steel. Hot for 12 hours, cold for 24.",
    description:
      "Double-walled steel with a powder-coated finish. Tea stays hot through a workday; water stays cold through a walk.",
    details: ["750 ml", "18/8 stainless steel", "Hot 12 hours, cold 24", "Hand wash only"],
    care: "Hand wash with warm water. Do not put it in the dishwasher or microwave.",
    variants: { label: "Colour", options: ["Sky", "Bone"] }
  },
  {
    slug: "desk-tray",
    code: "AT-07",
    name: "Desk Tray",
    category: "Desk",
    price: 2200,
    compareAt: null,
    image: "assets/img/tray.svg",
    tile: "#58DCFF",
    tag: "New",
    isNew: true,
    blurb: "Powder-coated steel for keys, pens and everything that migrates.",
    description:
      "A powder-coated steel tray for keys, pens and everything that migrates across a desk. The lip is high enough to actually keep things in.",
    details: ["24 × 16 cm", "Powder-coated steel", "Felt base", "Wipe clean"],
    care: "Wipe with a damp cloth. Avoid abrasive cleaners.",
    variants: { label: "Colour", options: ["Pink", "Orange"] }
  },
  {
    slug: "tea-towel",
    code: "AT-08",
    name: "Cotton Tea Towel",
    category: "Home",
    price: 1250,
    compareAt: null,
    image: "assets/img/towel.svg",
    tile: "#FFF0EB",
    tag: null,
    isNew: false,
    blurb: "Woven cotton with a hanging loop. Softer with every wash.",
    description:
      "Woven cotton with a hanging loop and a stripe that hides the odd stain. Gets softer every wash.",
    details: ["50 × 70 cm", "100% cotton", "Hanging loop", "Machine wash 40°"],
    care: "Machine wash at 40° with similar colours. Tumble dry low or line dry.",
    variants: { label: "Colour", options: ["Stripe", "Plain"] }
  }
];

window.PRODUCTS = window.PRODUCTS_FALLBACK.slice();

window.STORE = {
  name: "Attendas",
  email: "hello@attendas.com",
  city: "Lahore, Pakistan",
  currency: "PKR",
  freeShippingAt: 6000,
  standardShipping: 350,
  expressShipping: 650
};