/**
 * Reads JSON that is still arriving. Returns whatever is already usable:
 * unfinished strings come back as far as they go, and unfinished keys are left out.
 */
export function parsePartialJson(src: string): unknown {
  let i = 0;
  const NOTHING = Symbol("nothing");

  const space = () => {
    while (i < src.length && /\s/.test(src[i]!)) i++;
  };

  function str(): { value: string; closed: boolean } {
    i++; // opening quote
    let out = "";
    while (i < src.length) {
      const c = src[i]!;
      if (c === '"') {
        i++;
        return { value: out, closed: true };
      }
      if (c === "\\") {
        const e = src[i + 1];
        if (e === undefined) break;
        if (e === "u") {
          const hex = src.slice(i + 2, i + 6);
          if (hex.length < 4) break;
          out += String.fromCharCode(parseInt(hex, 16));
          i += 6;
          continue;
        }
        out += { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f" }[e] ?? e;
        i += 2;
        continue;
      }
      out += c;
      i++;
    }
    i = src.length;
    // Half of an emoji would render as a broken character.
    return { value: out.replace(/[\uD800-\uDBFF]$/, ""), closed: false };
  }

  function value(): unknown {
    space();
    const c = src[i];
    if (c === undefined) return NOTHING;
    if (c === '"') return str().value;

    if (c === "[") {
      i++;
      const arr: unknown[] = [];
      for (;;) {
        space();
        if (src[i] === ",") i++;
        space();
        if (i >= src.length) return arr;
        if (src[i] === "]") {
          i++;
          return arr;
        }
        const before = i;
        const v = value();
        if (v !== NOTHING) arr.push(v);
        if (i === before) return arr;
      }
    }

    if (c === "{") {
      i++;
      const obj: Record<string, unknown> = {};
      for (;;) {
        space();
        if (src[i] === ",") i++;
        space();
        if (src[i] === "}") {
          i++;
          return obj;
        }
        if (src[i] !== '"') return obj;
        const key = str();
        space();
        if (!key.closed || src[i] !== ":") return obj;
        i++;
        const v = value();
        if (v === NOTHING) return obj;
        obj[key.value] = v;
      }
    }

    const word = /^[^\s,\]}]+/.exec(src.slice(i))?.[0] ?? "";
    i += word.length;
    try {
      return JSON.parse(word);
    } catch {
      return NOTHING;
    }
  }

  const v = value();
  return v === NOTHING ? undefined : v;
}
