// ─── World Map Data — Equirectangular Projection ─────────────────────
// viewBox: 0 0 1000 500 maps to -180..180 lng, 90..-90 lat
// x = (lng + 180) / 360 * 1000
// y = (90 - lat) / 180 * 500

export function geoToSvg(lat, lng) {
  return { x: ((lng + 180) / 360) * 1000, y: ((90 - lat) / 180) * 500 };
}

// Faridabad, Haryana, India
export const FARIDABAD = { lat: 28.4089, lng: 77.3178 };
export const FARIDABAD_SVG = geoToSvg(FARIDABAD.lat, FARIDABAD.lng);

// ─── SEEDED PRNG (deterministic city lights) ─────────────────────────
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── CITY LIGHT CLUSTERS ─────────────────────────────────────────────
// Each cluster: { x, y, count, radius, brightness }
// Expand into individual dots with deterministic positions
const CITY_LIGHT_CLUSTERS = [
  // ── US East Coast ──
  { x: 294, y: 136, count: 14, radius: 8, brightness: 1.0 },   // NYC metro
  { x: 284, y: 144, count: 8, radius: 5, brightness: 0.9 },    // DC
  { x: 306, y: 130, count: 6, radius: 4, brightness: 0.8 },    // Boston
  { x: 278, y: 170, count: 6, radius: 5, brightness: 0.8 },    // Miami
  { x: 270, y: 155, count: 5, radius: 4, brightness: 0.7 },    // Atlanta
  { x: 260, y: 140, count: 5, radius: 4, brightness: 0.7 },    // Detroit
  { x: 272, y: 147, count: 4, radius: 3, brightness: 0.6 },    // Charlotte
  { x: 280, y: 158, count: 3, radius: 3, brightness: 0.5 },    // Jacksonville
  // ── US Central ──
  { x: 257, y: 131, count: 8, radius: 5, brightness: 0.9 },    // Chicago
  { x: 249, y: 153, count: 7, radius: 5, brightness: 0.8 },    // Dallas
  { x: 246, y: 162, count: 6, radius: 5, brightness: 0.7 },    // Houston
  { x: 243, y: 145, count: 4, radius: 3, brightness: 0.5 },    // St Louis
  { x: 237, y: 140, count: 3, radius: 3, brightness: 0.5 },    // Kansas City
  { x: 240, y: 137, count: 3, radius: 3, brightness: 0.4 },    // Minneapolis
  // ── US West Coast ──
  { x: 172, y: 156, count: 12, radius: 7, brightness: 1.0 },   // Los Angeles
  { x: 161, y: 144, count: 8, radius: 5, brightness: 0.9 },    // San Francisco
  { x: 160, y: 118, count: 5, radius: 4, brightness: 0.7 },    // Seattle
  { x: 163, y: 130, count: 3, radius: 3, brightness: 0.5 },    // Portland
  { x: 210, y: 139, count: 3, radius: 3, brightness: 0.4 },    // Denver
  { x: 203, y: 148, count: 3, radius: 3, brightness: 0.4 },    // Phoenix
  // ── Canada ──
  { x: 280, y: 118, count: 8, radius: 5, brightness: 0.8 },    // Toronto
  { x: 298, y: 115, count: 5, radius: 4, brightness: 0.7 },    // Montreal
  { x: 158, y: 110, count: 3, radius: 3, brightness: 0.6 },    // Vancouver
  { x: 235, y: 115, count: 2, radius: 2, brightness: 0.3 },    // Calgary
  // ── Mexico / Central America ──
  { x: 225, y: 197, count: 8, radius: 6, brightness: 0.8 },    // Mexico City
  { x: 213, y: 193, count: 3, radius: 3, brightness: 0.5 },    // Guadalajara
  { x: 235, y: 200, count: 3, radius: 3, brightness: 0.4 },    // Puebla
  { x: 253, y: 208, count: 3, radius: 3, brightness: 0.4 },    // Guatemala City

  // ── South America ──
  { x: 372, y: 317, count: 12, radius: 7, brightness: 1.0 },   // São Paulo
  { x: 381, y: 310, count: 8, radius: 5, brightness: 0.9 },    // Rio
  { x: 347, y: 347, count: 7, radius: 5, brightness: 0.8 },    // Buenos Aires
  { x: 374, y: 237, count: 5, radius: 4, brightness: 0.7 },    // Bogotá
  { x: 292, y: 283, count: 4, radius: 3, brightness: 0.6 },    // Lima
  { x: 305, y: 343, count: 4, radius: 3, brightness: 0.6 },    // Santiago
  { x: 390, y: 297, count: 3, radius: 3, brightness: 0.5 },    // Belo Horizonte
  { x: 365, y: 330, count: 3, radius: 3, brightness: 0.4 },    // Porto Alegre
  { x: 340, y: 358, count: 3, radius: 3, brightness: 0.3 },    // Montevideo
  { x: 310, y: 244, count: 3, radius: 3, brightness: 0.4 },    // Quito
  { x: 388, y: 252, count: 3, radius: 3, brightness: 0.3 },    // Fortaleza
  { x: 318, y: 225, count: 3, radius: 3, brightness: 0.4 },    // Caracas

  // ── Western Europe ──
  { x: 500, y: 107, count: 14, radius: 6, brightness: 1.0 },   // London
  { x: 506, y: 118, count: 12, radius: 6, brightness: 1.0 },   // Paris
  { x: 515, y: 108, count: 12, radius: 5, brightness: 0.95 },  // Benelux
  { x: 530, y: 112, count: 12, radius: 6, brightness: 0.95 },  // Germany (Ruhr)
  { x: 537, y: 115, count: 8, radius: 5, brightness: 0.85 },   // Berlin
  { x: 534, y: 130, count: 8, radius: 5, brightness: 0.85 },   // Italy (Milan/Rome)
  { x: 538, y: 140, count: 4, radius: 3, brightness: 0.65 },   // Naples
  { x: 495, y: 133, count: 7, radius: 5, brightness: 0.8 },    // Spain (Madrid)
  { x: 505, y: 138, count: 5, radius: 4, brightness: 0.7 },    // Barcelona
  { x: 480, y: 140, count: 3, radius: 3, brightness: 0.5 },    // Lisbon
  { x: 540, y: 107, count: 6, radius: 4, brightness: 0.7 },    // Poland
  { x: 527, y: 95, count: 4, radius: 4, brightness: 0.6 },     // Scandinavia (Stockholm)
  { x: 515, y: 92, count: 3, radius: 3, brightness: 0.5 },     // Oslo
  { x: 510, y: 100, count: 3, radius: 3, brightness: 0.5 },    // Denmark
  { x: 545, y: 120, count: 5, radius: 4, brightness: 0.6 },    // Czech/Austria
  { x: 522, y: 114, count: 4, radius: 3, brightness: 0.6 },    // Switzerland

  // ── Eastern Europe / Russia ──
  { x: 604, y: 93, count: 8, radius: 6, brightness: 0.8 },     // Moscow
  { x: 590, y: 84, count: 4, radius: 3, brightness: 0.6 },     // St Petersburg
  { x: 555, y: 108, count: 4, radius: 3, brightness: 0.6 },    // Warsaw
  { x: 575, y: 125, count: 4, radius: 3, brightness: 0.5 },    // Romania
  { x: 570, y: 113, count: 3, radius: 3, brightness: 0.5 },    // Ukraine (Kyiv)
  { x: 580, y: 133, count: 5, radius: 4, brightness: 0.7 },    // Turkey (Istanbul)
  { x: 598, y: 141, count: 3, radius: 3, brightness: 0.5 },    // Ankara

  // ── Middle East ──
  { x: 654, y: 179, count: 6, radius: 4, brightness: 0.8 },    // Dubai/Abu Dhabi
  { x: 629, y: 180, count: 4, radius: 3, brightness: 0.7 },    // Riyadh
  { x: 597, y: 162, count: 4, radius: 3, brightness: 0.7 },    // Tel Aviv
  { x: 602, y: 169, count: 3, radius: 3, brightness: 0.5 },    // Amman
  { x: 624, y: 158, count: 3, radius: 3, brightness: 0.5 },    // Baghdad
  { x: 645, y: 156, count: 3, radius: 3, brightness: 0.5 },    // Tehran
  { x: 636, y: 194, count: 3, radius: 3, brightness: 0.5 },    // Muscat
  { x: 614, y: 206, count: 3, radius: 3, brightness: 0.4 },    // Yemen (Sana'a)

  // ── Africa ──
  { x: 586, y: 167, count: 8, radius: 5, brightness: 0.8 },    // Cairo
  { x: 509, y: 236, count: 6, radius: 5, brightness: 0.7 },    // Lagos
  { x: 578, y: 324, count: 5, radius: 4, brightness: 0.7 },    // Johannesburg
  { x: 602, y: 254, count: 4, radius: 3, brightness: 0.6 },    // Nairobi
  { x: 551, y: 341, count: 3, radius: 3, brightness: 0.5 },    // Cape Town
  { x: 485, y: 167, count: 3, radius: 3, brightness: 0.5 },    // Casablanca
  { x: 509, y: 167, count: 3, radius: 3, brightness: 0.4 },    // Algiers
  { x: 505, y: 250, count: 3, radius: 3, brightness: 0.4 },    // Accra
  { x: 530, y: 265, count: 3, radius: 3, brightness: 0.3 },    // Kinshasa
  { x: 570, y: 290, count: 3, radius: 3, brightness: 0.3 },    // Dar es Salaam
  { x: 540, y: 240, count: 3, radius: 3, brightness: 0.3 },    // Douala
  { x: 589, y: 175, count: 4, radius: 3, brightness: 0.5 },    // Nile Valley

  // ── India / South Asia ──
  { x: 715, y: 170, count: 12, radius: 7, brightness: 1.0 },   // Delhi/NCR
  { x: 702, y: 197, count: 10, radius: 6, brightness: 0.9 },   // Mumbai
  { x: 710, y: 218, count: 7, radius: 5, brightness: 0.8 },    // Bangalore
  { x: 722, y: 215, count: 5, radius: 4, brightness: 0.7 },    // Chennai
  { x: 731, y: 183, count: 6, radius: 5, brightness: 0.7 },    // Kolkata
  { x: 712, y: 207, count: 5, radius: 4, brightness: 0.7 },    // Hyderabad
  { x: 706, y: 180, count: 4, radius: 3, brightness: 0.5 },    // Jaipur
  { x: 696, y: 190, count: 3, radius: 3, brightness: 0.5 },    // Ahmedabad
  { x: 718, y: 178, count: 4, radius: 3, brightness: 0.6 },    // Lucknow
  { x: 698, y: 168, count: 4, radius: 3, brightness: 0.5 },    // Lahore
  { x: 685, y: 163, count: 3, radius: 3, brightness: 0.5 },    // Islamabad
  { x: 750, y: 186, count: 5, radius: 4, brightness: 0.6 },    // Dhaka
  { x: 725, y: 178, count: 3, radius: 3, brightness: 0.4 },    // Patna
  { x: 692, y: 175, count: 3, radius: 3, brightness: 0.4 },    // Karachi

  // ── East Asia ──
  { x: 824, y: 145, count: 14, radius: 7, brightness: 1.0 },   // Beijing
  { x: 838, y: 163, count: 12, radius: 6, brightness: 1.0 },   // Shanghai
  { x: 888, y: 151, count: 14, radius: 6, brightness: 1.0 },   // Tokyo
  { x: 851, y: 147, count: 8, radius: 5, brightness: 0.9 },    // Seoul
  { x: 834, y: 181, count: 7, radius: 4, brightness: 0.8 },    // Hong Kong/Shenzhen
  { x: 818, y: 170, count: 5, radius: 4, brightness: 0.7 },    // Chengdu
  { x: 800, y: 160, count: 4, radius: 3, brightness: 0.6 },    // Xi'an
  { x: 846, y: 172, count: 5, radius: 4, brightness: 0.6 },    // Taipei
  { x: 808, y: 150, count: 5, radius: 4, brightness: 0.5 },    // Wuhan
  { x: 830, y: 155, count: 4, radius: 3, brightness: 0.5 },    // Nanjing
  { x: 820, y: 158, count: 4, radius: 3, brightness: 0.5 },    // Chongqing
  { x: 884, y: 160, count: 4, radius: 3, brightness: 0.6 },    // Osaka
  { x: 840, y: 189, count: 3, radius: 3, brightness: 0.4 },    // Guangzhou coast
  { x: 680, y: 93, count: 4, radius: 4, brightness: 0.3 },     // Novosibirsk
  { x: 740, y: 95, count: 3, radius: 3, brightness: 0.2 },     // Russian Siberia
  { x: 870, y: 138, count: 3, radius: 3, brightness: 0.4 },    // Sapporo

  // ── Southeast Asia ──
  { x: 778, y: 210, count: 7, radius: 5, brightness: 0.8 },    // Bangkok
  { x: 789, y: 246, count: 6, radius: 4, brightness: 0.8 },    // Singapore
  { x: 796, y: 252, count: 6, radius: 5, brightness: 0.7 },    // Jakarta
  { x: 838, y: 210, count: 5, radius: 4, brightness: 0.6 },    // Manila
  { x: 796, y: 219, count: 4, radius: 3, brightness: 0.6 },    // Ho Chi Minh
  { x: 795, y: 195, count: 4, radius: 3, brightness: 0.6 },    // Hanoi
  { x: 784, y: 237, count: 3, radius: 3, brightness: 0.5 },    // Kuala Lumpur
  { x: 770, y: 216, count: 3, radius: 3, brightness: 0.4 },    // Yangon
  { x: 810, y: 252, count: 3, radius: 3, brightness: 0.3 },    // Bali/Surabaya

  // ── Australia / NZ ──
  { x: 920, y: 344, count: 8, radius: 5, brightness: 0.8 },    // Sydney
  { x: 908, y: 352, count: 6, radius: 4, brightness: 0.7 },    // Melbourne
  { x: 926, y: 327, count: 3, radius: 3, brightness: 0.5 },    // Brisbane
  { x: 866, y: 339, count: 3, radius: 3, brightness: 0.4 },    // Perth
  { x: 895, y: 345, count: 2, radius: 2, brightness: 0.3 },    // Adelaide
  { x: 978, y: 358, count: 3, radius: 3, brightness: 0.4 },    // Auckland NZ
];

