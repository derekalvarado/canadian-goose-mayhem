import assert from "node:assert/strict";
import test from "node:test";
import * as THREE from "three";
import { CANONICAL_WORLD_LAYOUT, CENTRAL_PLAZA_AREA_ID, cloneWorldLayout } from "../src/game/worldLayout.ts";
import { extractRotationY, resolveEditorShortcut, WorldEditorHistory, type WorldEditorSnapshot } from "../src/game/worldEditorHistory.ts";

function snapshot(x: number, selectedId = "plaza.goose-fountain"): WorldEditorSnapshot {
  const layout = cloneWorldLayout(CANONICAL_WORLD_LAYOUT);
  layout.areas[0].instances[0].transform.x = x;
  return { layout, areaId: CENTRAL_PLAZA_AREA_ID, selectedId };
}

const key = (code: string, overrides: Partial<Parameters<typeof resolveEditorShortcut>[0]> = {}) => resolveEditorShortcut({ code, key: code.startsWith("Key") ? code.slice(3).toLowerCase() : code, metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: false, ...overrides }, false, true);

test("editor shortcuts prioritize placement cancellation and selected deletion", () => {
  assert.deepEqual(resolveEditorShortcut({ code: "Escape", key: "Escape", metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: false }, true, true), { type: "stop-placing" });
  assert.deepEqual(resolveEditorShortcut({ code: "Delete", key: "Delete", metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: false }, true, true), { type: "stop-placing" });
  assert.deepEqual(key("Backspace"), { type: "delete-selected" });
  assert.equal(resolveEditorShortcut({ code: "Delete", key: "Delete", metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: false }, false, false), undefined);
  assert.equal(resolveEditorShortcut({ code: "ArrowLeft", key: "ArrowLeft", metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: true }, false, true), undefined);
});

test("editor shortcuts map undo, redo, and logical arrow movement", () => {
  assert.deepEqual(key("KeyZ", { metaKey: true }), { type: "undo" });
  assert.deepEqual(key("KeyZ", { ctrlKey: true, shiftKey: true }), { type: "redo" });
  assert.deepEqual(key("ArrowLeft"), { type: "move-selected", dx: -1, dz: 0 });
  assert.deepEqual(key("ArrowUp"), { type: "move-selected", dx: 0, dz: -1 });
  assert.deepEqual(key("ArrowRight", { shiftKey: true }), { type: "move-selected", dx: 1, dz: 0, step: 4 });
  assert.deepEqual(key("KeyQ"), { type: "rotate-selected", direction: -1 });
  assert.deepEqual(key("KeyR"), { type: "set-transform-mode", mode: "rotate" });
  assert.deepEqual(key("KeyM"), { type: "set-transform-mode", mode: "translate" });
  assert.equal(resolveEditorShortcut({ code: "KeyR", key: "r", metaKey: false, ctrlKey: false, shiftKey: false, targetIsTextEntry: false }, false, false), undefined, "mode keys need a selected object");
  assert.equal(key("KeyR", { metaKey: true }), undefined, "Cmd+R still reloads the page");
  assert.deepEqual(key("KeyL"), { type: "orbit-camera", horizontal: -1, vertical: 0 });
  assert.deepEqual(key("KeyO"), { type: "zoom-camera", direction: -1 });
  assert.deepEqual(key("Tab"), { type: "select-next", direction: 1 });
  assert.deepEqual(key("Tab", { shiftKey: true }), { type: "select-next", direction: -1 });
  assert.deepEqual(key("Home"), { type: "reset-view" });
  assert.deepEqual(key("F1"), { type: "toggle-shortcuts" });
  assert.deepEqual(key("Backslash"), { type: "toggle-panels" });
  assert.equal(key("Backslash", { targetIsTextEntry: true }), undefined, "typing a backslash in a field does not hide the panels");
  assert.deepEqual(resolveEditorShortcut({ code: "Slash", key: "?", metaKey: false, ctrlKey: false, shiftKey: true, targetIsTextEntry: false }, false, true), { type: "toggle-shortcuts" });
  assert.deepEqual(resolveEditorShortcut({ code: "Enter", key: "Enter", metaKey: false, ctrlKey: false, shiftKey: true, targetIsTextEntry: false }, true, true), { type: "place-at-focus", keepPlacing: true });
});

test("editor history coalesces a transform and clears redo after a new edit", () => {
  const initial = snapshot(0);
  const moved = snapshot(0.25);
  const movedAgain = snapshot(0.5);
  const history = new WorldEditorHistory(initial);

  history.begin(initial);
  history.begin(initial);
  assert.equal(history.commit(moved), true);
  assert.equal(history.canUndo, true);
  assert.deepEqual(history.undo(moved)?.layout.areas[0].instances[0].transform.x, 0);
  assert.equal(history.canRedo, true);
  assert.deepEqual(history.redo(initial)?.layout.areas[0].instances[0].transform.x, 0.25);

  history.begin(moved);
  assert.equal(history.commit(movedAgain), true);
  assert.equal(history.canRedo, false);
  assert.deepEqual(history.undo(movedAgain)?.layout.areas[0].instances[0].transform.x, 0.25);
});

test("extractRotationY preserves full-circle yaw past 90 and 180 degrees from TransformControls quaternions", () => {
  const up = new THREE.Vector3(0, 1, 0);
  const obj = new THREE.Object3D();
  for (const deg of [0, 45, 90, 135, 180, -135, -90, -45]) {
    const rad = THREE.MathUtils.degToRad(deg);
    obj.quaternion.setFromAxisAngle(up, rad);
    const extracted = extractRotationY(obj.quaternion);
    assert.ok(Math.abs(extracted - rad) < 1e-9, `expected ${deg}° (${rad}), got ${THREE.MathUtils.radToDeg(extracted)}°`);
  }
});
