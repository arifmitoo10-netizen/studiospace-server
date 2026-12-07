import "dotenv/config";
import { getDb } from "./db.js";

const img = (id) => `https://images.unsplash.com/${id}?w=1200&q=80&auto=format&fit=crop`;

const base = (o) => ({
  ownerEmail: "host@studiospace.demo",
  ownerName: "Studio Demo Host",
  ownerPhoto: "https://i.ibb.co/4pDNDk1/avatar.png",
  gallery: [],
  reviews: [],
  rating: 0,
  reviewCount: 0,
  createdAt: new Date(),
  ...o,
});

const studios = [
  base({
    title: "Cyc Wall Daylight Loft", category: "Photo Studio", hourlyRate: 45, deposit: 100, capacity: 12,
    location: "Banani, Dhaka", image: img("photo-1516035069371-29a1b244cc32"), rating: 4.8, reviewCount: 24,
    amenities: ["Wi-Fi", "Natural Light", "Cyc Wall", "Backdrops", "Air Conditioning"],
    overview: "A bright 1,200 sq ft loft with a seamless white cyc wall, north-facing windows and a full set of paper backdrops. Perfect for fashion, product and portrait shoots.",
  }),
  base({
    title: "Aurora Cinema Sound Stage", category: "Film Stage", hourlyRate: 120, deposit: 300, capacity: 40,
    location: "Gulshan, Dhaka", image: img("photo-1492691527719-9d1e07e534b4"), rating: 4.9, reviewCount: 31,
    amenities: ["Green Screen", "Lighting Grid", "Power Backup", "Green Room", "Parking"],
    overview: "A fully soundproofed stage with a ceiling lighting grid, 3-phase power, green screen and a private green room for talent. Ideal for short films, ads and music videos.",
  }),
  base({
    title: "Velvet Mic Podcast Lounge", category: "Podcast Lounge", hourlyRate: 30, deposit: 50, capacity: 6,
    location: "Dhanmondi, Dhaka", image: img("photo-1478737270239-2f02b77fc618"), rating: 4.7, reviewCount: 18,
    amenities: ["4 Mics", "Acoustic Panels", "Wi-Fi", "Video Recording", "Coffee"],
    overview: "A cozy acoustically treated lounge with four broadcast microphones, camera angles for video podcasts and a comfortable sofa set-up for relaxed conversations.",
  }),
  base({
    title: "Echo Chamber Recording Suite", category: "Music Suite", hourlyRate: 60, deposit: 150, capacity: 8,
    location: "Uttara, Dhaka", image: img("photo-1598488035139-bdbb2231ce04"), rating: 4.6, reviewCount: 15,
    amenities: ["Vocal Booth", "Studio Monitors", "MIDI Keyboard", "Mixing Console", "Air Conditioning"],
    overview: "A professional recording suite with an isolated vocal booth, studio monitors and an analog-style mixing console. An in-house engineer is available on request.",
  }),
  base({
    title: "Clay & Canvas Art Workshop", category: "Workshop", hourlyRate: 25, deposit: 40, capacity: 20,
    location: "Mirpur, Dhaka", image: img("photo-1460661419201-fd4cecdf8a8b"), rating: 4.5, reviewCount: 12,
    amenities: ["Easels", "Pottery Wheel", "Sink", "Natural Light", "Storage"],
    overview: "A spacious workshop with easels, a pottery wheel and kiln access, great for painting classes, sculpture sessions and small creative meetups.",
  }),
  base({
    title: "Monochrome Portrait Room", category: "Photo Studio", hourlyRate: 35, deposit: 80, capacity: 6,
    location: "Chattogram City Centre", image: img("photo-1471341971476-ae15ff5dd4ea"), rating: 4.4, reviewCount: 9,
    amenities: ["Softboxes", "Backdrops", "Makeup Station", "Wi-Fi"],
    overview: "A compact portrait studio with softboxes, grey and black seamless backdrops and a makeup station. Quick to set up and great for headshots.",
  }),
  base({
    title: "Neon Beat Production Den", category: "Music Suite", hourlyRate: 40, deposit: 90, capacity: 5,
    location: "Sylhet Zindabazar", image: img("photo-1519892300165-cb5542fb47c7"), rating: 4.3, reviewCount: 7,
    amenities: ["Beat-making Gear", "Monitors", "Sofa Lounge", "Wi-Fi"],
    overview: "A small production den built for beat makers and songwriters, with monitor speakers, controllers and a relaxed lounge corner.",
  }),
  base({
    title: "Reel House Mini Stage", category: "Film Stage", hourlyRate: 75, deposit: 200, capacity: 25,
    location: "Khulna Sonadanga", image: img("photo-1485846234645-a62644f84728"), rating: 4.2, reviewCount: 6,
    amenities: ["Lighting Kit", "Green Screen", "Props Room", "Parking"],
    overview: "A mid-size stage with a ready lighting kit, green screen and a props room for indie productions and brand films.",
  }),
];

const db = await getDb();
await db.collection("studios").deleteMany({ ownerEmail: "host@studiospace.demo" });
const r = await db.collection("studios").insertMany(studios);
console.log(`Seeded ${r.insertedCount} demo studios`);
process.exit(0);
