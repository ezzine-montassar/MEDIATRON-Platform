/** Plain-language definitions for the technical shorthand used across the research pages. */
export const glossary: Record<string, string> = {
  "5G": "The fifth generation of mobile network technology, delivering higher speeds, lower latency, and greater device density than 4G/LTE.",
  "6G": "The sixth generation of mobile networks, currently in research, expected to embed AI-driven intelligence directly at the network edge.",
  B5G: "Beyond 5G — the wave of enhancements bridging 5G and 6G, addressing needs the initial 5G standard doesn't yet cover.",
  "5G/6G Waveforms": "The radio signal formats designed for 5G and 6G systems, engineered for higher data rates and spectral efficiency.",
  QoS: "Quality of Service — the guarantees a network gives an application for latency, throughput, and reliability.",
  CAPEX: "Capital Expenditure — the upfront cost of building network infrastructure, such as antennas and hardware.",
  OPEX: "Operating Expenditure — the recurring cost of running and maintaining a network once it's deployed.",
  "Edge Computing": "Processing data physically close to where it's generated, at the edge of the network, instead of a distant, centralized cloud, to cut latency.",
  "Network Slicing": "Splitting one physical network into several virtual networks, each configured for a specific service's needs.",
  Virtualization: "Running network functions as software on standard hardware instead of dedicated physical equipment.",
  UAV: "Unmanned Aerial Vehicle — a drone, increasingly used as a flying network node or a device the network must connect to.",
  IoT: "Internet of Things — the network of everyday physical devices (sensors, meters, machines) that connect and exchange data.",
  Handover: "The process of transferring an active connection from one base station to another as a device moves, without interrupting the service.",
  "Heterogeneous Networks": "Networks that combine different technologies and cell sizes — e.g. macro, small, and Wi-Fi cells — working together.",
  "Mobility Prediction": "Anticipating where a moving user or device will go next, so the network can prepare resources ahead of time.",
  "Coverage Planning": "Determining where to place network equipment so a target area receives adequate signal.",
  "Capacity Optimization": "Making the best use of available network resources to serve as many users as possible without degrading service.",
  "Interference Management": "Techniques that reduce or coordinate around signals from other transmitters that would otherwise degrade connection quality.",
  RAN: "Radio Access Network — the part of the network that connects end-user devices to the core network over radio waves.",
  NFV: "Network Functions Virtualization — replacing dedicated network hardware, such as routers and firewalls, with software on general-purpose servers.",
  "Service Orchestration": "Automatically coordinating and deploying the different software components that make up a network service.",
  "Spectral Efficiency": "How much data a network can transmit over a given amount of radio spectrum — a core efficiency measure for wireless systems.",
  "MAC Layer": "Medium Access Control layer — the part of a network protocol that governs how devices share access to a common radio channel.",
  Beamforming: "Directing a radio signal toward a specific device rather than broadcasting it in all directions, to improve range and reduce interference.",
};

const glossaryByLowerKey = new Map(Object.keys(glossary).map((term) => [term.toLowerCase(), term]));

export function getDefinition(term: string): string | undefined {
  const canonicalTerm = glossaryByLowerKey.get(term.toLowerCase());
  return canonicalTerm ? glossary[canonicalTerm] : undefined;
}

/** Longest-first so multi-word terms (e.g. "Network Slicing") match before their substrings. */
export const glossaryTermsByLength = Object.keys(glossary).sort((a, b) => b.length - a.length);
