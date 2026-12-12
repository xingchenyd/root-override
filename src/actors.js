// All geometry is local to the actor. Only the fixed, inked outlines go into this cache.
const ink = new Map();
const TAU = Math.PI * 2;
const { sin, cos, abs } = Math;
const unit = v => Math.max(0, Math.min(1, v));

function shape(c, d, color, edge, width = 1) {
  let path = ink.get(d);
  if (!path) {
    path = new Path2D(d);
    ink.set(d, path);
  }
  if (color) {
    c.fillStyle = color;
    c.fill(path);
  }
  if (edge) {
    c.strokeStyle = edge;
    c.lineWidth = width;
    c.stroke(path);
  }
}

function arc(c, x, y, r, color, width, from = 0, to = TAU) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.stroke();
}

function glow(c, x, y, r, color, aspect = 1) {
  c.save();
  c.translate(x, y);
  c.scale(1, aspect);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  c.fillStyle = g;
  c.fillRect(-r, -r, r * 2, r * 2);
  c.restore();
}

// A taper of streaming light, aligned with travel rather than screen-space facing.
function wake(c, dir, size, color, t) {
  c.save();
  c.rotate(dir);
  c.scale(size, size);
  const g = c.createLinearGradient(-3, 0, 0, 0);
  g.addColorStop(0, 'transparent');
  g.addColorStop(1, color);
  shape(c, 'M0 -1.05L-3 -.55L-1.75 -.36L-3.1 -.19L-2 .04L-2.7 .37L-1.4 .5L-3 .8L0 1Z', g);
  c.fillStyle = g;
  for (let i = 0; i < 9; i++) {
    const x = (i * .41 + t * 6) % 1;
    c.fillRect(-1 - x * 2.3, sin(i * 2.4 + 1.4) * (1.1 + i * .045), .68 + x, .055);
  }
  c.restore();
}

// The two ribbons share a knot, but flutter at different wavelengths.
function ribbon(c, t, run, under) {
  c.save();
  c.translate(-4, -9);
  c.rotate((under ? -.4 : -.11) + run * .25);
  c.scale(1 + run * .48, under ? .72 : 1);
  const wave = sin(t * 5.6 + (under ? 2.2 : 0));
  const a = 3 + 2.5 * wave;
  const b = 3 + sin(t * 5 + .9) * 3.5;
  c.beginPath();
  c.moveTo(1, -2);
  c.bezierCurveTo(-10, a, -13, -b - 5, -22, -b);
  c.quadraticCurveTo(-26, -b + .4, -31, -b + 5 + wave * 2);
  c.lineTo(-25, -b + 3);
  c.lineTo(-27, -b + 5);
  c.lineTo(-22, -b + 3);
  c.lineTo(-23, -b + 4);
  c.bezierCurveTo(-16, -b + .7, -9, 7 + a, 1, 1);
  c.closePath();
  c.strokeStyle = '#001825';
  c.lineWidth = 1.4;
  c.stroke();
  c.fillStyle = under ? '#007f9a' : '#18e8ed';
  c.fill();
  c.beginPath();
  c.moveTo(-2, -1);
  c.bezierCurveTo(-11, a + .2, -15, -b - 4.2, -23, -b + 1);
  c.strokeStyle = under ? '#02dce4' : '#ccffff';
  c.lineWidth = .9;
  c.stroke();
  c.restore();
}

function boot(c, side, gait, lift, run) {
  c.save();
  c.translate(side * 2.6, 6);
  c.rotate(side * (-.29 + gait * .77) + run * .15);
  shape(c, 'M-3 -1L3 -1L3.4 4L2.1 7L-2.2 9L-3.8 5Z', '#172539', '#030915', 1.5);
  shape(c, 'M-3 0L-3 4L1 3L-2 6L-1 8L-3.8 5Z', '#50657a');
  c.translate(0, 6);
  c.rotate(.25 * side + lift * 1.1);
  shape(c, 'M-2 0L2.5 -.4L1.6 5L4.7 7L4.4 8L-2.3 8L-1.9 5Z', '#0c1423', '#000612', 1.25);
  shape(c, 'M-2 0H2.8L2 1.5H-2.4Z M-1.7 5V2L-.4 5Z', '#5f7c91');
  shape(c, 'M-1.8 7.8H4.4 M-2 1L.8 .7', null, '#5eeff6', .8);
  c.restore();
}

