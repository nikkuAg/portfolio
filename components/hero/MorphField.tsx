"use client";

import { useEffect, useRef, useState } from "react";
import s from "./morph.module.css";

// The hero's picture: one swarm of ink threads that keeps drawing the things
// I love: F1, games, DJing, board games, drums. Most threads gather into a
// picture, hold it, let go and drift into the next; the rest never settle and
// keep the whole screen inked. While a picture holds it plays: the car
// launches, the pad is played, the decks are mixed, a game of Connect Four is
// won, the drums are played. Behind it all, a few lines of dots drift slowly
// across the hero on their own, unrelated to the pictures.
// The pictures never follow the pointer. Moving it through the ink sweeps
// the dots it crosses along with it, harder the faster it moves; they brighten
// to white, then drift back into place.

type Move = (out: { x: number; y: number }, u: number, v: number, part: number, i: number, ht: number) => void;
type Scene = {
  id: string;
  label: string;
  caption: string;
  draw: (o: CanvasRenderingContext2D, w: number, h: number) => void;
  /** seen from above, so on a tall screen it may be turned a quarter to
   *  fill the space */
  turn?: boolean;
  /** side-on pictures that can't turn have a second drawing, composed to
   *  stand tall, used whenever their box is nearly as tall as it is wide */
  tall?: Scene;
  /** Once the picture has landed it keeps playing: this moves each point
   *  (u, v in the drawing's own units) by its part and the time held. */
  move?: Move;
};

const BG: [number, number, number] = [11, 12, 16];
const CALM = "rgba(236,232,220,0.92)";
// ink that's been disturbed brightens to a clean white, the harder the brighter
const UNEASY = "rgba(250,249,244,0.95)";
const ALARMED = "rgba(255,255,255,1)";

const FORM = 2600;
const HOLD = 4800;
const CYCLE = FORM + HOLD;

function hash(x: number, y: number) {
  const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
function noise(x: number, y: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const smooth = (e0: number, e1: number, x: number) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};
const bump = (x: number, at: number, width: number) => Math.exp(-(((x - at) / width) ** 2));
const mod = (a: number, b: number) => ((a % b) + b) % b;
const easeOut = (t: number) => 1 - (1 - clamp(t, 0, 1)) ** 3;
function turn(out: { x: number; y: number }, u: number, v: number, px: number, py: number, a: number) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const dx = u - px;
  const dy = v - py;
  out.x = px + dx * c - dy * s;
  out.y = py + dx * s + dy * c;
}

/** Drawings tag their parts by colour, so each point knows what it belongs to. */
function part(o: CanvasRenderingContext2D, id: number) {
  const c = `rgb(${id * 8},255,255)`;
  o.fillStyle = c;
  o.strokeStyle = c;
}

/** Draw in a unit space (uw × uh) centred and scaled to fit the box. */
let fitK = 1;
let fitDX = 0;
let fitDY = 0;
let fitArea = 0;
function fit(o: CanvasRenderingContext2D, w: number, h: number, uw: number, uh: number, fill = 0.9) {
  const k = Math.min(w / uw, h / uh) * fill;
  fitArea = k * uw * k * uh;
  fitK = k;
  fitDX = 0;
  fitDY = 0;
  o.translate(w / 2, h / 2);
  o.scale(k, k);
}
/** Move the drawing within its box, in its own units. Unlike a bare
 *  translate this is recorded, so the scene's move() still gets its own
 *  coordinates. */
function shift(o: CanvasRenderingContext2D, dx: number, dy: number) {
  fitDX += dx;
  fitDY += dy;
  o.translate(dx, dy);
}

// The car for tall screens: seen from above, nose up, so it can be drawn
// tall. It idles, launches up the screen, and the track streams past.
// parts: 0 body, 1 rear tyres, 2 front tyres, 3 the track's dashes
const F1_TYRES: { id: number; x: number; y: number; w: number; h: number }[] = [
  { id: 2, x: -37, y: -74, w: 13, h: 24 },
  { id: 2, x: 24, y: -74, w: 13, h: 24 },
  { id: 1, x: -41, y: 52, w: 16, h: 30 },
  { id: 1, x: 25, y: 52, w: 16, h: 30 },
];
const f1Tall: Scene = {
  id: "f1",
  label: "F1",
  caption: "F1, and Ferrari",
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 100, 232, 0.95);
    o.lineCap = "round";
    part(o, 0);
    // front wing: two elements and endplates
    o.fillRect(-38, -104, 76, 5);
    o.fillRect(-35, -97, 70, 3);
    o.fillRect(-41, -107, 4, 15);
    o.fillRect(37, -107, 4, 15);
    // nose, then the chassis widening into the sidepods and back to the gearbox
    o.beginPath();
    o.moveTo(-4, -95);
    o.lineTo(4, -95);
    o.lineTo(9, -40);
    o.lineTo(12, -22);
    o.lineTo(25, -10);
    o.lineTo(26, 28);
    o.quadraticCurveTo(24, 50, 12, 62);
    o.lineTo(9, 80);
    o.lineTo(-9, 80);
    o.lineTo(-12, 62);
    o.quadraticCurveTo(-24, 50, -26, 28);
    o.lineTo(-25, -10);
    o.lineTo(-12, -22);
    o.lineTo(-9, -40);
    o.closePath();
    o.fill();
    // the cockpit cut out, the helmet in it, and the engine cover's lines
    o.globalCompositeOperation = "destination-out";
    o.beginPath();
    o.ellipse(0, -13, 7, 12, 0, 0, Math.PI * 2);
    o.fill();
    o.lineWidth = 1.3;
    for (const x of [-15, 15]) {
      o.beginPath();
      o.moveTo(x, 2);
      o.lineTo(x * 0.9, 40);
      o.stroke();
    }
    o.globalCompositeOperation = "source-over";
    o.beginPath();
    o.arc(0, -15, 5, 0, Math.PI * 2);
    o.fill();
    // suspension arms
    o.lineWidth = 1.8;
    for (const [x0, y0, x1, y1] of [
      [-8, -64, -25, -63],
      [-8, -54, -25, -59],
      [8, -64, 25, -63],
      [8, -54, 25, -59],
      [-12, 62, -26, 65],
      [-11, 72, -26, 70],
      [12, 62, 26, 65],
      [11, 72, 26, 70],
    ]) {
      o.beginPath();
      o.moveTo(x0, y0);
      o.lineTo(x1, y1);
      o.stroke();
    }
    // rear wing
    o.fillRect(-34, 86, 68, 6);
    o.fillRect(-32, 94, 64, 3);
    o.fillRect(-37, 84, 4, 15);
    o.fillRect(33, 84, 4, 15);
    // tyres, each in a gap, with tread cut across so you can see them roll
    for (const t of F1_TYRES) {
      o.globalCompositeOperation = "destination-out";
      o.beginPath();
      o.roundRect(t.x - 1.5, t.y - 1.5, t.w + 3, t.h + 3, 4);
      o.fill();
      o.globalCompositeOperation = "source-over";
      part(o, t.id);
      o.beginPath();
      o.roundRect(t.x, t.y, t.w, t.h, 3);
      o.fill();
      o.globalCompositeOperation = "destination-out";
      for (let y = t.y + 4; y < t.y + t.h - 2; y += 5) o.fillRect(t.x, y, t.w, 1.3);
      o.globalCompositeOperation = "source-over";
    }
    // the track: dashed lines either side
    part(o, 3);
    o.lineWidth = 1.8;
    o.setLineDash([7, 7]);
    for (const x of [-48, 48]) {
      o.beginPath();
      o.moveTo(x, -112);
      o.lineTo(x, 112);
      o.stroke();
    }
    o.setLineDash([]);
    o.restore();
  },
  move(out, u, v, p, i, ht) {
    const launch = smooth(0.8, 1.9, ht);
    // how far the car has travelled: an idle creep, then the launch
    const run = Math.max(0, ht) * 26 + Math.max(0, ht - 0.8) * 160;
    if (p === 3) {
      out.x = u;
      out.y = -112 + mod(v + 112 + run, 224);
      return;
    }
    let x = u;
    let y = v;
    if (p === 1 || p === 2) {
      // the tread rolls through each tyre
      const t = F1_TYRES.find((q) => q.id === p && u >= q.x - 2 && u <= q.x + q.w + 2) ?? F1_TYRES[p === 2 ? 0 : 2];
      y = t.y + mod(v - t.y + run * 0.35, t.h);
      if (p === 2) {
        // a little steering on the line, straight once it goes
        turn(out, x, y, t.x + t.w / 2, t.y + t.h / 2, 0.12 * Math.sin(ht * 2.6) * (1 - launch));
        x = out.x;
        y = out.y;
      }
    }
    const surge = easeOut((ht - 0.8) / 1.4) * 12 - 1.6 * (bump(ht, 2.6, 0.12) + bump(ht, 3.8, 0.12));
    out.x = x + (1 - launch * 0.5) * 0.5 * Math.sin(ht * 63 + (i & 7));
    out.y = y - surge;
  },
};

