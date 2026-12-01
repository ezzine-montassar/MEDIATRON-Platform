import type { Publication } from "./types";

export const publications: Publication[] = [
  {
    id: "pub-1",
    slug: "ai-driven-resource-allocation-6g-ran",
    title: "AI-Driven Resource Allocation for 6G Radio Access Networks",
    authors: ["N. Mabrouk", "M. Ben Salem", "K. Trabelsi"],
    venue: "IEEE Access",
    year: 2026,
    type: "journal",
    abstract:
      "We propose a reinforcement-learning-based resource allocation scheme for 6G radio access networks, jointly optimizing spectral efficiency and latency under dynamic user mobility.",
    keywords: ["6G", "Resource Allocation", "Reinforcement Learning"],
    axisId: "axis-radio-planning",
    featured: true,
  },
  {
    id: "pub-2",
    slug: "joint-sensing-communication-mobile-networks",
    title: "Joint Sensing and Communication for Future Mobile Networks",
    authors: ["Y. Mhamdi", "A. Jlassi"],
    venue: "IEEE ICC",
    year: 2026,
    type: "conference",
    abstract:
      "This paper explores waveform designs that unify radar-like sensing and data communication within a single 6G air interface, evaluating tradeoffs in range resolution and throughput.",
    keywords: ["Integrated Sensing", "6G", "Waveform Design"],
    axisId: "axis-radio-interface",
    featured: true,
  },
  {
    id: "pub-3",
    slug: "energy-aware-network-slicing-b5g",
    title: "Energy-Aware Network Slicing in B5G Architectures",
    authors: ["S. Kammoun", "A. Guezguez"],
    venue: "Computer Networks",
    year: 2025,
    type: "journal",
    abstract:
      "An energy-aware slice orchestration framework that reduces operational energy consumption in B5G networks while meeting per-slice SLA guarantees.",
    keywords: ["Network Slicing", "B5G", "Energy Efficiency"],
    axisId: "axis-telecom-services",
    featured: true,
  },
  {
    id: "pub-4",
    slug: "federated-learning-uav-edge-computing",
    title: "Federated Learning for UAV-Assisted Edge Computing",
    authors: ["R. Cherif", "H. Chaabane"],
    venue: "Ad Hoc Networks",
    year: 2025,
    type: "journal",
    abstract:
      "A federated learning architecture for UAV swarms performing collaborative edge inference, minimizing communication overhead while preserving data locality.",
    keywords: ["Federated Learning", "UAV", "Edge Computing"],
    axisId: "axis-mobility-qos",
  },
  {
    id: "pub-5",
    slug: "reconfigurable-intelligent-surfaces-indoor-coverage",
    title: "Reconfigurable Intelligent Surfaces for Indoor Coverage",
    authors: ["A. Gharbi", "O. Khelifi"],
    venue: "IEEE WCNC",
    year: 2025,
    type: "conference",
    abstract:
      "We evaluate reconfigurable intelligent surface placement strategies for improving indoor radio coverage in dense enterprise deployments.",
    keywords: ["RIS", "Indoor Coverage", "Radio Planning"],
    axisId: "axis-radio-planning",
  },
  {
    id: "pub-6",
    slug: "qos-optimization-dense-iot-deployments",
    title: "QoS Optimization in Dense IoT Deployments",
    authors: ["H. Gassara", "N. Chouchane"],
    venue: "Sensors",
    year: 2025,
    type: "journal",
    abstract:
      "A scheduling framework for maintaining quality of service guarantees across densely deployed IoT sensor networks under constrained spectrum.",
    keywords: ["QoS", "IoT", "Scheduling"],
    axisId: "axis-mobility-qos",
  },
  {
    id: "pub-7",
    slug: "digital-twins-radio-network-planning",
    title: "Digital Twins for Radio Network Planning",
    authors: ["Y. Abid", "N. Mabrouk"],
    venue: "ICT Express",
    year: 2024,
    type: "journal",
    abstract:
      "This work introduces a digital twin methodology for simulating and validating radio network planning decisions before field deployment.",
    keywords: ["Digital Twin", "Radio Planning", "Simulation"],
    axisId: "axis-radio-planning",
  },
  {
    id: "pub-8",
    slug: "mobility-prediction-5g-hetnets-deep-learning",
    title: "Mobility Prediction in 5G HetNets Using Deep Learning",
    authors: ["N. Chouchane", "D. Mejri"],
    venue: "IEEE VTC",
    year: 2024,
    type: "conference",
    abstract:
      "A deep learning approach to predicting user mobility patterns in heterogeneous 5G networks, improving proactive handover decisions.",
    keywords: ["Mobility Prediction", "5G", "Deep Learning"],
    axisId: "axis-mobility-qos",
  },
  {
    id: "pub-9",
    slug: "secure-service-orchestration-network-edge",
    title: "Secure Service Orchestration at the Network Edge",
    authors: ["I. Najar", "O. Zayani"],
    venue: "Future Generation Computer Systems",
    year: 2024,
    type: "journal",
    abstract:
      "We propose a security-hardened orchestration layer for telecom services deployed at the network edge, resistant to tenant-isolation attacks.",
    keywords: ["Edge Security", "Service Orchestration"],
    axisId: "axis-telecom-services",
  },
  {
    id: "pub-10",
    slug: "adaptive-beam-management-mmwave-systems",
    title: "Adaptive Beam Management for mmWave Systems",
    authors: ["K. Trabelsi", "G. Haddad"],
    venue: "Wireless Networks",
    year: 2024,
    type: "journal",
    abstract:
      "An adaptive beam tracking algorithm that reduces beam realignment overhead in mmWave systems under high user mobility.",
    keywords: ["mmWave", "Beam Management", "5G"],
    axisId: "axis-radio-interface",
  },
];

export function getPublicationBySlug(slug: string) {
  return publications.find((pub) => pub.slug === slug);
}

export function getFeaturedPublications() {
  return publications.filter((pub) => pub.featured);
}

export function getPublicationsByAxis(axisId: string) {
  return publications.filter((pub) => pub.axisId === axisId);
}
