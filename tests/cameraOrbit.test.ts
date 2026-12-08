import assert from "node:assert/strict";
import test from "node:test";
import { CameraCornerOrbit, shortestAngleDelta, type OrbitPoint } from "../src/game/cameraOrbit.ts";
import { CameraModeDirector, CameraTrackDirector } from "../src/game/cameraDirector.ts";
import type { CameraBehaviorZone, CameraTrack } from "../src/game/cameraTrack.ts";
import {
  CANONICAL_WORLD_LAYOUT,
  CENTRAL_PLAZA_AREA_ID,
  COFFEE_SHOP_AREA_ID,
  TRIMBLE_GALLERY_AREA_ID,
  cloneWorldLayout,
  getWorldArea,
  resolveAreaCameraMode,
  serializeWorldLayout,
  validateWorldLayout,
} from "../src/game/worldLayout.ts";

const FOCUS: OrbitPoint = { x: 0, y: 0.55, z: 0 };

/** Blocks any sightline whose camera yaw falls inside the given [minYaw, maxYaw] wedge. */
function blockedWedge(minYaw: number, maxYaw: number): (camera: OrbitPoint, focus: OrbitPoint) => boolean {
  return (camera, focus) => {
    const yaw = Math.atan2(camera.x - focus.x, camera.z - focus.z);
    return yaw >= minYaw && yaw <= maxYaw;
  };
}

test("camera stays at its starting angle when the view is clear", () => {
  const orbit = new CameraCornerOrbit(0, 10, 10);
  for (let frame = 0; frame < 60; frame += 1) {
    orbit.update(FOCUS, 1 / 60, () => false);
  }
  assert.equal(orbit.yaw, 0);
});

test("camera swings smoothly around an obstacle and stays at the new angle once clear", () => {
  const orbit = new CameraCornerOrbit(0, 10, 10);
  // A wall blocks angles from -0.2 rad to +1.0 rad (so swinging negative is the shorter way around).
  const wall = blockedWedge(-0.2, 1.0);

  // Brief 1-frame flicker does not immediately start a swing.
  orbit.update(FOCUS, 1 / 60, wall);
  assert.equal(orbit.yaw, 0);

  // Holding behind the wall initiates a smooth swing (not an instant snap).
  let pose = orbit.update(FOCUS, 0.1, wall);
  assert.ok(pose.yaw < 0, "swings toward the shorter clear side");
  assert.ok(pose.yaw > -0.3, "glides smoothly instead of snapping");

  for (let frame = 0; frame < 180; frame += 1) {
    pose = orbit.update(FOCUS, 1 / 60, wall);
  }
  assert.ok(!wall(pose, FOCUS), "settles at an unobstructed angle");
  const settledYaw = pose.yaw;

  // Once the goose moves back into the open, the camera stays at the new angle.
  for (let frame = 0; frame < 120; frame += 1) {
    pose = orbit.update(FOCUS, 1 / 60, () => false);
  }
  assert.ok(Math.abs(shortestAngleDelta(settledYaw, pose.yaw)) < 1e-6, "stays at the new angle in open space");
});

test("camera clears a corner with breathing room instead of hugging the wall edge", () => {
  const orbit = new CameraCornerOrbit(0, 10, 10);
  // Wall blocks [-0.1, 1.2]; -15° (-0.26) is barely clear on the edge, -30° (-0.52) has clear neighbors on both sides.
  const wall = blockedWedge(-0.1, 1.2);
  const pose = orbit.snap(FOCUS, wall);
  assert.ok(!wall(pose, FOCUS));
  assert.ok(pose.yaw < -0.35, "steps past the corner edge into open view");
});

test("camera holds steady instead of spinning when completely surrounded", () => {
  const orbit = new CameraCornerOrbit(0.5, 10, 10);
  for (let frame = 0; frame < 60; frame += 1) {
    orbit.update(FOCUS, 1 / 60, () => true);
  }
  assert.equal(orbit.yaw, 0.5);
});

test("fixed mode ignores walls and glides smoothly back to the default angle", () => {
  const orbit = new CameraCornerOrbit(0.75, 10, 10);
  orbit.setYaw(-1.0);
  let pose = orbit.update(FOCUS, 1 / 60, () => true, undefined, undefined, "fixed");
  assert.ok(pose.yaw > -1.0 && pose.yaw < 0.75, "glides smoothly toward the default angle");
  for (let frame = 0; frame < 240; frame += 1) {
    pose = orbit.update(FOCUS, 1 / 60, () => true, undefined, undefined, "fixed");
  }
  assert.ok(Math.abs(shortestAngleDelta(0.75, pose.yaw)) < 0.02, "settles at the default angle despite blocking walls");
});