// parts: 0 body, 1 rear wheel, 2 front wheel, 3 speed lines
const f1: Scene = {
  id: "f1",
  label: "F1",
  caption: "F1, and Ferrari",
  tall: f1Tall,
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 272, 66, 0.96);
    o.translate(16, 0);
    part(o, 0);
    // a modern single-seater in profile, nose to the right
    o.beginPath();
    o.moveTo(-86, 14); // under the diffuser
    o.lineTo(-86, 4); // gearbox
    o.lineTo(-72, 1);
    o.bezierCurveTo(-56, -1, -40, -6, -26, -10); // engine cover rising
    o.lineTo(-17, -21); // airbox above the driver
    o.lineTo(-5, -21);
    o.lineTo(-2, -10);
    o.lineTo(20, -9); // cockpit rim
    o.bezierCurveTo(40, -8, 62, -4, 84, 3); // the long nose
    o.lineTo(98, 6);
    o.lineTo(98, 9);
    o.lineTo(70, 12);
    o.lineTo(-86, 15);
    o.closePath();
    o.fill();
    // sidepod and floor edge
    o.beginPath();
    o.moveTo(-44, 2);
    o.bezierCurveTo(-28, -4, -4, -2, 8, 4);
    o.lineTo(8, 13);
    o.lineTo(-48, 14);
    o.closePath();
    o.fill();
    o.fillRect(-90, 14, 182, 3);
    // rear wing side on: the endplate is a solid panel down to the swan-neck
    // pylon, with the slot between its two elements cut through
    o.beginPath();
    o.moveTo(-104, -33);
    o.lineTo(-79, -33);
    o.lineTo(-79, -22);
    o.lineTo(-85, -16);
    o.lineTo(-85, 2);
    o.lineTo(-100, 4);
    o.closePath();
    o.fill();
    o.globalCompositeOperation = "destination-out";
    o.fillRect(-103, -25.5, 23, 1.8);
    o.globalCompositeOperation = "source-over";
    // front wing: three elements and an endplate
    o.fillRect(76, 14, 28, 2.6);
    o.fillRect(79, 10, 24, 2.4);
    o.fillRect(83, 6.5, 19, 2.2);
    o.fillRect(101, 3, 3, 13.5);
    // halo and helmet
    o.lineWidth = 2.6;
    o.lineCap = "round";
    o.beginPath();
    o.moveTo(-1, -10);
    o.bezierCurveTo(3, -19, 14, -19, 19, -10);
    o.stroke();
    o.beginPath();
    o.arc(7, -12, 5, 0, Math.PI * 2);
    o.fill();
    // wheels: tyre, a gap, and a five-spoke rim, so you can see them turn
    for (const [x, r, id] of [
      [-60, 15, 1],
      [60, 14, 2],
    ] as const) {
      o.globalCompositeOperation = "destination-out";
      o.beginPath();
      o.arc(x, 9, r + 1.5, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "source-over";
      part(o, id);
      o.beginPath();
      o.arc(x, 9, r, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "destination-out";
      o.beginPath();
      o.arc(x, 9, r * 0.7, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "source-over";
      o.lineWidth = r * 0.17;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        o.beginPath();
        o.moveTo(x, 9);
        o.lineTo(x + Math.cos(a) * r * 0.7, 9 + Math.sin(a) * r * 0.7);
        o.stroke();
      }
      o.beginPath();
      o.arc(x, 9, r * 0.2, 0, Math.PI * 2);
      o.fill();
    }
    // speed lines streaming off the back
    part(o, 3);
    o.lineWidth = 2;
    o.setLineDash([6, 5]);
    for (const y of [-24, -13, -2, 8, 18]) {
      o.beginPath();
      o.moveTo(-150, y);
      o.lineTo(-117, y);
      o.stroke();
    }
    o.setLineDash([]);
    o.restore();
  },
  move(out, u, v, p, i, ht) {
    // idle on the line, then launch: it squats, surges, and the scenery streams
    const launch = smooth(0.8, 1.9, ht);
    if (p === 3) {
      const s = ht * 26 + Math.max(0, ht - 0.8) * 150;
      out.x = -134 + mod(u + 134 - s, 33);
      out.y = v;
      return;
    }
    let cu = u;
    let cv = v;
    if (p === 1 || p === 2) {
      const wx = p === 1 ? -44 : 76;
      const a = ht * 3 + Math.max(0, ht - 1.1) * 9;
      turn(out, u, v, wx, 9, a);
      cu = out.x;
      cv = out.y;
    }
    // the nose lifts as the power goes down, then each upshift nods it
    const lift = -0.045 * bump(ht, 1.0, 0.25) + 0.012 * (bump(ht, 2.6, 0.08) + bump(ht, 3.8, 0.08));
    turn(out, cu, cv, -44, 24, lift);
    const surge = easeOut((ht - 0.8) / 1.4) * 9 - 1.4 * (bump(ht, 2.6, 0.12) + bump(ht, 3.8, 0.12));
    const shake = (1 - launch * 0.5) * 0.5 * Math.sin(ht * 63 + (i & 7));
    out.x += surge;
    out.y += shake;
  },
};

const press = (ht: number, at: number) => smooth(at, at + 0.03, ht) * (1 - smooth(at + 0.13, at + 0.22, ht));

// Games: a handheld console with a little runner game on
// its screen. The runner jumps each block as it comes, and the button goes
// down as it jumps. The body is drawn in outline, the controls solid.
// parts: 0 body, screen frame and ground, 1 A, 2 B,
// 3 select, 4 start, 5 d-pad, 9 the runner, 10–11 the blocks
const HH_A: [number, number] = [30, 22];
const HH_B: [number, number] = [12, 38];
const HH_RUNNER = -26;
const HH_BLOCKS: [number, number][] = [
  [10, 6.5],
  [11, 34.5],
];
/** Where a block is on the screen at a moment of the hold. */
const hhBlock = (x0: number, ht: number) => -42 + mod(x0 + 42 - 34 * Math.max(0, ht), 84);
const games: Scene = {
  id: "games",
  label: "Games",
  caption: "games, played and made",
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 124, 206, 0.95);
    // the body and the screen in outline, so the controls (solid) stand out
    part(o, 0);
    o.lineWidth = 2.6;
    o.beginPath();
    o.roundRect(-56, -99, 112, 198, [12, 12, 30, 12]);
    o.stroke();
    o.lineWidth = 1.6;
    o.beginPath();
    o.roundRect(-46, -88, 92, 78, 5);
    o.stroke();
    // speaker slots
    o.lineWidth = 2;
    o.lineCap = "round";
    for (const d of [0, 7, 14]) {
      o.beginPath();
      o.moveTo(20 + d, 88 - d * 0.2);
      o.lineTo(32 + d, 76 - d * 0.2);
      o.stroke();
    }
    // inside the screen: the ground, the runner and two blocks
    o.fillRect(-41, -24, 82, 1.8);
    part(o, 9);
    o.beginPath();
    o.roundRect(HH_RUNNER - 4, -36, 8, 11, 2);
    o.fill();
    HH_BLOCKS.forEach(([id, x]) => {
      part(o, id);
      o.fillRect(x - 3, id === 10 ? -31 : -33, 6, id === 10 ? 7 : 9);
    });
    // the controls
    part(o, 5);
    o.fillRect(-40, 25, 28, 10);
    o.fillRect(-31, 16, 10, 28);
    part(o, 1);
    o.beginPath();
    o.arc(HH_A[0], HH_A[1], 7.5, 0, Math.PI * 2);
    o.fill();
    part(o, 2);
    o.beginPath();
    o.arc(HH_B[0], HH_B[1], 7.5, 0, Math.PI * 2);
    o.fill();
    part(o, 3);
    o.beginPath();
    o.roundRect(-19.5, 64.5, 15, 4, 2);
    o.fill();
    part(o, 4);
    o.beginPath();
    o.roundRect(4.5, 64.5, 15, 4, 2);
    o.fill();
    o.restore();
  },
  move(out, u, v, p, _i, ht) {
    out.x = u;
    out.y = v;
    // each block's distance ahead of the runner: the jump runs from 14
    // ahead to 8 past, and the A button goes down as it starts
    let jump = 0;
    let a = 0;
    for (const [, x0] of HH_BLOCKS) {
      const d = hhBlock(x0, ht) - HH_RUNNER;
      if (d < 14 && d > -8) jump = Math.max(jump, Math.sin((Math.PI * (14 - d)) / 22));
      a = Math.max(a, bump(d, 12, 2.6));
    }
    if (ht < 0) {
      jump = 0;
      a = 0;
    }
    if (p === 9) {
      const bob = jump > 0 ? 0 : 0.8 * Math.abs(Math.sin(ht * 14));
      out.y = v - 15 * jump - bob;
    } else if (p === 10 || p === 11) {
      const x0 = HH_BLOCKS[p - 10][1];
      out.x = u - x0 + hhBlock(x0, ht);
    } else if (p === 1 || p === 2) {
      const [bx, by] = p === 1 ? HH_A : HH_B;
      const k = p === 1 ? a : press(mod(ht, 1.7), 0.9);
      out.x = bx + (u - bx) * (1 - 0.35 * k);
      out.y = by + (v - by) * (1 - 0.35 * k) + 0.6 * k;
    } else if (p === 4) {
      out.y = v + 0.8 * press(ht, 0.05);
    } else if (p === 5) {
      // tapping right along with the run
      const k = press(mod(ht, 0.9), 0.15) * smooth(0.2, 0.4, ht);
      if (u > -26 + 2.5) out.x = u - 1.6 * k;
    }
  },
};

