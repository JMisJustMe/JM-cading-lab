import * as T from './three.module.js';
import { GLTFLoader } from './vendor/GLTFLoader.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';

const loader = new GLTFLoader();
const assets = Object.create(null);
const models = [
  { file: 'ironfist', name: 'Amber', source: 'Ironfist', height: 1.05 },
  { file: 'lunar_priestess', name: 'Azure', source: 'Lunar Priestess', height: 1.10 },
  { file: 'shadow_striker', name: 'Violet', source: 'Shadow Striker', height: 1.05 },
];
export const characters = models;

export async function preparePresentation(onReady) {
  const load = async name => {
    assets[name] = await loader.loadAsync(new URL('assets/' + name + '.glb', import.meta.url).href);
  };
  const arena = fetch(new URL('arena-mesh.json', import.meta.url)).then(async response => {
    if (!response.ok) throw new Error('Arena mesh could not load');
    const { positions } = await response.json();
    if (!Array.isArray(positions) || positions.length < 9 || positions.length % 9 ||
        !positions.every(Number.isFinite)) throw new Error('Arena mesh is invalid');
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    g.rotateX(-Math.PI / 2);
    g.computeVertexNormals();
    assets.plinth = g;
  });
  await Promise.all([
    Promise.all([load('die'), load('holder'), arena]).then(() => onReady('arena')),
    Promise.all(models.map(m => load(m.file))).then(() => onReady('cast')),
  ]);
}

export function plinth() { return assets.plinth; }

export function dieGeometry() {
  const parts = [];
  assets.die.scene.updateMatrixWorld(true);
  assets.die.scene.traverse(mesh => {
    if (!mesh.isMesh) return;
    parts.push({ geometry: mesh.geometry.clone().applyMatrix4(mesh.matrixWorld), material: mesh.material });
  });
  parts.sort((a, b) => Number(/recess/i.test(a.material.name)) - Number(/recess/i.test(b.material.name)));
  const geometry = mergeGeometries(parts.map(p => p.geometry), true);
  for (const part of parts) part.geometry.dispose();
  return { geometry, materials: parts.map(p => p.material) };
}

