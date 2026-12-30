import { describe, expect, it } from "vitest";
import { cleanHashtags, descriptionBox, findBlanks, readPackage } from "../shared/package";
import { parsePartialJson } from "../shared/partial-json";

const full = {
  titles: [{ text: 'He said "stay" \\ go', angle: "Story" }, { text: "बारिश 🌧️ की रात", angle: "Feeling" }],
  description: "Line one\n\nLine two é [artist name]",
  hashtags: ["#One", "#Two"],
};

describe("parsePartialJson", () => {
  it("reads finished JSON exactly", () => {
    expect(parsePartialJson(JSON.stringify(full))).toEqual(full);
    expect(parsePartialJson(JSON.stringify(full, null, 2))).toEqual(full);
  });

  it("never throws, and only ever shows a true beginning, wherever the text stops", () => {
    for (const src of [JSON.stringify(full), JSON.stringify(full).replace(/[^\x20-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"))]) {
      for (let i = 0; i <= src.length; i++) {
        const got = readPackage(parsePartialJson(src.slice(0, i)));
        (got.titles ?? []).forEach((t, n) => expect(full.titles[n]!.text.startsWith(t.text)).toBe(true));
        if (got.description !== undefined) expect(full.description.startsWith(got.description)).toBe(true);
      }
    }
  });

  it("does not hang on broken input", () => {
    for (const bad of ["", "[}", "{]", '{"a":}', "[1,,2", "nope", '{"a" 1}', "[[[["]) expect(() => parsePartialJson(bad)).not.toThrow();
  });
});

describe("hashtags", () => {
  it("fixes spacing and symbols, keeps other scripts, and removes repeats", () => {
    expect(cleanHashtags(["ai film", "#AIFilm", "##Lo-Fi!", "हिंदीगाना", "#", " "])).toEqual(["#aifilm", "#LoFi", "#हिंदीगाना"]);
  });
});

it("finds each blank once", () => {
  expect(findBlanks("By [artist name], [link] and [artist name] []")).toEqual(["[artist name]", "[link]"]);
});

it("builds the description box without stray gaps", () => {
  expect(descriptionBox({ description: "Hi \n", hashtags: ["#A", "#B"] })).toBe("Hi\n\n#A #B");
  expect(descriptionBox({ description: "Hi", hashtags: [] })).toBe("Hi");
});