function sleeve(c, swing, near) {
  c.save();
  c.translate(near ? -5 : 5, -6);
  c.rotate(swing);
  shape(c, 'M-2 -2L2 -1L3 2L2 6L4 9L3 13L1 14L-2 12L-3 7L-2 5L-3 1Z', '#0b1324', '#010817', 1.4);
  shape(c, 'M-2 -2L2 -1L2.7 1L.4 .2L-1 3L-3 3Z M-2 6L1 5L-.6 7L2 10L-1 10Z', near ? '#475d77' : '#24344b');
  shape(c, 'M-3.2 7L1 6L1.7 7L-1.4 8L.2 10L-1 11Z', '#13d2e4');
  shape(c, 'M-2.8 2L-2 -1L.6 -1 M.5 12L3 11', null, '#a4f7ff', .8);
  c.restore();
}

function head(c, look, t) {
  c.save();
  c.translate(1, -15 + look);
  c.rotate(.07 + look * .16);
  // A lit cheek, exposed eye and a graphite half mask.
  shape(c, 'M-5 -4L6 -3L7 3L6 6L1 8L-5 5Z', '#e7b9aa', '#030f20', 1.4);
  shape(c, 'M-5 0L2 3L7 2L6.6 6L2 8L-4 6Z', '#0c1c34');
  shape(c, 'M2 1L7 0L6 1.6L3 2Z', '#031b29');
  shape(c, 'M4.2 1L6.1 .6L5.4 2.5H4.3Z', '#26ffff');
  if (look < -.5) {
    shape(c, 'M-5 -3L6 -4L7 2L3 7L-4 6Z', '#748ba7');
    shape(c, 'M0 -1L6 -2L7 3L5 2L5 5L3 3L1 6Z', '#bad7e7');
  }
  // Pale hair has a dark keyline and blue shadows so it stays legible over the floor effects.
  shape(c, 'M-4 7L-4 5L-8 7L-7 4L-11 5L-8 2L-12 1L-8 -1L-11 -4L-6 -4L-8 -8L-2 -6L-1 -9L3 -6L5 -8L6 -5L10 -3L7 -3L9 1L5 -1L3 4L2 1L-1 5L-2 3Z', '#dff8ff', '#001325', 1.25);
  shape(c, 'M-4 6L-4 4L-7 6L-6 3L-10 4L-6 1L-10 1L-3 -1L-6 2L.5 -2L-1 2L3 -2L3 3L2 .2L-1 4L-2 2Z', '#80a3ba');
  shape(c, 'M-9 -3L-3 -3L-6 -7L-1 -4L-.4 -8L4 -5L8 -3L4 -3L3 -.2L2 -3L-5 .2L-2 -2Z', '#fff');
  shape(c, 'M-10 1L-6 0 M-8 4L-4 2 M-5 -6L-2 -5', null, '#a6ffff', .9);
  c.restore();
  // Folded collar, buckled on the left.
  shape(c, 'M-8 -10L-3 -11L3 -9L8 -10L6 -6L1 -4L-6 -6Z', '#04becb', '#042439');
  shape(c, 'M-7 -9L-4 -10L4 -8L7 -9L4 -7Z', '#aaffff');
  shape(c, 'M-5 -7L2 -6L6 -7L.8 -4Z', '#027690');
  if (look >= -.5) glow(c, 5, -12, 4 + .5 * sin(t * 5), '#50feff85');
}

