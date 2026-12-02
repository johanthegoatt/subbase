"use strict";
const test = require("node:test");
const assert = require("node:assert");
const S = require("../src/core.js");

test("area from length times width, in metres", () => {
  const r = S.plan({
    length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" },
    depth: { value: 100, unit: "mm" }, material: "gravel", waste: 0
  });
  assert.ok(r.ok);
  assert.strictEqual(r.areaM2, 20);
  // 20 m2 x 0.1 m = 2 m3
  assert.strictEqual(r.finishedVol, 2);
});

test("area box is used when given, over length x width", () => {
  const r = S.plan({
    area: { value: 30, unit: "m" }, length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" },
    depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0
  });
  assert.strictEqual(r.areaM2, 30);
});

test("tonnes are volume times bulk density", () => {
  // 10 m2 x 0.05 m = 0.5 m3 of gravel at 1.7 t/m3 = 0.85 t, no waste/compaction
  const r = S.plan({
    length: { value: 5, unit: "m" }, width: { value: 2, unit: "m" },
    depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0
  });
  assert.strictEqual(r.density, 1.7);
  assert.strictEqual(r.tonnes, 0.85);
});

test("a heavier material needs more tonnes for the same hole", () => {
  const base = { length: { value: 10, unit: "m" }, width: { value: 3, unit: "m" }, depth: { value: 100, unit: "mm" }, waste: 0 };
  const gravel = S.plan(Object.assign({}, base, { material: "gravel" }));   // 1.7
  const slate = S.plan(Object.assign({}, base, { material: "slate" }));     // 1.3
  assert.ok(gravel.tonnes > slate.tonnes);
});