// A two-deck controller from above. parts: 0 chassis, slots and dividers,
// 1–2 jog wheels, 3–4 channel fader caps, 5 crossfader cap, 6–7 level
// meters, 8–9 EQ knobs (A, B)
const JOG: [number, number][] = [
  [-60, 4],
  [60, 4],
];
const STRIP = [-12, 12];
const KNOB_Y = [-36, -27, -18];
const METER_BASE = -10;
const dj: Scene = {
  id: "dj",
  label: "DJing",
  caption: "DJing, my newest habit",
  turn: true,
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 204, 100, 0.95);
    o.lineCap = "round";
    part(o, 0);
    o.lineWidth = 2.6;
    o.beginPath();
    o.roundRect(-100, -46, 200, 92, 9);
    o.stroke();
    o.lineWidth = 1.3;
    for (const x of [-25, 25]) {
      o.beginPath();
      o.moveTo(x, -40);
      o.lineTo(x, 40);
      o.stroke();
    }
    // fader slots and the crossfader slot
    for (const x of STRIP) {
      o.beginPath();
      o.moveTo(x, -6);
      o.lineTo(x, 26);
      o.stroke();
    }
    o.beginPath();
    o.moveTo(-14, 36);
    o.lineTo(14, 36);
    o.stroke();
    // jog wheels: a platter with rings and one marker, so you see them turn
    JOG.forEach(([cx, cy], k) => {
      part(o, k + 1);
      o.beginPath();
      o.arc(cx, cy, 33, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "destination-out";
      o.lineWidth = 1.6;
      for (const r of [27, 15]) {
        o.beginPath();
        o.arc(cx, cy, r, 0, Math.PI * 2);
        o.stroke();
      }
      o.lineWidth = 3.2;
      o.beginPath();
      o.moveTo(cx, cy - 17);
      o.lineTo(cx, cy - 31);
      o.stroke();
      o.beginPath();
      o.arc(cx, cy, 3.2, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "source-over";
    });
    // EQ knobs, each with a cut pointer
    STRIP.forEach((x, k) => {
      part(o, 8 + k);
      for (const y of KNOB_Y) {
        o.beginPath();
        o.arc(x, y, 3.8, 0, Math.PI * 2);
        o.fill();
        o.globalCompositeOperation = "destination-out";
        o.lineWidth = 1.2;
        o.beginPath();
        o.moveTo(x, y);
        o.lineTo(x, y - 3.8);
        o.stroke();
        o.globalCompositeOperation = "source-over";
      }
    });
    // level meters, a column of segments per channel
    [-4, 4].forEach((x, k) => {
      part(o, 6 + k);
      for (let s = 0; s < 7; s++) o.fillRect(x - 1.8, METER_BASE - 3 - s * 4, 3.6, 3);
    });
    // fader caps, drawn at the top of their throw, and the crossfader cap
    STRIP.forEach((x, k) => {
      part(o, 3 + k);
      o.fillRect(x - 4.5, -6, 9, 4.5);
    });
    part(o, 5);
    o.fillRect(-2.5, 32, 5, 8);
    o.restore();
  },
  move(out, u, v, p, _i, ht) {
    // the set: A is playing, B is brought in, the crossfader sweeps from
    // A to B, then A's fader comes down. Everything keeps a 124 bpm beat
    const beat = (ht * 124) / 60;
    const kick = Math.exp(-mod(beat, 1) * 5);
    const faderA = 1 - smooth(3.7, 4.5, ht);
    const faderB = smooth(0.4, 1.4, ht);
    const xf = smooth(1.6, 3.4, ht); // 0 = all A, 1 = all B
    let x = u;
    let y = v;
    if (p === 1 || p === 2) {
      const [cx, cy] = JOG[p - 1];
      // A spins steadily; B is nudged into time before it's let go
      const a =
        p === 1
          ? ht * 3.4
          : ht * 3.4 * smooth(0.3, 0.9, ht) + 0.6 * Math.sin(ht * 11) * (smooth(0.5, 0.7, ht) - smooth(1.4, 1.7, ht));
      turn(out, u, v, cx, cy, a);
      x = out.x;
      y = out.y;
    } else if (p === 3 || p === 4) {
      const f = p === 3 ? faderA : faderB;
      y = v + (1 - f) * 26;
    } else if (p === 5) {
      x = u - 9 + 18 * xf;
    } else if (p === 6 || p === 7) {
      const gain = p === 6 ? faderA * (1 - xf * 0.85) : faderB * (0.15 + xf * 0.85);
      const level = clamp(0.08 + gain * (0.45 + 0.5 * kick + 0.2 * noise(p * 5.1, ht * 6)), 0.08, 1);
      y = METER_BASE - (METER_BASE - v) * level;
    } else if (p === 8 || p === 9) {
      const sx = STRIP[p - 8];
      let ky = KNOB_Y[0];
      for (const k of KNOB_Y) if (Math.abs(v - k) < Math.abs(v - ky)) ky = k;
      const row = KNOB_Y.indexOf(ky);
      // A's bass is cut as B comes in; B's highs are swept up and back
      let a = 0;
      if (p === 8 && row === 2) a = -2.2 * smooth(1.4, 1.9, ht);
      if (p === 9 && row === 0) a = 1.6 * Math.sin(Math.max(0, ht - 2) * 2.2) * smooth(2, 2.4, ht);
      if (p === 9 && row === 2) a = -2.2 * (1 - smooth(1.8, 2.6, ht)) * smooth(0.2, 0.5, ht);
      turn(out, u, v, sx, ky, a);
      x = out.x;
      y = out.y;
    }
    const pulse = 1 + 0.008 * kick;
    out.x = x * pulse;
    out.y = y * pulse;
  },
};

// Drums for tall screens: the kit from above, on its rug, the throne at the
// bottom. Heads flex as they're hit, cymbals rock, and the sticks swing
// between them. parts: 0 rug and throne, 1 kick, 2–3 rack toms, 4 snare,
// 5 floor tom, 6 hi-hat, 7 crash, 8 ride, 9 left stick, 10 right stick
const DT_HEADS: { id: number; x: number; y: number; r: number }[] = [
  { id: 2, x: -15, y: -30, r: 13 },
  { id: 3, x: 15, y: -30, r: 13 },
  { id: 4, x: -30, y: 34, r: 14 },
  { id: 5, x: 36, y: 28, r: 19 },
];
const DT_CYMBALS: { id: number; x: number; y: number; r: number }[] = [
  { id: 6, x: -52, y: 2, r: 16 },
  { id: 7, x: -38, y: -66, r: 25 },
  { id: 8, x: 40, y: -62, r: 27 },
];
const DT_HAND_L: [number, number] = [-12, 60];
const DT_HAND_R: [number, number] = [12, 58];
const DT_TIP_L: [number, number] = [-30, 34];
const DT_TIP_R: [number, number] = [-48, 4];
/** Swing a stick about its hand from aiming at `from` to aiming at `to`
 *  (by w, 0–1), shortened as its tip lifts off the head. */
function aim(
  out: { x: number; y: number },
  u: number,
  v: number,
  hand: [number, number],
  from: [number, number],
  to: [number, number],
  w: number,
  lift: number,
) {
  const a0 = Math.atan2(from[1] - hand[1], from[0] - hand[0]);
  const a1 = Math.atan2(to[1] - hand[1], to[0] - hand[0]);
  const l0 = Math.hypot(from[0] - hand[0], from[1] - hand[1]);
  const l1 = Math.hypot(to[0] - hand[0], to[1] - hand[1]);
  const k = (1 + w * (l1 / l0 - 1)) * (1 - 0.2 * lift);
  turn(out, hand[0] + (u - hand[0]) * k, hand[1] + (v - hand[1]) * k, hand[0], hand[1], w * (a1 - a0));
}
const drumsTall: Scene = {
  id: "drums",
  label: "Drums",
  caption: "drums, loudly",
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 144, 192, 0.95);
    o.lineCap = "round";
    part(o, 0);
    o.lineWidth = 1.6;
    o.beginPath();
    o.roundRect(-70, -94, 140, 182, 10);
    o.stroke();
    o.beginPath();
    o.arc(0, 74, 10, 0, Math.PI * 2);
    o.fill();
    // the kick from above: a shell with a hoop at each end
    part(o, 1);
    o.beginPath();
    o.roundRect(-13, -14, 26, 42, 3);
    o.fill();
    o.globalCompositeOperation = "destination-out";
    o.fillRect(-13, -10, 26, 1.4);
    o.fillRect(-13, 23, 26, 1.4);
    o.globalCompositeOperation = "source-over";
    // drum heads, each with its hoop cut in
    for (const d of DT_HEADS) {
      o.globalCompositeOperation = "destination-out";
      o.beginPath();
      o.arc(d.x, d.y, d.r + 1.8, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "source-over";
      part(o, d.id);
      o.beginPath();
      o.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "destination-out";
      o.lineWidth = 1.2;
      o.beginPath();
      o.arc(d.x, d.y, d.r - 2.6, 0, Math.PI * 2);
      o.stroke();
      o.globalCompositeOperation = "source-over";
    }
    // cymbals: rings with a bell, lighter than the drums
    for (const c of DT_CYMBALS) {
      o.globalCompositeOperation = "destination-out";
      o.beginPath();
      o.arc(c.x, c.y, c.r + 1.5, 0, Math.PI * 2);
      o.fill();
      o.globalCompositeOperation = "source-over";
      part(o, c.id);
      o.lineWidth = 2.4;
      o.beginPath();
      o.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      o.stroke();
      o.lineWidth = 0.9;
      o.beginPath();
      o.arc(c.x, c.y, c.r * 0.62, 0, Math.PI * 2);
      o.stroke();
      o.beginPath();
      o.arc(c.x, c.y, 4, 0, Math.PI * 2);
      o.fill();
    }
    // the sticks, from the hands to the snare and the hi-hat
    o.lineWidth = 2.6;
    for (const [id, hand, tip] of [
      [9, DT_HAND_L, DT_TIP_L],
      [10, DT_HAND_R, DT_TIP_R],
    ] as const) {
      part(o, id);
      o.beginPath();
      o.moveTo(hand[0], hand[1]);
      o.lineTo(tip[0], tip[1]);
      o.stroke();
      o.beginPath();
      o.arc(tip[0], tip[1], 2.3, 0, Math.PI * 2);
      o.fill();
    }
    o.restore();
  },
  move(out, u, v, p, _i, ht) {
    // the same 110 bpm groove as the kit seen front on
    const beat = Math.max(0, ht) * (110 / 60);
    const hat = mod(beat * 2, 1);
    const snr = mod(beat - 1, 2) / 2;
    const kick = Math.min(1, Math.exp(-mod(beat, 2) * 6) + Math.exp(-mod(beat - 2.5, 4) * 8));
    const crash = Math.exp(-mod(beat, 4) * 1.1);
    const bar8 = mod(beat, 8);
    out.x = u;
    out.y = v;
    const flex = (cx: number, cy: number, k: number) => {
      out.x = cx + (u - cx) * k;
      out.y = cy + (v - cy) * k;
    };
    if (p === 1) flex(0, 7, 1 + 0.05 * kick);
    else if (p === 4) flex(-30, 34, 1 + 0.08 * Math.exp(-snr * 14));
    else if (p === 2 || p === 3) {
      const fill = Math.exp(-mod(beat - (p === 2 ? 7 : 7.5), 8) * 7);
      flex(p === 2 ? -15 : 15, -30, 1 + 0.1 * fill);
    } else if (p === 5) flex(36, 28, 1 + 0.06 * Math.exp(-mod(beat - 3.5, 4) * 8));
    else if (p === 6) flex(-52, 2, 1 - 0.06 * Math.exp(-hat * 6));
    else if (p === 7 || p === 8) {
      // a cymbal rocks on its stand: from above it squashes one way, then the other
      const c = DT_CYMBALS[p - 6];
      const amt = p === 7 ? 0.1 * crash * Math.sin(ht * 17) : 0.035 * Math.exp(-mod(beat, 1) * 5) * Math.sin(ht * 21);
      out.x = c.x + (u - c.x) * (1 + amt);
      out.y = c.y + (v - c.y) * (1 - amt);
    } else if (p === 9) {
      // left hand: snare backbeat, over to the toms for the fill
      const w = smooth(6.75, 6.95, bar8) * (1 - smooth(7.75, 7.95, bar8));
      aim(out, u, v, DT_HAND_L, DT_TIP_L, [-15, -30], w, Math.sin(Math.PI * snr) ** 0.6);
    } else if (p === 10) {
      // right hand: hi-hat eighths, out to the crash at the top of each bar
      const b4 = mod(beat + 0.3, 4);
      const w = smooth(0, 0.22, b4) * (1 - smooth(0.42, 0.7, b4));
      aim(out, u, v, DT_HAND_R, DT_TIP_R, [-38, -60], w, Math.sin(Math.PI * hat) ** 0.7);
    }
  },
};

