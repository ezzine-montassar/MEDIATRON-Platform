export const site = {
  name: "MEDIATRON",
  fullName: "MEDIATRON Research Laboratory",
  affiliation: "SUP'COM — Higher School of Communication of Tunis",
  tagline: "Networks & Telecommunications",
  description:
    "MEDIATRON is a research laboratory focused on telecommunications, mobile networks, and the intelligence that connects them.",
  // Placeholder — the lab's network administrator sets the real inbox before publishing.
  contactEmail: "contact.mediatron@exemple",
  location: "Tunis, Tunisia",
  // SUP'COM's publicly listed campus address. Confirm against the lab's own
  // records before using it on a live deployment.
  address: {
    street: "Route de Raoued Km 3.5, El Ghazala",
    postalCode: "2083",
    city: "Ariana",
    country: "Tunisia",
  },
  // Approximate SUP'COM campus coordinates (Cité Technologique des
  // Communications, El Ghazala) — same "confirm before going live" caveat as
  // `address` above. Drives the Contact page map + "open in maps" links.
  campus: {
    label: "SUP'COM — Cité Technologique des Communications, El Ghazala",
    lat: 36.8962,
    lng: 10.1897,
    // OpenStreetMap embed (free, no API key, no trackers): bbox is
    // minlon,minlat,maxlon,maxlat; marker is lat,lng.
    osmEmbedUrl:
      "https://www.openstreetmap.org/export/embed.html?bbox=10.1837%2C36.8922%2C10.1957%2C36.9002&layer=mapnik&marker=36.8962%2C10.1897",
    osmLink: "https://www.openstreetmap.org/?mlat=36.8962&mlon=10.1897#map=16/36.8962/10.1897",
    googleMapsUrl: "https://www.google.com/maps/search/?api=1&query=36.8962%2C10.1897",
  },
};

export const labHistory = `The Mediatron laboratory was created in 2011, under the initiative of 9 faculty members. Previously, Mediatron represented the oldest research unit of SUP'COM, dating from 2001, and was initially called UTIC (ICT Research Unit).`;

export const aboutHero = {
  headline: "Scientific leadership, network innovation, and advanced research in telecommunications at SUP'COM",
  subhead:
    "Discover the origins of MEDIATRON, its research program, and the major scientific axes that structure the laboratory's work.",
};

export const labHistorySection = {
  eyebrow: "History of the Laboratory",
  headline: "From UTIC to MEDIATRON",
};

export const researchProgramHeadline =
  "Intelligent mobile networks, advanced radio systems, and next-generation service engineering";

// Demo data: the names below are synthetic placeholders, consistent with the
// synthetic roster seeded by apps/api/scripts/seed_members.py.
export const directorTimeline = [
  { name: "Prof. Lotfi Rekik", role: "Founding director, UTIC (2001)" },
  { name: "Oussama Khelifi", role: "Laboratory director" },
  { name: "Ghazi Haddad", role: "Laboratory director" },
  { name: "Dhia Mejri", role: "Laboratory director", since: "5 October 2020" },
  { name: "Nourhene Mabrouk", role: "Laboratory director", since: "2025" },
];

export const researchProgram = [
  "Radio-mobile networks continue to evolve and offer increasingly intelligent and resource-intensive applications. Indeed, 5G and B5G networks require new frequency bands with different radio properties and constraints. Other architectural techniques such as virtualization and Network Slicing have also been introduced in these networks to further reduce CAPEX and OPEX indicators.",
  "6th generation networks should include intelligent processes at the network edge (edge computing) to optimize transmission capabilities, offload transport channels, and improve QoS. Moreover, 5G/B5G/6G generations will see an increase in UAV or IoT applications applying increasingly advanced and intelligent algorithms requiring efficient data optimization and analysis.",
];

export const navLinks = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Research", href: "/research" },
  { label: "Members", href: "/members" },
  { label: "Projects", href: "/projects" },
  { label: "Publications", href: "/publications" },
  { label: "Events", href: "/events" },
  { label: "Opportunities", href: "/opportunities" },
  { label: "Contact", href: "/contact" },
];

export const footerLinks = {
  explore: [
    { label: "Research Axes", href: "/research" },
    { label: "Members", href: "/members" },
    { label: "Projects", href: "/projects" },
    { label: "Publications", href: "/publications" },
  ],
  lab: [
    { label: "About the laboratory", href: "/about" },
    { label: "Events", href: "/events" },
    { label: "Opportunities", href: "/opportunities" },
    { label: "Ask MEDIATRON", href: "#ask-mediatron" },
    { label: "Contact us", href: "/contact" },
  ],
};

export const keywordMarquee = [
  "5G",
  "6G",
  "B5G",
  "UAV Networks",
  "Edge Computing",
  "Network Slicing",
  "QoS Optimization",
  "IoT Systems",
  "Radio Planning",
  "Mobility Management",
];

/** Canned Q&A for the "Ask MEDIATRON" assistant fallbacks — sourced from real lab facts above. */
export const chatKnowledge: { question: string; answer: string }[] = [
  {
    question: "When was MEDIATRON founded?",
    answer:
      "MEDIATRON was created in 2011 under the initiative of 9 faculty members, though it descends from SUP'COM's oldest research unit, UTIC, founded in 2001.",
  },
  {
    question: "Who directs the laboratory today?",
    answer:
      "Nourhene Mabrouk has directed MEDIATRON since 2025, following Dhia Mejri (from October 2020), Ghazi Haddad, Oussama Khelifi, and founding director Lotfi Rekik.",
  },
  {
    question: "What are MEDIATRON's research axes?",
    answer:
      "Four axes: mobility and QoS management in networks, radio network planning and optimization, telecom services engineering, and radio interface optimization for mobile radio networks.",
  },
  {
    question: "How can I contact the lab?",
    answer: "Reach MEDIATRON at contact.mediatron@exemple, at SUP'COM in Tunis, Tunisia.",
  },
];
