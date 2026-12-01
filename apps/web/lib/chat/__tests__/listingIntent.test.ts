import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  membersApi: { list: vi.fn() },
  newsApi: { list: vi.fn() },
  opportunitiesApi: { list: vi.fn() },
  projectsApi: { list: vi.fn() },
  publicationsApi: { list: vi.fn() },
}));

import { membersApi, newsApi, opportunitiesApi, projectsApi, publicationsApi } from "@/lib/api";
import { detectTypes, extractTopic, tryTopicListingReply } from "@/lib/chat/listingIntent";

describe("detectTypes", () => {
  it("picks up every resource noun in the question", () => {
    expect([...detectTypes("all projects and events in the AI field")].sort()).toEqual(["events", "projects"]);
    expect([...detectTypes("which researchers work on IoT")]).toEqual(["members"]);
    expect([...detectTypes("open internships about 5G")]).toEqual(["opportunities"]);
  });
  it("is empty when no resource noun is present", () => {
    expect(detectTypes("what is network slicing").size).toBe(0);
  });
});

describe("extractTopic", () => {
  it.each([
    ["i'm looking for all projects and events in the AI field", "AI"],
    ["show me all publications and projects about network slicing", "network slicing"],
    ["which members work on IoT", "IoT"],
    ["are there any AI projects", "AI"],
    ["list all 5G projects", "5G"],
  ])("%j -> %j", (q, topic) => expect(extractTopic(q)?.toLowerCase()).toBe(topic.toLowerCase()));

  it("returns null when there is no topic (bare listing)", () => {
    expect(extractTopic("list all projects")).toBeNull();
    expect(extractTopic("show me the members")).toBeNull();
  });
});

describe("tryTopicListingReply", () => {
  beforeEach(() => {
    vi.mocked(projectsApi.list).mockResolvedValue([
      { id: "p1", slug: "ai-chan", title: "AI-Based Channel Estimation", summary: "", description: "", tags: [] },
      { id: "p2", slug: "slice", title: "Network Slicing Optimization", summary: "5G slicing", description: "", tags: [] },
    ] as never);
    vi.mocked(newsApi.list).mockResolvedValue([
      { id: "n1", slug: "eai", title: "Workshop on Edge AI", excerpt: "", content: "", tags: [], news_date: "2026-05-01" },
    ] as never);
    vi.mocked(membersApi.list).mockResolvedValue([] as never);
    vi.mocked(publicationsApi.list).mockResolvedValue([] as never);
    vi.mocked(opportunitiesApi.list).mockResolvedValue([] as never);
  });

  it("returns null for a single-type publications query (left to the publications intent)", async () => {
    expect(await tryTopicListingReply("publications about AI")).toBeNull();
  });

  it("returns null when there is no topic", async () => {
    expect(await tryTopicListingReply("list all projects and events")).toBeNull();
  });

  it("combines projects and events for 'projects and events in the AI field'", async () => {
    const reply = await tryTopicListingReply("i'm looking for all projects and events in the AI field");
    expect(reply).not.toBeNull();
    expect(reply!.answer).toContain("1 project");
    expect(reply!.answer).toContain("1 event");
    expect(reply!.answer).toContain('"AI"');
    const hrefs = reply!.results!.map((r) => r.href);
    expect(hrefs).toContain("/projects/ai-chan");
    expect(hrefs).toContain("/events/eai");
    expect(reply!.results!.every((r) => /^(Project|Event) — /.test(r.label))).toBe(true);
  });

  it("reports the types that had no match", async () => {
    const reply = await tryTopicListingReply("projects, members and events about AI");
    expect(reply!.answer).toContain("nothing under members");
  });

  it("gives a helpful miss message when nothing matches at all", async () => {
    const reply = await tryTopicListingReply("projects and events about astrophysics");
    expect(reply!.answer).toMatch(/couldn't find any/i);
    expect(reply!.results!.map((r) => r.href)).toEqual(["/projects", "/events"]);
  });
});