test("follow-behind mode drifts gently behind steady travel, stays calm on quick turns and U-turns, and still dodges walls", () => {
  // Camera starts at yaw = 0 (at +Z looking toward -Z).
  const orbit = new CameraCornerOrbit(0, 10, 10);

  // Brief sideways twitch does not yank the camera.
  orbit.update(FOCUS, 0.05, () => false, undefined, undefined, "follow-behind", { x: 3, z: 0 });
  assert.equal(orbit.yaw, 0, "ignores brief turns");

  // Running straight back toward the camera (+Z) stays calm instead of whipping 180°.
  for (let frame = 0; frame < 90; frame += 1) {
    orbit.update(FOCUS, 1 / 60, () => false, undefined, undefined, "follow-behind", { x: 0, z: 3 });
  }
  assert.equal(orbit.yaw, 0, "stays calm on a straight U-turn toward the camera");

  // Steady sideways travel (+X) gently drifts the camera behind the goose (toward -X, yaw = -π/2).
  let pose = orbit.update(FOCUS, 1 / 60, () => false, undefined, undefined, "follow-behind", { x: 3, z: 0 });
  for (let frame = 0; frame < 180; frame += 1) {
    pose = orbit.update(FOCUS, 1 / 60, () => false, undefined, undefined, "follow-behind", { x: 3, z: 0 });
  }
  assert.ok(pose.yaw < -1.0 && pose.yaw > -Math.PI, "drifts behind steady sideways travel");

  // If a wall blocks the view, obstacle avoidance still swings clear.
  const wall = blockedWedge(-Math.PI, -0.5);
  for (let frame = 0; frame < 180; frame += 1) {
    pose = orbit.update(FOCUS, 1 / 60, wall, undefined, undefined, "follow-behind", { x: 0, z: 0 });
  }
  assert.ok(!wall(pose, FOCUS), "still clears blocking walls");
});

test("behavior-only camera zones override the area default with edge hysteresis", () => {
  const patioZone: CameraBehaviorZone = {
    id: "patio",
    label: "Patio",
    mode: "fixed",
    zone: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }],
  };
  const modes = new CameraModeDirector("corner-swing", [patioZone]);
  assert.equal(modes.snap(-5, 5), "corner-swing");
  assert.equal(modes.update(5, 5), "fixed");
  assert.equal(modes.zoneId, "patio");
  assert.equal(modes.update(10.8, 5), "fixed", "stepping just over the border keeps the zone");
  assert.equal(modes.update(15, 5), "corner-swing", "well outside, returns to the area default");
  assert.equal(modes.zoneId, undefined);
});

test("per-area camera modes and behavior zones survive saving and loading, with sensible defaults", () => {
  const layout = cloneWorldLayout(CANONICAL_WORLD_LAYOUT);
  assert.equal(resolveAreaCameraMode(getWorldArea(layout, CENTRAL_PLAZA_AREA_ID)), "corner-swing");
  assert.equal(resolveAreaCameraMode(getWorldArea(layout, COFFEE_SHOP_AREA_ID)), "fixed");
  assert.equal(resolveAreaCameraMode(getWorldArea(layout, TRIMBLE_GALLERY_AREA_ID)), "fixed");

  // Older drafts with cameraMode omitted still resolve to outdoor corner-swing and indoor fixed.
  const plaza = getWorldArea(layout, CENTRAL_PLAZA_AREA_ID);
  const gallery = getWorldArea(layout, TRIMBLE_GALLERY_AREA_ID);
  delete plaza.cameraMode;
  delete gallery.cameraMode;
  assert.equal(resolveAreaCameraMode(plaza), "corner-swing");
  assert.equal(resolveAreaCameraMode(gallery), "fixed");

  // Explicit mode and behavior zones round-trip cleanly.
  plaza.cameraMode = "follow-behind";
  plaza.cameraZones = [{ id: "patio", label: "Patio", mode: "fixed", zone: [{ x: 0, z: 0 }, { x: 5, z: 0 }, { x: 5, z: 5 }] }];
  const reloaded = validateWorldLayout(JSON.parse(serializeWorldLayout(layout)));
  const reloadedPlaza = getWorldArea(reloaded, CENTRAL_PLAZA_AREA_ID);
  assert.equal(reloadedPlaza.cameraMode, "follow-behind");
  assert.deepEqual(reloadedPlaza.cameraZones, plaza.cameraZones);
});

test("hybrid director hands off smoothly between a zoned track and the automatic corner camera", () => {
  const zoneTrack: CameraTrack = {
    id: "alley",
    label: "Alley",
    points: [{ x: 20, y: 12, z: 0, zoom: 1.2 }, { x: 20, y: 12, z: 10, zoom: 1.2 }],
    zone: [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }],
  };
  const director = new CameraTrackDirector([zoneTrack]);
  const orbit = new CameraCornerOrbit(0, 10, 10);

  // Start inside the zoned track.
  const inside = director.snap(5, 5, () => ({ ...orbit.snap({ x: 5, y: 0.55, z: 5 }), zoom: 1 }));
  assert.equal(director.activeTrackId, "alley");
  assert.equal(inside.x, 20);

  // Walk well outside the zone: director hands off to the automatic orbit camera, seeded from the track's angle, and glides smoothly.
  let seededFromTrack = false;
  let pose = inside;
  for (let frame = 0; frame < 120; frame += 1) {
    pose = director.update(-10, 5, 1 / 60, 3, 1.0, (leavingTrack) => {
      if (leavingTrack) {
        seededFromTrack = true;
        orbit.setYaw(Math.atan2(leavingTrack.x - -10, leavingTrack.z - 5));
      }
      const next = orbit.update({ x: -10, y: 0.55, z: 5 }, 1 / 60, () => false);
      return { x: next.x, y: next.y, z: next.z, zoom: 1 };
    });
  }
  assert.equal(director.activeTrackId, undefined);
  assert.ok(seededFromTrack, "orbit camera adopts the track's viewing angle on exit");
  assert.ok(!director.blending);
  assert.ok(Math.abs(pose.zoom - 1) < 0.01);
});