// The off-hand casts a pulse toward the administrator, independently of stride.
// Compute the angle in shoulder space so the wrist never leaves the arm.
function cast(c, angle, kick) {
  c.save();
  c.translate(5, -5);
  c.rotate(angle);
  c.rotate(.3 + kick * .38);
  shape(c, 'M-2 -2L4 -3L8 -1L8 1L3 3L-2 2Z', '#334d60', '#020819', 1.2);
  c.translate(6, 0);
  c.rotate(-.55 - kick * .74);
  shape(c, 'M-1 -2L4 -3L8 -1L8 1L5 2L-1 2Z', '#142334', '#031226', 1.3);
  shape(c, 'M0 -2L5 -2L7 0L4 -1L2 1Z', '#49f7fd');
  c.translate(8, 0);
  c.rotate(.25 + kick * .36);
  c.save();
  c.scale(.4,1);
  arc(c, 0, 0, 4 + 2 * kick, '#82fafa', .85);
  c.restore();
  if (kick > 0) {
    c.globalAlpha *= kick;
    glow(c, 4, 0, 14, '#22fafa');
    shape(c, 'M-2 0L3 -1L0 -5L7 -1L19 0L7 1L1 5L3 1Z', '#eaffff');
  }
  c.restore();
}

export function drawHero(c, p, t) {
  const dash = unit(p.dash / .16);
  const hit = unit(p.hit / .2);
  const speed = Math.hypot(p.vx, p.vy);
  const run = dash ? 1 : unit(speed / 185);
  const direction = dash && speed > 1 ? Math.atan2(p.vy, p.vx) : p.dir;
  const step = t * 17;
  const gait = dash ? -.91 : sin(step) * run;
  const bob = (1 - run) * sin(t * 3.6) * .7 - abs(gait) * 1.4;
  const face = cos(direction) < 0 ? -1 : 1;
  c.save();
  c.translate(p.x, p.y);
  c.lineJoin = 'round';
  c.setLineDash([]);
  glow(c, 0, 21, 23, '#000510f5', .37);
  glow(c, 0, 1, 35, '#00dbea50');
  if (dash) wake(c, direction, 18 + dash * 7, '#49fbffde', t);
  if (p.ifr > 0) {
    c.globalAlpha *= .78 + .2 * sin(t * 34);
    arc(c, 0, 0, 21, '#8fffffa8', 1.3, t * 6, t * 6 + 2);
    arc(c, 0, 0, 21, '#8fffffa8', 1.3, t * 6 + 3.14, t * 6 + 5.14);
  }
  c.save();
  c.translate(-hit * face * 2, bob);
  c.scale(face * 1.1, 1.1);
  const lean = .06 + run * .18 + (dash ? .36 : 0) - hit * .28;
  c.rotate(lean);
  c.save();
  c.translate(-3, 2);
  c.rotate(run * .28 + .12 * sin(t * 6));
  shape(c, 'M0 0Q-4 8 -18 9L-13 10L-20 15L-13 13L-14 15L-6 13L-9 16L2 10L4 1Z', '#0b1628', '#001325', 1.2);
  shape(c, 'M0 2Q-7 10 -16 9L-10 10L-13 12L-3 9Z', '#3d546a');
  shape(c, 'M-16 14L-7 11L-9 13L-2 10', null, '#00dae6', 1.1);
  c.restore();
  const lift = dash ? .5 : cos(step) * run;
  boot(c, 1, gait, Math.max(0, -lift), run);
  boot(c, -1, gait, Math.max(0, lift), run);
  const casting = !dash && !hit && Number.isFinite(p.aim);
  const castAngle = casting ? Math.atan2(sin(p.aim), face * cos(p.aim)) - lean : 0;
  if (!casting) sleeve(c, -.32 - gait * .8, false);
  else if (sin(castAngle) < -.32) cast(c, castAngle, p.kick);
  shape(c, 'M-7 -8L-2 -10L6 -8L6 -2L4 2L7 7L2 6L0 10L-3 7L-10 10L-5 1Z', '#101c2e', '#020b17', 1.6);
  shape(c, 'M-6 -7L1 -7L4 -3L2 -4L1 1L-4 -1Z M-4 4L0 4L-8 8Z M4 2L5 5L2 4Z', '#3c5065');
  shape(c, 'M-4 1L4 -6 M-5 2L5 3', null, '#010a12', 2.3);
  shape(c, 'M-5 1L4 -6 M-5 2L5 3 M-6 5L-8 8', null, '#869bb0', .65);
  shape(c, 'M-2 1L1 1L1 3L-2 3Z M2 -3L4 -5L4 -2Z', '#53eff6');
  ribbon(c, t, run, true);
  sleeve(c, .28 + gait * .85 + (dash ? .85 : 0), true);
  ribbon(c, t, run, false);
  head(c, sin(direction), t);
  if (casting && sin(castAngle) >= -.32) cast(c, castAngle, p.kick);
  c.restore();
  if (hit || dash) {
    c.globalAlpha *= hit || dash;
    glow(c, 0, -2, 29, hit ? '#ffb9c3' : '#c2ffffbc');
  }
  c.restore();
}

