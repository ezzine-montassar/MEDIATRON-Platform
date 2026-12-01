import { chatKnowledge, keywordMarquee, site } from "@/lib/data/site";

export interface ChatAction {
  label: string;
  href: string;
}

export interface ChatReply {
  answer: string;
  action?: ChatAction;
  results?: ChatAction[];
}

interface Topic {
  keywords: string[];
  answers: string[];
  action?: ChatAction;
}

function pick(answers: string[]): string {
  return answers[Math.floor(Math.random() * answers.length)];
}

// Ordered by specificity — multi-word phrases before single generic words,
// so e.g. "who are the members" doesn't get swallowed by a bare "who".
// Each topic can have several answers — one is picked at random, so asking
// about the same thing twice doesn't always read back the exact same line.
const topics: Topic[] = [
  {
    keywords: ["found", "when was", "histor", "creat", "utic", "start"],
    answers: [chatKnowledge[0].answer],
  },
  {
    keywords: ["director", "who leads", "who heads", "who runs"],
    answers: [chatKnowledge[1].answer],
  },
  {
    keywords: ["axes", "axis", "research focus", "research topic", "research area", "research program"],
    answers: [chatKnowledge[2].answer],
    action: { label: "View Research", href: "/research" },
  },
  {
    keywords: ["technolog", "keyword", "5g", "6g", "b5g", "iot", "edge comput", "network slicing"],
    answers: [
      `MEDIATRON works across ${keywordMarquee.slice(0, 5).join(", ")} and more — the Research page breaks down each axis.`,
    ],
    action: { label: "View Research", href: "/research" },
  },
  {
    keywords: ["contact", "email", "reach you", "mail", "get in touch"],
    answers: [chatKnowledge[3].answer],
    action: { label: "Go to Contact", href: "/contact" },
  },
  {
    keywords: ["located", "location", "address", "where is mediatron", "where are you"],
    answers: [`MEDIATRON is based at ${site.affiliation}, in ${site.location}.`],
    action: { label: "Go to Contact", href: "/contact" },
  },
  {
    keywords: ["publication", "paper", "article", "journal", "thesis", "theses"],
    answers: [
      "You can browse all of MEDIATRON's publications — journal articles, conference papers and more — on the Publications page.",
      "All of our published research — papers, articles, conference proceedings — is listed on the Publications page.",
      "The Publications page has the full list, with authors and years, if you want to dig into our research output.",
    ],
    action: { label: "View Publications", href: "/publications" },
  },
  {
    keywords: ["project"],
    answers: [
      "Our ongoing and completed research projects are listed on the Projects page.",
      "You'll find every project we're running — and their current phase — on the Projects page.",
      "Take a look at the Projects page for what the lab is currently building and researching.",
    ],
    action: { label: "View Projects", href: "/projects" },
  },
  {
    keywords: ["member", "team", "staff", "researcher", "professor", "phd", "student", "who are the", "who works"],
    answers: [
      "You can meet the lab's members — professors, researchers and students — on the Members page.",
      "The Members page lists everyone at the lab, along with their role and contact info.",
      "Curious who's behind the research? The Members page has the full team.",
    ],
    action: { label: "View Members", href: "/members" },
  },
  {
    keywords: ["position", "opportunit", "job", "recruit", "hiring", "vacan", "opening", "apply", "internship", "postdoc"],
    answers: [
      "Open opportunities at the lab — PhD, postdoc, internships — are listed on the Opportunities page.",
      "If you're looking to join the lab, the Opportunities page has current openings.",
    ],
    action: { label: "View Opportunities", href: "/opportunities" },
  },
  {
    keywords: ["news", "event", "seminar", "workshop", "conference", "talk", "happening", "defense", "award"],
    answers: [
      "Seminars, defenses, conferences, and the latest lab news are all on the Events page.",
      "Everything coming up — seminars, conferences, defenses, awards — is on the Events page.",
      "Check the Events page for dates, categories, and details of what's happening at the lab.",
    ],
    action: { label: "View Events", href: "/events" },
  },
  {
    keywords: ["about the lab", "what is mediatron", "who are you", "tell me about the lab"],
    answers: [
      "You can read about the laboratory's mission and history on the About page.",
      site.description,
    ],
    action: { label: "View About", href: "/about" },
  },
];

const greetings = ["hello", "hi", "hey", "good morning", "good afternoon", "good evening"];
const thanksWords = ["thanks", "thank you", "thx", "appreciate"];
const helpWords = ["help", "navigate", "what can you", "what do you do"];

const greetingReplies = [
  "Hello! I can help you find members, publications, projects, events and more on this site — or answer questions about MEDIATRON itself. What are you looking for?",
  "Hi there! Ask me about the lab's publications, projects, members, events, or its history — happy to point you the right way.",
];

const fallbackReplies = [
  `I can help you find publications, projects, members, events and more — or answer questions about MEDIATRON's history and contact info. Try asking, or email ${site.contactEmail}.`,
  `I'm not sure about that one. I can help with publications, projects, members, events, news, opportunities, or the lab's history — what would you like to know?`,
];

export function getReply(rawInput: string): ChatReply {
  const input = rawInput.trim().toLowerCase();

  if (!input) {
    return { answer: "I didn't quite catch that — could you rephrase?" };
  }
  if (greetings.some((g) => input.includes(g))) {
    return { answer: pick(greetingReplies) };
  }
  if (thanksWords.some((t) => input.includes(t))) {
    return { answer: "You're welcome! Let me know if there's anything else you'd like to find." };
  }

  // Topic matches take priority over the generic "help" catch-all below —
  // otherwise a natural phrasing like "How do I find publications?" gets
  // swallowed by the word "how" before it ever reaches the publications topic.
  const match = topics.find((topic) => topic.keywords.some((k) => input.includes(k)));
  if (match) {
    return { answer: pick(match.answers), action: match.action };
  }

  if (helpWords.some((h) => input.includes(h))) {
    return {
      answer:
        "This site covers About, Research, Members, Projects, Publications, News & Events and Opportunities. Tell me what you're looking for and I'll point you the right way.",
    };
  }

  return { answer: pick(fallbackReplies) };
}

export const quickSuggestions: { label: string; prompt: string }[] = [
  { label: "Find publications", prompt: "Where can I find publications?" },
  { label: "Find projects", prompt: "What research projects is the lab working on?" },
  { label: "Meet the team", prompt: "Who are the members of the lab?" },
  { label: "Upcoming events", prompt: "What events are coming up?" },
  { label: "Opportunities", prompt: "Are there any open opportunities?" },
  { label: "About the lab", prompt: "Tell me about the lab" },
];