test("a sub-base gets a compaction allowance by default, decorative does not", () => {
  const base = { length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" }, depth: { value: 150, unit: "mm" }, waste: 0 };
  const sub = S.plan(Object.assign({}, base, { material: "mot1" }));
  const dec = S.plan(Object.assign({}, base, { material: "gravel" }));
  assert.strictEqual(sub.compacts, true);
  assert.ok(sub.compaction > 0);
  assert.strictEqual(dec.compacts, false);
  assert.strictEqual(dec.compaction, 0);
  // the sub-base orders more loose volume than its finished volume
  assert.ok(sub.orderVol > sub.finishedVol);
  assert.strictEqual(dec.orderVol, dec.finishedVol);
});

test("compaction allowance can be turned off on a sub-base", () => {
  const base = { length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" }, depth: { value: 150, unit: "mm" }, waste: 0 };
  const on = S.plan(Object.assign({}, base, { material: "mot1", compact: true, compaction: 15 }));
  const off = S.plan(Object.assign({}, base, { material: "mot1", compact: false }));
  assert.ok(on.tonnes > off.tonnes);
  assert.strictEqual(off.compaction, 0);
});

test("waste margin raises the order, compaction and waste stack", () => {
  const base = { length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" }, depth: { value: 150, unit: "mm" } };
  const none = S.plan(Object.assign({}, base, { material: "mot1", compact: false, waste: 0 }));
  const both = S.plan(Object.assign({}, base, { material: "mot1", compact: true, compaction: 15, waste: 10 }));
  // finished 3 m3; both -> 3 x 1.25 = 3.75 m3 loose
  assert.strictEqual(none.orderVol, 3);
  assert.strictEqual(both.orderVol, 3.75);
});

test("bulk bags round up from the tonnage and bag weight", () => {
  const r = S.plan({
    length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" },
    depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0, bagKg: 850
  });
  // 1 m3 x 1.7 = 1.7 t = 1700 kg; ceil(1700/850) = 2 bags
  assert.strictEqual(r.tonnes, 1.7);
  assert.strictEqual(r.bulkBags, 2);
  // 25 kg handy bags: ceil(1700/25) = 68
  assert.strictEqual(r.handyBags, 68);
});

test("coverage per tonne is the inverse of depth times density", () => {
  const r = S.plan({
    length: { value: 10, unit: "m" }, width: { value: 1, unit: "m" },
    depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0
  });
  // 1 / (0.05 x 1.7) = 11.76 -> 11.8 m2 per tonne
  assert.strictEqual(r.coveragePerTonne, 11.8);
});

test("units: feet and metres give the same area and tonnage", () => {
  const m = S.plan({ length: { value: 3, unit: "m" }, width: { value: 3, unit: "m" }, depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0 });
  const ft = S.plan({ length: { value: 3 / 0.3048, unit: "ft" }, width: { value: 3 / 0.3048, unit: "ft" }, depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0 });
  assert.strictEqual(m.areaM2, S.round2(ft.areaM2));
  assert.strictEqual(m.tonnes, ft.tonnes);
});

test("custom material uses the typed density", () => {
  const r = S.plan({
    length: { value: 10, unit: "m" }, width: { value: 1, unit: "m" },
    depth: { value: 100, unit: "mm" }, material: "custom", density: 2.4, waste: 0
  });
  assert.strictEqual(r.density, 2.4);
  // 1 m3 x 2.4 = 2.4 t
  assert.strictEqual(r.tonnes, 2.4);
});

test("cost by tonne and by bag", () => {
  const byT = S.plan({ length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" }, depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0, pricePerTonne: 40 });
  assert.strictEqual(byT.costBasis, "tonnes");
  assert.strictEqual(byT.cost, S.round2(byT.tonnes * 40));
  const byB = S.plan({ length: { value: 10, unit: "m" }, width: { value: 2, unit: "m" }, depth: { value: 50, unit: "mm" }, material: "gravel", waste: 0, pricePerBag: 55 });
  assert.strictEqual(byB.costBasis, "bags");
  assert.strictEqual(byB.cost, S.round2(byB.bulkBags * 55));
});

test("bad input is reported, not guessed", () => {
  assert.strictEqual(S.plan({ depth: { value: 50, unit: "mm" }, material: "gravel" }).reason, "bad-area");
  assert.strictEqual(S.plan({ length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" }, material: "gravel" }).reason, "bad-depth");
});

test("share link round-trips the state", () => {
  const state = { l: "5", w: "4", lu: "m", d: "100", du: "mm", m: "mot1" };
  const packed = S.pack(state);
  assert.deepStrictEqual(S.unpack(packed), state);
  assert.strictEqual(S.unpack("@@not-base64@@!!"), null);
});

test("every material has a sane density and the labels are set", () => {
  Object.keys(S.MATERIALS).forEach((k) => {
    const mdef = S.MATERIALS[k];
    assert.ok(mdef.density > 0.5 && mdef.density < 3, k + " density in range");
    assert.ok(typeof mdef.label === "string" && mdef.label.length > 0, k + " has a label");
    assert.strictEqual(typeof mdef.compacts, "boolean", k + " marks compaction");
  });
});

test("typical depth climbs from path to patio to driveway", function () {
  var path = S.typicalDepth("path", "firm");
  var patio = S.typicalDepth("patio", "firm");
  var drive = S.typicalDepth("driveway", "firm");
  assert.ok(path.mm < patio.mm, "a path is thinner than a patio");
  assert.ok(patio.mm < drive.mm, "a patio is thinner than a driveway");
  assert.strictEqual(drive.mm, 150);
});

test("soft ground takes the deeper end and calls for a membrane", function () {
  var firm = S.typicalDepth("driveway", "firm");
  var soft = S.typicalDepth("driveway", "soft");
  assert.ok(soft.mm > firm.mm, "soft ground is deeper");
  assert.strictEqual(soft.mm, 200);
  assert.strictEqual(soft.membrane, true);
  assert.strictEqual(firm.membrane, false);
});

test("an unknown job gives no suggestion", function () {
  assert.strictEqual(S.typicalDepth("spaceport", "firm"), null);
});

test("laying course: sharp sand tonnage for a bedding layer at 40 mm", () => {
  // 20 m2 at 40 mm = 0.8 m3; +10% waste = 0.88 m3; x1.6 t/m3 = 1.408 -> 1.41 t
  const lc = S.layingCourse(20, { waste: 10 });
  assert.strictEqual(lc.ok, true);
  assert.strictEqual(lc.depthMm, 40);
  assert.strictEqual(lc.density, 1.6);
  assert.strictEqual(lc.tonnes, 1.41);
  assert.ok(lc.bulkBags >= 2);
});

test("laying course: a deeper bed needs more sand", () => {
  const a = S.layingCourse(20, { depthMm: 30, waste: 0 });
  const b = S.layingCourse(20, { depthMm: 50, waste: 0 });
  assert.ok(b.tonnes > a.tonnes);
});

test("laying course: no area means not ok", () => {
  assert.strictEqual(S.layingCourse(0).ok, false);
});

test("plan includes a laying course only when asked", () => {
  const base = { length: { value: "4", unit: "m" }, width: { value: "5", unit: "m" }, depth: { value: "150", unit: "mm" }, material: "mot1" };
  const without = S.plan(base);
  assert.strictEqual(without.layingCourse, undefined);
  const withLc = S.plan(Object.assign({ layingCourse: true, layingCourseDepthMm: 40 }, base));
  assert.strictEqual(withLc.layingCourse.ok, true);
  assert.strictEqual(withLc.layingCourse.depthMm, 40);
});

test("a deep sub-base is split into compaction layers of max 150 mm", () => {
  // 300 mm MOT Type 1 (compacts) -> 2 layers of ~150 mm.
  const r = S.plan({ length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" }, depth: { value: 300, unit: "mm" }, material: "mot1" });
  assert.strictEqual(r.layers, 2);
  assert.strictEqual(r.maxLiftMm, 150);
  assert.strictEqual(r.layerDepthMm, 150);
  assert.ok(r.advice.some((t) => /2 layers/.test(t)));
});

test("a shallow sub-base is a single layer", () => {
  const r = S.plan({ length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" }, depth: { value: 100, unit: "mm" }, material: "mot1" });
  assert.strictEqual(r.layers, 1);
});

test("a custom max lift changes the layer count", () => {
  const r = S.plan({ length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" }, depth: { value: 300, unit: "mm" }, material: "mot1", maxLiftMm: 100 });
  assert.strictEqual(r.maxLiftMm, 100);
  assert.strictEqual(r.layers, 3);
});

test("un-compacted gravel stays one layer regardless of depth", () => {
  const r = S.plan({ length: { value: 5, unit: "m" }, width: { value: 4, unit: "m" }, depth: { value: 300, unit: "mm" }, material: "gravel", compact: false });
  assert.strictEqual(r.layers, 1);
});

test("membrane adds an overlap allowance over the plan area", () => {
  const m = S.membrane(40);
  assert.strictEqual(m.overlapPct, 10);
  assert.strictEqual(m.withOverlapM2, 44); // 40 + 10%
});

test("membrane turns the area into rolls when a roll size is given", () => {
  const m = S.membrane(40, { rollM2: 49.5 });
  assert.strictEqual(m.rolls, 1);          // 44 m2 fits one 49.5 m2 roll
  const big = S.membrane(120, { rollM2: 49.5 });
  assert.strictEqual(big.rolls, 3);        // 132 m2 over 49.5 -> 3
});

test("membrane rejects a non-positive area", () => {
  assert.strictEqual(S.membrane(0).ok, false);
  assert.strictEqual(S.membrane(-5).ok, false);
});

test("plan folds in the membrane only when asked", () => {
  const base = { length: { value: 8, unit: "m" }, width: { value: 5, unit: "m" }, depth: { value: 150, unit: "mm" }, material: "mot1" };
  const withM = S.plan(Object.assign({ membrane: true, membraneRollM2: 49.5 }, base));
  assert.ok(withM.membrane && withM.membrane.ok);
  assert.strictEqual(withM.membrane.rolls, 1);
  assert.strictEqual(S.plan(base).membrane, undefined);
});

test("fallPlan: drop is the run over the gradient", () => {
  // 5 m run at 1:60 = 83 mm end to end.
  const f = S.fallPlan(5, { gradient: 60 });
  assert.strictEqual(f.ok, true);
  assert.strictEqual(f.gradient, 60);
  assert.strictEqual(f.dropMm, 83);
  assert.ok(Math.abs(f.dropPerMetreMm - 16.7) < 0.1);
});

test("fallPlan: surface presets and the too-flat / steep flags", () => {
  assert.strictEqual(S.fallPlan(5, { surface: "drive" }).gradient, 40);
  assert.strictEqual(S.fallPlan(5, { surface: "patio" }).gradient, 80);
  // 1:100 is flatter than 1:80 -> ponding risk.
  assert.strictEqual(S.fallPlan(5, { gradient: 100 }).tooFlat, true);
  // 1:30 is steeper than a patio wants.
  assert.strictEqual(S.fallPlan(5, { gradient: 30 }).steep, true);
  assert.strictEqual(S.fallPlan(0, {}).ok, false);
});

test("plan wires in the fall only when a run or gradient is given", () => {
  const base = { length: { value: 5, unit: "m" }, width: { value: 3, unit: "m" }, depth: { value: 150, unit: "mm" } };
  assert.strictEqual(S.plan(base).fall, undefined);
  const r = S.plan(Object.assign({ fallRun: 5, gradient: 60 }, base));
  assert.ok(r.fall && r.fall.ok);
  assert.strictEqual(r.fall.dropMm, 83);
});

test("edge restraint counts the edging and the concrete to haunch it", () => {
  const e = S.edgeRestraint(20, { lengthM: 5, widthM: 4 });
  assert.strictEqual(e.perimeterM, 18);     // 2 x (5 + 4)
  assert.strictEqual(e.restrainedM, 18);
  assert.strictEqual(e.units, 30);          // 600 mm edgings round 18 m
  assert.strictEqual(e.concreteM3, 0.36);   // 18 m x 0.02 m2 bed-and-haunch
  assert.strictEqual(e.concreteBags, 36);
});

test("a side against a wall needs no edging there", () => {
  const e = S.edgeRestraint(20, { lengthM: 5, widthM: 4, wallSidesM: 5 });
  assert.strictEqual(e.restrainedM, 13);    // 18 less the 5 m wall side
  assert.strictEqual(e.units, 22);
  assert.ok(e.concreteM3 < 0.36);
});

test("edge restraint falls back to a square perimeter from the area", () => {
  const e = S.edgeRestraint(20, {});
  assert.strictEqual(e.perimeterM, 17.9);   // 4 x sqrt(20)
  assert.ok(e.units >= 29 && e.units <= 31);
});

test("plan carries edge restraint through only when asked", () => {
  const base = { length: { value: "5", unit: "m" }, width: { value: "4", unit: "m" }, depth: { value: "150", unit: "mm" }, material: "mot1" };
  const plain = S.plan(base);
  assert.strictEqual(plain.edge, undefined);
  const edged = S.plan(Object.assign({}, base, { edge: true }));
  assert.ok(edged.edge && edged.edge.ok);
  assert.strictEqual(edged.edge.units, 30);
});
