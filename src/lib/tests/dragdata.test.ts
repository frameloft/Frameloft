import { describe, expect, it } from "vitest";
import { draggedIds, parseIds } from "../dragdata";

const dt = (types: string[], data: Record<string, string> = {}) => ({ types, getData: (t: string) => data[t] ?? "" });

describe("parseIds", () => {
  it("accepts a list of whole numbers", () => {
    expect(parseIds("[1,2,3]")).toEqual([1, 2, 3]);
  });

  it("rejects anything else instead of trusting it", () => {
    expect(parseIds("")).toBeNull();
    expect(parseIds("not json")).toBeNull();
    expect(parseIds("[]")).toBeNull();
    expect(parseIds('{"0":1}')).toBeNull();
    expect(parseIds('[1,"2"]')).toBeNull();
    expect(parseIds("[1.5]")).toBeNull();
    expect(parseIds("[1e300]")).toBeNull();
  });
});

describe("draggedIds", () => {
  it("reads an in-window drag", () => {
    expect(draggedIds(dt(["application/x-frameloft-photos"], { "application/x-frameloft-photos": "[4,5]" }), false, [])).toEqual([4, 5]);
  });

  it("uses the remembered ids for Frameloft's own system drag", () => {
    expect(draggedIds(dt(["Files"]), true, [7, 8])).toEqual([7, 8]);
  });

  it("ignores files dragged in from another app", () => {
    expect(draggedIds(dt(["Files"]), false, [7, 8])).toBeNull();
    expect(draggedIds(dt(["Files"]), true, [])).toBeNull();
    expect(draggedIds(dt(["text/plain"], { "text/plain": "[1]" }), true, [1])).toBeNull();
    expect(draggedIds(null, true, [1])).toBeNull();
  });

  it("returns a copy, so clearing the drag later can't change it", () => {
    const remembered = [1, 2];
    const got = draggedIds(dt(["Files"]), true, remembered);
    remembered.length = 0;
    expect(got).toEqual([1, 2]);
  });
});
