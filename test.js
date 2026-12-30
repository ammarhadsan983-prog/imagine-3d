"use strict";
// Run: node test.js
const assert = require("assert");
const { planScene } = require("./generator.js");

// A described scene: kind, colour and environment are understood.
let plan = planScene("a red castle at night with trees");
assert.strictEqual(plan.environment, "night");
assert.ok(plan.items.some(i => i.kind === "castle" && i.color === "#a63a3a"));
assert.ok(plan.items.some(i => i.kind === "tree"));

// Counts and scale words.
plan = planScene("a forest of big trees");
assert.ok(plan.items.filter(i => i.kind === "tree").length >= 5);
assert.ok(plan.items[0].scale > 1);

plan = planScene("3 small blue cars");
assert.strictEqual(plan.items.filter(i => i.kind === "car").length, 3);
assert.strictEqual(plan.items[0].color, "#3a5f8a");
assert.ok(plan.items[0].scale < 1);

// Environments.
assert.strictEqual(planScene("a rocket in space").environment, "space");
assert.strictEqual(planScene("a pyramid in the desert").environment, "desert");
assert.strictEqual(planScene("a snowman in winter").environment, "snow");
assert.strictEqual(planScene("a house").environment, "day");

// Unknown ideas still produce an editable abstract scene.
plan = planScene("a floating crystal of dreams");
assert.ok(plan.items.length >= 5);
assert.ok(plan.items.every(i => i.kind === "abstract"));

// Empty prompt is safe.
plan = planScene("");
assert.ok(plan.items.length > 0);
assert.strictEqual(plan.title, "My imagination");

// Mechanical & electrical design prompts.
for (const [prompt, kind] of [
  ["a gear system", "gear"], ["an electric motor", "motor"],
  ["a wind turbine at sunset", "turbine"], ["a robot arm", "robotArm"],
  ["a circuit board", "circuit"], ["a solar panel", "solarPanel"],
  ["a pcb", "circuit"], ["a gearbox", "gear"],
]) {
  plan = planScene(prompt);
  assert.ok(plan.items.some(i => i.kind === kind), prompt + " -> " + kind);
}
assert.ok(!planScene("a robot arm").items.some(i => i.kind === "robot"));
assert.strictEqual(planScene("solar panels").items.filter(i => i.kind === "solarPanel").length, 4);
assert.strictEqual(planScene("a gear system").items.filter(i => i.kind === "gear").length, 3);
assert.strictEqual(planScene("a wind turbine at sunset").environment, "sunset");

console.log("All tests passed ✓");
