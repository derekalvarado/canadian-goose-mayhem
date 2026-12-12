import * as THREE from "three";
import { PALETTE } from "./palette.ts";
import { toonMaterial } from "./toonMaterial.ts";

function finishMesh(mesh: THREE.Mesh): THREE.Mesh {
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Cartoon 3-petal splayed banana peel resting on the ground (y = 0),
 * proportioned to read clearly from the overhead game camera.
 */
export function createBananaPeelView(): THREE.Group {
  const group = new THREE.Group();
  group.name = "Banana peel";

  const outerMat = toonMaterial(PALETTE.banana.yellow);
  const shadeMat = toonMaterial(PALETTE.banana.yellowShade);
  const innerMat = toonMaterial(PALETTE.banana.inner);
  const tipMat = toonMaterial(PALETTE.banana.tip);

  // Central stem hub at the top where the three petals meet.
  const hub = finishMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.036, 0.055, 8), outerMat));
  hub.position.set(0, 0.138, 0);
  group.add(hub);

  const stem = finishMesh(new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.042, 7), tipMat));
  stem.position.set(0.004, 0.178, 0.002);
  stem.rotation.z = -0.18;
  group.add(stem);

  // Build 3 arched splayed petals around Y; one slightly wider/longer for organic silhouette.
  const petalAngles = [0.2, (Math.PI * 2) / 3 + 0.12, (Math.PI * 4) / 3 + 0.28];
  const petalReaches = [0.185, 0.175, 0.168];

  for (let i = 0; i < 3; i += 1) {
    const petal = new THREE.Group();
    petal.rotation.y = petalAngles[i];
    const reach = petalReaches[i];

    // Upper shoulder arching out from the stem hub.
    const upper = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.02, 0.092), outerMat));
    upper.position.set(0, 0.112, 0.048);
    upper.rotation.x = 0.62;
    petal.add(upper);

    // Mid-petal curving down toward the paving.
    const mid = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.02, 0.105), outerMat));
    mid.position.set(0, 0.05, 0.112);
    mid.rotation.x = 0.56;
    petal.add(mid);

    // Pale inner lining visible on the underside/edges of the arch.
    const inner = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.012, 0.1), innerMat));
    inner.position.set(0, 0.041, 0.108);
    inner.rotation.x = 0.56;
    petal.add(inner);

    // Flat lower flap resting on the ground and curling slightly up at the tip.
    const foot = finishMesh(new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.016, 0.088), shadeMat));
    foot.position.set(0, 0.01, reach);
    foot.rotation.x = -0.14;
    petal.add(foot);

    // Dark brown banana tip at the curled end.
    const tip = finishMesh(new THREE.Mesh(new THREE.SphereGeometry(0.018, 7, 6), tipMat));
    tip.scale.set(1.25, 0.65, 1.15);
    tip.position.set(0, 0.018, reach + 0.044);
    petal.add(tip);

    group.add(petal);
  }

  return group;
}
