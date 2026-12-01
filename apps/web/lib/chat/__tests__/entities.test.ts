import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => ({
  membersApi: { list: vi.fn() },
  publicationsApi: { list: vi.fn() },
  projectsApi: { list: vi.fn() },
  newsApi: { list: vi.fn() },
}));

import { membersApi, publicationsApi } from "@/lib/api";
import { findMemberInText, findPublicationInText, titleMentioned } from "@/lib/chat/entities";

const BEAMFORMING =
  "Beamforming design and sum rate maximization for the downlink of underlay cognitive radio networks";

describe("titleMentioned", () => {
  it("scores a verbatim title quote far above any word-overlap match", () => {
    const q = `tell me more about the paper on ${BEAMFORMING}`;
    const verbatim = titleMentioned(q, BEAMFORMING);
    const generic = titleMentioned(q, "QoS for cognitive radio networks");
    expect(verbatim.hit).toBe(true);
    expect(verbatim.score).toBeGreaterThan(1000);
    // the generic 3-word title must not out-score (regression: it used to)
    expect(generic.score).toBeLessThan(verbatim.score);
  });

  it("rejects a title with fewer than 4 distinctive words on the overlap path", () => {
    const q = `summarise the paper on ${BEAMFORMING}`;
    expect(titleMentioned(q, "QoS for cognitive radio networks").hit).toBe(false);
  });

  it("matches on the overlap path when enough distinctive words are present", () => {
    const title = "Maritime object detection using attention mechanism transformers";
    const q = "describe the maritime object detection attention mechanism transformers paper";
    expect(titleMentioned(q, title).hit).toBe(true);
  });

  it("does not match a vague topical reference", () => {
    expect(titleMentioned("tell me about the cognitive radio paper", BEAMFORMING).hit).toBe(false);
  });
});

describe("findMemberInText", () => {
  beforeEach(() => {
    vi.mocked(membersApi.list).mockReset();
  });

  it("finds a member named by full name", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([
      { id: "m1", first_name: "Salma", last_name: "Gharbi", slug: "salma-gharbi" },
    ] as never);
    const found = await findMemberInText("summarise the publications of Salma Gharbi");
    expect(found).not.toBeNull();
    expect(found && "member" in found && found.member.id).toBe("m1");
  });

  it("returns null when no member is named", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([
      { id: "m1", first_name: "Salma", last_name: "Gharbi", slug: "salma-gharbi" },
    ] as never);
    expect(await findMemberInText("who are the members of the lab")).toBeNull();
  });

  it("reports ambiguity when a bare first name matches two people", async () => {
    vi.mocked(membersApi.list).mockResolvedValue([
      { id: "a", first_name: "Ali", last_name: "Trabelsi", slug: "ali-trabelsi" },
      { id: "b", first_name: "Ali", last_name: "Gharsallah", slug: "ali-gharsallah" },
    ] as never);
    const found = await findMemberInText("tell me about Ali");
    expect(found && "ambiguous" in found && found.ambiguous.length).toBe(2);
  });
});

describe("findPublicationInText", () => {
  beforeEach(() => {
    vi.mocked(publicationsApi.list).mockReset();
  });

  it("returns the paper whose title is quoted", async () => {
    vi.mocked(publicationsApi.list).mockResolvedValue([
      { id: "p1", slug: "beam", title: BEAMFORMING, abstract: "x" },
      { id: "p2", slug: "qos", title: "QoS for cognitive radio networks", abstract: "y" },
    ] as never);
    const p = await findPublicationInText(`summarise the paper ${BEAMFORMING}`);
    expect(p?.id).toBe("p1");
  });

  it("skips the fetch entirely for a query with too few distinctive words", async () => {
    const p = await findPublicationInText("tell me about the cognitive radio paper");
    expect(p).toBeNull();
    expect(publicationsApi.list).not.toHaveBeenCalled();
  });
});
