import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { seededRandom } from "../../../../server/battle";
import { encodeLook, type Look } from "../../../../server/character";
import type { RunFighter } from "../../../../server/run/rules";
import { TYPE } from "../repo-card";
import { buildCreature, type Creature } from "./creature";
import { cylinder, dispose, overshoot, part, toon } from "./kit";
import { buildTrainer, type Trainer } from "./trainer";

// The hub's Play room: the player's character on a patch of arena floor with their
// strongest creatures beside them, like a lobby before a match. The character stands
// there from the start; the creatures pop in when the player's cards are read.

const BACKDROP = 0x080b0f;
const TILES: [string, number][] = [["#141a21", 0.5], ["#0e3a25", 0.2], ["#0a5a2c", 0.14], ["#1f8f3d", 0.1], ["#35c450", 0.06]];
const PITCH = 0.62;
const STAND = 0.13;
/** Where the creatures stand, left to right, in an arc behind the character: the strongest in the middle. */
const SPOTS = [new THREE.Vector3(-1.7, STAND, 0), new THREE.Vector3(0, STAND, -2.1), new THREE.Vector3(1.7, STAND, 0)];
const TRAINER_AT = new THREE.Vector3(0, 0.05, 1.3);

type Spot = { creature: Creature | null; ring: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>; grow: number; born: number };

