// Dedicated to the homepage. Three.js is self-hosted and loaded only when animation is enabled.
import * as THREE from './vendor/three-0.183.2/three.module.min.js';
import { createKoi } from './pond-koi.js';

const vertex = `
varying vec2 p;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.);
  p = world.xz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const noise = `
float hash(vec2 p) {
  vec3 v = fract(vec3(p.xyx) * .1031);
  v += dot(v, v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float n(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p) {
  return .53*n(p)+.27*n(p*2.14+3.)+.14*n(p*4.38+11.)+.06*n(p*8.94);
}
float caustic(vec2 p, float t) {
  p += vec2(.44*sin(p.y*1.4+t),.4*cos(p.x*1.18-t*.68));
  float w = sin(p.x*2.4+p.y*.65+t*.45)+.74*cos(p.y*2.8-p.x*.42-t*.55);
  return exp(-9.*abs(w))*.6 + exp(-23.*abs(w+.15))*.4;
}
`;

const bed =
  `
uniform float clock;
uniform vec2 area;
varying vec2 p;
` +
  noise +
  `
void main() {
  vec2 uv = p / area + .5;
  vec2 q = p + .025*vec2(sin(p.y*2.+clock*.75),cos(p.x*2.2+clock*.52));
  float sun = smoothstep(.12,.96,uv.x+.1*sin(uv.y*6.)) * (.52+.48*cloud(q*.65+8.));
  float silt = cloud(q*.58+9.);
  vec3 water = mix(vec3(.025,.112,.119),vec3(.088,.257,.218),silt);
  water += vec3(.025,.037,.018)*n(q*9.);
  vec2 cell = q*2.5 + vec2(n(q*1.15),n(q*1.32+12.))*2.3;
  vec2 tile=floor(cell), f=fract(cell);
  float dist=3.; vec2 delta=vec2(0.); vec2 pebble=vec2(0.);
  for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){
    vec2 g=vec2(float(x),float(y));
    vec2 id=tile+g;
    vec2 d=(g+vec2(.19+.63*hash(id+1.),.17+.65*hash(id+8.))-f)*vec2(.88,1.08);
    float r=dot(d,d);
    if(r<dist){dist=r;delta=d;pebble=id;}
  }}
  float rad=.23+.23*hash(pebble+4.);
  float stone=1.-smoothstep(rad-.052,rad+.03,sqrt(dist));
  float moss=cloud(q*2.7);
  vec3 granite=mix(vec3(.115,.161,.125),vec3(.38,.392,.27),hash(pebble+18.)*.68+moss*.32);
  granite*=.67+.29*sqrt(max(0.,1.-dist/(rad*rad)))+dot(delta,vec2(.34,-.5));
  granite += (n(q*32.)-.5)*.055;
  water=mix(water,granite,stone*sun*(.35+.46*cloud(q*1.3)));
  water += vec3(.20,.22,.125)*caustic(q*1.72,clock*.65)*sun;
  water *= .86+.22*smoothstep(.14,.79,cloud(q*.8+6.));
  gl_FragColor=vec4(water,1.);
}`;
const water =
  `
uniform float clock;
uniform vec2 area;
uniform vec3 waves[10];
varying vec2 p;
` +
  noise +
  `