// Generate deterministic dots from clusters
let _cityLightsCache = null;
export function getCityLights() {
  if (_cityLightsCache) return _cityLightsCache;
  const rng = mulberry32(42);
  const dots = [];
  CITY_LIGHT_CLUSTERS.forEach(({ x, y, count, radius, brightness }) => {
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2;
      const r = Math.sqrt(rng()) * radius;
      dots.push({
        x: x + Math.cos(angle) * r,
        y: y + Math.sin(angle) * r,
        brightness: (brightness || 0.5) * (0.4 + rng() * 0.6),
        size: 0.3 + rng() * 0.8,
      });
    }
  });
  _cityLightsCache = dots;
  return dots;
}

// ─── MAJOR CITIES (for connection arcs) ──────────────────────────────
export const WORLD_CITIES = [
  { name: 'New York', lat: 40.71, lng: -74.01 },
  { name: 'London', lat: 51.51, lng: -0.13 },
  { name: 'Tokyo', lat: 35.68, lng: 139.65 },
  { name: 'Sydney', lat: -33.87, lng: 151.21 },
  { name: 'São Paulo', lat: -23.55, lng: -46.63 },
  { name: 'Dubai', lat: 25.20, lng: 55.27 },
  { name: 'Singapore', lat: 1.35, lng: 103.82 },
  { name: 'Paris', lat: 48.86, lng: 2.35 },
  { name: 'Cape Town', lat: -33.92, lng: 18.42 },
  { name: 'Moscow', lat: 55.76, lng: 37.62 },
  { name: 'Beijing', lat: 39.90, lng: 116.41 },
  { name: 'Los Angeles', lat: 34.05, lng: -118.24 },
  { name: 'Mexico City', lat: 19.43, lng: -99.13 },
  { name: 'Cairo', lat: 30.04, lng: 31.24 },
  { name: 'Mumbai', lat: 19.08, lng: 72.88 },
  { name: 'Berlin', lat: 52.52, lng: 13.41 },
  { name: 'Seoul', lat: 37.57, lng: 126.98 },
  { name: 'Buenos Aires', lat: -34.60, lng: -58.38 },
  { name: 'Lagos', lat: 6.52, lng: 3.38 },
  { name: 'Istanbul', lat: 41.01, lng: 28.98 },
  { name: 'Toronto', lat: 43.65, lng: -79.38 },
  { name: 'Bangkok', lat: 13.76, lng: 100.50 },
  { name: 'Nairobi', lat: -1.29, lng: 36.82 },
  { name: 'Lima', lat: -12.05, lng: -77.04 },
  { name: 'Jakarta', lat: -6.21, lng: 106.85 },
  { name: 'Delhi', lat: 28.61, lng: 77.21 },
  { name: 'Shanghai', lat: 31.23, lng: 121.47 },
  { name: 'Chicago', lat: 41.88, lng: -87.63 },
  { name: 'Hong Kong', lat: 22.32, lng: 114.17 },
  { name: 'Johannesburg', lat: -26.20, lng: 28.05 },
].map(c => ({ ...c, svg: geoToSvg(c.lat, c.lng) }));

