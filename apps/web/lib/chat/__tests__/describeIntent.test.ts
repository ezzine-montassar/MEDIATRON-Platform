import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  membersApi: { list: vi.fn() },
  publicationsApi: { list: vi.fn() },
  projectsApi: { list: vi.fn() },
  newsApi: { list: vi.fn() },
}));
vi.mock("@/lib/chat/ollama", () => ({ ollamaChat: vi.fn() }));
vi.mock("@/lib/adapters", () => ({ toDisplayPublication: (p: unknown) => p }));
vi.mock("@/lib/publicationSummary", () => ({
  publicationSummary: () => ({ text: "A conference paper by X, published in Y (2019).", generated: true }),
}));

import { membersApi, projectsApi, publicationsApi, newsApi } from "@/lib/api";
import { ollamaChat } from "@/lib/chat/ollama";
import { isDescribeQuery, stripPreamble, tryDescribeReply } from "@/lib/chat/describeIntent";

describe("isDescribeQuery", () => {
  it.each([
    "can you summarise it in simple terms",
    "tell me more about this project",
    "give me resumés of them",
    "c'est quoi ce projet",
    "who is Salma Gharbi",
    "what is the lab about",
  ])("matches %j", (q) => expect(isDescribeQuery(q)).toBe(true));

  it.each(["hello", "where are the publications", "list ongoing projects", "thanks for your help"])(
    "does not match %j",
    (q) => expect(isDescribeQuery(q)).toBe(false),
  );
});

describe("stripPreamble", () => {
  it("drops a 'Here's a summary in N sentences:' opener", () => {
    expect(stripPreamble("Here's a summary in 3 sentences:\n\nThe project explores X.")).toBe(
      "The project explores X.",
    );
  });
  it("drops a bare 'Summary:' label", () => {
    expect(stripPreamble("Summary: The paper studies X.")).toBe("The paper studies X.");
  });
  it("drops 'Sure! Here is the profile:'", () => {
    expect(stripPreamble("Sure! Here is the profile:\nMariem is a researcher.")).toBe(
      "Mariem is a researcher.",
    );
  });
  it("leaves a normal answer untouched", () => {
    expect(stripPreamble("The paper studies X. It matters because Y.")).toBe(
      "The paper studies X. It matters because Y.",
    );
  });
  it("does not eat a genuine 'Here's why:' line", () => {
    expect(stripPreamble("Here's why: it matters. More text.")).toBe("Here's why: it matters. More text.");
  });
});

describe("tryDescribeReply", () => {
  beforeEach(() => {
    vi.mocked(membersApi.list).mockReset();
    vi.mocked(publicationsApi.list).mockReset();
    vi.mocked(projectsApi.list).mockResolvedValue([] as never);
    vi.mocked(newsApi.list).mockResolvedValue([] as never);
    vi.mocked(ollamaChat).mockReset();
  });

  it("returns null for a non-describe question", async () => {
    expect(await tryDescribeReply("hello")).toBeNull();
  });

  it("resolves 'her' from the conversation and summarises the member's publications", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([
      { id: "m1", first_name: "Salma", last_name: "Gharbi", slug: "salma-gharbi" },
    ] as never);
    vi.mocked(publicationsApi.list).mockResolvedValue([
      { id: "p1", slug: "a", title: "Paper A", publication_date: "2020-01-01" },
      { id: "p2", slug: "b", title: "Paper B", publication_date: "2019-01-01" },
    ] as never);
    vi.mocked(ollamaChat).mockResolvedValue("Her work centres on secure business process modelling.");

    const reply = await tryDescribeReply("can you summarise her publications", {
      contextText: "Salma Gharbi has 3 publications on the site",
    });

    expect(reply).not.toBeNull();
    expect(reply!.answer).toContain("secure business process");
    expect(reply!.results?.map((r) => r.href)).toEqual(["/publications/a", "/publications/b"]);
    expect(reply!.action?.href).toBe("/members/salma-gharbi");
    expect(publicationsApi.list).toHaveBeenCalledWith({ memberId: "m1", limit: 10000 });
  });

  it("falls back to per-paper metadata summaries when the model is down", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([
      { id: "m1", first_name: "Salma", last_name: "Gharbi", slug: "salma-gharbi" },
    ] as never);
    vi.mocked(publicationsApi.list).mockResolvedValue([
      { id: "p1", slug: "a", title: "Paper A", publication_date: "2020-01-01" },
    ] as never);
    vi.mocked(ollamaChat).mockRejectedValue(new Error("ollama down"));

    const reply = await tryDescribeReply("summarise the publications of Salma Gharbi");
    expect(reply!.answer).toContain("Paper A");
    expect(reply!.answer).toContain("conference paper by X"); // the metadata sentence, not a hallucination
  });

  it("returns null when the describe verb resolves to no known entity", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([] as never);
    vi.mocked(publicationsApi.list).mockResolvedValue([] as never);
    expect(await tryDescribeReply("tell me about quantum teleportation experiments")).toBeNull();
  });
});