// A drum kit, front on. parts: 0 stands and legs, 1 bass drum, 2–3 rack
// toms, 4 snare, 5 floor tom, 6 top hi-hat, 7 crash, 8 left stick (snare),
// 9 right stick (hi-hat), 10 bottom hi-hat
const STICK_L: [number, number] = [-26, -42];
const STICK_R: [number, number] = [-46, -48];
const drums: Scene = {
  id: "drums",
  label: "Drums",
  caption: "drums, loudly",
  tall: drumsTall,
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 190, 128, 0.94);
    o.translate(0, -2);
    o.lineCap = "round";
    // stands and legs
    part(o, 0);
    o.lineWidth = 2;
    for (const [x0, y0, x1, y1] of [
      [-78, 62, -78, -4],
      [-86, 64, -78, 54],
      [-70, 64, -78, 54],
      [70, 62, 70, -34],
      [62, 64, 70, 54],
      [78, 64, 70, 54],
      [-47, 17, -47, 62],
      [-55, 64, -47, 56],
      [-39, 64, -47, 56],
      [37, 32, 37, 62],
      [59, 32, 59, 62],
      [-22, 54, -28, 62],
      [22, 54, 28, 62],
    ]) {
      o.beginPath();
      o.moveTo(x0, y0);
      o.lineTo(x1, y1);
      o.stroke();
    }
    // bass drum with its hoop
    part(o, 1);
    o.beginPath();
    o.arc(0, 30, 30, 0, Math.PI * 2);
    o.fill();
    o.globalCompositeOperation = "destination-out";
    o.lineWidth = 2;
    o.beginPath();
    o.arc(0, 30, 25, 0, Math.PI * 2);
    o.stroke();
    o.globalCompositeOperation = "source-over";
    // rack toms, snare, floor tom: shells with a cut line under the hoop
    const shell = (id: number, x: number, y: number, sw: number, sh: number) => {
      part(o, id);
      o.beginPath();
      o.roundRect(x, y, sw, sh, 3);
      o.fill();
      o.globalCompositeOperation = "destination-out";
      o.fillRect(x, y + 3, sw, 1.3);
      o.fillRect(x, y + sh - 4.3, sw, 1.3);
      o.globalCompositeOperation = "source-over";
    };
    shell(2, -28, -19, 23, 15);
    shell(3, 5, -19, 23, 15);
    shell(4, -62, 4, 30, 13);
    shell(5, 34, 6, 28, 26);
    // hi-hat pair and the crash
    part(o, 10);
    o.beginPath();
    o.ellipse(-78, -3, 17, 2.2, 0, 0, Math.PI * 2);
    o.fill();
    part(o, 6);
    o.beginPath();
    o.ellipse(-78, -8.5, 17, 2.4, 0, 0, Math.PI * 2);
    o.fill();
    o.fillRect(-79, -12, 2, 4);
    part(o, 7);
    o.beginPath();
    o.ellipse(70, -36, 23, 3, -0.2, 0, Math.PI * 2);
    o.fill();
    // the sticks, drawn at the moment of the hit
    o.lineWidth = 3;
    for (const [id, [hx, hy], tx, ty] of [
      [8, STICK_L, -46, 2],
      [9, STICK_R, -72, -11],
    ] as const) {
      part(o, id);
      o.beginPath();
      o.moveTo(hx, hy);
      o.lineTo(tx, ty);
      o.stroke();
      o.beginPath();
      o.arc(tx, ty, 2.2, 0, Math.PI * 2);
      o.fill();
    }
    o.restore();
  },
  move(out, u, v, p, _i, ht) {
    // a 110 bpm groove: hats on the eighths, snare on 2 and 4, kick on 1 and
    // 3 (plus the "and" of 3), a crash at the top of every bar
    const lv = v + 2;
    const beat = Math.max(0, ht) * (110 / 60);
    const hat = mod(beat * 2, 1);
    const snr = mod(beat - 1, 2) / 2;
    const kick = Math.exp(-mod(beat, 2) * 6) + Math.exp(-mod(beat - 2.5, 4) * 8);
    const crash = Math.exp(-mod(beat, 4) * 1.1);
    let x = u;
    let y = lv;
    if (p === 9) {
      turn(out, u, lv, STICK_R[0], STICK_R[1], 0.42 * Math.sin(Math.PI * hat) ** 0.7);
      x = out.x;
      y = out.y;
    } else if (p === 8) {
      turn(out, u, lv, STICK_L[0], STICK_L[1], 0.55 * Math.sin(Math.PI * snr) ** 0.6);
      x = out.x;
      y = out.y;
    } else if (p === 4) {
      const hit = Math.exp(-snr * 2 * 7);
      x = -47 + (u + 47) * (1 + 0.04 * hit);
      y = 10.5 + (lv - 10.5) * (1 + 0.12 * hit);
    } else if (p === 6) {
      const hit = Math.exp(-hat * 6);
      turn(out, u, lv, -78, -8.5, 0.05 * hit);
      x = out.x;
      y = out.y + 1.6 * hit;
    } else if (p === 7) {
      turn(out, u, lv, 70, -36, 0.2 * crash * Math.sin(ht * 17));
      x = out.x;
      y = out.y;
    } else if (p === 1) {
      const k = 1 + 0.06 * Math.min(1, kick);
      x = u * k;
      y = 30 + (lv - 30) * k;
    } else if (p === 2 || p === 3) {
      // a quick fill across the toms at the end of each second bar
      const fill = Math.exp(-mod(beat - (p === 2 ? 7 : 7.5), 8) * 7);
      const cx = p === 2 ? -16.5 : 16.5;
      x = cx + (u - cx) * (1 + 0.05 * fill);
      y = -11.5 + (lv + 11.5) * (1 + 0.14 * fill);
    }
    out.x = x;
    out.y = y - 2 + 0.6 * Math.min(1, kick);
  },
};

