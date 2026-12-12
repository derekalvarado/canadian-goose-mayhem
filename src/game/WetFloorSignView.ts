import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

function finishMesh(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Folding yellow A-frame "Wet Floor" caution sign with a bold slipping-figure
 * warning icon on both faces and a top carry handle (grounded at y = 0).
 */
export function createWetFloorSignView(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Wet floor sign";

  const yellowMat = toonMaterial(PALETTE.wetFloorSign.yellow);
  const shadeMat = toonMaterial(PALETTE.wetFloorSign.yellowShade);
  const inkMat = toonMaterial(PALETTE.wetFloorSign.ink);

  const tilt = 0.24; // ~14 deg lean per panel for classic A-frame stance
  const panelHeight = 0.62;
  const panelWidth = 0.34;
  const panelThickness = 0.026;

  // Build front (+Z) and back (-Z) angled panels.
  for (const side of [1, -1] as const) {
    const panelGroup = new THREE.Group();
    panelGroup.position.set(0, 0, side * 0.18);
    panelGroup.rotation.x = -side * tilt;

    // Main yellow board (slightly tapered visually by notched feet at the bottom).
    const board = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(panelWidth, panelHeight - 0.06, panelThickness), yellowMat));
    board.position.set(0, 0.06 + (panelHeight - 0.06) / 2, 0);
    panelGroup.add(board);

    // Two little feet at bottom left/right so it reads like a real folding A-frame.
    for (const fx of [-0.125, 0.125]) {
      const foot = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.065, panelThickness), shadeMat));
      foot.position.set(fx, 0.0325, 0);
      panelGroup.add(foot);
    }

    // Carry-handle surround at the top of the board.
    const topBar = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(panelWidth, 0.036, panelThickness), shadeMat));
    topBar.position.set(0, panelHeight + 0.056, 0);
    panelGroup.add(topBar);
    for (const hx of [-0.135, 0.135]) {
      const cheek = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, panelThickness), yellowMat));
      cheek.position.set(hx, panelHeight + 0.015, 0);
      panelGroup.add(cheek);
    }

    // Raised dark caution triangle + slipping person icon on the outward face.
    const faceZ = side * (panelThickness / 2 + 0.004);
    const icon = new THREE.Group();
    icon.position.set(0, 0.36, faceZ);
    if (side < 0) icon.rotation.y = Math.PI;

    // Bold triangle frame (3 bars).
    const triBottom = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.022, 0.008), inkMat));
    triBottom.position.set(0, -0.095, 0);
    icon.add(triBottom);

    const triLeft = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 0.008), inkMat));
    triLeft.position.set(-0.055, 0.0, 0);
    triLeft.rotation.z = -0.5;
    icon.add(triLeft);

    const triRight = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.22, 0.008), inkMat));
    triRight.position.set(0.055, 0.0, 0);
    triRight.rotation.z = 0.5;
    icon.add(triRight);

    // Slipping-person silhouette inside the triangle: tilted head, leaning torso, kicked leg.
    const head = finishMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.008, 10), inkMat));
    head.rotation.x = Math.PI / 2;
    head.position.set(-0.012, 0.032, 0);
    icon.add(head);

    const torso = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.062, 0.008), inkMat));
    torso.position.set(0.002, -0.012, 0);
    torso.rotation.z = 0.42;
    icon.add(torso);

    const kickedLeg = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.016, 0.008), inkMat));
    kickedLeg.position.set(0.035, -0.05, 0);
    kickedLeg.rotation.z = 0.28;
    icon.add(kickedLeg);

    const backLeg = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.016, 0.008), inkMat));
    backLeg.position.set(-0.025, -0.06, 0);
    backLeg.rotation.z = -0.35;
    icon.add(backLeg);

    // Subtle dark text-line stripe below the triangle ("WET FLOOR" graphic feel).
    const stripe = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.022, 0.008), inkMat));
    stripe.position.set(0, -0.155, 0);
    icon.add(stripe);

    const stripe2 = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.016, 0.008), inkMat));
    stripe2.position.set(0, -0.19, 0);
    icon.add(stripe2);

    panelGroup.add(icon);
    group.add(panelGroup);
  }

  // Hinge bridge joining the two panels cleanly at the apex.
  const hinge = finishMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, panelWidth + 0.006, 10), shadeMat));
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.665, 0);
  group.add(hinge);

  return group;
}
