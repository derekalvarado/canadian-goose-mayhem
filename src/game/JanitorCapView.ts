import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

function finishMesh(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * The street janitor's green peaked cap as a standalone carryable prop
 * (grounded at y = 0, brim facing +z), matching the silhouette in JanitorModel.
 */
export function createJanitorCapView(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Janitor's cap";

  const capMat = toonMaterial(PALETTE.plaza.awningGreen);
  const bandMat = toonMaterial(PALETTE.green.deep);
  const insideMat = toonMaterial(PALETTE.plaza.iron);

  // Rounded dome matching JanitorModel's crown proportions (scaled slightly tidy for ground/beak scale).
  const crownGeo = new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  crownGeo.scale(0.24, 0.175, 0.22);
  const crown = finishMesh(new THREE.Mesh(crownGeo, capMat));
  crown.position.set(0, 0.022, 0);
  group.add(crown);

  // Thick lower cap band.
  const band = finishMesh(new THREE.Mesh(new THREE.SphereGeometry(1, 20, 10), bandMat));
  band.scale.set(0.244, 0.028, 0.224);
  band.position.set(0, 0.025, 0);
  group.add(band);

  // Peaked visor facing +Z.
  const visor = finishMesh(new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10), capMat));
  visor.scale.set(0.215, 0.022, 0.135);
  visor.position.set(0, 0.026, 0.195);
  visor.rotation.x = 0.06;
  group.add(visor);

  // Little top button on the crown.
  const button = finishMesh(new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), bandMat));
  button.scale.set(1, 0.55, 1);
  button.position.set(0, 0.198, 0);
  group.add(button);

  // Dark inner base disc so the underside looks solid when carried in the goose's beak.
  const lining = finishMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.225, 0.225, 0.012, 18), insideMat));
  lining.position.set(0, 0.012, 0);
  group.add(lining);

  return group;
}