// Broken seals. Their graduation marks are static in ring space.
let graduations;
function seal(c, t, phase, charge, broken, split) {
  c.save();
  c.rotate(t * (.24 + phase * .1) + charge * .8);
  if (!graduations) {
    graduations = new Path2D();
    for (let i = 0; i < 96; i++) {
      if (i % 16 > 12 || i % 13 === 1) continue;
      const a = i * TAU / 96;
      const r = i % 4 === 0 ? 52 : 56;
      graduations.moveTo(r * cos(a), r * sin(a));
      graduations.lineTo(60 * cos(a), 60 * sin(a));
    }
  }
  c.strokeStyle = broken ? '#8eafcb99' : '#ff394eec';
  c.lineWidth = 1.2;
  c.stroke(graduations);
  for (let i = 0; i < 6; i++) {
    c.save();
    c.rotate(TAU * i / 6);
    c.translate((64 + 12 * i) * split, (i % 2 ? -45 : 23) * split);
    c.rotate((i % 2 ? .55 : -.62) * split);
    c.translate(broken ? 6 * sin(i * 4 + t * 4) : charge * 3, 0);
    const end = i % 2 === 0 ? .8 : .93;
    arc(c, 0, 0, 62, broken ? '#8192b644' : '#ff203449', 6, .03, end);
    arc(c, 0, 0, 62, broken ? '#96b7da' : '#ff4149', 2.2, .03, end);
    arc(c, 0, 0, 62, broken ? '#d7f9ff' : '#ffcab1', .95, .03, .46 + charge * .3);
    shape(c, 'M63 -3L61 1L63 9L64 5L71 0Z', broken ? '#74899f' : '#db102b');
    shape(c, 'M63 -2L62 0L64 4L68 0Z', broken ? '#d3eeff' : '#ffb0a5');
    c.restore();
  }
  c.rotate(-t * .83);
  c.setLineDash([18, 4, 4, 6, 25, 11]);
  arc(c, 0, 0, 49, broken ? '#b6dbf773' : '#ff385c9c', 1);
  if (phase >= 2) arc(c, 0, 0, 67, broken ? '#b6dbf76b' : '#ff4259cb', .8);
  c.restore();
}

function orbit(c, t, phase, charge, broken, split) {
  const count = phase + 4;
  for (let i = 0; i < count; i++) {
    const angle = TAU * i / count - t * (.16 + phase * .052) - charge * .56;
    const r = 73 + 2 * sin(i * 4.8 + t * 3) - charge * 13 + split * (115 + i * 12);
    c.save();
    c.translate(cos(angle) * r, sin(angle) * r + (broken ? 5 : 0));
    c.rotate(sin(t * 2.3 + i) * .22 + charge * (angle + 1.56) + split * (i % 2 ? 5 : -6));
    const s = .9 + .18 * sin(angle * 3 + t);
    c.scale(s, s);
    shape(c, 'M0 -12L4.7 -.5L.5 11L-5 .6Z', '#070913', broken ? '#8ca4c4' : '#f42f48', .85);
    shape(c, 'M0 -11L-.7 -2L-4.5 .2Z M-4 .8L-.5 -1L0 8Z', '#3e4258');
    shape(c, 'M0 -11L4 -.7L1 1L2 -1Z M4 0L.7 9L1 2Z', broken ? '#d1edff' : '#eb1630');
    shape(c, 'M-1 -4L0 3L1 -1Z', '#ffdfd7');
    c.restore();
  }
}

