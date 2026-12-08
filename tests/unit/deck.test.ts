import { describe, expect, it } from "vitest";
import { arrange, deckIds, fitSlide, pack, parseDeck, type DeckRequest } from "@/lib/deck";

let n = 0;
const req = (extra: Partial<DeckRequest> = {}): DeckRequest => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`,
  text: "Please pray for my exams",
  anonymous: true,
  name: null,
  category: null,
  urgent: false,
  prayed: 0,
  date: "2026-12-08",
  ...extra,
});

describe("deck arrangement", () => {
  it("packs up to 10 per slide in one column and 20 in two", () => {
    let i = 0;
    const id = () => `s${i++}`;
    const many = Array.from({ length: 25 }, () => req());
    expect(pack(many, "list1", id).map((s) => s.ids.length)).toEqual([10, 10, 5]);
    expect(pack(many, "list2", id).map((s) => s.ids.length)).toEqual([20, 5]);
  });

  it("puts fewer long requests on a slide so the text stays readable", () => {
    let i = 0;
    const long = Array.from({ length: 10 }, () => req({ text: "Please pray for my family. ".repeat(14) }));
    const slides = pack(long, "list1", () => `s${i++}`);
    expect(slides.length).toBeGreaterThan(1);
    for (const s of slides) expect(fitSlide(s.ids.map(() => long[0]!.text), "list1").size).toBeGreaterThanOrEqual(14);
  });

  it("groups by category, urgent first, anonymous kept together", () => {
    const named = req({ category: "health", anonymous: false, name: "Anu" });
    const anon1 = req({ category: "health" });
    const anon2 = req({ category: "health" });
    const urgent = req({ category: "family", urgent: true });
    const none = req();
    const shared = arrange([named, anon1, urgent, anon2, none], "category", "T");
    expect(shared.sections.map((s) => s.title)).toEqual(["T"]);
    expect(deckIds(shared)).toEqual([urgent.id, anon1.id, anon2.id, named.id, none.id]);

    const separate = arrange([named, anon1, urgent, anon2, none], "category", "T", "list1", true);
    expect(separate.sections.map((s) => s.title)).toEqual(["Urgent", "Health", "General"]);
    expect(separate.sections[1]!.slides[0]!.ids).toEqual([anon1.id, anon2.id, named.id]);
  });

  it("anonymous and day modes", () => {
    const a = req({ date: "2026-12-07" });
    const b = req({ anonymous: false, name: "Joel", date: "2026-12-08" });
    expect(arrange([b, a], "anonymous", "T", "list1", true).sections.map((s) => s.title)).toEqual(["Anonymous requests", "Named requests"]);
    const days = arrange([b, a], "day", "T", "list1", true).sections.map((s) => s.title);
    expect(days[0]).toContain("7");
    expect(days[1]).toContain("8");
  });

  it("rejects malformed or oversized decks from the client", () => {
    const ok = { title: " Meeting ", layout: "list2", sections: [{ title: "A\u0007", slides: [{ ids: [req().id] }] }] };
    expect(parseDeck(ok)).toMatchObject({ title: "Meeting", layout: "list2", sections: [{ title: "A" }] });
    expect(parseDeck({ sections: [] })).toMatchObject({ layout: "list1" });
    expect(parseDeck(null)).toBeNull();
    expect(parseDeck({ sections: [{ title: "x", slides: [{ ids: ["not-a-uuid"] }] }] })).toBeNull();
    const dup = req().id;
    expect(parseDeck({ sections: [{ title: "x", slides: [{ ids: [dup] }, { ids: [dup] }] }] })).toBeNull();
    const eleven = Array.from({ length: 11 }, () => req().id);
    expect(parseDeck({ layout: "list1", sections: [{ title: "x", slides: [{ ids: eleven }] }] })).toBeNull();
    expect(parseDeck({ layout: "list2", sections: [{ title: "x", slides: [{ ids: eleven }] }] })).not.toBeNull();
    expect(parseDeck({ sections: Array.from({ length: 121 }, () => ({ title: "x", slides: [] })) })).toBeNull();
  });
});