// Board games: Connect Four, upright on its feet, a game near its end. Three
// more discs are played: each appears above the board, slides to its column
// and drops, bouncing as it lands. The last one makes four on a diagonal,
// and the four pulse. Solid discs against rings. parts: 0 the frame, the
// holes and the discs already played, 1–3 the discs played now, 4 the three
// discs that the last one joins
const C4_CELL = 16;
const c4At = (col: number, row: number): [number, number] => [-48 + col * C4_CELL, 40 - row * C4_CELL];
// [column, row from the bottom, solid]
const C4_PLAYED: [number, number, boolean][] = [
  [1, 0, true],
  [1, 1, false],
  [2, 0, false],
  [2, 1, true],
  [2, 2, false],
  [3, 0, true],
  [3, 1, false],
  [3, 2, true],
  [4, 0, false],
  [4, 1, true],
  [4, 2, false],
  [5, 0, true],
  [6, 0, false],
];
const C4_WIN: [number, number][] = [
  [1, 0],
  [2, 1],
  [3, 2],
  [4, 3],
];
const C4_DROPS: { id: number; col: number; row: number; solid: boolean; at: number }[] = [
  { id: 1, col: 0, row: 0, solid: true, at: 0.15 },
  { id: 2, col: 5, row: 1, solid: false, at: 1.35 },
  { id: 3, col: 4, row: 3, solid: true, at: 2.55 },
];
const C4_HOVER_Y = -64;
const C4_R = 6.3;
const board: Scene = {
  id: "board",
  label: "Board games",
  caption: "board games, the longer the better",
  draw(o, w, h) {
    o.save();
    fit(o, w, h, 144, 140, 0.95);
    shift(o, 0, 4);
    o.lineCap = "round";
    o.lineJoin = "round";
    part(o, 0);
    // the frame and its two feet
    o.lineWidth = 2.6;
    o.beginPath();
    o.roundRect(-58, -50, 116, 100, 6);
    o.stroke();
    for (const s of [-1, 1]) {
      o.beginPath();
      o.moveTo(s * 52, 50);
      o.lineTo(s * 64, 62);
      o.moveTo(s * 70, 62);
      o.lineTo(s * 58, 62);
      o.stroke();
    }
    // the empty holes: thin rings
    o.lineWidth = 0.9;
    for (let col = 0; col < 7; col++)
      for (let row = 0; row < 6; row++) {
        const [x, y] = c4At(col, row);
        o.beginPath();
        o.arc(x, y, C4_R, 0, Math.PI * 2);
        o.stroke();
      }
    const disc = (x: number, y: number, solid: boolean, id: number, erase = true) => {
      if (erase) {
        o.globalCompositeOperation = "destination-out";
        o.beginPath();
        o.arc(x, y, C4_R + 0.8, 0, Math.PI * 2);
        o.fill();
        o.globalCompositeOperation = "source-over";
      }
      part(o, id);
      if (solid) {
        o.beginPath();
        o.arc(x, y, C4_R, 0, Math.PI * 2);
        o.fill();
      } else {
        o.lineWidth = 2.6;
        o.beginPath();
        o.arc(x, y, C4_R - 1.3, 0, Math.PI * 2);
        o.stroke();
      }
    };
    for (const [col, row, solid] of C4_PLAYED) {
      const win = C4_WIN.some(([c, r]) => c === col && r === row);
      disc(...c4At(col, row), solid, win ? 4 : 0);
    }
    // the discs still to come are drawn where they land
    for (const d of C4_DROPS) disc(...c4At(d.col, d.row), d.solid, d.id, false);
    o.restore();
  },
  move(out, u, v, p, _i, ht) {
    out.x = u;
    out.y = v;
    // the four in a row pulse once the last disc lands
    const won = ht - (C4_DROPS[2].at + 0.95);
    const pulse = won > 0 ? 0.22 * Math.abs(Math.sin(won * 5.5)) * Math.exp(-won * 0.5) : 0;
    if (p === 4) {
      const [cx, cy] = c4At(...C4_WIN.find(([c, r]) => {
        const [x, y] = c4At(c, r);
        return Math.hypot(u - x, v - y) < C4_R + 1.5;
      }) ?? C4_WIN[0]);
      out.x = cx + (u - cx) * (1 + pulse);
      out.y = cy + (v - cy) * (1 + pulse);
      return;
    }
    if (p < 1 || p > 3) return;
    const d = C4_DROPS[p - 1];
    const [lx, ly] = c4At(d.col, d.row);
    const t = ht - d.at;
    // waiting: a small knot of ink above the middle of the board
    // appear: it grows there; slide: across to its column; drop: falls,
    // speeding up, and bounces once
    const grow = smooth(0, 0.25, t);
    const slide = smooth(0.25, 0.55, t);
    const fall = clamp((t - 0.6) / 0.3, 0, 1);
    const bounce = t > 0.9 ? 5 * Math.max(0, Math.sin(((t - 0.9) / 0.18) * Math.PI)) * (t < 1.08 ? 1 : 0) : 0;
    const hx = lx * slide;
    const cy = C4_HOVER_Y + (ly - C4_HOVER_Y) * fall * fall - bounce;
    const k = 0.12 + 0.88 * grow;
    let kk = k;
    if (p === 3) kk *= 1 + pulse;
    out.x = hx + (u - lx) * kk;
    out.y = cy + (v - ly) * kk;
  },
};

/** How much of a w × h box a drawing covers, by the size its fit() picks. */
const probe = typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
function scaleIn(scene: Scene, w: number, h: number, rot: boolean) {
  if (!probe) return 0;
  fitArea = 0;
  probe.save();
  scene.draw(probe, rot ? h : w, rot ? w : h);
  probe.restore();
  return fitArea;
}
/**
 * Every picture is drawn as big as its stage allows: the side-on drawing,
 * the same drawing a quarter turn round (if it's seen from above), or its
 * tall drawing, whichever comes out largest.
 */
function bestFit(sc: Scene, w: number, h: number): { use: Scene; rot: boolean } {
  let best = { use: sc, rot: false };
  let k = scaleIn(sc, w, h, false);
  const tries: { use: Scene; rot: boolean }[] = [];
  if (sc.turn) tries.push({ use: sc, rot: true });
  if (sc.tall) tries.push({ use: sc.tall, rot: false });
  for (const t of tries) {
    const k2 = scaleIn(t.use, w, h, t.rot);
    // a clear win only, so a near-square stage keeps the usual drawing
    if (k2 > k * 1.12) {
      k = k2;
      best = t;
    }
  }
  return best;
}

/** Turn a scene into exactly n target points inside the box. */
function sample(scene: Scene, n: number, bw: number, bh: number, turned = false) {
  const c = document.createElement("canvas");
  c.width = Math.max(2, Math.round(bw));
  c.height = Math.max(2, Math.round(bh));
  const o = c.getContext("2d", { willReadFrequently: true })!;
  part(o, 0);
  fitK = 1;
  fitDX = 0;
  fitDY = 0;
  // a top-down picture can be drawn a quarter turn round, when that lets it
  // fill a tall stage instead of shrinking to the width
  const rot = turned;
  if (rot) {
    o.translate(c.width / 2, c.height / 2);
    o.rotate(-Math.PI / 2);
    o.translate(-c.height / 2, -c.width / 2);
    scene.draw(o, c.height, c.width);
  } else scene.draw(o, c.width, c.height);
  const d = o.getImageData(0, 0, c.width, c.height).data;
  const xs: number[] = [];
  const ys: number[] = [];
  const ws: number[] = [];
  const ps: number[] = [];
  {
    for (let y = 0; y < c.height; y += 2) {
      for (let x = 0; x < c.width; x += 2) {
        const q = (y * c.width + x) * 4;
        if (d[q + 3] < 128) continue;
        xs.push(x);
        ys.push(y);
        ws.push(1);
        ps.push(Math.round(d[q] / 8));
      }
    }
  }
  const tx = new Float32Array(n);
  const ty = new Float32Array(n);
  const pt = new Uint8Array(n);
  if (!xs.length) return null;
  // a loop, not Math.max(...ws): a huge screen yields more samples than a
  // spread can pass as arguments
  let maxW = 0;
  for (const v of ws) if (v > maxW) maxW = v;
  for (let i = 0; i < n; i++) {
    let j = 0;
    for (let tries = 0; tries < 30; tries++) {
      j = (Math.random() * xs.length) | 0;
      if (Math.random() * maxW <= ws[j]) break;
    }
    tx[i] = xs[j] + Math.random() * 2;
    ty[i] = ys[j] + Math.random() * 2;
    pt[i] = ps[j];
  }
  return { tx, ty, part: pt, k: fitK, dx: fitDX, dy: fitDY, rot };
}


type Box = { x: number; y: number; w: number; h: number };
/**
 * The stage: one place for every picture, set by the same grid as the words.
 * It measures where the words actually landed. When they sit in a column on
 * the left (any landscape screen) the stage is everything to their right,
 * from under the nav down to the words' own baseline. When they're stacked
 * across the bottom (portrait) it's everything between the nav and the name.
 */
function pictureBox(canvas: HTMLCanvasElement, w: number, h: number): Box {
  const short = h < 520;
  const navClear = short ? 60 : 72;
  const g = w < 640 ? 16 : w < 768 ? 24 : 40;
  const foot = short ? 16 : w < 768 ? 24 : 28;
  const fl = Math.max(g, (w - 2200) / 2);
  const cr = canvas.getBoundingClientRect();
  const hero = canvas.closest("section");
  const rect = (sel: string) => hero?.querySelector<HTMLElement>(sel)?.getBoundingClientRect() ?? null;
  const words = rect("[data-hero-words]");
  if (words && words.width < w * 0.7) {
    const gap = Math.max(24, (w - fl * 2) * 0.04);
    const x = words.right - cr.left + gap;
    return { x, y: navClear, w: Math.max(140, w - fl - x), h: Math.max(140, h - foot - navClear) };
  }
  const name = rect("[data-hero-name]");
  const bottom = (name ? name.top - cr.top : h * 0.55) - 20;
  // stacked, the pause control sits up under the nav: start below it
  const top = navClear + 36;
  return { x: g / 2, y: top, w: w - g, h: Math.max(140, bottom - top) };
}