// Each side is mirrored from the same set of etched plates. Suspension cables
// connect the outer vanes to the inner body, well behind the moving iris.
function mantle(c, t, phase, charge, broken) {
  const seam = broken ? '#6984a6' : '#ed1935';
  c.save();
  c.translate(1.6 * sin(t * 2.9) + charge * 4, -charge * 4);
  shape(c, 'M24 -17Q54 -9 37 25Q27 34 20 16M38 -18Q54 4 39 13Q30 21 37 35M42 -9Q44 37 27 22L22 26M33 0Q37 50 18 28', null, '#02040e', 2.1);
  shape(c, 'M36 29Q28 15 43 10M36 20Q29 29 27 23M41 -6Q44 27 31 26', null, '#805263', .62);
  shape(c, 'M23 -29L42 -49L38 -30L49 -34L43 -15L62 -5L45 -3L57 13L37 7L31 22L27 43L19 31L8 43L9 6Z', '#060710', '#02030b', 2);
  shape(c, 'M24 -24L41 -47L33 -25L38 -30L32 -2Z M36 -5L59 -5L42 -12Z M41 0L55 12L42 5Z M32 8L27 38L20 16Z', '#383a4c');
  shape(c, 'M42 -47L34 -27L39 -31L34 -13L44 -32L38 -29Z M38 -12L59 -5L46 -9Z M30 18L27 36L23 23Z', '#77162c');
  shape(c, 'M35 -37L40 -45L35 -26 M47 -33L43 -16L59 -6 M44 -1L55 11 M28 34L26 40L25 30', null, seam, 1.1);
  if (phase >= 2) {
    shape(c, 'M43 -15L61 -28L49 -13L46 -9Z M34 14L50 36L37 24Z', '#131521', '#fc3548');
    shape(c, 'M46 -14L59 -26L48 -14Z M35 16L48 33L41 22Z', '#bf1e38');
  }
  c.restore();
}

function maskHalf(c, t, charge, broken) {
  const hot = broken ? '#93b2cd' : '#ff203a';
  c.save();
  c.translate(charge * 1.7, sin(t * 3.6) * .6);
  // Outer cheek and the beveled prongs of the crown.
  shape(c, 'M11 -26L26 -44L29 -28L36 -34L37 -21L45 -28L41 -11L34 -7L28 9L24 24L13 34L4 48L0 23L15 11L26 2L14 -10Z', '#0e0e1a', '#020610', 2);
  shape(c, 'M12 -24L25 -43L20 -25L26 -29L28 -20L21 -10Z M28 -20L35 -31L33 -16L29 -10Z M37 -20L44 -26L40 -13L35 -8Z M18 17L31 6L24 24L10 31Z', '#444153');
  shape(c, 'M17 -30L24 -40L21 -31Z M26 -20L34 -28L28 -16Z M38 -18L41 -22L40 -15Z M24 16L30 7L25 19L21 21Z', '#9a8691');
  shape(c, 'M27 -29L24 -20L27 -24L25 -13L20 -22Z M36 -25L33 -12L36 -14L28 3L32 -12Z M33 3L26 22L28 12L20 24L25 13Z', '#070612');
  shape(c, 'M26 -42L28 -31L24 -21 M35 -28L33 -14L31 -12 M44 -26L41 -12L36 -9L30 2 M25 18L20 30L15 34', null, hot, .94);
  // Tall central crown, split by the hot seam down the forehead.
  shape(c, 'M0 -51L7 -39L11 -42L18 -27L30 -15L26 -3L15 -10L0 -15Z', '#181625', '#030510', 1.4);
  shape(c, 'M0 -50L7 -37L10 -40L15 -28L11 -29L18 -19L7 -28L1 -21Z', '#383645');
  shape(c, 'M0 -46L5 -35L2 -37L1 -22Z M10 -37L14 -30L12 -30Z M16 -26L28 -15L25 -12Z', '#666070');
  shape(c, 'M6 -34L7 -24L2 -17L11 -20L20 -12L14 -23L12 -20Z M17 -20L21 -11L26 -5L20 -14Z', '#050510');
  shape(c, 'M1 -46L1 -31L0 -23 M9 -39L17 -26L15 -26L25 -15 M21 -12L27 -4', null, hot, .9);
  c.restore();
}