// ─── CONTINENT SVG PATHS (equirectangular, proper coordinates) ───────
export const CONTINENT_PATHS = [
  // North America
  `M 39 67 L 55 60 L 69 61 L 82 68 L 75 82 L 88 92 L 105 100
   L 125 105 L 145 112 L 158 118 L 161 130 L 163 142 L 172 156
   L 183 170 L 194 186 L 208 197 L 222 203 L 238 208 L 253 210
   L 268 220 L 275 225 L 270 215 L 258 205 L 255 196 L 250 190
   L 240 182 L 238 175 L 245 170 L 255 168 L 268 172 L 275 180
   L 278 172 L 282 160 L 288 148 L 294 136 L 300 130 L 311 125
   L 325 124 L 340 108 L 335 92 L 318 80 L 300 68 L 278 60
   L 255 55 L 222 56 L 190 58 L 155 60 L 120 62 L 90 63
   L 65 60 L 45 62 Z`,

  // South America
  `M 286 237 L 300 218 L 313 222 L 331 226 L 350 228 L 370 240
   L 390 248 L 403 264 L 397 280 L 388 300 L 375 315 L 362 332
   L 347 347 L 339 360 L 325 375 L 310 388 L 300 394 L 298 380
   L 298 360 L 297 342 L 293 320 L 291 300 L 286 280 L 280 262
   L 278 250 Z`,

  // Europe
  `M 475 142 L 483 150 L 490 147 L 502 137 L 514 132 L 525 128
   L 535 138 L 540 147 L 550 142 L 560 141 L 567 147 L 575 140
   L 585 135 L 600 130 L 612 120 L 610 108 L 600 100 L 590 92
   L 578 82 L 568 72 L 556 60 L 545 68 L 535 76 L 525 82
   L 519 90 L 514 97 L 510 104 L 515 110 L 520 112 L 510 116
   L 505 120 L 498 122 L 492 120 L 484 130 L 478 138 Z`,

  // Africa
  `M 478 160 L 486 153 L 505 153 L 528 150 L 550 158 L 570 163
   L 589 164 L 591 175 L 595 188 L 605 200 L 619 216 L 630 237
   L 625 244 L 615 258 L 610 275 L 605 295 L 598 315 L 585 335
   L 567 344 L 556 344 L 548 340 L 540 325 L 535 308 L 530 290
   L 525 270 L 519 252 L 512 240 L 505 236 L 495 232 L 485 228
   L 472 222 L 462 218 L 455 210 L 453 198 L 458 180 L 468 168 Z`,

  // Asia (main landmass — Russia + Central/East Asia)
  `M 616 85 L 630 78 L 650 72 L 670 65 L 694 55 L 720 50
   L 750 48 L 780 47 L 810 48 L 840 50 L 870 52 L 900 60
   L 930 75 L 944 94 L 925 100 L 905 108 L 889 115 L 875 128
   L 860 140 L 856 148 L 845 155 L 838 163 L 830 172 L 824 180
   L 815 185 L 808 190 L 800 195 L 795 205 L 785 212 L 775 215
   L 765 210 L 755 200 L 747 192 L 740 188 L 730 186 L 720 180
   L 715 175 L 710 168 L 700 162 L 690 160 L 682 165 L 672 170
   L 660 172 L 650 170 L 640 168 L 632 175 L 628 180 L 620 185
   L 614 195 L 610 205 L 600 192 L 592 175 L 590 165 L 595 155
   L 600 145 L 608 136 L 615 125 L 618 115 L 615 100 L 616 90 Z`,

  // India (detailed for zoom)
  `M 688 163 L 695 158 L 705 160 L 715 165 L 720 168 L 728 172
   L 735 178 L 740 185 L 745 190 L 748 195 L 740 198 L 735 205
   L 730 210 L 725 218 L 720 224 L 717 228 L 714 225 L 710 220
   L 706 215 L 702 210 L 698 205 L 695 198 L 692 192 L 690 185
   L 688 178 L 686 170 Z`,

  // Arabian Peninsula
  `M 592 175 L 600 172 L 610 170 L 620 172 L 628 175 L 636 180
   L 645 178 L 654 180 L 660 183 L 655 190 L 648 198 L 638 205
   L 628 210 L 618 212 L 610 208 L 605 200 L 600 192 L 595 185 Z`,

  // Japan
  `M 875 130 L 882 125 L 888 128 L 892 135 L 895 145 L 892 155
   L 888 160 L 882 158 L 878 150 L 876 142 Z`,

  // Australia
  `M 870 305 L 885 298 L 905 300 L 920 305 L 935 312 L 942 322
   L 940 335 L 935 345 L 925 355 L 912 360 L 900 358 L 890 355
   L 880 350 L 875 342 L 872 330 L 870 318 Z`,

  // UK / Ireland
  `M 490 98 L 496 94 L 502 96 L 505 102 L 502 108 L 498 112
   L 493 110 L 489 106 Z`,

  // Indonesia / Malaysia
  `M 755 243 L 770 240 L 785 242 L 800 246 L 812 250 L 820 255
   L 815 260 L 805 258 L 790 255 L 775 253 L 762 250 L 755 248 Z`,

  // New Zealand
  `M 970 350 L 978 345 L 982 352 L 980 362 L 975 368 L 970 365 Z`,

  // Greenland
  `M 310 30 L 325 25 L 340 28 L 350 38 L 348 50 L 340 58
   L 330 62 L 318 58 L 308 50 L 305 40 Z`,

  // Sri Lanka
  `M 722 230 L 726 228 L 728 232 L 726 237 L 723 236 Z`,

  // Madagascar
  `M 622 310 L 628 305 L 632 312 L 630 325 L 626 330 L 622 325
   L 620 315 Z`,
];

