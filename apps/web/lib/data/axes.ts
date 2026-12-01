import type { ResearchAxis } from "./types";

export const axes: ResearchAxis[] = [
  {
    id: "axis-mobility-qos",
    slug: "mobility-and-qos-management",
    title: "Mobility and QoS Management in Networks",
    shortTitle: "Mobility & QoS",
    description:
      "Designing mechanisms that preserve quality of service as users and devices move across heterogeneous mobile networks — switching between macro cells, small cells, and different radio access technologies without the connection ever feeling the seam. Work spans handover optimization, mobility-aware resource allocation, and prediction models that let the network prepare for where a user is headed next.",
    keywords: ["Handover", "QoS", "Heterogeneous Networks", "Mobility Prediction"],
    accent: "lime",
  },
  {
    id: "axis-radio-planning",
    slug: "radio-network-planning-and-optimization",
    title: "Radio Network Planning and Optimization",
    shortTitle: "Radio Planning",
    description:
      "Modeling and optimizing radio access network deployments so that coverage, capacity, and interference stay balanced as networks densify. This covers where to place base stations for reliable coverage, how to allocate spectrum and power to serve more users per cell, and how to coordinate neighboring cells so their signals reinforce rather than interfere — for today's networks and the denser architectures 6G will demand.",
    keywords: ["Coverage Planning", "Capacity Optimization", "Interference Management", "RAN"],
    accent: "cyan",
  },
  {
    id: "axis-telecom-services",
    slug: "telecom-services-engineering",
    title: "Telecom Services Engineering",
    shortTitle: "Services Engineering",
    description:
      "Engineering the software and orchestration layers that deliver telecom services reliably at scale. Research covers service composition, network functions virtualization — running what used to be dedicated hardware as software — and network slicing, which partitions one physical network into several virtual ones, each tuned to a specific service's latency, bandwidth, or reliability needs.",
    keywords: ["Network Slicing", "NFV", "Service Orchestration", "Virtualization"],
    accent: "lime",
  },
  {
    id: "axis-radio-interface",
    slug: "radio-interface-optimization",
    title: "Radio Interface Optimization for Mobile Radio Networks",
    shortTitle: "Radio Interface",
    description:
      "Improving the physical and MAC layer performance of mobile radio interfaces — the point where data actually crosses the airwaves. Work targets spectral efficiency, beamforming that focuses a signal precisely on its intended receiver, and waveform design for 5G, B5G, and 6G systems, aimed at cutting latency and improving robustness under real-world interference.",
    keywords: ["Spectral Efficiency", "MAC Layer", "5G/6G Waveforms", "Beamforming"],
    accent: "cyan",
  },
];

export function getAxisById(id: string | null | undefined) {
  if (!id) return undefined;
  return axes.find((axis) => axis.id === id);
}

export function getAxisBySlug(slug: string) {
  return axes.find((axis) => axis.slug === slug);
}