function chin(c, charge, broken) {
  c.save();
  c.translate(0, charge * 3);
  const edge = broken ? '#85a0c2' : '#ed1330';
  shape(c, 'M0 18L17 8L34 -3L30 5L23 9L25 12L15 21L0 53L-15 21L-25 12L-23 9L-30 5L-34 -3L-17 8Z', '#090a16', '#030510', 1.3);
  shape(c, 'M-31 0L-10 13L0 22V51L-10 27L-8 26L-19 14L-13 15Z', '#5b5362');
  shape(c, 'M-31 0L-6 16L-1 22L-11 16L-9 19L-18 13Z M-9 23L-3 28L-2 40Z', '#9b8892');
  shape(c, 'M0 22L31 0L15 16L17 12L5 26L0 49Z', '#2c2b3c');
  shape(c, 'M-23 10L-16 12L-7 24L-19 15Z M-6 21L-2 25L-3 28Z M2 27L19 10L5 28L1 45Z', '#0e0e19');
  shape(c, 'M-28 3L-7 15L0 20L7 15L28 3 M-15 20L-9 29L0 52L9 28L14 22', null, edge, .95);
  shape(c, 'M-1 33L0 51L1 32L0 37Z', broken ? '#c9e8ff' : '#ff726a');
  c.restore();
}

// The observatory's brass armillary locks together while charging. In the abyss
// its two pivots become jointed wings; each vane has an independent hinge.
function armillary(c, t, charge, split) {
  c.save();
  const tilt = .42 * cos(t * 1.4) * (1 - charge);
  c.rotate(tilt);
  const gold = '#ffc578';
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    c.translate(98 * split, -56 * split);
    c.rotate(-split * .56);
    arc(c, 0, 0, 78, '#130819ea', 6, -1.19, 1.19);
    arc(c, 0, 0, 78, gold, 1.35, -1.19, 1.19);
    for (let j = -3; j <= 3; j++) {
      c.save();
      c.rotate(j * .38);
      c.translate(78, 0);
      shape(c, 'M-7 0L0 -2L6 0L0 2Z', '#c99051', '#24131e');
      c.restore();
    }
    c.translate(78, 0);
    c.rotate(t * .8);
    shape(c, 'M0 -15L4 -4L15 0L4 4L0 15L-4 4L-15 0L-4 -4Z', '#392048', gold);
    shape(c, 'M0 -8L4 0L0 8L-4 0Z', '#c0a4ff');
    glow(c, 0, 0, 14, '#d495ffba');
    c.restore();
  }
  c.restore();
}