// ─── INDIA DETAILED PATH (for zoom stage) ────────────────────────────
export const INDIA_DETAIL_PATH = `
  M 685 155 L 690 152 L 698 150 L 706 153 L 715 158 L 722 162
  L 728 168 L 732 173 L 738 178 L 742 185 L 745 192 L 748 198
  L 746 203 L 742 208 L 738 213 L 734 218 L 730 222 L 726 226
  L 722 230 L 718 233 L 715 230 L 712 226 L 710 222 L 708 218
  L 705 214 L 702 210 L 700 205 L 697 200 L 694 195 L 692 190
  L 690 185 L 688 180 L 686 174 L 684 168 L 683 162 L 685 157 Z`;

// ─── GRID / MAP METADATA ─────────────────────────────────────────────
export const GRID_LINES_H = [50, 100, 150, 200, 250, 300, 350, 400, 450];
export const GRID_LINES_V = [100, 200, 300, 400, 500, 600, 700, 800, 900];
export const MAP_VIEWBOX = '0 0 1000 500';

// Holographic globe curved meridian lines for futuristic projection
export const GLOBE_CURVES = [
  'M 500 30 C 280 30 280 470 500 470',
  'M 500 30 C 720 30 720 470 500 470',
  'M 500 30 C 140 30 140 470 500 470',
  'M 500 30 C 860 30 860 470 500 470',
];