void main() {
  vec2 uv=p/area+.5;
  float sun=smoothstep(.3,1.,uv.x);
  float t=clock*.45;
  float leaves=cloud(p*1.14+vec2(.08*sin(t),.045*cos(t)));
  float rim=caustic(p*1.28+vec2(.32,-.4),clock*.57);
  float light=sun*smoothstep(.54,.8,leaves)*.14 + sun*rim*.115;
  for(int j=0;j<10;j++){
    float age=clock-waves[j].z;
    float dist=distance(p,waves[j].xy);
    float offset=dist-age*.93;
    float ring=sin(33.*offset)*exp(-abs(offset)*10.);
    light+=max(0.,ring)*.33*exp(-age*.95)*smoothstep(.015,.12,age);
  }
  gl_FragColor=vec4(.76,.88,.75,clamp(light,0.,.5));
}`;

function softShadow() {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 48;
  const ctx = c.getContext('2d');
  ctx.scale(1, 0.5);
  const grad = ctx.createRadialGradient(48, 48, 1, 48, 48, 46);
  grad.addColorStop(0, 'rgba(3,15,13,.7)');
  grad.addColorStop(0.55, 'rgba(3,15,13,.45)');
  grad.addColorStop(1, 'rgba(3,15,13,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);
  return new THREE.CanvasTexture(c);
}

// A small overhanging maple branch gives the pond a near edge and a sense of scale.
function mapleCanopy() {
  const atlas = document.createElement('canvas');
  atlas.width = 640;
  atlas.height = 300;
  const pen = atlas.getContext('2d');
  pen.lineCap = 'round';
  function branch(x, y, x1, y1, x2, y2, width) {
    pen.strokeStyle = '#524332';
    pen.lineWidth = width;
    pen.beginPath();
    pen.moveTo(x, y);
    pen.quadraticCurveTo(x1, y1, x2, y2);
    pen.stroke();
  }
  branch(653, -8, 494, 40, 286, 119, 4.5);
  branch(494, 41, 451, 65, 408, 154, 2.1);
  branch(554, 25, 526, 75, 513, 121, 2.5);
  branch(405, 79, 387, 67, 343, 57, 1.8);
  const lengths = [0.54, 0.8, 0.95, 1, 0.88, 0.73, 0.49];
  function leaf(x, y, r, tilt, color) {
    pen.save();
    pen.translate(x, y);
    pen.rotate(tilt);
    const tips = lengths.map((l, i) => {
      const angle = ((-160 + i * 23.5) * Math.PI) / 180;
      return [Math.cos(angle) * l * r, Math.sin(angle) * l * r];
    });
    const gradient = pen.createLinearGradient(-r, -r, r, 0.2 * r);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, '#745338');
    pen.fillStyle = gradient;
    pen.beginPath();
    pen.moveTo(0, 0);
    tips.forEach(([tx, ty], i) => {
      if (i)
        pen.lineTo((tx + tips[i - 1][0]) * 0.19, (ty + tips[i - 1][1]) * 0.19);
      pen.lineTo(tx, ty);
    });
    pen.closePath();
    pen.fill();
    pen.strokeStyle = 'rgba(232,184,125,.45)';
    pen.lineWidth = 0.75;
    for (const [tx, ty] of tips) {
      pen.beginPath();
      pen.moveTo(0, 0);
      pen.lineTo(tx * 0.9, ty * 0.9);
      pen.stroke();
    }
    pen.restore();
  }
  leaf(287, 119, 53, -1.6, '#aa5134');
  leaf(333, 103, 39, -0.65, '#c77c51');
  leaf(348, 57, 39, -0.7, '#b35332');
  leaf(385, 72, 32, 0.7, '#b69a54');
  leaf(407, 154, 46, -2.45, '#a4492b');
  leaf(425, 122, 38, -3.15, '#cc8952');
  leaf(454, 92, 53, 0.67, '#a76336');
  leaf(501, 61, 54, -0.5, '#be6037');
  leaf(511, 121, 59, -2.8, '#bd6740');
  leaf(530, 75, 51, 1.2, '#b88243');
  leaf(580, 20, 65, -2.17, '#ca8058');
  leaf(620, 4, 53, 2.6, '#a98547');
  const texture = new THREE.CanvasTexture(atlas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 1.2;
  mesh.renderOrder = 5;
  return mesh;
}

export function createPond(canvas, fish) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-8, 8, 3, -3, 0.1, 35);
  camera.position.set(0, 10, 0);
  camera.up.set(0, 0, -1);
  camera.lookAt(0, 0, 0);
  const warm = new THREE.DirectionalLight(0xffead1, 2.5);
  warm.position.set(-3, 7, -4);
  scene.add(warm);
  scene.add(new THREE.HemisphereLight(0xfff5da, 0x335c4c, 1.65));
  const canopy = mapleCanopy();
  scene.add(canopy);
  const area = new THREE.Vector2(16, 6);
  const clock = { value: 0 };
  const waves = Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, -100));
  const uniforms = { clock, area: { value: area }, waves: { value: waves } };
  const plane = new THREE.PlaneGeometry(1, 1);
  const layer = (fragmentShader, y, transparent) => {
    const surface = new THREE.Mesh(
      plane,
      new THREE.ShaderMaterial({
        vertexShader: vertex,
        fragmentShader,
        uniforms,
        transparent,
        depthWrite: !transparent,
      })
    );
    surface.rotation.x = -Math.PI / 2;
    surface.position.y = y;
    if (transparent) surface.renderOrder = 3;
    scene.add(surface);
    return surface;
  };
  const bottom = layer(bed, -1.45, false),
    surface = layer(water, 0.9, true);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: softShadow(),
    transparent: true,
    depthWrite: false,
  });
  const models = fish.map((f) => {
    const koi = createKoi(THREE, f.style);
    scene.add(koi.object);
    const shadow = new THREE.Mesh(plane, shadowMat);
    shadow.rotation.order = 'YXZ';
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = -1.34;
    scene.add(shadow);
    return { koi, shadow };
  });
  const crumbs = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.032, 0),
    new THREE.MeshStandardMaterial({ color: 0xd4a369, roughness: 0.85 }),
    24
  );
  crumbs.frustumCulled = false;
  scene.add(crumbs);
  const dummy = new THREE.Object3D();
  return {
    resize(w, h, worldW, worldH) {
      renderer.setPixelRatio(
        Math.min(devicePixelRatio || 1, 1.4, 1520 / w, 730 / h)
      );
      renderer.setSize(w, h, false);
      area.set(worldW, worldH);
      const branchWidth = Math.min(6.5, worldW * 0.81);
      canopy.scale.set(branchWidth, (branchWidth * 300) / 640, 1);
      canopy.position.set(
        worldW / 2 - branchWidth * 0.5,
        1.2,
        -worldH / 2 + canopy.scale.y * 0.44
      );
      camera.left = -worldW / 2;
      camera.right = worldW / 2;
      camera.top = worldH / 2;
      camera.bottom = -worldH / 2;
      camera.updateProjectionMatrix();
      bottom.scale.set(worldW, worldH, 1);
      surface.scale.copy(bottom.scale);
    },
    render(time, rings, feed) {
      clock.value = time;
      canopy.rotation.z = 0.009 * Math.sin(time * 0.56);
      for (let i = 0; i < waves.length; i++) {
        const r = rings[i];
        if (r) waves[i].set(r.x, r.z, r.at);
        else waves[i].z = -100;
      }
      fish.forEach((f, i) => {
        const { koi, shadow } = models[i];
        koi.object.position.set(
          f.x,
          -0.13 + 0.035 * Math.sin(time * 0.7 + i),
          f.z
        );
        koi.object.scale.setScalar(f.size);
        koi.object.rotation.y = -f.heading;
        koi.object.rotation.x = 0.04 * Math.sin(time * 1.8 + i);
        koi.swim(time + i * 1.3, f.speed, f.turn);
        shadow.position.x = f.x + 0.12;
        shadow.position.z = f.z + 0.23;
        shadow.rotation.y = -f.heading;
        shadow.scale.set(3.0 * f.size, 1.05 * f.size, 1);
      });
      crumbs.count = Math.min(feed.length, crumbs.instanceMatrix.count);
      for (let i = 0; i < crumbs.count; i++) {
        dummy.position.set(feed[i].x, 0.66, feed[i].z);
        dummy.updateMatrix();
        crumbs.setMatrixAt(i, dummy.matrix);
      }
      crumbs.instanceMatrix.needsUpdate = true;
      renderer.render(scene, camera);
    },
  };
}