function wing(c, t, charge, broken, split) {
  c.save();
  c.translate(37 + 96 * split, -6 - 84 * split);
  c.rotate((broken ? .57 : -.18) + charge * .4 + .075 * sin(t * 3) + split * 1.3);
  const edge = broken ? '#9be4ef' : '#fd6048';
  shape(c, 'M-3 -9L31 -31L62 -28L33 -17L13 -1L4 3Z', '#1c1526', '#040410', 2);
  shape(c, 'M-2 -7L31 -30L54 -28L28 -24Z', '#544758');
  shape(c, 'M17 -13L29 -24L49 -27L31 -22Z', edge);
  for (let i = 3; i >= 0; --i) {
    c.save();
    c.translate(30 - 4 * i, -25 + 6 * i + split * i * 12);
    c.rotate(-.33 + i * (.28 - .1 * charge) + sin(t * 4 - i * .65) * .085 + split * i * .46);
    const size = 1 - i * .145;
    c.scale(size, size);
    shape(c, 'M-7 -1L8 -10L25 -9L57 -18L41 -1L19 5L24 8L7 8Z', '#0c0a14', '#02020b', 2);
    shape(c, 'M-4 -2L8 -9L24 -8L54 -16L26 -4L15 -6Z M4 1L27 2L13 6Z', '#4c3946');
    shape(c, 'M3 -2L16 -4L26 -2L48 -10L31 -1L21 1Z M-2 -5L9 -11L18 -10L8 -9Z', edge);
    shape(c, 'M29 -6L47 -13L34 -7Z', '#ffd39e');
    c.restore();
  }
  c.restore();
}

function eye(c, b, t, charge, broken) {
  const a = b.dir;
  const tracking = broken ? .3 : 1;
  const pulse = sin(t * 4.3) * .5 + .5;
  const rage = b.mood === 'rage', analytical = b.mood === 'adapt';
  const hot = broken ? '#9ddfff' : rage ? '#ff7b37' : '#ff2838';
  shape(c, 'M-27 0Q-14 -12 0 -16Q17 -11 27 0Q13 11 0 18Q-14 12 -27 0Z', '#130310', hot, 1.2);
  c.save();
  c.translate(cos(a) * 3 * tracking, sin(a) * 1.85 * tracking);
  if (broken) c.scale(1, .67 + .09 * sin(t * 7));
  else if (!charge) {
    const blink = Math.max(0, (cos(t * 1.38 + 2) - .994) / .006);
    c.scale(1, (analytical ? .8 : rage ? 1.08 : 1) * (1 - .8 * blink));
  }
  c.scale(1 + .14 * charge, 1 + .14 * charge);
  const iris = c.createRadialGradient(0, 0, 0, 0, 0, 14);
  iris.addColorStop(0, broken ? '#f1feff' : '#fff9ce');
  iris.addColorStop(.33, broken ? '#93f6ff' : rage ? '#ffdb62' : '#ff6d3b');
  iris.addColorStop(.64, broken ? '#1897e3' : '#ff031e');
  iris.addColorStop(.92, broken ? '#253251' : '#9e001d');
  iris.addColorStop(1, '#0c0611');
  c.fillStyle = iris;
  c.beginPath();
  c.arc(0, 0, 14, 0, TAU);
  c.fill();
  c.save();
  c.rotate(t * .35);
  c.setLineDash([.55, 1.1, .8, 1.7]);
  arc(c, 0, 0, 10.4, broken ? '#adffff70' : '#ffb07b77', 4);
  arc(c, 0, 0, 14.7, hot, 1.8);
  c.restore();
  arc(c, 0, 0, 12.9, broken ? '#9deaff' : '#ff7d6a', .68);
  if (analytical && !broken) {
    for (let i = 0; i < 4; ++i) {
      const theta = i * TAU / 4 - t * 1.9;
      arc(c, 0, 0, 17, '#ffeab2', 1.35, theta, theta + 1);
    }
  }
  glow(c, 0, 0, 25 + charge * 17, broken ? '#59edff9a' : '#ff172d97');
  glow(c, 0, 0, 33 + charge * 26, broken ? '#97f3ffba' : '#ff5438dc', .06 + charge * .04);
  c.scale(1.05 + pulse * .18 + charge * .7, 1);
  shape(c, 'M0 -11Q-3 1 0 11Q3 0 0 -11Z', '#fffef0', broken ? '#bfffff' : '#ffcb90', .7);
  shape(c, 'M-21 0L-9 -.5L-4 0L-9 .5Z M4 0L9 -.5L21 0L9 .5Z', '#fff8ed');
  c.restore();
  if (rage && !broken) {
    shape(c, 'M-30 -14L-17 -13L0 -6L17 -13L30 -14L14 -8L0 -3L-14 -8Z', '#110612', '#ff5a48', 1);
    shape(c, 'M-28 -12L-12 -10L-1 -4L-18 -10Z M28 -12L12 -10L1 -4L18 -10Z', '#ffc04c');
  }
}