export function MorphField({ go }: { go: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const ctl = useRef<{ paused: boolean; go: boolean }>({ paused: false, go: false });
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [current, setCurrent] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    ctl.current.go = go;
  }, [go]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    let n = 0;
    let x = new Float32Array(0);
    let y = new Float32Array(0);
    let vx = new Float32Array(0);
    let vy = new Float32Array(0);
    let fear = new Float32Array(0);
    // a share of the threads never join a picture: they keep the whole
    // screen inked while the rest gather. Each joiner also has its own small
    // delay, so a picture streams in from everywhere instead of snapping
    let ambient = new Uint8Array(0);
    let delay = new Float32Array(0);
    type Target = {
      tx: Float32Array;
      ty: Float32Array;
      part: Uint8Array;
      k: number;
      /** how far the drawing was shifted in its box, and whether it was turned */
      dx: number;
      dy: number;
      rot: boolean;
      b: Box;
      /** the drawing actually used: the scene, or its tall version */
      sc: Scene;
    };
    let targets: (Target | null)[] = [];
    let ready: boolean[] = [];
    let gen = 0;
    /** Turn picture i into points in the current stage, if not done yet. */
    function ensure(i: number) {
      if (ready[i]) return targets[i];
      ready[i] = true;
      const b = box;
      const { use, rot } = bestFit(list[i], b.w, b.h);
      const s0 = sample(use, n, b.w, b.h, rot);
      if (!s0) return (targets[i] = null);
      for (let k = 0; k < n; k++) {
        s0.tx[k] += b.x;
        s0.ty[k] += b.y;
      }
      return (targets[i] = { ...s0, b, sc: use });
    }
    const idle: (cb: () => void) => void =
      typeof window.requestIdleCallback === "function"
        ? (cb) => window.requestIdleCallback(cb, { timeout: 2000 })
        : (cb) => window.setTimeout(cb, 200);
    function prepareIdle(g: number) {
      idle(() => {
        if (g !== gen || dead) return;
        const i = ready.findIndex((r) => !r);
        if (i < 0) return;
        ensure(i);
        prepareIdle(g);
      });
    }
    // last frame's positions, kept between frames rather than made anew
    let prevX = new Float32Array(0);
    let prevY = new Float32Array(0);
    // where each point is asked to be this frame, and last frame: a jump
    // (a speed line wrapping round, the cursor blinking) moves the point with
    // it rather than letting it streak across
    let goalX = new Float32Array(0);
    let goalY = new Float32Array(0);
    let lastX = new Float32Array(0);
    let lastY = new Float32Array(0);
    let freshGoals = true;
    const mv = { x: 0, y: 0 };
    const list: Scene[] = [f1, games, dj, board, drums];
    let box: Box = { x: 0, y: 0, w: 0, h: 0 };
    // between pictures each thread bends through its own random spot on the
    // page, so a hand-off fills the whole hero the way the entrance does
    let scatX = new Float32Array(0);
    let scatY = new Float32Array(0);
    let snapX = new Float32Array(0);
    let snapY = new Float32Array(0);
    let ctrlX = new Float32Array(0);
    let ctrlY = new Float32Array(0);
    // the last TR positions of every thread, a ring: frame k at row k
    const TR = 16;
    let trX = new Float32Array(0);
    let trY = new Float32Array(0);
    let trI = 0;
    let trN = 0;
    const WAKE_LEVELS = 5;
    const wake: number[][] = Array.from({ length: WAKE_LEVELS }, () => []);
    let morph = false;
    let swirl = 1;
    function rollScatter() {
      for (let i = 0; i < n; i++) {
        scatX[i] = Math.random() * w;
        scatY[i] = Math.random() * h;
      }
      swirl = -swirl;
    }
    let sceneIdx = 0;
    let phaseStart = 0;
    let started = false;
    let startedAt = 0;
    // the pointer: where it is, how far it has moved since the last frame
    // (dx, dy) and its smoothed velocity per frame (vx, vy). Only movement
    // stirs the ink; a resting pointer leaves the picture alone
    const pointer = { x: -1e4, y: -1e4, dx: 0, dy: 0, vx: 0, vy: 0, on: false };

    // on the first frame after the go signal, every thread starts on the
    // edge of the screen, so the first picture streams in from all sides
    function seedEdges() {
      for (let i = 0; i < n; i++) {
        const side = i % 4;
        const t = Math.random();
        x[i] = side === 0 ? t * w : side === 1 ? w + 4 : side === 2 ? t * w : -4;
        y[i] = side === 0 ? -4 : side === 1 ? t * h : side === 2 ? h + 4 : t * h;
        vx[i] = 0;
        vy[i] = 0;
      }
    }

    // A few long, fine threads of ink that wander the hero on their own,
    // never joining a picture: the look the loose ink has for a moment as
    // the page first loads, kept for good. Each is a stream of ink let out a
    // drop at a time from one spot; every drop rides the same flow field as
    // the loose ink, so they follow one another along the same current and
    // draw it as a single fine line, a little frayed where they drift apart.
    // Each drop draws its own short trail every frame, so the line reads the
    // same whatever the picture is doing. The pointer sweeps the drops
    // exactly as it sweeps the rest of the ink. Every so often a stream moves
    // its spring somewhere else and the old line runs out.
    const SP = 70; // drops per stream
    const ST = 22; // trail points kept per drop
    const LIFE = 7.5; // seconds a drop lives
    const EMIT = LIFE / SP;
    type Stream = {
      ex: number;
      ey: number;
      /** seconds until the spring moves */
      move: number;
      acc: number;
      next: number;
      ti: number;
      x: Float32Array;
      y: Float32Array;
      vx: Float32Array;
      vy: Float32Array;
      age: Float32Array;
      fear: Float32Array;
      on: Uint8Array;
      tn: Uint8Array;
      tx: Float32Array;
      ty: Float32Array;
    };
    let streams: Stream[] = [];
    let lastNow = 0;
    function spring(st: Stream) {
      st.ex = w * (0.05 + Math.random() * 0.9);
      st.ey = h * (0.05 + Math.random() * 0.9);
      st.move = 9 + Math.random() * 7;
    }
    function makeStreams() {
      const k = extras ? (w < 768 ? 2 : 3) : 1;
      streams = Array.from({ length: k }, () => {
        const st: Stream = {
          ex: 0,
          ey: 0,
          move: 0,
          acc: 0,
          next: 0,
          ti: 0,
          x: new Float32Array(SP),
          y: new Float32Array(SP),
          vx: new Float32Array(SP),
          vy: new Float32Array(SP),
          age: new Float32Array(SP),
          fear: new Float32Array(SP),
          on: new Uint8Array(SP),
          tn: new Uint8Array(SP),
          tx: new Float32Array(SP * ST),
          ty: new Float32Array(SP * ST),
        };
        spring(st);
        return st;
      });
    }
    const S_LEVELS = 6;
    const S_INK = ["236,232,220", "250,249,244", "255,255,255"];
    const sSegs: number[][] = Array.from({ length: 3 * S_LEVELS }, () => []);
    function drawStreams(c: CanvasRenderingContext2D, dt: number, stir: boolean, R: number, speed: number, t: number) {
      for (const s of sSegs) s.length = 0;
      const R2 = R * R;
      for (const st of streams) {
        if (dt > 0) {
          st.move -= dt;
          if (st.move < 0) spring(st);
          // let out a drop every EMIT seconds
          st.acc += dt;
          while (st.acc >= EMIT) {
            st.acc -= EMIT;
            const i = st.next;
            st.next = (st.next + 1) % SP;
            st.x[i] = st.ex + (Math.random() - 0.5) * 3;
            st.y[i] = st.ey + (Math.random() - 0.5) * 3;
            st.vx[i] = 0;
            st.vy[i] = 0;
            st.age[i] = 0;
            st.fear[i] = 0;
            st.tn[i] = 0;
            st.on[i] = 1;
          }
          st.ti = (st.ti + 1) % ST;
        }
        for (let i = 0; i < SP; i++) {
          if (!st.on[i]) continue;
          if (dt > 0) {
            st.age[i] += dt;
            if (st.age[i] > LIFE) {
              st.on[i] = 0;
              continue;
            }
            // the loose ink's own flow, and the pointer's own push
            const a = noise(st.x[i] * 0.0022 + t * 0.05, st.y[i] * 0.0022 - t * 0.04) * Math.PI * 4;
            let ax = Math.cos(a) * 0.35;
            let ay = Math.sin(a) * 0.35;
            let f = st.fear[i] * 0.97;
            if (stir) {
              const dx = st.x[i] - pointer.x;
              const dy = st.y[i] - pointer.y;
              const d2 = dx * dx + dy * dy;
              if (d2 < R2 && d2 > 0.01) {
                const d = Math.sqrt(d2);
                const near = 1 - d / R;
                const push = near * near;
                ax += (pointer.vx * 0.5 + (dx / d) * speed * 0.18) * push;
                ay += (pointer.vy * 0.5 + (dy / d) * speed * 0.18) * push;
                f = Math.max(f, near * Math.min(1, speed / 22));
              }
            }
            st.fear[i] = f;
            st.vx[i] = (st.vx[i] + ax) * 0.82;
            st.vy[i] = (st.vy[i] + ay) * 0.82;
            st.x[i] += st.vx[i];
            st.y[i] += st.vy[i];
            if (st.x[i] < -40 || st.x[i] > w + 40 || st.y[i] < -40 || st.y[i] > h + 40) {
              st.on[i] = 0;
              continue;
            }
            st.tx[i * ST + st.ti] = st.x[i];
            st.ty[i * ST + st.ti] = st.y[i];
            st.tn[i] = Math.min(ST, st.tn[i] + 1);
          }
          // a drop fades in as it leaves the spring and out as it dies
          const ag = st.age[i];
          const life = smooth(0, 0.8, ag) * (1 - smooth(LIFE - 2, LIFE, ag));
          const f = st.fear[i];
          const band = f <= 0.2 ? 0 : f <= 0.55 ? 1 : 2;
          const base = (band ? 0.95 : 0.6) * life;
          const n0 = st.tn[i];
          for (let j = 1; j < n0; j++) {
            const q0 = i * ST + ((st.ti - j + 1 + ST) % ST);
            const q1 = i * ST + ((st.ti - j + ST) % ST);
            const x0 = st.tx[q0];
            const y0 = st.ty[q0];
            const x1 = st.tx[q1];
            const y1 = st.ty[q1];
            if (Math.abs(x1 - x0) > 40 || Math.abs(y1 - y0) > 40) break;
            const al = base * (1 - j / ST);
            const lv = Math.min(S_LEVELS - 1, Math.floor(al * S_LEVELS));
            if (lv < 0 || al < 0.03) continue;
            sSegs[band * S_LEVELS + lv].push(x0, y0, x1, y1);
          }
        }
      }
      c.lineWidth = 0.9;
      sSegs.forEach((sg, s) => {
        if (!sg.length) return;
        const band = Math.floor(s / S_LEVELS);
        const lv = s % S_LEVELS;
        c.strokeStyle = `rgba(${S_INK[band]},${((lv + 0.5) / S_LEVELS).toFixed(3)})`;
        c.beginPath();
        for (let q = 0; q < sg.length; q += 4) {
          c.moveTo(sg[q], sg[q + 1]);
          c.lineTo(sg[q + 2], sg[q + 3]);
        }
        c.stroke();
      });
    }

    // Quality: how much ink, at what resolution, with which extras. It starts
    // from what the device says about itself, then the first second of
    // frames decides: a device that can't keep up steps down (fewer threads,
    // plain resolution, no extras) until it can
    const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
    const weak =
      (nav.hardwareConcurrency || 8) <= 4 || (nav.deviceMemory || 8) <= 4 || !!nav.connection?.saveData;
    let quality = weak ? 0.6 : 1;
    let dprCap = weak ? 1 : 2;
    let extras = !weak; // the wake trails and the second and third streams
    const probeFrames: number[] = [];
    let probeLast = 0;
    let probeRounds = 0;
    function judge(now: number) {
      if (probeRounds >= 2 || reduce) return;
      if (probeLast) probeFrames.push(now - probeLast);
      probeLast = now;
      if (probeFrames.length < 45) return;
      probeFrames.sort((a, b) => a - b);
      const median = probeFrames[probeFrames.length >> 1];
      probeFrames.length = 0;
      probeLast = 0;
      probeRounds++;
      if (median > 22) {
        quality *= median > 40 ? 0.45 : 0.65;
        dprCap = 1;
        extras = false;
        layout();
      } else probeRounds = 2; // keeping up: stop measuring
    }

    function layout() {
      const r = canvas!.getBoundingClientRect();
      w = r.width;
      h = r.height;
      dpr = Math.min(dprCap, window.devicePixelRatio || 1);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      const mobile = w < 768;
      box = pictureBox(canvas!, w, h);
      const area = box.w * box.h;
      const shape = Math.min(mobile ? 2600 : 5200, area / (mobile ? 34 : 46)) * quality;
      const count = Math.round(shape / 0.62);
      if (count !== n) {
        n = count;
        morph = false;
        x = new Float32Array(n);
        y = new Float32Array(n);
        vx = new Float32Array(n);
        vy = new Float32Array(n);
        fear = new Float32Array(n);
        ambient = new Uint8Array(n);
        delay = new Float32Array(n);
        goalX = new Float32Array(n);
        goalY = new Float32Array(n);
        lastX = new Float32Array(n);
        lastY = new Float32Array(n);
        scatX = new Float32Array(n);
        scatY = new Float32Array(n);
        snapX = new Float32Array(n);
        snapY = new Float32Array(n);
        ctrlX = new Float32Array(n);
        ctrlY = new Float32Array(n);
        trX = new Float32Array(n * TR);
        trY = new Float32Array(n * TR);
        trN = 0;
        prevX = new Float32Array(n);
        prevY = new Float32Array(n);
        for (let i = 0; i < n; i++) {
          x[i] = Math.random() * w;
          y[i] = Math.random() * h;
          ambient[i] = i % 25 < 9 ? 1 : 0;
          delay[i] = Math.random() * 0.45;
        }
        if (started) seedEdges();
      }
      rollScatter();
      makeStreams();
      // only the picture on screen is prepared now; the rest are prepared one
      // at a time in idle moments, or on demand if one is needed sooner
      targets = list.map(() => null);
      ready = list.map(() => false);
      gen++;
      ensure(sceneIdx);
      prepareIdle(gen);
      freshGoals = true;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.fillStyle = `rgb(${BG.join(",")})`;
      ctx!.fillRect(0, 0, w, h);
    }

    function frame(now: number) {
      raf = requestAnimationFrame(frame);
      if (!visible || !n) return;
      const c = ctx!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!started) {
        if (!ctl.current.go) return;
        started = true;
        startedAt = now;
        phaseStart = now;
        if (!reduce) seedEdges();
      }
      judge(now);

      // scene clock: form (the entrance, or the morph out of the last
      // picture), hold, and straight on to the next
      let el = now - phaseStart;
      const hold = ctl.current.paused || reduce;
      // the drifting lines keep their own clock, which stops when paused
      const sdt = !hold && lastNow ? Math.min(0.05, (now - lastNow) / 1000) : 0;
      lastNow = now;
      if (!hold && el > CYCLE) {
        sceneIdx = (sceneIdx + 1) % list.length;
        phaseStart = now;
        el = 0;
        freshGoals = true;
        rollScatter();
        // hand straight over: every thread flies from where it is right now
        // into its place in the next picture, along its own curve. The curves
        // bow out across the page, so mid-flight the ink fills the hero
        const nt = ensure(sceneIdx);
        if (nt) {
          morph = true;
          for (let i = 0; i < n; i++) {
            if (ambient[i]) continue;
            snapX[i] = x[i];
            snapY[i] = y[i];
            const dx = nt.tx[i] - x[i];
            const dy = nt.ty[i] - y[i];
            const len = Math.hypot(dx, dy) + 1;
            const mx = x[i] + dx / 2;
            const my = y[i] + dy / 2;
            const amp = len * (0.2 + 0.4 * Math.random()) * swirl;
            // the control point overshoots this thread's random spot, so at
            // mid-flight the ink is spread across most of the page
            ctrlX[i] = mx - (dy / len) * amp + (scatX[i] - mx) * 1.3;
            ctrlY[i] = my + (dx / len) * amp + (scatY[i] - my) * 1.3;
          }
        }
        setCurrent(sceneIdx);
      }
      if (hold) {
        el = Math.min(el, FORM + 1);
        phaseStart = now - el; // hold the clock where it is
      }
      const tgt = ensure(sceneIdx);
      // pull: rises while forming, full while holding
      const pull = el >= FORM ? 1 : morph ? 0.3 + 0.7 * (el / FORM) ** 2 : (el / FORM) ** 2;

      // short trails while the ink first floods in, the long ink trails after
      const entry = Math.max(0, 1 - (now - startedAt) / 2200);
      const fade = reduce ? 1 : Math.max(0.07 + pull * 0.1, 0.32 * entry);
      c.fillStyle = `rgba(${BG.join(",")},${fade})`;
      c.fillRect(0, 0, w, h);

      const t = now / 1000;
      // the pointer's speed this frame, smoothed so one jumpy event doesn't
      // blast the picture and a stop lets it settle within a few frames
      pointer.vx = pointer.vx * 0.55 + pointer.dx * 0.45;
      pointer.vy = pointer.vy * 0.55 + pointer.dy * 0.45;
      pointer.dx = 0;
      pointer.dy = 0;
      const speed = Math.min(80, Math.hypot(pointer.vx, pointer.vy));
      const stir = pointer.on && speed > 0.4;
      // a faster sweep reaches further
      const R = Math.max(44, Math.min(w, h) * 0.07) * (0.7 + 0.6 * Math.min(1, speed / 40));
      const R2 = R * R;
      const ns = 0.0022;
      // the speed limit grows with the screen, so the ink arrives as quickly
      // on a 4K monitor as on a laptop
      const cap = 2.2 * Math.max(1, Math.min(w, h) / 820);

      // while a picture holds it stays alive: it breathes (a slow, slight
      // swell) and every dot circles its spot. It stays where it is: the
      // pointer moves dots, never the picture
      const B = tgt ? tgt.b : box;
      const cx0 = B.x + B.w / 2;
      const cy0 = B.y + B.h / 2;
      const breath = 1 + 0.016 * Math.sin(t * 0.9);
      const wob = Math.max(1.2, Math.min(B.w, B.h) * 0.0045);

      // the held picture plays: each scene moves its own parts. It starts
      // just before the picture fully lands, so the motion grows out of it
      const sc = tgt ? tgt.sc : list[sceneIdx];
      const live = tgt && sc.move && !reduce ? smooth(FORM * 0.75, FORM * 1.05, el) : 0;
      const ht = (el - FORM * 0.8) / 1000;
      if (tgt) {
        for (let i = 0; i < n; i++) {
          let gx = tgt.tx[i];
          let gy = tgt.ty[i];
          if (live > 0 && !ambient[i]) {
            const u = (gx - cx0) / tgt.k;
            const v = (gy - cy0) / tgt.k;
            // into the drawing's own units: undo the quarter turn and the shift
            const du = (tgt.rot ? -v : u) - tgt.dx;
            const dv = (tgt.rot ? u : v) - tgt.dy;
            sc.move!(mv, du, dv, tgt.part[i], i, ht);
            const rx = mv.x + tgt.dx;
            const ry = mv.y + tgt.dy;
            const su = tgt.rot ? ry : rx;
            const sv = tgt.rot ? -rx : ry;
            gx = cx0 + (u + (su - u) * live) * tgt.k;
            gy = cy0 + (v + (sv - v) * live) * tgt.k;
          }
          goalX[i] = gx;
          goalY[i] = gy;
        }
      }
      const jump = Math.max(14, Math.min(B.w, B.h) * 0.05);
      const holding = el >= FORM && el < FORM + HOLD && !freshGoals;

      const px = prevX;
      const py = prevY;
      for (let i = 0; i < n; i++) {
        if (reduce) {
          // no motion: the picture is simply there
          if (!ambient[i] && tgt) {
            x[i] = tgt.tx[i];
            y[i] = tgt.ty[i];
          }
          px[i] = x[i];
          py[i] = y[i];
          continue;
        }
        px[i] = x[i];
        py[i] = y[i];
        let ax = 0;
        let ay = 0;
        // this thread's own pull: never for ambient ones; staggered for the rest
        let pi = 0;
        let flying = false;
        if (!ambient[i]) {
          if (el >= FORM) pi = 1;
          else if (morph && tgt) flying = true;
          else {
            const kk = Math.min(1, Math.max(0, (el / FORM - delay[i]) / 0.55));
            pi = kk * kk * (3 - 2 * kk);
          }
        }
        const fi = flying ? 0 : 1 - pi;
        // loose ink rides the flow field; so does picture ink the pointer has
        // swept loose, which is what curls a wake into a fan
        const fl = flying ? 0 : Math.max(fi, fear[i]);
        if (fl > 0.01) {
          const a = noise(x[i] * ns + t * 0.05, y[i] * ns - t * 0.04) * Math.PI * 4;
          ax += Math.cos(a) * 0.35 * fl;
          ay += Math.sin(a) * 0.35 * fl;
        }
        if (flying) {
          // along this thread's curve from the last picture to the next,
          // each thread a little behind or ahead of its neighbours
          const s = clamp((el / FORM - delay[i] * 0.6) / 0.73, 0, 1);
          const e = s * s * (3 - 2 * s);
          const q = 1 - e;
          const gx = q * q * snapX[i] + 2 * q * e * ctrlX[i] + e * e * goalX[i];
          const gy = q * q * snapY[i] + 2 * q * e * ctrlY[i] + e * e * goalY[i];
          ax += (gx - x[i]) * 0.3;
          ay += (gy - y[i]) * 0.3;
        } else if (tgt && pi > 0) {
          // a playing picture follows its motion tightly; forming ink stays loose
          // dots the pointer has just swept aside drift home more slowly,
          // so the wake stays visible for a moment before the picture heals
          const k = (0.012 + pi * 0.05 + (pi > 0.99 ? live * 0.16 : 0)) * (1 - 0.92 * fear[i]);
          if (holding) {
            const jx = goalX[i] - lastX[i];
            const jy = goalY[i] - lastY[i];
            if (Math.abs(jx) > jump || Math.abs(jy) > jump) {
              x[i] += jx;
              y[i] += jy;
              px[i] = x[i];
              py[i] = y[i];
            }
          }
          const gx = cx0 + (goalX[i] - cx0) * breath + Math.sin(t * 1.3 + i * 0.71) * wob;
          const gy = cy0 + (goalY[i] - cy0) * breath + Math.cos(t * 1.1 + i * 0.53) * wob;
          ax += (gx - x[i]) * k * pi;
          ay += (gy - y[i]) * k * pi;
        }
        // cap the drift and pull so far-off threads glide in as ink, not
        // as streaks; the pointer's push (below) stays sharp on purpose
        const am = Math.hypot(ax, ay);
        if (am > cap && !flying && !(holding && live > 0.5 && pi > 0.99)) {
          ax *= cap / am;
          ay *= cap / am;
        }
        let f = fear[i] * 0.97;
        if (stir) {
          const dx = x[i] - pointer.x;
          const dy = y[i] - pointer.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.01) {
            // the dots under a moving pointer are carried along the way it
            // moves and parted to either side, both as hard as it moves
            const d = Math.sqrt(d2);
            const near = 1 - d / R;
            const push = near * near;
            ax += (pointer.vx * 0.5 + (dx / d) * speed * 0.18) * push;
            ay += (pointer.vy * 0.5 + (dy / d) * speed * 0.18) * push;
            f = Math.max(f, near * Math.min(1, speed / 22));
          }
        }
        fear[i] = f;
        const damp = 0.82 - fi * 0.06;
        vx[i] = (vx[i] + ax) * damp;
        vy[i] = (vy[i] + ay) * damp;
        x[i] += vx[i];
        y[i] += vy[i];
        // threads that drift off one side come back on the other
        if (x[i] < -10) x[i] += w + 20;
        else if (x[i] > w + 10) x[i] -= w + 20;
        if (y[i] < -10) y[i] += h + 20;
        else if (y[i] > h + 10) y[i] -= h + 20;
      }

      lastX.set(goalX);
      lastY.set(goalY);
      freshGoals = false;
      // every thread's last few positions, so a swept one can draw its wake
      trI = (trI + 1) % TR;
      trX.set(x, trI * n);
      trY.set(y, trI * n);
      trN = Math.min(TR, trN + 1);

      // ink: each thread draws the step it just took, plus a dot where it is
      const bands: [string, number, number][] = [
        [CALM, -1, 0.2],
        [UNEASY, 0.2, 0.55],
        [ALARMED, 0.55, 9],
      ];
      // the drifting lines first, furthest back
      drawStreams(c, sdt, stir, R, speed, t);
      // the ambient ink next, quieter, so the pictures read on top of it
      c.strokeStyle = "rgba(236,232,220,0.42)";
      c.lineWidth = 1.1;
      c.beginPath();
      for (let i = 0; i < n; i++) {
        if (!ambient[i] || fear[i] > 0.2) continue;
        if (Math.abs(x[i] - px[i]) > 40 || Math.abs(y[i] - py[i]) > 40) continue;
        c.moveTo(px[i], py[i]);
        c.lineTo(x[i], y[i]);
      }
      c.stroke();
      c.lineWidth = 1;
      for (const [col, lo, hi] of bands) {
        c.strokeStyle = col;
        c.fillStyle = col;
        c.beginPath();
        for (let i = 0; i < n; i++) {
          const f = fear[i];
          if (f <= lo || f > hi) continue;
          if (ambient[i] && f <= 0.2) continue;
          if (Math.abs(x[i] - px[i]) > 40 || Math.abs(y[i] - py[i]) > 40) continue;
          c.moveTo(px[i], py[i]);
          c.lineTo(x[i], y[i]);
        }
        c.stroke();
        if (pull > 0.6) {
          for (let i = 0; i < n; i++) {
            const f = fear[i];
            if (f <= lo || f > hi || ambient[i]) continue;
            c.fillRect(x[i] - 0.7, y[i] - 0.7, 1.4, 1.4);
          }
        }
      }

      // picture ink the pointer has swept loose draws its recent path, so a
      // sweep through a picture fans out into fine curling strands, the way
      // it does through the loose ink, fading back as the dots settle
      if (!reduce && extras) {
        for (const sg of wake) sg.length = 0;
        for (let i = 0; i < n; i++) {
          const f = fear[i];
          if (ambient[i] || f < 0.05) continue;
          for (let j = 1; j < trN; j++) {
            const q0 = ((trI - j + 1 + TR) % TR) * n + i;
            const q1 = ((trI - j + TR) % TR) * n + i;
            const x0 = trX[q0];
            const y0 = trY[q0];
            const x1 = trX[q1];
            const y1 = trY[q1];
            if (Math.abs(x1 - x0) > 40 || Math.abs(y1 - y0) > 40) break;
            // brighter the more it's stirred, fainter along the tail
            const lv = Math.min(WAKE_LEVELS - 1, Math.floor((j / TR) * WAKE_LEVELS + (1 - f) * 1.5));
            wake[lv].push(x0, y0, x1, y1);
          }
        }
        c.lineWidth = 0.8;
        wake.forEach((sg, lv) => {
          if (!sg.length) return;
          c.strokeStyle = `rgba(250,249,244,${(0.6 * (1 - lv / WAKE_LEVELS)).toFixed(3)})`;
          c.beginPath();
          for (let q = 0; q < sg.length; q += 4) {
            c.moveTo(sg[q], sg[q + 1]);
            c.lineTo(sg[q + 2], sg[q + 3]);
          }
          c.stroke();
        });
      }

      // a slow band of light sweeps across the held picture, every few seconds
      if (pull > 0.6 && !reduce) {
        const span = B.w + B.h * 0.6;
        const band = (((t / 4.5) % 1) * 1.5 - 0.25) * span;
        const width = Math.max(30, span * 0.05);
        for (const [alpha, lo, hi] of [
          [0.35, 0.5, 1],
          [0.85, 0, 0.5],
        ] as const) {
          c.fillStyle = `rgba(250,255,228,${alpha})`;
          for (let i = 0; i < n; i++) {
            if (ambient[i] || fear[i] > 0.2) continue;
            const d = Math.abs((x[i] - B.x) + (y[i] - B.y) * 0.6 - band) / width;
            if (d < lo || d >= hi) continue;
            c.fillRect(x[i] - 1, y[i] - 1, 2, 2);
          }
        }
      }
    }

    function onMove(e: PointerEvent) {
      const r = canvas!.getBoundingClientRect();
      const nx = e.clientX - r.left;
      const ny = e.clientY - r.top;
      // a fresh touch or a pointer coming back in starts from rest
      if (pointer.on && e.type === "pointermove") {
        pointer.dx += nx - pointer.x;
        pointer.dy += ny - pointer.y;
      }
      pointer.x = nx;
      pointer.y = ny;
      pointer.on = true;
    }
    function onLeave() {
      pointer.on = false;
      pointer.vx = 0;
      pointer.vy = 0;
    }

    let tm = 0;
    const onResize = () => {
      clearTimeout(tm);
      tm = window.setTimeout(layout, 150);
    };
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);

    // once this effect is cleaned up (a remount, Strict Mode's double run in
    // dev) a late font load must not start a second loop on the same canvas:
    // two swarms would draw two pictures at once. The fonts settle where the
    // words land, and so where the stage is
    let dead = false;
    document.fonts.ready.then(() => {
      if (dead) return;
      layout();
      setScenes(list);
      raf = requestAnimationFrame(frame);
    });

    const hero = canvas.closest("section") ?? canvas;
    hero.addEventListener("pointermove", onMove as EventListener);
    hero.addEventListener("pointerdown", onMove as EventListener);
    hero.addEventListener("pointerleave", onLeave);
    hero.addEventListener("pointerup", onLeave);
    window.addEventListener("resize", onResize);
    return () => {
      dead = true;
      clearTimeout(tm);
      cancelAnimationFrame(raf);
      io.disconnect();
      hero.removeEventListener("pointermove", onMove as EventListener);
      hero.removeEventListener("pointerdown", onMove as EventListener);
      hero.removeEventListener("pointerleave", onLeave);
      hero.removeEventListener("pointerup", onLeave);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <>
      <canvas ref={ref} aria-hidden className={s.canvas} />
      {scenes.length > 0 && (
        <>
          <p className="sr-only" aria-live="polite">
            Now drawing {scenes[current]?.caption}
          </p>
          {/* moving content needs a way to stop it (WCAG 2.2.2) */}
          <button
            type="button"
            className={s.pause}
            aria-pressed={paused}
            aria-label={paused ? "Play the ink animation" : "Pause the ink animation"}
            onClick={() => {
              ctl.current.paused = !ctl.current.paused;
              setPaused(ctl.current.paused);
            }}
          >
            {paused ? "Play" : "Pause"}
          </button>
        </>
      )}
    </>
  );
}
