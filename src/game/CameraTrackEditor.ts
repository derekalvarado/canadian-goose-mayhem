import * as THREE from "three";
import type { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { TransformControls } from "three/addons/controls/TransformControls.js";
import { cameraDirectorPose, chooseCameraBehaviorZone, fallbackCameraTrack } from "./cameraDirector.ts";
import {
  CAMERA_BASE_FOV,
  CAMERA_FOCUS_HEIGHT,
  CAMERA_MODE_LABELS,
  CAMERA_MODES,
  CAMERA_PLAY_ZOOM,
  CAMERA_TRACK_MAX_ZOOM,
  CAMERA_TRACK_MIN_ZOOM,
  clampCameraTrackPoint,
  SampledCameraTrack,
  type CameraBehaviorZone,
  type CameraMode,
  type CameraTrack,
  type CameraTrackPoint,
} from "./cameraTrack.ts";
import { resolveAreaCameraMode, type WorldArea } from "./worldLayout.ts";
import { getWorldGroundHeight } from "./worldLevel.ts";

const SNAP = 0.25;
const TRACK_COLORS = [0xb9a6ff, 0x7fd6c2, 0xf2a37a, 0x9fd36b, 0xf07fb0, 0x8cc4f2];
const SELECTED_COLOR = 0xf1d38b;
const NEW_TRACK_HEIGHT = 12;
const NEW_ZONE_HALF_SIZE = 8;
const ZONE_Y = 0.15;

type ItemTarget = { itemKind: "track"; itemIndex: number } | { itemKind: "zone"; itemIndex: number };
type Selection = { kind: "point" | "corner"; index: number };
type MarkerTag = ItemTarget & Selection;

export interface CameraTrackEditorHost {
  readonly area: WorldArea;
  mutate(message: string, change: () => void): void;
  setStatus(message: string, error?: boolean): void;
}

function editorOnly(object: THREE.Object3D): void {
  object.traverse((node) => { node.userData.editorIgnore = true; node.renderOrder = 30; });
}
function snap(value: number): number { return Math.round(value / SNAP) * SNAP; }
function paletteColor(index: number): number { return TRACK_COLORS[index % TRACK_COLORS.length]; }
function populateModeSelect(select: HTMLSelectElement): void {
  select.replaceChildren(...CAMERA_MODES.map((mode) => {
    const option = document.createElement("option");
    option.value = mode;
    option.textContent = CAMERA_MODE_LABELS[mode];
    return option;
  }));
}

/**
 * Builder mode for an area's camera settings: the area's default camera mode,
 * hand-placed sky camera tracks, and behavior-only ground zones. A stand-in
 * goose previews which track or camera mode the player would get anywhere.
 */
export class CameraTrackEditor {
  readonly tools = document.createElement("div");
  active = false;
  private readonly helpers = new THREE.Group();
  private readonly shapes = new THREE.Group();
  private readonly markers: THREE.Mesh[] = [];
  private readonly markerGeometry = new THREE.SphereGeometry(0.85, 18, 14);
  private readonly cornerGeometry = new THREE.CylinderGeometry(0.7, 0.7, 0.25, 20);
  private readonly previewCamera = new THREE.PerspectiveCamera(CAMERA_BASE_FOV / CAMERA_PLAY_ZOOM, 1, 0.5, 20);
  private readonly previewHelper = new THREE.CameraHelper(this.previewCamera);
  private readonly sightLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ depthTest: false, transparent: true }));
  private readonly standIn = new THREE.Vector3();
  private readonly fallbackStandIn = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  private itemTarget: ItemTarget = { itemKind: "track", itemIndex: 0 };
  private selection: Selection = { kind: "point", index: 0 };
  private zoomBefore?: number;
  private savedView?: { position: THREE.Vector3; target: THREE.Vector3; fov: number };
  private readonly defaultModeSelect = document.createElement("select");
  private readonly itemSelect = document.createElement("select");
  private readonly nameInput = document.createElement("input");
  private readonly zoneModeLabel = document.createElement("label");
  private readonly zoneModeSelect = document.createElement("select");
  private readonly zoneLabel = document.createElement("p");
  private readonly zoneButton: HTMLButtonElement;
  private readonly zoneButtonRow: HTMLDivElement;
  private readonly selectionLabel = document.createElement("p");
  private readonly heightInput = document.createElement("input");
  private readonly zoomInput = document.createElement("input");
  private readonly zoomValue = document.createElement("span");
  private readonly addButton: HTMLButtonElement;
  private readonly deleteButton: HTMLButtonElement;
  private readonly deleteItemButton: HTMLButtonElement;
  private readonly lookButton: HTMLButtonElement;
  private readonly lookButtonRow: HTMLDivElement;
  private readonly previewLabel = document.createElement("p");
  private readonly itemTools = document.createElement("div");
  private readonly pointFields = document.createElement("div");
  private readonly camera: THREE.PerspectiveCamera;
  private readonly transform: TransformControls;
  private readonly orbit: OrbitControls;
  private readonly host: CameraTrackEditorHost;
  private readonly goose: THREE.Object3D;

  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera, transform: TransformControls, orbit: OrbitControls, host: CameraTrackEditorHost, goose?: THREE.Object3D) {
    this.camera = camera; this.transform = transform; this.orbit = orbit; this.host = host;
    this.goose = goose ?? this.fallbackStandIn;
    if (!goose) { this.fallbackStandIn.visible = false; scene.add(this.fallbackStandIn); }
    (this.previewHelper.material as THREE.LineBasicMaterial).depthTest = false;
    this.helpers.add(this.shapes, this.previewHelper, this.sightLine);
    editorOnly(this.helpers);
    this.helpers.visible = false;
    scene.add(this.helpers);
    this.zoneButton = this.button("Add zone", () => this.toggleZone());
    this.zoneButtonRow = this.row(this.zoneButton);
    this.addButton = this.button("Add point", () => this.addToSelection());
    this.deleteButton = this.button("Delete point", () => this.deleteSelected());
    this.deleteItemButton = this.button("Delete", () => this.deleteItem());
    this.lookButton = this.button("Look through camera", () => this.toggleLook());
    this.lookButtonRow = this.row(this.lookButton);
    this.buildTools();
  }

  get looking(): boolean { return this.savedView !== undefined; }
  private get tracks(): CameraTrack[] { return this.host.area.cameraTracks ?? []; }
  private get zones(): CameraBehaviorZone[] { return this.host.area.cameraZones ?? []; }
  private get track(): CameraTrack | undefined { return this.itemTarget.itemKind === "track" ? this.tracks[this.itemTarget.itemIndex] : undefined; }
  private get behaviorZone(): CameraBehaviorZone | undefined { return this.itemTarget.itemKind === "zone" ? this.zones[this.itemTarget.itemIndex] : undefined; }

  private button(text: string, handler: () => void): HTMLButtonElement { const button = document.createElement("button"); button.type = "button"; button.textContent = text; button.addEventListener("click", handler); return button; }
  private row(...children: HTMLElement[]): HTMLDivElement { const row = document.createElement("div"); row.className = `plaza-editor__actions${children.length === 1 ? " plaza-editor__actions--single" : ""}`; row.append(...children); return row; }

  private buildTools(): void {
    this.tools.className = "plaza-editor__track"; this.tools.hidden = true;
    const defaultModeLabel = document.createElement("label");
    defaultModeLabel.textContent = "Default camera";
    populateModeSelect(this.defaultModeSelect);
    this.defaultModeSelect.addEventListener("change", () => {
      const mode = this.defaultModeSelect.value as CameraMode;
      this.host.mutate(`Default camera set to ${CAMERA_MODE_LABELS[mode]}.`, () => {
        this.host.area.cameraMode = mode;
        this.refresh();
      });
    });
    defaultModeLabel.append(this.defaultModeSelect);

    const itemLabel = document.createElement("label"); itemLabel.textContent = "Track or mode zone"; itemLabel.append(this.itemSelect);
    this.itemSelect.addEventListener("change", () => {
      const [itemKind, rawIndex] = this.itemSelect.value.split(":");
      const itemIndex = Number(rawIndex);
      if (itemKind === "track" || itemKind === "zone") {
        this.itemTarget = { itemKind, itemIndex };
        this.selection = { kind: itemKind === "zone" ? "corner" : "point", index: 0 };
        this.refresh();
      }
    });

    const nameLabel = document.createElement("label"); nameLabel.textContent = "Name"; nameLabel.append(this.nameInput);
    this.nameInput.type = "text"; this.nameInput.maxLength = 60; this.nameInput.addEventListener("change", this.commitName);

    this.zoneModeLabel.textContent = "Zone camera mode";
    populateModeSelect(this.zoneModeSelect);
    this.zoneModeSelect.addEventListener("change", () => {
      const zone = this.behaviorZone; if (!zone) return;
      const mode = this.zoneModeSelect.value as CameraMode;
      this.host.mutate(`Zone camera set to ${CAMERA_MODE_LABELS[mode]}.`, () => { zone.mode = mode; this.refresh(); });
    });
    this.zoneModeLabel.append(this.zoneModeSelect);

    this.zoneLabel.className = "plaza-editor__track-point";
    this.selectionLabel.className = "plaza-editor__track-point";
    this.previewLabel.className = "plaza-editor__track-point";
    this.pointFields.className = "plaza-editor__track-fields";
    const height = document.createElement("label"); height.textContent = "Height";
    this.heightInput.type = "number"; this.heightInput.step = "0.5"; this.heightInput.addEventListener("change", this.commitHeight);
    const unit = document.createElement("span"); unit.className = "plaza-editor__suffix"; unit.textContent = "m"; height.append(this.heightInput, unit);
    const zoom = document.createElement("label"); zoom.textContent = "Zoom ";
    this.zoomInput.type = "range"; this.zoomInput.min = String(CAMERA_TRACK_MIN_ZOOM * 100); this.zoomInput.max = String(CAMERA_TRACK_MAX_ZOOM * 100); this.zoomInput.step = "5";
    this.zoomInput.addEventListener("input", this.previewZoom); this.zoomInput.addEventListener("change", this.commitZoom);
    this.zoomValue.className = "plaza-editor__track-zoom-value"; zoom.append(this.zoomValue, this.zoomInput);
    this.pointFields.append(height, zoom);
    this.itemTools.append(
      nameLabel,
      this.zoneModeLabel,
      this.zoneLabel,
      this.zoneButtonRow,
      this.selectionLabel,
      this.row(this.button("Previous", () => this.step(-1)), this.button("Next", () => this.step(1))),
      this.pointFields,
      this.row(this.addButton, this.deleteButton),
      this.lookButtonRow,
    );
    const help = document.createElement("p"); help.className = "plaza-editor__help";
    help.textContent = "Pick the area's default camera above, or add hand-placed tracks and mode zones. Click a ball or zone corner to drag it. Click the ground to move the stand-in goose and see which camera the player gets.";
    this.tools.append(
      defaultModeLabel,
      itemLabel,
      this.row(this.button("New track", () => this.newTrack()), this.button("New mode zone", () => this.newBehaviorZone())),
      this.row(this.deleteItemButton),
      this.itemTools,
      this.previewLabel,
      help,
    );
  }

  setActive(active: boolean): void {
    if (this.active === active) return;
    if (!active && this.looking) this.toggleLook();
    this.active = active; this.tools.hidden = !active; this.helpers.visible = active; this.goose.visible = active;
    if (active) {
      this.standIn.set(this.orbit.target.x, 0, this.orbit.target.z);
      this.transform.setMode("translate"); this.transform.showX = true; this.transform.showZ = true;
      this.refresh();
    } else {
      this.transform.detach();
    }
  }

  private clampTarget(): void {
    if (this.itemTarget.itemKind === "track") {
      if (this.tracks.length > 0) {
        this.itemTarget.itemIndex = Math.min(Math.max(this.itemTarget.itemIndex, 0), this.tracks.length - 1);
      } else if (this.zones.length > 0) {
        this.itemTarget = { itemKind: "zone", itemIndex: 0 };
        this.selection = { kind: "corner", index: 0 };
      } else {
        this.itemTarget = { itemKind: "track", itemIndex: 0 };
      }
    } else if (this.zones.length > 0) {
      this.itemTarget.itemIndex = Math.min(Math.max(this.itemTarget.itemIndex, 0), this.zones.length - 1);
    } else if (this.tracks.length > 0) {
      this.itemTarget = { itemKind: "track", itemIndex: 0 };
      this.selection = { kind: "point", index: 0 };
    } else {
      this.itemTarget = { itemKind: "track", itemIndex: 0 };
    }
  }

  private colorIndexFor(target: ItemTarget): number {
    return target.itemKind === "track" ? target.itemIndex : this.tracks.length + target.itemIndex;
  }

  private isTargetCurrent(target: ItemTarget): boolean {
    return target.itemKind === this.itemTarget.itemKind && target.itemIndex === this.itemTarget.itemIndex;
  }

  /** Rebuild visuals and fields from the area data, e.g. after undo or switching areas. */
  refresh(): void {
    this.defaultModeSelect.value = resolveAreaCameraMode(this.host.area);
    const tracks = this.tracks;
    const zones = this.zones;
    this.clampTarget();
    const fallback = fallbackCameraTrack(tracks);
    const options: HTMLOptionElement[] = [];
    tracks.forEach((track, index) => {
      const option = document.createElement("option");
      option.value = `track:${index}`;
      option.textContent = `Track · ${track.label} (${track.zone ? "its zone" : track === fallback ? "everywhere else" : "unused"})`;
      options.push(option);
    });
    zones.forEach((zone, index) => {
      const option = document.createElement("option");
      option.value = `zone:${index}`;
      option.textContent = `Zone · ${zone.label} (${CAMERA_MODE_LABELS[zone.mode]})`;
      options.push(option);
    });
    this.itemSelect.replaceChildren(...options);
    const hasItems = options.length > 0;
    this.itemSelect.disabled = !hasItems;
    this.deleteItemButton.disabled = !hasItems;
    if (hasItems) this.itemSelect.value = `${this.itemTarget.itemKind}:${this.itemTarget.itemIndex}`;

    for (const marker of this.markers) marker.removeFromParent();
    this.markers.length = 0;

    tracks.forEach((track, trackIndex) => {
      const target: ItemTarget = { itemKind: "track", itemIndex: trackIndex };
      const color = paletteColor(this.colorIndexFor(target));
      const current = this.isTargetCurrent(target);
      track.points.forEach((point, index) => {
        const marker = new THREE.Mesh(this.markerGeometry, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 1 : 0.45 }));
        marker.position.set(point.x, point.y, point.z);
        marker.userData.trackMarker = { ...target, kind: "point", index } satisfies MarkerTag;
        const drop = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -point.y, 0)]), new THREE.LineDashedMaterial({ color, dashSize: 0.5, gapSize: 0.4, transparent: true, opacity: current ? 0.55 : 0.25 }));
        drop.computeLineDistances(); marker.add(drop);
        editorOnly(marker); this.markers.push(marker); this.helpers.add(marker);
      });
      track.zone?.forEach((corner, index) => {
        const marker = new THREE.Mesh(this.cornerGeometry, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 1 : 0.45 }));
        marker.position.set(corner.x, ZONE_Y, corner.z);
        marker.userData.trackMarker = { ...target, kind: "corner", index } satisfies MarkerTag;
        editorOnly(marker); this.markers.push(marker); this.helpers.add(marker);
      });
    });

    zones.forEach((zone, zoneIndex) => {
      const target: ItemTarget = { itemKind: "zone", itemIndex: zoneIndex };
      const color = paletteColor(this.colorIndexFor(target));
      const current = this.isTargetCurrent(target);
      zone.zone.forEach((corner, index) => {
        const marker = new THREE.Mesh(this.cornerGeometry, new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 1 : 0.45 }));
        marker.position.set(corner.x, ZONE_Y, corner.z);
        marker.userData.trackMarker = { ...target, kind: "corner", index } satisfies MarkerTag;
        editorOnly(marker); this.markers.push(marker); this.helpers.add(marker);
      });
    });

    this.rebuildShapes();
    this.updateSelection();
  }

  /** Handles a click in the world while this mode is active. */
  handleClick(raycaster: THREE.Raycaster, ground: THREE.Vector3 | undefined): void {
    if (!this.looking) {
      const hit = raycaster.intersectObjects(this.markers, false)[0];
      if (hit) {
        const tag = hit.object.userData.trackMarker as MarkerTag;
        const switching = tag.itemKind !== this.itemTarget.itemKind || tag.itemIndex !== this.itemTarget.itemIndex;
        this.itemTarget = { itemKind: tag.itemKind, itemIndex: tag.itemIndex };
        this.selection = { kind: tag.kind, index: tag.index };
        if (switching) this.refresh(); else this.updateSelection();
        return;
      }
    }
    if (ground) { this.standIn.set(ground.x, 0, ground.z); this.updatePreview(); }
  }

  private isSelected(tag: MarkerTag): boolean {
    return this.isTargetCurrent(tag) && tag.kind === this.selection.kind && tag.index === this.selection.index;
  }

  private selectedMarker(): THREE.Mesh | undefined { return this.markers.find((marker) => this.isSelected(marker.userData.trackMarker as MarkerTag)); }

  /** Called while the gizmo drags the selected ball or zone corner. */
  onTransformChange(): void {
    const marker = this.selectedMarker();
    if (!marker) return;
    if (this.itemTarget.itemKind === "zone") {
      const corner = this.behaviorZone?.zone[this.selection.index]; if (!corner) return;
      corner.x = snap(marker.position.x); corner.z = snap(marker.position.z);
      marker.position.set(corner.x, ZONE_Y, corner.z);
      this.rebuildShapes();
      return;
    }
    const track = this.track; if (!track) return;
    if (this.selection.kind === "corner") {
      const corner = track.zone?.[this.selection.index]; if (!corner) return;
      corner.x = snap(marker.position.x); corner.z = snap(marker.position.z);
      marker.position.set(corner.x, ZONE_Y, corner.z);
    } else {
      const point = track.points[this.selection.index]; if (!point) return;
      point.x = snap(marker.position.x); point.y = snap(marker.position.y); point.z = snap(marker.position.z);
      clampCameraTrackPoint(point);
      marker.position.set(point.x, point.y, point.z);
      const drop = marker.children[0] as THREE.Line;
      drop.geometry.setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, -point.y, 0)]); drop.computeLineDistances();
      this.heightInput.value = point.y.toFixed(1);
    }
    this.rebuildShapes();
  }

  private selectionCount(): number {
    if (this.itemTarget.itemKind === "zone") return this.behaviorZone?.zone.length ?? 0;
    const track = this.track; if (!track) return 0;
    return this.selection.kind === "corner" ? track.zone?.length ?? 0 : track.points.length;
  }

  private step(direction: number): void {
    const count = this.selectionCount(); if (count === 0) return;
    this.selection = { kind: this.selection.kind, index: (this.selection.index + direction + count) % count };
    this.updateSelection();
  }

  private updateSelection(): void {
    const zone = this.behaviorZone;
    const track = this.track;
    if (zone) this.selection.kind = "corner";
    else if (this.selection.kind === "corner" && !track?.zone) this.selection = { kind: "point", index: 0 };
    this.selection.index = Math.min(this.selection.index, Math.max(this.selectionCount() - 1, 0));

    for (const marker of this.markers) {
      const tag = marker.userData.trackMarker as MarkerTag;
      (marker.material as THREE.MeshBasicMaterial).color.setHex(this.isSelected(tag) ? SELECTED_COLOR : paletteColor(this.colorIndexFor(tag)));
    }

    this.itemTools.hidden = !track && !zone;
    if (!track && !zone) {
      this.transform.detach();
      this.updatePreview();
      return;
    }

    if (zone) {
      this.nameInput.value = zone.label;
      this.zoneModeLabel.hidden = false;
      this.zoneModeSelect.value = zone.mode;
      this.zoneLabel.hidden = false;
      this.zoneLabel.textContent = "Switches the camera behavior while the goose is inside this zone.";
      this.zoneButtonRow.hidden = true;
      this.pointFields.hidden = true;
      this.lookButtonRow.hidden = true;
      this.addButton.textContent = "Add corner";
      this.deleteButton.textContent = "Delete corner";
      this.selectionLabel.textContent = `Zone corner ${this.selection.index + 1} of ${zone.zone.length}`;
      this.transform.showY = false;
    } else if (track) {
      this.nameInput.value = track.label;
      this.zoneModeLabel.hidden = true;
      this.zoneLabel.hidden = false;
      const fallback = fallbackCameraTrack(this.tracks);
      this.zoneLabel.textContent = track.zone ? "Used while the goose is inside this track's zone."
        : track === fallback ? "No zone: used everywhere outside the other tracks' zones."
          : "No zone, and another track already covers everywhere else, so this one is never used. Give it a zone.";
      this.zoneButtonRow.hidden = false;
      this.zoneButton.textContent = track.zone ? "Remove zone" : "Add zone";
      this.lookButtonRow.hidden = false;
      const corner = this.selection.kind === "corner";
      this.pointFields.hidden = corner;
      this.addButton.textContent = corner ? "Add corner" : "Add point";
      this.deleteButton.textContent = corner ? "Delete corner" : "Delete point";
      this.selectionLabel.textContent = corner ? `Zone corner ${this.selection.index + 1} of ${track.zone?.length ?? 0}` : `Point ${this.selection.index + 1} of ${track.points.length}`;
      if (!corner) {
        const point = track.points[this.selection.index];
        this.heightInput.value = point.y.toFixed(1);
        this.zoomInput.value = String(Math.round(point.zoom * 100)); this.zoomValue.textContent = `${Math.round(point.zoom * 100)}%`;
      }
      // Zone corners sit on the ground, so they only slide sideways.
      this.transform.showY = !corner;
    }

    const marker = this.selectedMarker();
    if (this.active && !this.looking && marker) this.transform.attach(marker); else this.transform.detach();
    this.updatePreview();
  }

  private addZonePolygon(corners: readonly { x: number; z: number }[], color: number, current: boolean): void {
    if (corners.length < 3) return;
    // The shape is drawn flat in x/y, then laid on the ground (shape y becomes world -z).
    const shape = new THREE.Shape(corners.map((corner) => new THREE.Vector2(corner.x, -corner.z)));
    const fill = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 0.22 : 0.1, side: THREE.DoubleSide }));
    fill.rotation.x = -Math.PI / 2; fill.position.y = ZONE_Y;
    const outline = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(corners.map((corner) => new THREE.Vector3(corner.x, ZONE_Y, corner.z))), new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 0.9 : 0.4 }));
    this.shapes.add(fill, outline);
  }

  private rebuildShapes(): void {
    for (const child of [...this.shapes.children]) {
      child.removeFromParent();
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) child.geometry.dispose();
    }
    this.tracks.forEach((track, trackIndex) => {
      const target: ItemTarget = { itemKind: "track", itemIndex: trackIndex };
      const color = paletteColor(this.colorIndexFor(target));
      const current = this.isTargetCurrent(target);
      if (track.points.length >= 2) {
        const samples = new SampledCameraTrack(track).samples.map((sample) => new THREE.Vector3(sample.x, sample.y, sample.z));
        this.shapes.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(samples), samples.length * 2, 0.18, 8, false), new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true, opacity: current ? 0.85 : 0.35 })));
      }
      if (track.zone) this.addZonePolygon(track.zone, color, current);
    });
    this.zones.forEach((zone, zoneIndex) => {
      const target: ItemTarget = { itemKind: "zone", itemIndex: zoneIndex };
      this.addZonePolygon(zone.zone, paletteColor(this.colorIndexFor(target)), this.isTargetCurrent(target));
    });
    editorOnly(this.shapes);
    this.updatePreview();
  }

  private focusPoint(): THREE.Vector3 {
    const ground = getWorldGroundHeight(this.host.area, this.standIn.x, this.standIn.z) ?? 0;
    return new THREE.Vector3(this.standIn.x, ground + CAMERA_FOCUS_HEIGHT, this.standIn.z);
  }

  private updatePreview(): void {
    const focus = this.focusPoint();
    this.goose.position.set(focus.x, focus.y - CAMERA_FOCUS_HEIGHT, focus.z);
    const chosen = cameraDirectorPose(this.tracks, focus);
    this.previewHelper.visible = Boolean(chosen); this.sightLine.visible = Boolean(chosen);
    if (chosen) {
      this.previewLabel.textContent = `Where the stand-in goose stands, the camera uses track “${chosen.track.label}”.`;
    } else {
      const behaviorZone = chooseCameraBehaviorZone(this.zones, focus.x, focus.z);
      if (behaviorZone) {
        this.previewLabel.textContent = `Where the stand-in goose stands, the camera uses “${behaviorZone.label}” (${CAMERA_MODE_LABELS[behaviorZone.mode]}).`;
      } else {
        const mode = resolveAreaCameraMode(this.host.area);
        this.previewLabel.textContent = `Where the stand-in goose stands, the camera uses area default (${CAMERA_MODE_LABELS[mode]}).`;
      }
    }
    if (!chosen) return;
    const { pose, track } = chosen;
    const color = new THREE.Color(paletteColor(this.tracks.indexOf(track)));
    this.previewHelper.setColors(color, color, color, color, color);
    (this.sightLine.material as THREE.LineBasicMaterial).color.copy(color);
    this.previewCamera.position.set(pose.x, pose.y, pose.z);
    this.previewCamera.fov = CAMERA_BASE_FOV / (pose.zoom * CAMERA_PLAY_ZOOM);
    this.previewCamera.aspect = this.camera.aspect;
    this.previewCamera.far = this.previewCamera.position.distanceTo(focus) + 1;
    this.previewCamera.lookAt(focus);
    this.previewCamera.updateProjectionMatrix(); this.previewCamera.updateMatrixWorld();
    this.previewHelper.update();
    this.sightLine.geometry.setFromPoints([this.previewCamera.position, focus]);
    if (this.looking) {
      this.camera.position.copy(this.previewCamera.position);
      this.camera.fov = this.previewCamera.fov; this.camera.updateProjectionMatrix();
      this.camera.lookAt(focus);
    }
  }

  private toggleLook(): void {
    if (this.savedView) {
      this.camera.position.copy(this.savedView.position); this.orbit.target.copy(this.savedView.target);
      this.camera.fov = this.savedView.fov; this.camera.updateProjectionMatrix();
      this.savedView = undefined; this.orbit.enabled = true; this.orbit.update();
      this.helpers.visible = true; this.lookButton.textContent = "Look through camera"; this.lookButton.classList.remove("is-active");
      this.updateSelection();
      return;
    }
    if (!this.tracks.length) { this.host.setStatus("Make a track first.", true); return; }
    this.savedView = { position: this.camera.position.clone(), target: this.orbit.target.clone(), fov: this.camera.fov };
    this.orbit.enabled = false; this.transform.detach(); this.helpers.visible = false;
    this.lookButton.textContent = "Back to editing"; this.lookButton.classList.add("is-active");
    this.host.setStatus("Showing the player's view. Click the ground to move the stand-in goose; Esc goes back.");
    this.updatePreview();
  }

  exitLook(): boolean { if (!this.looking) return false; this.toggleLook(); return true; }

  private squareAroundView(): { x: number; z: number }[] {
    const x = snap(this.orbit.target.x); const z = snap(this.orbit.target.z); const size = NEW_ZONE_HALF_SIZE;
    return [{ x: x - size, z: z - size }, { x: x + size, z: z - size }, { x: x + size, z: z + size }, { x: x - size, z: z + size }];
  }

  private newTrack(): void {
    this.host.mutate("Camera track added.", () => {
      const area = this.host.area; const tracks = area.cameraTracks ?? [];
      const x = Math.round(this.orbit.target.x); const z = Math.round(this.orbit.target.z);
      let number = tracks.length + 1; while (tracks.some((track) => track.id === `track-${number}`)) number += 1;
      const track: CameraTrack = {
        id: tracks.length ? `track-${number}` : "main", label: tracks.length ? `Track ${tracks.length + 1}` : "Main track",
        points: [{ x: x - 8, y: NEW_TRACK_HEIGHT, z: z - 10, zoom: 1 }, { x: x + 8, y: NEW_TRACK_HEIGHT, z: z - 10, zoom: 1 }],
      };
      // The first track covers the whole area; later ones start with a zone around the current view.
      if (tracks.length) track.zone = this.squareAroundView();
      area.cameraTracks = [...tracks, track];
      this.itemTarget = { itemKind: "track", itemIndex: area.cameraTracks.length - 1 };
      this.selection = { kind: "point", index: 1 };
      this.refresh();
    });
  }

  private newBehaviorZone(): void {
    this.host.mutate("Camera mode zone added. Drag its corners to shape it.", () => {
      const area = this.host.area; const zones = area.cameraZones ?? [];
      let number = zones.length + 1; while (zones.some((entry) => entry.id === `zone-${number}`)) number += 1;
      const defaultMode = resolveAreaCameraMode(area);
      const initialMode: CameraMode = defaultMode === "fixed" ? "corner-swing" : "fixed";
      const zone: CameraBehaviorZone = {
        id: `zone-${number}`,
        label: `Mode zone ${number}`,
        mode: initialMode,
        zone: this.squareAroundView(),
      };
      area.cameraZones = [...zones, zone];
      this.itemTarget = { itemKind: "zone", itemIndex: area.cameraZones.length - 1 };
      this.selection = { kind: "corner", index: 0 };
      this.refresh();
    });
  }

  private deleteItem(): void {
    const zone = this.behaviorZone;
    if (zone) {
      if (!window.confirm(`Delete the camera mode zone “${zone.label}”?`)) return;
      this.host.mutate("Camera mode zone deleted.", () => {
        const area = this.host.area;
        const remaining = this.zones.filter((_, index) => index !== this.itemTarget.itemIndex);
        if (remaining.length) area.cameraZones = remaining; else delete area.cameraZones;
        this.clampTarget(); this.selection = { kind: this.itemTarget.itemKind === "zone" ? "corner" : "point", index: 0 };
        this.refresh();
      });
      return;
    }
    const track = this.track; if (!track) return;
    if (!window.confirm(`Delete the camera track “${track.label}”?`)) return;
    this.removeTrack();
  }

  private removeTrack(): void {
    this.host.mutate("Camera track deleted.", () => {
      const area = this.host.area;
      const remaining = this.tracks.filter((_, index) => index !== this.itemTarget.itemIndex);
      if (remaining.length) area.cameraTracks = remaining; else delete area.cameraTracks;
      this.clampTarget(); this.selection = { kind: this.itemTarget.itemKind === "zone" ? "corner" : "point", index: 0 };
      this.refresh();
    });
  }

  private toggleZone(): void {
    const track = this.track; if (!track) return;
    if (track.zone) {
      this.host.mutate("Zone removed.", () => { delete track.zone; this.selection = { kind: "point", index: 0 }; this.refresh(); });
    } else {
      this.host.mutate("Zone added. Drag its corners to shape it.", () => { track.zone = this.squareAroundView(); this.selection = { kind: "corner", index: 0 }; this.refresh(); });
    }
  }

  private addToSelection(): void {
    if (this.itemTarget.itemKind === "zone") {
      const zone = this.behaviorZone?.zone; if (!zone) return;
      this.host.mutate("Zone corner added.", () => {
        const current = zone[this.selection.index]; const next = zone[(this.selection.index + 1) % zone.length];
        zone.splice(this.selection.index + 1, 0, { x: snap((current.x + next.x) / 2), z: snap((current.z + next.z) / 2) });
        this.selection.index += 1; this.refresh();
      });
      return;
    }
    const track = this.track; if (!track) return;
    if (this.selection.kind === "corner") {
      const zone = track.zone; if (!zone) return;
      this.host.mutate("Zone corner added.", () => {
        const current = zone[this.selection.index]; const next = zone[(this.selection.index + 1) % zone.length];
        zone.splice(this.selection.index + 1, 0, { x: snap((current.x + next.x) / 2), z: snap((current.z + next.z) / 2) });
        this.selection.index += 1; this.refresh();
      });
      return;
    }
    this.host.mutate("Camera track point added.", () => {
      const points = track.points; const current = points[this.selection.index];
      const next = points[this.selection.index + 1];
      let point: CameraTrackPoint;
      if (next) point = { x: (current.x + next.x) / 2, y: (current.y + next.y) / 2, z: (current.z + next.z) / 2, zoom: (current.zoom + next.zoom) / 2 };
      else {
        const previous = points[this.selection.index - 1];
        const dx = current.x - previous.x; const dz = current.z - previous.z; const length = Math.hypot(dx, dz) || 1;
        const step = Math.min(length, 10);
        point = { x: current.x + (dx / length) * step, y: current.y, z: current.z + (dz / length) * step, zoom: current.zoom };
      }
      point.x = snap(point.x); point.z = snap(point.z);
      points.splice(this.selection.index + 1, 0, point);
      this.selection.index += 1;
      this.refresh();
    });
  }

  deleteSelected(): void {
    if (this.itemTarget.itemKind === "zone") {
      const zone = this.behaviorZone?.zone; if (!zone) return;
      if (zone.length <= 3) { this.host.setStatus("A zone needs at least three corners. Use Delete to remove it.", true); return; }
      this.host.mutate("Zone corner deleted.", () => { zone.splice(this.selection.index, 1); this.selection.index = Math.max(0, this.selection.index - 1); this.refresh(); });
      return;
    }
    const track = this.track; if (!track) return;
    if (this.selection.kind === "corner") {
      const zone = track.zone; if (!zone) return;
      if (zone.length <= 3) { this.host.setStatus("A zone needs at least three corners. Use Remove zone to drop it.", true); return; }
      this.host.mutate("Zone corner deleted.", () => { zone.splice(this.selection.index, 1); this.selection.index = Math.max(0, this.selection.index - 1); this.refresh(); });
      return;
    }
    if (track.points.length <= 2) {
      if (!window.confirm(`A track needs at least two points. Delete the camera track “${track.label}”?`)) return;
      this.removeTrack();
      return;
    }
    this.host.mutate("Camera track point deleted.", () => { track.points.splice(this.selection.index, 1); this.selection.index = Math.max(0, this.selection.index - 1); this.refresh(); });
  }

  private selectedPoint(): CameraTrackPoint | undefined { return this.itemTarget.itemKind === "track" && this.selection.kind === "point" ? this.track?.points[this.selection.index] : undefined; }

  private readonly commitName = (): void => {
    const label = this.nameInput.value.trim().slice(0, 60);
    const zone = this.behaviorZone;
    if (zone) {
      if (!label || label === zone.label) { this.nameInput.value = zone.label; return; }
      this.host.mutate("Camera mode zone renamed.", () => { zone.label = label; this.refresh(); });
      return;
    }
    const track = this.track;
    if (!track || !label || label === track.label) { this.nameInput.value = track?.label ?? ""; return; }
    this.host.mutate("Camera track renamed.", () => { track.label = label; this.refresh(); });
  };

  private readonly commitHeight = (): void => {
    const point = this.selectedPoint(); const height = Number(this.heightInput.value);
    if (!point || !Number.isFinite(height)) return;
    this.host.mutate("Camera height saved.", () => { point.y = height; clampCameraTrackPoint(point); this.refresh(); });
  };

  private readonly previewZoom = (): void => {
    const point = this.selectedPoint(); if (!point) return;
    this.zoomBefore ??= point.zoom;
    this.zoomValue.textContent = `${this.zoomInput.value}%`;
    point.zoom = Number(this.zoomInput.value) / 100; this.updatePreview();
  };

  private readonly commitZoom = (): void => {
    const point = this.selectedPoint(); if (!point) return;
    const zoom = Number(this.zoomInput.value) / 100;
    // The slider previewed live; put the old value back so the change is recorded as one undo step.
    point.zoom = this.zoomBefore ?? point.zoom; this.zoomBefore = undefined;
    this.host.mutate("Camera zoom saved.", () => { point.zoom = zoom; clampCameraTrackPoint(point); this.refresh(); });
  };
}