export function drawBoss(c, b, t) {
  const phase = b.phase || 1;
  const broken = b.stun > 0;
  const { split = 0, recoil = 0, emerge = 0 } = b;
  const rush = split ? 0 : unit(b.rush / .42);
  const charge = broken || split ? 0 : rush ? 1 : unit(b.charge);
  const hit = unit(b.hit / .2);
  const bob = sin(t * 2.9) * 2.25;
  c.save();
  c.translate(b.x, b.y);
  c.setLineDash([]);
  c.lineJoin = 'round';
  glow(c, 0, 39, 61, '#01010fe8', .33);
  glow(c, 0, 10, 80, broken ? '#4dccff4c' : '#ff053b49', .7);
  if (rush) wake(c, b.dir, 45, '#f51d3dbb', t);
  c.translate(hit * 2 * sin(t * 83), bob + (broken ? 5 : 0) - 18 * emerge);
  c.scale(1 + recoil * .045, 1 - recoil * .034);
  glow(c, 0, 0, 91 + charge * 12, broken ? '#69beff74' : '#ee002aac');
  if (phase === 2) armillary(c, t, charge, split);
  if (phase === 3) {
    for (const sign of [-1, 1]) {
      c.save();
      c.scale(sign, 1);
      wing(c, t, charge, broken, split);
      c.restore();
    }
  }
  c.save();
  c.globalAlpha *= broken ? .56 : 1;
  seal(c, t, phase, charge, broken, split);
  orbit(c, t, phase, charge, broken, split);
  c.restore();
  c.rotate(broken ? .18 * cos(t * 4) : .04 * cos(b.dir) + sin(t * 53) * charge * .026);
  if (rush) c.translate(4 * cos(b.dir), 4 * sin(b.dir));
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.translate(71 * split + 8 * emerge, -29 * split + recoil * 5);
    c.rotate(-.93 * split - .08 * recoil);
    mantle(c, t, phase, charge, broken);
    c.restore();
  }
  c.save();
  c.globalAlpha *= 1 - unit(split * 3);
  shape(c, 'M0 -45L37 -9L25 19L0 49L-25 19L-37 -9Z', '#050711');
  c.restore();
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    c.translate(44 * split + 3 * emerge, 12 * split * sign);
    c.rotate(-.45 * split);
    maskHalf(c, t, charge, broken);
    c.restore();
  }
  c.save();
  c.translate(7 * split, split * split * 133 + charge * 2 + recoil * 4);
  c.rotate(.68 * split);
  chin(c, charge, broken);
  c.restore();
  c.save();
  c.scale(1 + recoil * .25, 1 - unit(split) * .95);
  eye(c, b, t, charge, broken);
  c.restore();
  if (broken && !split) {
    shape(c, 'M-24 -34L-18 -19L-20 -14L-12 -11M18 -30L11 -24L13 -18L9 -13M-15 14L-6 23L-8 26L-4 38M25 12L15 15L9 25L3 26', null, '#99ffff', 1.2);
  } else if (charge > 0) {
    c.save();
    c.globalAlpha *= charge;
    c.rotate(b.dir);
    glow(c, 0, 0, 76, '#ff66579f', .12);
    shape(c, 'M-65 0L-5 -1L5 -1L73 0L5 1L-5 1Z', '#fff7d9');
    c.restore();
  }
  if (hit) {
    c.globalAlpha *= hit;
    glow(c, 0, 0, 64, '#fff6e8');
    shape(c, 'M-46 25L-8 1L36 -21L7 -1Z M-12 -31L4 -3L15 32L-2 1Z', '#fff');
  }
  c.restore();
}
