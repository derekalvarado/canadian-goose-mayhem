import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

/**
 * Detached iron fence bar from the fermentation tank: lies flat on the paving
 * when dropped and is carried horizontally across the goose's beak like a stick.
 */
export function createTankFenceBarView(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Loose fence bar";

  const iron = toonMaterial(PALETTE.breweryTank.railing);

  // Main 1.38 m iron baluster lying along the Z axis so it rests cleanly on y = 0.
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.052, 1.38), iron);
  bar.name = "Iron bar";
  bar.position.set(0, 0.028, 0);
  bar.castShadow = true;
  bar.receiveShadow = true;
  group.add(bar);

  // Bent bottom-rail bracket stub that snapped off with the bar.
  const foot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), iron);
  foot.name = "Bent bottom bracket";
  foot.position.set(0.02, 0.032, 0.62);
  foot.rotation.y = 0.22;
  foot.castShadow = true;
  foot.receiveShadow = true;
  group.add(foot);

  // Small top weld-tab stub where it pulled out of the top rail.
  const topTab = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.05), iron);
  topTab.name = "Top tab";
  topTab.position.set(0, 0.03, -0.68);
  topTab.castShadow = true;
  group.add(topTab);

  return group;
}