export class LineupWorld {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);
  private trainer: Trainer | null = null;
  private look = "";
  private cards = "";
  private spots: Spot[];
  private clock = 0;
  private last = 0;
  private raf = 0;
  private observer: ResizeObserver;
  private host: HTMLElement;
  private reduced: boolean;
  private aside: number;

  /** Throws when the browser can't give a WebGL context. */
  constructor(host: HTMLElement, options: { reduced: boolean; aside?: number }) {
    this.host = host;
    this.reduced = options.reduced;
    this.aside = options.aside ?? 0;
    const phone = window.matchMedia("(pointer: coarse)").matches;
    this.renderer = new THREE.WebGLRenderer({ antialias: !(phone && window.devicePixelRatio >= 2) });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, phone ? 1.5 : 2));
    this.renderer.shadowMap.enabled = true;
    const canvas = this.renderer.domElement;
    canvas.addEventListener("webglcontextlost", (event) => event.preventDefault());
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block";
    canvas.setAttribute("aria-hidden", "true");
    host.append(canvas);

    this.scene.background = new THREE.Color(BACKDROP);
    this.scene.fog = new THREE.Fog(BACKDROP, 8, 16);
    this.scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x1c2430, 1.5));
    const sun = new THREE.DirectionalLight(0xffffff, 2.4);
    sun.position.set(-4, 8, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(phone ? 512 : 1024);
    Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 });
    sun.shadow.bias = -0.0006;
    this.scene.add(sun);
    this.buildFloor();
    this.spots = SPOTS.map((at) => {
      const platform = part(cylinder(0.72, 0.78, 0.16, 36), toon(0x1b222b), { at: [at.x, STAND - 0.08, at.z] });
      platform.receiveShadow = true;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: 0x3a4049 }));
      ring.rotation.x = Math.PI / 2;
      ring.position.set(at.x, STAND + 0.01, at.z);
      this.scene.add(platform, ring);
      return { creature: null, ring, grow: 0, born: 0 };
    });

    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** The character's look, and the cards to stand beside them, strongest first. */
  set(look: Look, cards: RunFighter[]) {
    const key = encodeLook(look);
    if (key !== this.look) {
      if (this.trainer) dispose(this.trainer.root);
      this.look = key;
      this.trainer = buildTrainer(look);
      this.trainer.root.position.copy(TRAINER_AT);
      this.scene.add(this.trainer.root);
    }
    const names = cards.map((card) => card.fullName).join(",");
    if (names === this.cards) return;
    this.cards = names;
    // Strongest in the middle, the next two either side.
    const placed = [cards[1], cards[0], cards[2]];
    let order = 0;
    this.spots.forEach((spot, i) => {
      if (spot.creature) dispose(spot.creature.root);
      spot.creature = null;
      const card = placed[i];
      if (!card) return;
      spot.creature = buildCreature(card);
      spot.creature.root.rotation.y = -SPOTS[i].x * 0.12;
      spot.ring.material.color.set(TYPE[card.type].color);
      spot.born = this.clock + (this.reduced ? -1 : 0.15 + 0.22 * order++);
      spot.grow = 0;
      this.scene.add(spot.creature.root);
    });
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    dispose(this.scene);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private buildFloor() {
    const random = seededRandom("lineup-floor");
    const at: [number, number][] = [];
    for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) if (Math.hypot(i * PITCH, j * PITCH * 1.15) <= 4.6) at.push([i * PITCH, j * PITCH]);
    const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(PITCH - 0.08, 0.1, PITCH - 0.08, 2, 0.035), toon(0xffffff), at.length);
    tiles.receiveShadow = true;
    const place = new THREE.Object3D();
    at.forEach(([x, z], i) => {
      place.position.set(x, 0, z);
      place.updateMatrix();
      tiles.setMatrixAt(i, place.matrix);
      let roll = random();
      const [colour] = TILES.find(([, share]) => (roll -= share) < 0) ?? TILES[0];
      tiles.setColorAt(i, new THREE.Color(colour));
    });
    this.scene.add(tiles);
  }

  private frame = (ms: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const seconds = Math.min(0.05, (ms - this.last) / 1000);
    this.last = ms;
    this.clock += seconds;
    const t = this.reduced ? 0 : this.clock;
    if (this.trainer) {
      this.trainer.root.rotation.z = Math.sin(t * 1.1) * 0.015;
      this.trainer.head.rotation.y = Math.sin(t * 0.6) * 0.14;
      this.trainer.arms[0].rotation.x = -Math.sin(t * 1.4) * 0.05;
      this.trainer.arms[1].rotation.x = Math.sin(t * 1.4) * 0.05;
    }
    this.spots.forEach((spot, i) => {
      const creature = spot.creature;
      if (!creature) return;
      const age = this.clock - spot.born;
      spot.grow = age <= 0 ? 0.001 : age >= 0.45 ? 1 : Math.max(0.001, overshoot(age / 0.45));
      const base = creature.root.userData.scale as THREE.Vector3;
      creature.root.position.copy(SPOTS[i]);
      creature.root.scale.copy(base).multiplyScalar(spot.grow);
      const own = t + creature.phase;
      const breath = this.reduced ? 0 : Math.sin(own * 2.3) * 0.028;
      creature.body.position.y = creature.floats ? 0.3 + Math.sin(own * 1.7) * 0.08 : 0;
      creature.body.scale.set(1 - breath * 0.5, 1 + breath, 1 - breath * 0.5);
      const blink = own % 3.6 < 0.11 ? 0.12 : 1;
      for (const eye of creature.eyes) eye.scale.y = blink;
      creature.limbs.forEach((limb, k) => (limb.rotation.x = Math.sin(own * 2.3 + k * Math.PI) * 0.16));
      for (const spinner of creature.spinners) spinner.rotation.y = own * 0.9;
    });
    // The camera sways a little, like a lobby turntable.
    const sway = Math.sin(t * 0.25) * 0.16;
    this.camera.position.set(Math.sin(sway) * this.distance, this.height, Math.cos(sway) * this.distance);
    this.camera.lookAt(0, 0.9, -0.2);
    this.renderer.render(this.scene, this.camera);
  };

  private distance = 7.4;
  private height = 3.6;

  private resize() {
    const { clientWidth: width, clientHeight: height } = this.host;
    if (!width || !height) return;
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // Words sit over the left of a wide room, so the group stands to the right of its middle.
    if (this.aside) this.camera.setViewOffset(width, height, -this.aside * width, 0, width, height);
    // A narrow room needs the camera further back to keep all three creatures in.
    this.distance = this.camera.aspect < 1.3 ? 8.6 : 7.6;
    this.camera.updateProjectionMatrix();
  }
}