export function mountCharacter(shell, index) {
  const spec = models[index];
  const source = assets[spec.file];
  const model = source.scene.clone(true);
  const pivot = new T.Group();
  pivot.add(model);
  const bounds = new T.Box3().setFromObject(model);
  const height = bounds.max.y - bounds.min.y;
  model.position.y = -bounds.min.y;
  pivot.scale.setScalar(spec.height / height);
  model.traverse(mesh => {
    if (!mesh.isMesh) return;
    // Some original primitives export position only. Generate normals once for lit rendering.
    if (!mesh.geometry.hasAttribute('normal')) mesh.geometry.computeVertexNormals();
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  shell.clear();
  shell.add(pivot);
  const mixer = new T.AnimationMixer(model);
  const animations = new Map(source.animations.map(clip => [clip.name, mixer.clipAction(clip)]));
  shell.userData.actor = { pivot, mixer, animations, selected: null };
  return spec;
}

export function pose(shell, kind, phase = 0) {
  const actor = shell.userData.actor;
  if (!actor) return;
  const { pivot, mixer, animations } = actor;
  const clip = { walk: 'JM_WALK', push: 'JM_STRIKE', roll: 'JM_GUARD',
    climb: 'JM_GUARD', jump: 'JM_EVADE' }[kind];
  if (actor.selected !== clip) {
    mixer.stopAllAction();
    actor.selected = clip;
  }
  const action = animations.get(clip);
  if (action) {
    action.play();
    action.time = Math.max(0, Math.min(.999, phase)) * action.getClip().duration;
    mixer.update(0);
  }
  const weight = Math.sin(Math.PI * phase);
  pivot.rotation.set(kind === 'push' ? .21 * weight : kind === 'climb' ? .18 * weight : 0,
    0, kind === 'roll' ? -.21 * weight : 0);
  pivot.position.y = kind === 'idle' ? .007 * Math.sin(phase) : 0;
}

export function makeStone() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const image = ctx.createImageData(160, 160);
  let seed = 859;
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  for (let y = 0; y < 160; y++) for (let x = 0; x < 160; x++) {
    const i = (y * 160 + x) * 4;
    const vein = Math.sin(x*.068 + Math.sin(y*.038)*3 + Math.cos(y*.096)*.9);
    const n = Math.round(170 + 20*vein + 36*(random()-.5));
    image.data.set([n, n, n, 255], i);
  }
  ctx.putImageData(image, 0, 0);
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = i % 2 ? 'rgba(247,230,202,.18)' : 'rgba(23,38,43,.17)';
    ctx.fillRect(random()*160, random()*160, 1+random()*2.5, 1);
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const material = (color, metalness = 0, roughness = .72, extras = {}) =>
  new T.MeshStandardMaterial({color, metalness, roughness, ...extras});

export function decorateBoard(parent, tiles, base) {
  const stone = makeStone();
  base.material.map = stone;
  base.material.color.set(0x455151);
  base.material.roughness = .72;
  const tileGeometry = new T.BoxGeometry(.957, .12, .957);
  const palette = [0x427a7b,0x567d7b,0x63908b,0x386a70,0x517f84];
  const edge = material(0xaa6d39,.61,.4);
  const groove = material(0x26363a,.45,.65);
  const indicator = material(0xeecb85,.15,.36,{emissive:0xeb9e42,emissiveIntensity:.22});
  const detail = new T.Group();
  detail.name = 'Inlaid brass board and personal die cradle';
  parent.add(detail);
  const pieces = new Map();
  const add = (geo, mat, x,y,z, ry=0, rx=0) => {
    geo.rotateX(rx).rotateY(ry).translate(x,y,z);
    if (!pieces.has(mat)) pieces.set(mat,[]);
    pieces.get(mat).push(geo);
  };
  for (const [i,tile] of tiles.entries()) {
    tile.geometry.dispose();
    tile.geometry = tileGeometry;
    tile.material.map = stone;
    tile.material.bumpMap = stone;
    tile.material.bumpScale = .031;
    tile.material.color.setHex(palette[(i*31+Math.floor(i/7)*3)%palette.length]);
    const { x,z } = tile.position;
    for (const dx of [-1,1]) for (const dz of [-1,1]) {
      if (Math.abs(x) !== 3 && Math.abs(z) !== 3) continue;
      add(new T.BoxGeometry(.062,.002,.018),indicator,x+dx*.363,.021,z+dz*.397);
      add(new T.BoxGeometry(.018,.002,.062),indicator,x+dx*.397,.021,z+dz*.363);
    }
  }
  for (const sign of [-1,1]) {
    add(new T.BoxGeometry(7.58,.043,.046),edge,0,.013,sign*3.55);
    add(new T.BoxGeometry(.046,.043,7.58),edge,sign*3.55,.013,0);
    for (let i=-3;i<=3;i++) {
      add(new T.BoxGeometry(.68,.115,.04),groove,i,-.36,sign*3.843);
      add(new T.BoxGeometry(.04,.115,.68),groove,sign*3.843,-.36,i);
      add(new T.BoxGeometry(.43,.024,.043),indicator,i,-.355,sign*3.865);
      add(new T.BoxGeometry(.043,.024,.43),indicator,sign*3.865,-.355,i);
    }
  }
  for (const [radius,height,y,mat] of [[.82,.23,-.26,groove],[.77,.055,-.129,edge],
    [.70,.11,-.064,groove],[.63,.028,.01,indicator]]) {
    add(new T.CylinderGeometry(radius,radius*1.05,height,8),mat,-4.8,y,3,Math.PI/8);
  }
  add(new T.BoxGeometry(1.28,.30,.45),groove,-4.23,-.38,3);
  add(new T.BoxGeometry(1.21,.073,.28),edge,-4.23,-.19,3);
  for (const [mat, source] of pieces) {
    const mesh = new T.Mesh(mergeGeometries(source),mat);
    mesh.receiveShadow = true;
    detail.add(mesh);
    for (const geometry of source) geometry.dispose();
  }
}

export function holderWorld(group) {
  const arm = assets.holder.scene.clone(true);
  arm.traverse(mesh => {
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.material = mesh.material.clone();
  });
  group.add(arm);
  const copper = material(0x94603d,.61,.42);
  const masonry = material(0x334e53,.22,.76);
  const footer = material(0x1e3037,.32,.72);
  const trim = material(0x546e70,.36,.5);
  const glow = material(0xffb253,.2,.33,{emissive:0xff8b28,emissiveIntensity:2.1});
  const cool = material(0x68b4a8,.24,.36,{emissive:0x4c9d91,emissiveIntensity:1.22});
  const pieces = new Map();
  const add = (geo,mat,x,y,z,rotation=0,tip=0) => {
    if (geo.index) {
      const original = geo;
      geo = geo.toNonIndexed();
      original.dispose();
    }
    geo.rotateX(tip).rotateY(rotation).translate(x,y,z);
    if (!pieces.has(mat)) pieces.set(mat,[]);
    pieces.get(mat).push(geo);
  };
  add(new T.CylinderGeometry(24,24,.55,72),footer,0,-5.4,0);
  add(new T.CylinderGeometry(6.1,6.7,.65,12),masonry,0,-4.82,0);
  add(new T.CylinderGeometry(5.6,5.8,.22,12),copper,0,-4.38,0);
  add(new T.CylinderGeometry(4,5.5,.75,12),footer,0,-4.15,0);
  for (let i=0;i<4;i++) add(new T.TorusGeometry(6.45 + i*1.8,.037,6,96),
    i % 2 ? trim : copper,0,-5.10,0,0,Math.PI/2);
  // The rear crescent is open to the camera. Radial ribs turn into a gallery above the basin.
  for (let i=0;i<15;i++) {
    const a = (-158 + i*19)*Math.PI/180;
    const x = Math.cos(a)*13, z = Math.sin(a)*13;
    if (x>2 && z>1) continue;
    const facing = Math.PI/2-a;
    add(new T.BoxGeometry(2.05,.67,1.89),footer,x,-4.66,z,facing);
    add(new T.BoxGeometry(1.65,.23,1.55),copper,x,-4.23,z,facing);
    add(new T.BoxGeometry(1.12,7.0,1.11),masonry,x,-.63,z,facing);
    add(new T.BoxGeometry(.48,5.4,.26),trim,x*.956,-.76,z*.956,facing);
    add(new T.BoxGeometry(.072,4.45,.03),cool,x*.942,-.70,z*.942,facing);
    add(new T.BoxGeometry(1.66,.31,1.6),copper,x,2.95,z,facing);
    add(new T.BoxGeometry(2.38,.51,1.69),masonry,x,3.22,z,facing);
    add(new T.CylinderGeometry(.25,.11,.32,8),copper,x*.91,-2.64,z*.91,facing);
    add(new T.OctahedronGeometry(.145),glow,x*.91,-2.39,z*.91,facing);
    for (const y of [-3.9,1.9]) add(new T.BoxGeometry(1.25,.16,1.24),trim,x,y,z,facing);
    if (i<14) {
      const next = a + 19*Math.PI/180;
      const mx = (x + Math.cos(next)*13)/2, mz = (z + Math.sin(next)*13)/2;
      if (!(mx>2 && mz>1)) {
        add(new T.BoxGeometry(4.55,.40,1.30),footer,mx,3.45,mz,-(a+next)/2+Math.PI/2);
        add(new T.BoxGeometry(4.55,.10,1.37),copper,mx,3.71,mz,-(a+next)/2+Math.PI/2);
      }
    }
  }
  // A second gallery catches the light between the columns and gives the chamber depth.
  for (let i=0;i<22;i++) {
    const a=(-166+i*13)*Math.PI/180;
    const x=Math.cos(a)*18.6, z=Math.sin(a)*18.6;
    if (x>3 && z>1) continue;
    const facing=Math.PI/2-a;
    add(new T.BoxGeometry(4.7,1.1,2.2),masonry,x,-4.05,z,facing);
    add(new T.BoxGeometry(4.7,.16,2.32),trim,x,-3.48,z,facing);
    add(new T.BoxGeometry(.74,4.4,.75),footer,x,-.95,z,facing);
    add(new T.BoxGeometry(4.65,.47,1.2),masonry,x,1.25,z,facing);
    add(new T.BoxGeometry(4.64,.10,1.27),copper,x,1.53,z,facing);
    add(new T.BoxGeometry(.19,1.34,.10),cool,x*.974,-1.43,z*.974,facing);
  }
  for (const side of [-1,1]) {
    for (const [x,y,z,r] of [[6.28,-1.8,-.84,.86],[6.62,-1.94,-.98,.91],
      [7.25,-2.2,-1.14,.90],[7.56,-2.3,-1.25,.94]]) {
      const cuff = new T.TorusGeometry(r,.09,12,40);
      cuff.rotateY(side*1.37).rotateZ(side*.28);
      add(cuff,x === 6.62 || x === 7.25 ? copper : footer,side*x,y,z);
    }
    for (const [x,y,z,r] of [[8.65,-3.28,-1.44,1.17],[8.65,-4.13,-1.44,1.18]]) {
      add(new T.CylinderGeometry(r*.84,r,.78,12),masonry,side*x,y,z);
      add(new T.CylinderGeometry(r,r,.12,12),copper,side*x,y-.4,z);
    }
  }
  for (const [mat, geos] of pieces) {
    const mesh = new T.Mesh(mergeGeometries(geos),mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    for (const geo of geos) geo.dispose();
  }
  group.userData.release = () => {
    for (const mat of pieces.keys()) mat.dispose();
    arm.traverse(o => { if (o.isMesh) o.material.dispose(); });
    for (const o of [...group.children]) if (o !== arm) o.geometry.dispose();
    group.clear();
    delete group.userData.release;
  };
}

export function createReadiness() {
  const bar = document.querySelector('#loadProgress');
  const status = document.querySelector('#loadStatus');
  const checks = new Set();
  const labels = { renderer: 'Renderer', arena: 'Arena and dice', cast: 'Character models',
    controls: 'Controls', frame: 'First frame' };
  return {
    ready(key) {
      checks.add(key);
      bar.value = checks.size;
      status.textContent = Object.entries(labels).filter(([id])=>!checks.has(id))
        .map(([,label])=>label).join(' · ') || 'Ready';
    },
    failed(error) {
      status.textContent = error.message;
      document.querySelector('#loadRetry').hidden = false;
    },
  };
}

export function makeContactShadows(scene) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const fade = ctx.createRadialGradient(32,32,4,32,32,31);
  fade.addColorStop(0,'rgba(9,23,23,.88)');
  fade.addColorStop(.55,'rgba(9,23,23,.68)');
  fade.addColorStop(1,'rgba(9,23,23,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,64,64);
  const material = new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas), transparent:true,
    opacity:.76,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
  const geometry = new T.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  const shadows = Array.from({length:50}, () => {
    const mesh = new T.Mesh(geometry,material);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });
  return (dice, player) => {
    const support = dice.find(d => Math.abs(d.m.position.x-player.position.x)<.09 &&
      Math.abs(d.m.position.z-player.position.z)<.09 &&
      Math.abs(d.m.position.y+.47-player.position.y)<.075);
    for (let i=0;i<shadows.length;i++) {
      const shadow=shadows[i];
      if(i===49) {
        shadow.visible=!!support || player.position.y<.13;
        shadow.position.set(player.position.x,support ? support.m.position.y+.477 : .025,player.position.z);
        shadow.scale.set(.62,1,.55);
      } else {
        const die=dice[i]?.m;
        shadow.visible=!!die && die.position.y>.12;
        if(die) {
          shadow.position.set(die.position.x+.07,.025,die.position.z-.055);
          shadow.scale.set(1.25,1,1.25);
        }
      }
    }
  };
}
