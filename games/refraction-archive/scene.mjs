import {mechanismAngle,mechanismPoint,towerPoint} from './mechanical-motion.mjs';

export const SCENE_WIDTH = 1152;
export const SCENE_HEIGHT = 680;

const frames = new WeakMap();
const backgrounds = new Map();
const orbitLayouts = new WeakMap();
const ink = '#101e29';
const tierStone = [
  {left:'#364f51',right:'#263d43',light:'#596e70',base:'#4d6368',edge:'#809698'},
  {left:'#5e594b',right:'#424746',light:'#847d63',base:'#756e59',edge:'#d4b98a'},
  {left:'#3f6b61',right:'#2c4b50',light:'#71958a',base:'#5e817b',edge:'#afcbb2'},
  {left:'#49676d',right:'#293f4e',light:'#8caaad',base:'#78969b',edge:'#c0ded1'},
];
const lateDistricts = {
  3: {sky:['#112631','#3b5551','#263f42','#102731'],moon:[811,84,'#b9ccb0b2'],stone:['#50726b','#7f7564','#638b7e']},
  4: {sky:['#1d2638','#4c495d','#33394e','#172631'],moon:[224,94,'#e3bc99c0'],stone:['#586875','#80766e','#708a97']},
  5: {sky:['#132130','#2d4154','#213b4c','#0f2232'],moon:[1003,101,'#dace9fd0'],stone:['#455d72','#786c63','#6e8894']},
  6: {sky:['#1b2938','#4e5659','#273c4d','#111d2b'],moon:[263,108,'#e1c99eb9'],stone:['#4a5f6b','#7d6c58','#5d8279','#75979d']},
  7: {sky:['#292b3c','#65535a','#3b3e51','#1c293b'],moon:[932,98,'#e3c198c3'],stone:['#52646f','#776756','#716c83']},
};

function shape(ctx, points, fill, stroke, lineWidth = 1) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function stroke(ctx, points, color, width = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (const [x, y] of points.slice(1)) ctx.lineTo(x, y);
  ctx.stroke();
}

function rect(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function noise(value) {
  return ((Math.imul(value + 77, 1597334677) ^ Math.imul(value + 3, 2654435761)) >>> 0) / 4294967296;
}

function flatPoint(point) {
  return {x: point.x, z: point.z, y: point.y ?? 0};
}

const tileKey = p => p.x + ',' + p.z + ',' + (p.y ?? 0);

const orbitPitch = Math.PI / 6;
const orbitWidth = Math.SQRT2;
const orbitRise = 1.1;
const orbitSlope = orbitWidth * Math.sin(orbitPitch);
const orbitDepthRise = orbitRise * Math.tan(orbitPitch) / (orbitWidth * Math.cos(orbitPitch));

function liftExtents(lift) {
  if (lift.motion==='tower') {
    return lift.angles.flatMap((_,i)=>lift.footprint.map(offset=>towerPoint(lift,offset,i)));
  }
  return lift.positions.flatMap(anchor=>(lift.footprint ?? [{x:0,z:0}])
    .map(tile=>({x:anchor.x+tile.x,z:anchor.z+tile.z,y:(anchor.y??0)+(tile.y??0)})));
}

function orbitLayout(level) {
  if (orbitLayouts.has(level)) return orbitLayouts.get(level);
  const points = [...level.tiles, ...level.actors, ...level.exits, ...level.sources, ...level.mirrors,
    ...level.receivers, ...level.pads, ...level.occluders.flatMap(screen=>screen.positions ?? [screen]),
    ...(level.hinges ?? []).flatMap(hinge=>hinge.positions.flat()),
    ...(level.lifts ?? []).flatMap(liftExtents)];
  const extent = axis => points.map(point=>point[axis]);
  const center = values => (Math.min(...values) + Math.max(...values)) / 2;
  const x = center(extent('x'));
  const z = center(extent('z'));
  const radii = points.map(point=>Math.hypot(point.x-x,point.z-z) + .71);
  const top = Math.min(...points.map((point,i)=>-radii[i]*orbitSlope-(point.y??0)*orbitRise));
  const base = Math.max(...radii) * orbitSlope;
  const span = Math.max(...radii) * orbitWidth * 2;
  const width = Math.min(Math.min(82,1010/(level.width+level.depth))*1.07, (SCENE_WIDTH-144)/span, 486/(base-top));
  const layout = {x,z,width,centerY:351-(base+top)*width/2};
  orbitLayouts.set(level,layout);
  return layout;
}

function createProjection(view, angle, district, cameraYaw, cameraBlend) {
  const {width, depth} = view.level;
  let tileWidth = Math.min(82, 1010 / (width + depth));
  const tileDepth = tileWidth * .49;
  const baseScale = tileWidth / 76;
  const orbit = Number.isFinite(cameraYaw)
    ? (Number.isFinite(cameraBlend) ? Math.max(0,Math.min(1,cameraBlend)) : 1) : 0;
  const detents = view.level.views;
  const turns = detents?.length >= 2;
  const amount = turns ? Math.max(0, Math.min(detents.length-1, angle ?? 0)) : 0;
  const yValues = view.terrain.map(point => point.y ?? 0);
  const highest = Math.max(0, ...yValues);
  const lowest = Math.min(0, ...yValues);
  const layered = Boolean(turns || highest !== lowest || view.lifts?.length || view.folds?.length);
  let xOrigin = SCENE_WIDTH / 2 - (width - depth) * tileWidth / 2;
  let yOrigin = 362 - (width + depth - 2) * tileDepth / 2 + (highest + lowest) * 20 * baseScale;
  let xX = 1, xZ = -1, yX = .49, yZ = .49, height = 40 / 76;
  if (turns) {
    const lower = Math.floor(amount);
    const higher = Math.ceil(amount);
    const slide = amount-lower;
    const blend = name => detents[lower][name] + (detents[higher][name] - detents[lower][name]) * slide;
    xX = blend('xX');
    xZ = blend('xZ');
    yX = blend('yX');
    yZ = blend('yZ');
    height = blend('height');
  } else if (layered) {
    height = {2:.96,3:.93,6:1.1,7:1.19}[district] ?? .86;
    [xX,xZ,yX,yZ] = district === 2 ? [1.21,-.67,.32,.57] : [1,-1,.46,.5];
    if (district >= 6) [yX,yZ] = [.42,.48];
  }
  if (layered) {
    const points = [
      ...(view.level.tiles ?? view.terrain),
      ...(view.folds ?? []).flatMap(fold=>fold.positions.flat()),
      ...(view.lifts ?? []).flatMap(lift=>lift.motion==='tower' ? liftExtents(lift) : lift.positions),
    ];
    const xCoords = points.map(point => point.x * xX + point.z * xZ);
    const yCoords = points.flatMap(point => {
      const base = point.x * yX + point.z * yZ;
      return [base - (point.y ?? 0) * height, base];
    });
    xOrigin = SCENE_WIDTH / 2 - (Math.min(...xCoords) + Math.max(...xCoords)) * tileWidth / 2;
    yOrigin = 353 - (Math.min(...yCoords) + Math.max(...yCoords)) * tileWidth / 2;
  }

  let depthX = yX, depthZ = yZ, depthY = .67;
  if (orbit) {
    const free = orbitLayout(view.level);
    const yaw = (cameraYaw % 360) * Math.PI / 180;
    const canonicalYaw = Math.atan2(-xZ,xX);
    const delta = Math.atan2(Math.sin(yaw-canonicalYaw),Math.cos(yaw-canonicalYaw))*orbit;
    const sin = Math.sin(canonicalYaw+delta), cos = Math.cos(canonicalYaw+delta);
    const rotate = (x,z)=>[x*Math.cos(delta)+z*Math.sin(delta),z*Math.cos(delta)-x*Math.sin(delta)];
    const freeXX = orbitWidth*cos, freeXZ = -orbitWidth*sin;
    const freeYX = orbitSlope*sin, freeYZ = orbitSlope*cos;
    const mix = (from,to)=>from+(to-from)*orbit;
    const nextWidth = mix(tileWidth,free.width);
    const mixAxis = (from,to)=>mix(from*tileWidth,to*free.width)/nextWidth;
    const length = Math.hypot(depthX,depthZ);
    const pivotX = xOrigin+(free.x*xX+free.z*xZ)*tileWidth;
    const pivotY = yOrigin+(free.x*yX+free.z*yZ)*tileWidth;
    const [rotatedXX,rotatedXZ] = rotate(xX,xZ);
    const [rotatedYX,rotatedYZ] = rotate(yX,yZ);
    depthX = mix(rotatedYX/length,sin);
    depthZ = mix(rotatedYZ/length,cos);
    depthY = mix(depthY/length,orbitDepthRise);
    xX = mixAxis(rotatedXX,freeXX);
    xZ = mixAxis(rotatedXZ,freeXZ);
    yX = mixAxis(rotatedYX,freeYX);
    yZ = mixAxis(rotatedYZ,freeYZ);
    height = mixAxis(height,orbitRise);
    tileWidth = nextWidth;
    xOrigin = mix(pivotX,SCENE_WIDTH/2)-(free.x*xX+free.z*xZ)*tileWidth;
    yOrigin = mix(pivotY,free.centerY)-(free.x*yX+free.z*yZ)*tileWidth;
  }
  const project = point => [xOrigin + (point.x * xX + point.z * xZ) * tileWidth,
    yOrigin + (point.x * yX + point.z * yZ - (point.y ?? 0) * height) * tileWidth];
  const diamond = (point, span = .5) => [
    project({...point, x: point.x - span, z: point.z - span}),
    project({...point, x: point.x + span, z: point.z - span}),
    project({...point, x: point.x + span, z: point.z + span}),
    project({...point, x: point.x - span, z: point.z + span}),
  ];
  const order = layered || orbit ? (a,b) => ((a.x-b.x)*depthX + (a.z-b.z)*depthZ + ((a.y??0)-(b.y??0))*depthY)
    : floorOrder;
  const receiverOrder=(view.level.receivers ?? []).map(receiver=>receiver.id);
  const coolDestinations=new Set((view.level.receivers ?? []).filter((point,index)=>index%2===1).map(tileKey));
  const coolSources=new Set(district>=5 ? view.rays.filter(ray=>coolDestinations.has(tileKey(ray.to))).map(ray=>ray.source) : []);
  return {project,diamond,scale:tileWidth/76,layered,order,district,receiverOrder,coolSources,orbit};
}

function visibleCorners(polygon) {
  const index = polygon.indexOf(polygon.reduce((near, point)=>point[1]>near[1] ? point : near));
  const first = polygon[(index+1)%4];
  const second = polygon[(index+3)%4];
  return first[0] <= second[0] ? [(index+1)%4,index,(index+3)%4] : [(index+3)%4,index,(index+1)%4];
}

function extrudedFaces(polygon, drop) {
  const [left,front,right] = visibleCorners(polygon);
  const bottom = polygon.map(([x,y])=>[x,y+drop]);
  return [[polygon[left],polygon[front],bottom[front],bottom[left]],
    [polygon[front],polygon[right],bottom[right],bottom[front]]];
}

function ridge(ctx, tone, base, peaks) {
  shape(ctx, [...peaks, [SCENE_WIDTH, base], [SCENE_WIDTH, SCENE_HEIGHT], [0, SCENE_HEIGHT]], tone);
}

function skyline(ctx, x, y, w, h, shade, light) {
  const width = w * .78;
  const top = y - h;
  rect(ctx, shade, x, top + 10, width, h - 10);
  shape(ctx, shade, [[x - 7, top + 16], [x + width * .19, top + 11], [x + width / 2, top - 1],
    [x + width * .83, top + 11], [x + width + 7, top + 16]]);
  rect(ctx, shade, x + 3, top + 14, width - 6, 10);
  rect(ctx, '#263c463e', x + 4, top + 20, width - 8, 2);
  for (let z = 0; z < Math.floor(width / 12); z++) {
    const windowX = x + 6 + z * 12;
    rect(ctx, light, windowX, top + 32, 3, 9);
    if (z % 2 === 0) rect(ctx, light, windowX + 1, top + 51, 2, 9);
  }
}

function archiveSilhouette(ctx, district) {
  if (district === 3) {
    for (const [x,w,h] of [[45,105,225],[986,87,249]]) {
      const y = 414-h;
      shape(ctx,[[x-10,y+16],[x+12,y],[x+w-7,y],[x+w+10,y+16]],'#233c3c');
      rect(ctx,'#243d3d',x,y+13,w,h-13);
      for (const offset of [16,w-22]) {
        rect(ctx,'#506b6067',x+offset,y+29,5,h-39);
        rect(ctx,'#1a353d',x+offset+5,y+29,7,h-39);
      }
      for (let i=0;i<4;i++) {
        const trench = y+49+i*37;
        rect(ctx,'#3b5548',x+17,trench,w-34,6);
        rect(ctx,'#8f816b54',x+19,trench+2,w-38,1.5);
        rect(ctx,'#132e35',x+w*.43,trench+9,w*.15,16);
      }
    }
  } else if (district === 4) {
    for (const [start,count] of [[18,3],[884,3]]) {
      for (let i=0;i<count;i++) {
        const x = start+i*86;
        const y = 303+(i%2)*23;
        const boundary = [[x,y+22],[x+20,y+5],[x+40,y-3],[x+60,y+5],[x+80,y+22]];
        stroke(ctx,boundary,'#2e394b',10);
        stroke(ctx,boundary,'#726a7670',2.3);
        rect(ctx,'#29394a',x-4,y+22,10,115);
        rect(ctx,'#29394a',x+76,y+22,10,115);
      }
    }
  } else if (district === 5) {
    for (const [x,y,h] of [[70,403,159],[167,416,122],[1017,413,173]]) {
      const top = y-h;
      shape(ctx,[[x-17,y],[x-18,top+22],[x-7,top],[x+7,top],[x+18,top+22],[x+17,y]],'#244052');
      shape(ctx,[[x-10,top+7],[x,top-18],[x+10,top+7]],'#314557');
      for (let i=0;i<4;i++) {
        const level = top+29+i*27;
        rect(ctx,'#69807960',x-13,level,26,2);
        rect(ctx,i%2?'#af9f7370':'#78969175',x-2,level+5,4,13);
      }
    }
  } else if (district === 6) {
    for (const [x,y,r] of [[100,325,38],[999,303,54],[1083,337,41]]) {
      rect(ctx,'#2b414c',x-r*.72,y,r*1.44,91);
      shape(ctx,[[x-r,y+5],[x-r*.66,y-14],[x-r*.34,y-27],[x+r*.34,y-27],
        [x+r*.66,y-14],[x+r,y+5]],'#30444d');
      stroke(ctx,[[x-r*.87,y+1],[x-r*.44,y-12],[x+r*.44,y-12],[x+r*.87,y+1]],'#82796362',3);
      for (const side of [-.34,.34]) {
        rect(ctx,'#653f51a0',x+side*r-5,y+16,10,26);
        rect(ctx,'#b68b6f56',x+side*r-1.2,y+18,2.4,20);
      }
      rect(ctx,'#6b818067',x-r*.73,y+53,r*1.46,2.4);
    }
  } else if (district === 7) {
    for (const [x,y,w] of [[23,204,134],[987,175,142]]) {
      const center=x+w*.5;
      const wall=[[x,y+29],[x+w*.16,y+22],[center,y-17],[x+w*.84,y+22],[x+w,y+29],[x+w,426],[x,426]];
      shape(ctx,wall,'#3a3e4c');
      stroke(ctx,[[x+5,y+26],[center,y-12],[x+w-5,y+26]],'#8b736d85',2.4);
      for (const shift of [-.32,.32]) {
        const column=center+w*shift;
        rect(ctx,'#2c3847',column-4,y+29,9,165);
        rect(ctx,'#9a7e6880',column-2,y+33,2,146);
      }
      ellipse(ctx,center,y+67,w*.235,30,'#27394b');
      ellipse(ctx,center,y+67,w*.192,25,'#977d6470');
      ellipse(ctx,center,y+67,w*.165,20,'#334255');
      for (let i=0;i<7;i++) {
        const offset=i*Math.PI*2/7;
        stroke(ctx,[[center+Math.cos(offset)*8,y+67+Math.sin(offset)*8],
          [center+Math.cos(offset)*w*.16,y+67+Math.sin(offset)*18]],'#b19a7580',2.1);
      }
      ellipse(ctx,center,y+67,6,6,'#8b715b');
      for (const row of [115,138,159]) rect(ctx,'#917b6d65',x+15,y+row,w-30,1.8);
    }
  }
}

function paintBackdrop(ctx, district) {
  const vertical = ctx.createLinearGradient(0, 0, 0, SCENE_HEIGHT);
  const architecture = lateDistricts[district];
  const colors = architecture?.sky ?? ['#12222e', district % 2 === 0 ? '#304d55' : '#394c55', '#223c46', '#0e202b'];
  for (const [index, stop] of [0,.37,.67,1].entries()) vertical.addColorStop(stop,colors[index]);
  rect(ctx, vertical, 0, 0, SCENE_WIDTH, SCENE_HEIGHT);

  const [moonX,moonY,moonColor] = architecture?.moon ?? [908 + district%3*20,108 + district%2*27,'#debf92d8'];
  const moonlit = ctx.createRadialGradient(moonX, moonY, 15, moonX, moonY, 211);
  moonlit.addColorStop(0, '#e2b68655');
  moonlit.addColorStop(1, '#d6b19200');
  rect(ctx, moonlit, architecture ? moonX-221 : 690, 0, 462, 355);
  ellipse(ctx, moonX, moonY, 39, 39, moonColor);
  ellipse(ctx, moonX - 7, moonY + 9, 28, 4, '#b1a08a4a');
  ellipse(ctx, moonX + 8, moonY - 7, 15, 4, '#968b8050');
  for (let i = 0; i < 99; i++) {
    const px = 15 + noise(i * 63 + 8) * 1120;
    const py = noise(i * 37 + 7) * 240;
    rect(ctx, i % 7 === 0 ? '#d6cba4a0' : '#a6bbba44', px, py, i % 7 === 0 ? 2 : 1, 1);
  }

  ridge(ctx, '#314a51', 325, [[0,270],[75,252],[150,261],[240,212],[290,237],[380,255],[485,226],
    [539,262],[624,249],[693,264],[762,236],[849,245],[909,225],[987,243],[1055,215],[1152,242]]);
  ridge(ctx, '#273f48', 380, [[0,294],[104,266],[206,290],[274,274],[362,301],[454,281],
    [497,286],[588,274],[651,301],[749,287],[816,269],[950,302],[1070,273],[1152,296]]);
  for (let i = 0; i < 19; i++) {
    const px = 10 + i * 64 + noise(i * 9 + 2) * 24;
    const h = 21 + noise(i * 19 + 8) * 75;
    skyline(ctx, px, 397 + (i % 3) * 7, 28 + noise(i * 33 + 52) * 64, h,
      i % 3 === 0 ? '#203641' : '#253c46', i % 4 === 0 ? '#aa967383' : '#6674725a');
  }
  if (district === 1) {
    for (const [x,y,w] of [[42,177,136],[960,158,142]]) {
      const middle = x+w/2;
      const roof = [[x-9,y+19],[x+21,y+11],[middle,y-18],[x+w-21,y+11],[x+w+9,y+19]];
      shape(ctx,roof,'#243e46');
      rect(ctx,'#263f47',x,y+19,w,210);
      rect(ctx,'#48626045',x+6,y+22,w-12,3);
      for (let i=0;i<3;i++) {
        const column = x+17+i*(w-41)/2;
        const head = y+53+i%2*11;
        shape(ctx,[[column-5,head+7],[column,head],[column+5,head+7],[column+5,head+39],[column-5,head+39]],'#79918a54');
        rect(ctx,'#172d3b96',column-12,y+35,3,163);
      }
      for (const offset of [127,155,188]) rect(ctx,'#7a8b7440',x+5,y+offset,w-10,2);
    }
  }
  if (architecture) archiveSilhouette(ctx,district);
  ridge(ctx, '#19323c', 448, [[0,400],[108,392],[221,409],[350,421],[473,406],[625,432],[758,417],
    [914,397],[1036,408],[1152,390]]);
  for (let i = 0; i < 190; i++) {
    const x = 10 + noise(i * 63 + 81) * 1120;
    const y = 425 + noise(i * 21 + 19) * 250;
    const length = 2 + noise(i * 47 + 91) * (5 + (y - 410) / 7);
    rect(ctx, i % 14 === 0 ? '#a4aa8848' : '#719ca239', x, y, length, 1);
  }
  const fade = ctx.createLinearGradient(0, 520, 0, SCENE_HEIGHT);
  fade.addColorStop(0, '#0d202a00');
  fade.addColorStop(1, '#0d202a83');
  rect(ctx, fade, 0, 520, SCENE_WIDTH, SCENE_HEIGHT - 520);
}

function backdrop(canvas, ctx, district) {
  if (!backgrounds.has(district)) {
    const layer = typeof OffscreenCanvas === 'function'
      ? new OffscreenCanvas(SCENE_WIDTH, SCENE_HEIGHT)
      : canvas.ownerDocument.createElement('canvas');
    layer.width = SCENE_WIDTH;
    layer.height = SCENE_HEIGHT;
    paintBackdrop(layer.getContext('2d'), district);
    backgrounds.set(district, layer);
  }
  ctx.drawImage(backgrounds.get(district), 0, 0);
}

function pier(ctx, diamond, scale, index) {
  const vertex = diamond[2];
  const x = vertex[0];
  const y = vertex[1];
  const size = 8 * scale;
  const height = (31 + index % 3 * 6) * scale;
  shape(ctx, [[x-size,y],[x,y+4*scale],[x,y+height],[x-size,y+height-4*scale]], '#2c4247');
  shape(ctx, [[x,y+4*scale],[x+size,y],[x+size,y+height-4*scale],[x,y+height]], '#1c3039');
  stroke(ctx, [[x-size,y+height*.8],[x,y+height*.8+4*scale],[x+size,y+height*.8]], '#52707175', 2*scale);
}

function storyPier(ctx, geometry, tile) {
  const {diamond,project,scale,district} = geometry;
  const tall = district>=6;
  const anchor = {...tile,x:tile.x+.265,z:tile.z+.265};
  const base = {...anchor,y:0};
  const upper = diamond(anchor,tall ? .15 : .105);
  const lower = diamond(base,tall ? .167 : .122).map(([x,y])=>[x,y+10*scale]);
  const [left,front,right] = visibleCorners(upper);
  const [shadowX,shadowY] = project(base);
  ellipse(ctx,shadowX+6*scale,shadowY+12*scale,24*scale,7.5*scale,'#11212daa');
  shape(ctx,[upper[left],upper[front],lower[front],lower[left]],tall?'#435757':'#354d4a','#1d3036',1.15*scale);
  shape(ctx,[upper[front],upper[right],lower[right],lower[front]],'#233844','#172b36',1.1*scale);
  stroke(ctx,[upper[left],lower[left]],'#71897590',1.15*scale);
  for (let tier=0;tier<tile.y;tier++) {
    const stripe = diamond({...anchor,y:tier+.21},tall?.178:.127);
    const band = [stripe[left],stripe[front],stripe[right]];
    const divide = tall && tier % 2 === 0;
    stroke(ctx,band,divide ? '#c3a87b' : tier===0 ? '#637b72' : '#8c9577', (divide ? 4.1 : 2.6)*scale);
    stroke(ctx,band,divide ? '#ead9a7c5' : '#a9b89a6d',1*scale);
  }
  const shoe = diamond(base,tall?.21:.165).map(([x,y])=>[x,y+10*scale]);
  shape(ctx,shoe,'#405851','#233e45',1.2*scale);
  if (tall) {
    const cap = diamond({...anchor,y:tile.y-.16},.19);
    stroke(ctx,[cap[left],cap[front],cap[right]],'#d2ad79b3',3.6*scale);
  }
}

function stoneTier(point, district) {
  return district===6 ? Math.max(0,Math.min(3,Math.round(point.y/2))) : point.y >= 3 ? 2 : point.y > 0 ? 1 : 0;
}

function tileBody(ctx, geometry, point, reachable, focused, shadowed) {
  const {diamond,scale,layered} = geometry;
  const p = diamond(point,.495);
  const [leftIndex,frontIndex,rightIndex] = visibleCorners(p);
  const [west,south,east] = [p[leftIndex],p[frontIndex],p[rightIndex]];
  const north=p[(frontIndex+2)%4];
  const echo = p.map(([x,y])=>[x,y+5*scale]);
  const stone = point.kind === 'stone';
  const safe = stone || point.active;
  const cold = point.kind === 'shadow';
  const alt = (point.x + point.z * 2) % 3 === 0;
  if (!safe) {
    const hollow = cold ? '#1b2033a2' : '#342f3198';
    shape(ctx,echo,hollow);
    ctx.setLineDash([4*scale,5*scale]);
    shape(ctx,p,null,cold ? '#807d9c9c' : '#af996fa1',1.4*scale);
    ctx.setLineDash([]);
    for (const [i,v] of p.entries()) {
      const next = p[(i+1)%4];
      stroke(ctx,[v,[v[0]+(next[0]-v[0])*.12,v[1]+(next[1]-v[1])*.12]],
        cold ? '#a9badbd0' : '#d8bc8da5',2*scale);
    }
    return [];
  }

  const tier = stoneTier(point,geometry.district);
  const layeredStone = layered ? tierStone[tier] : null;
  const drop = (stone ? 17 + (layered ? tier*(geometry.district>=6 ? 6 : 4) : 0) : 8) * scale;
  const left = stone ? (layeredStone?.left ?? '#3c5453') : cold ? '#34546a' : '#92683f';
  const right = stone ? (layeredStone?.right ?? '#283d43') : cold ? '#2b445d' : '#70503b';
  const [leftFace,rightFace] = extrudedFaces(p,drop);
  shape(ctx,leftFace,left,ink,1);
  shape(ctx,rightFace,right,ink,1);
  const themeStone = lateDistricts[geometry.district]?.stone[tier];
  const stoneFace = shadowed ? '#435361' : themeStone ?? (alt ? layeredStone?.light ?? '#647772' : layeredStone?.base ?? '#596d6a');
  const coolBeam = geometry.district>=5 && geometry.receiverOrder.indexOf(point.receiver)%2===1;
  const face = stone ? stoneFace : cold ? '#4d7182' : coolBeam ? '#589895' : '#bd975f';
  const edge = stone ? (layeredStone?.edge ?? '#889d93') : cold ? '#9ec6d2' : coolBeam ? '#c2f2dc' : '#ffe0a1';
  shape(ctx,p,face,'#2b4044',1.25);
  stroke(ctx,[west,north,east],edge,1.15*scale);
  stroke(ctx,[[west[0]+3*scale,west[1]+7*scale],[south[0],south[1]+7*scale],[east[0]-3*scale,east[1]+7*scale]],
    stone ? '#9db8a437' : (cold ? '#96c4d55b' : '#edc48193'),1.15*scale);
  if (layered && stone && tier) {
    stroke(ctx,[[west[0]+2*scale,west[1]+drop*.69],[south[0],south[1]+drop*.69],[east[0]-2*scale,east[1]+drop*.69]],
      tier===1 ? '#b59a687f' : '#acceaa70',2.1*scale);
  }

  if (stone) {
    const deck = diamond(point,.39);
    shape(ctx,deck,null,'#b3c4ad24',1);
    const grain = noise(point.x * 31 + point.z * 71);
    const etch = (u,v)=>geometry.project({...point,x:point.x+u,z:point.z+v});
    stroke(ctx,[etch(-.15,.28),etch(.13,.38),etch(.18+.11*grain,.09)],'#d2d9b71f',1.05*scale);
    stroke(ctx,[etch(.04,-.17),etch(.25,-.22-.11*grain)],'#223e442d',1.1*scale);
  } else {
    for (const offset of [-.24,0,.24]) {
      stroke(ctx,[geometry.project({...point,x:point.x-.43,z:point.z+offset}),
        geometry.project({...point,x:point.x+.43,z:point.z+offset})],cold ? '#a1d5dc64' : '#ffebba9b',1.4*scale);
    }
    shape(ctx,diamond(point,.37),null,cold ? '#d1e5f274' : coolBeam ? '#cbf5e4a6' : '#fff0c5a6',1.05*scale);
  }
  if (reachable || focused) {
    const deck = diamond(point,focused ? .46 : .416);
    shape(ctx,deck,focused ? '#c6efdd28' : null,focused ? '#e2f7de' : '#abdac362',
      (focused ? 2.5 : 1.35) * scale);
    if (reachable && !focused) {
      const [x,y] = geometry.project(point);
      ellipse(ctx,x,y,2.2*scale,1.1*scale,'#b3e2c7a0');
    }
  }
  return [leftFace,rightFace];
}

function exitMark(ctx,g,exit,sharesPad) {
  const {project,diamond,scale} = g;
  const [x,y] = project(exit);
  const palette = exit.actor === 'bai' ? ['#88674e83','#f1d28b','#f7e3ac'] : ['#284f51a6','#8cd5c1','#b7e9d6'];
  shape(ctx,diamond(exit,sharesPad ? .46 : .36),palette[0],palette[1],1.8*scale);
  if (sharesPad) {
    const [leftX,leftY] = diamond(exit,.425)[3];
    const [rightX,rightY] = diamond(exit,.425)[1];
    for (const [cx,cy] of [[leftX,leftY],[rightX,rightY]]) star(ctx,cx,cy,4.1*scale,palette[2]);
  } else {
    shape(ctx,diamond(exit,.27),null,palette[2]+'70',1.15*scale);
    stroke(ctx,[[x-8*scale,y+1*scale],[x,y-5*scale],[x+8*scale,y+1*scale]],palette[2],1.7*scale);
  }
}

function controlMark(ctx,g,control,fixture) {
  const {project,diamond,scale} = g;
  const [x,y] = project(control);
  shape(ctx,diamond(control,.25),'#233b3da8','#dab882',1.35*scale);
  if (tileKey(control) !== tileKey(fixture)) {
    const [fixtureX,fixtureY] = project(fixture);
    ctx.setLineDash([2*scale,4*scale]);
    stroke(ctx,[[x,y],[fixtureX,fixtureY]],'#e3bd7666',1.25*scale);
    ctx.setLineDash([]);
  }
  ellipse(ctx,x,y,3.9*scale,2.6*scale,'#d6b280');
  ellipse(ctx,x,y,1.6*scale,1.05*scale,'#fbdb94');
}

function pathMark(ctx,g,path) {
  const {project,scale} = g;
  ctx.setLineDash([3*scale,5*scale]);
  stroke(ctx,path.map(project),'#b5e0c484',1.4*scale);
  ctx.setLineDash([]);
}

function elevationLegend(ctx,g,level) {
  const floors = [...new Set(level.tiles.filter(tile=>tile.kind==='stone').map(tile=>tile.y??0))].sort((a,b)=>a-b);
  if (floors.length < 2) return;
  const x=34, y=637;
  ctx.save();
  ctx.textBaseline='middle';
  ctx.font='500 16px system-ui, sans-serif';
  ctx.fillStyle='#b5c6c2';
  ctx.fillText('标高',x,y);
  for (const [index,height] of floors.entries()) {
    const left=x+54+index*66;
    const tier=stoneTier({y:height},g.district);
    const edge=tierStone[tier].edge;
    rect(ctx,'#1a2b37d9',left,y-12,57,24);
    rect(ctx,edge,left,y-12,2,24);
    ctx.fillStyle='#dfdfd4';
    ctx.fillText(String(height),left+10,y);
    let label=left+31;
    for (let mark=0;mark<=index;mark++) {
      rect(ctx,edge,label,y+4-mark*3,13-mark*2,1.35);
      label+=1;
    }
  }
  ctx.restore();
}

function between(a, b, t) {
  return {x: a.x+(b.x-a.x)*t, z: a.z+(b.z-a.z)*t, y: (a.y??0)+((b.y??0)-(a.y??0))*t};
}

function drawStair(ctx, g, stair) {
  const {from,to,active} = stair;
  const run = Math.hypot(to.x-from.x,to.z-from.z) || 1;
  const dx = (to.x-from.x)/run;
  const dz = (to.z-from.z)/run;
  const {project,scale} = g;
  function tread(t, y, side) {
    const point = between(from,to,t);
    return project({x:point.x-dz*side,z:point.z+dx*side,y});
  }
  const low = from.y??0;
  const high = to.y??0;
  for (let i=0;i<5;i++) {
    const back = .25+i*.13;
    const ahead = back+.145;
    const lower = low+(high-low)*i/5;
    const upper = low+(high-low)*(i+1)/5;
    const left = tread(back,upper,-.235);
    const right = tread(back,upper,.235);
    shape(ctx,[tread(back,lower,-.235),tread(back,lower,.235),right,left],
      active ? '#4e5657' : '#324553','#263b42',scale);
    shape(ctx,[left,tread(ahead,upper,-.235),tread(ahead,upper,.235),right],
      active ? '#a39574' : '#4c6269',active ? '#d5be90' : '#849694',1.1*scale);
    if (active) stroke(ctx,[tread(back,upper,-.19),tread(back,upper,.19)],'#d5c79b84',scale);
  }
  for (const side of [-.28,.28]) {
    const base = tread(.23,low,side);
    const landing = tread(.87,high,side);
    stroke(ctx,[base,landing],active ? '#a98e64' : '#687f78',2.2*scale);
    if (active) ellipse(ctx,landing[0],landing[1],2.3*scale,1.7*scale,'#f1cf97');
  }
}

function markPerspectiveLink(ctx,g,link) {
  const {project,scale} = g;
  const dx = link.direction === 'west' ? -1 : link.direction === 'east' ? 1 : 0;
  const dz = link.direction === 'north' ? -1 : link.direction === 'south' ? 1 : 0;
  const seam = (point,face,offset=0) => project({...point,x:point.x+dx*face-dz*offset,z:point.z+dz*face+dx*offset});
  const start = seam(link.from,.5);
  const end = seam(link.to,-.5);
  const gap = Math.hypot(start[0]-end[0],start[1]-end[1]);
  const aligned = link.active && gap < 4*scale;
  const tone = aligned ? '#d4f5b9' : '#ddb37c';
  const glow = aligned ? '#96dabf9a' : '#c49f6960';
  for (const [point,face] of [[link.from,1],[link.to,-1]]) {
    stroke(ctx,[seam(point,face*.47,-.35),seam(point,face*.47,.35)],'#213c40',6*scale);
    stroke(ctx,[seam(point,face*.47,-.35),seam(point,face*.47,.35)],glow,4*scale);
    stroke(ctx,[seam(point,face*.47,-.28),seam(point,face*.47,.28)],tone,1.85*scale);
    for (const side of [-.29,.29]) {
      const [x,y] = seam(point,face*.45,side);
      rect(ctx,'#273b3e',x-2.7*scale,y-8*scale,5.4*scale,8*scale);
      rect(ctx,tone,x-2*scale,y-8*scale,4*scale,2*scale);
    }
    // Each plate pivots about a hinge set into its own landing.
    const angle = Math.min(1,gap/(76*scale))*Math.PI*.43;
    const reach = .32*Math.cos(angle);
    const lift = .56*Math.sin(angle);
    const leaf = (length,width,drop=0)=>seam({...point,y:(point.y??0)+length*lift-drop},face*(.18+length*reach),width);
    const rootLeft = leaf(0,-.28), rootRight = leaf(0,.28);
    const tipLeft = leaf(1,-.28), tipRight = leaf(1,.28);
    shape(ctx,[tipLeft,tipRight,leaf(1,.28,.07),leaf(1,-.28,.07)],'#6d6250','#2b3c3a',1.25*scale);
    shape(ctx,[rootLeft,rootRight,tipRight,tipLeft],aligned ? '#898765' : '#9b7856','#334345',1.9*scale);
    stroke(ctx,[leaf(.06,-.23),leaf(.92,-.23),leaf(.92,.23)],tone,1.65*scale);
    stroke(ctx,[rootLeft,rootRight],'#374d4b',3*scale);
    for (const side of [-.21,.21]) {
      const [x,y] = leaf(.07,side);
      ellipse(ctx,x,y,2.4*scale,1.75*scale,'#e9c58e');
    }
    shape(ctx,[leaf(.42,-.075),leaf(.74,0),leaf(.42,.075)],tone);
  }
  if (aligned) {
    stroke(ctx,[seam(link.from,.5,-.26),seam(link.from,.5,.26)],tone,2.85*scale);
    star(ctx,start[0],start[1],6*scale,'#efffcea0');
  }
}

function previewScreen(screen, preview) {
  if (preview?.id !== screen.id || !Number.isFinite(preview.position) || !screen.positions?.length) return screen;
  const index = Math.min(screen.positions.length-1,Math.max(0,preview.position));
  const left = Math.floor(index);
  const right = Math.ceil(index);
  return {...screen,...between(screen.positions[left],screen.positions[right],index-left)};
}

function shutterRuns(screen) {
  return (screen.heights ?? [screen.y??0]).map(y=>({...screen,y,
    positions:screen.positions?.map(point=>({...point,y}))}));
}

function carriage(ctx,g,runs) {
  if (runs.length < 2) return;
  const {project,scale:s} = g;
  const [bottomX,bottomY] = project(runs[0]);
  const [topX,topY] = project(runs.at(-1));
  for (const offset of [-21,19]) {
    const x = offset*s;
    stroke(ctx,[[topX+x,topY-5*s],[bottomX+x,bottomY-12*s]],'#233b43',7*s);
    stroke(ctx,[[topX+x,topY-5*s],[bottomX+x,bottomY-12*s]],'#a77a62',4*s);
    stroke(ctx,[[topX+x-1*s,topY-5*s],[bottomX+x-1*s,bottomY-12*s]],'#e1b18c84',1.35*s);
  }
  const middleY = (topY+bottomY)/2;
  stroke(ctx,[[topX-21*s,middleY-9*s],[bottomX+19*s,middleY+2*s]],'#795d51',5.5*s);
  stroke(ctx,[[topX-21*s,middleY-9*s],[bottomX+19*s,middleY+2*s]],'#d0a27c',1.3*s);
}

function foldPieces(fold, preview) {
  const moving = preview?.id === fold.id && Number.isFinite(preview.position);
  const end = fold.positions.at(-1).at(-1);
  const tipRise = (end.y-fold.pivot.y)*fold.riseScale;
  const upright = Math.atan2(tipRise,Math.abs(end.x-fold.pivot.x));
  const angle = moving ? upright*Math.min(1,Math.max(0,preview.position)) : fold.angle*Math.PI/180;
  const pointAt = length => ({x:fold.pivot.x+length*Math.cos(angle),z:fold.pivot.z,
    y:fold.pivot.y+length*Math.sin(angle)/fold.riseScale});
  return fold.panels.slice(1).map((actual,index)=>({actual,point:pointAt(index+1),
    from:pointAt(index+.47),to:pointAt(index+1.45),order:index}));
}

function galleryBoard(ctx,g,piece,reachable,focused) {
  const {scale,project} = g;
  const {from,to,order} = piece;
  const corner = (t,side,under=0) => {
    const point=between(from,to,t);
    return project({...point,z:point.z+side,y:point.y-under});
  };
  const nearLeft=corner(0,-.34),nearRight=corner(0,.34);
  const farLeft=corner(1,-.34),farRight=corner(1,.34);
  const panel=[nearLeft,farLeft,farRight,nearRight];
  const bottom=corner(0,-.34,.11)[1]-nearLeft[1];
  const sides=g.orbit ? extrudedFaces(panel,bottom) : [[nearRight,farRight,corner(1,.34,.11),corner(0,.34,.11)],
    [farRight,farLeft,corner(1,-.34,.11),corner(1,.34,.11)]];
  shape(ctx,sides[0],'#543d35','#24383a',1.7*scale);
  shape(ctx,sides[1],'#674c3c','#24383a',1.4*scale);
  shape(ctx,panel,order%2?'#a88155':'#9a754d','#392f31',1.7*scale);
  for (const t of [.18,.41,.67,.86]) {
    stroke(ctx,[corner(t,-.315),corner(t,.315)],'#dfb881a5',1.35*scale);
    stroke(ctx,[corner(t+.047,-.31),corner(t+.047,.31)],'#644b3d86',1.05*scale);
  }
  for (const side of [-.345,.345]) {
    stroke(ctx,[corner(0,side),corner(1,side)],'#482f36',4.2*scale);
    stroke(ctx,[corner(.035,side),corner(.965,side)],'#d7a774',2.15*scale);
    const pin=corner(.12,side);
    ellipse(ctx,pin[0],pin[1],2.5*scale,1.8*scale,'#eed49e');
  }
  if (focused || reachable) {
    const inlay=[corner(.11,-.27),corner(.88,-.27),corner(.88,.27),corner(.11,.27)];
    shape(ctx,inlay,focused ? '#eadab543' : null,focused ? '#fae1a5' : '#e8d6a377',1.8*scale);
  }
  return {panel,sides};
}

function stagedLift(lift, preview) {
  const moving=preview?.id === lift.id && Number.isFinite(preview.position);
  const rotary=lift.motion === 'orbit';
  const geared=lift.motion === 'gear';
  const tower=lift.motion === 'tower';
  if (!moving && !rotary && !geared && !tower) return lift;
  const fraction=moving ? Math.max(0,Math.min(lift.positions.length-1,preview.position)) : lift.snap;
  if (tower) {
    const world=offset=>towerPoint(lift,offset,fraction);
    const towerStairs=(lift.internalStairs ?? []).map(stair=>({...stair,from:world(stair.from),to:world(stair.to),active:true}));
    const towerHandles=(lift.controlsLocal ?? [lift.footprint[0]]).map(offset=>({...world(offset),id:lift.id,
      anchor:world({...offset,x:offset.x+.11,z:offset.z+.39}),actual:towerPoint(lift,offset,lift.snap),
      deckAngle:mechanismAngle(lift,fraction),canUse:lift.canUse}));
    return {...lift,tiles:lift.footprint.map(world),deckAngle:mechanismAngle(lift,fraction),
      towerStairs,towerHandles,fraction};
  }
  const lower=Math.floor(fraction);
  const moved=rotary ? mechanismPoint(lift,fraction)
    : between(lift.positions[lower],lift.positions[Math.ceil(fraction)],fraction-lower);
  const tiles=lift.tiles.map(tile=>({x:moved.x+(tile.x-lift.x),z:moved.z+(tile.z-lift.z),y:moved.y+(tile.y-lift.y)}));
  const deckAngle=rotary ? mechanismAngle(lift,fraction)-mechanismAngle(lift,0) : undefined;
  return {...lift,...moved,tiles,deckAngle,crankPosition:geared ? fraction : undefined};
}

function gearColors(id) {
  if (id==='tower-rotor') return {edge:'#d7b285',face:'#776b60',rim:'#b2946d',shaft:'#829b93',accent:'#ffd69b'};
  return id === 'loft-gear'
    ? {edge:'#c9a590', face:'#886d68', rim:'#b99580', shaft:'#748485', accent:'#e6cfb4'}
    : {edge:'#e0b280', face:'#9d7b58', rim:'#ae865c', shaft:'#7f7f71', accent:'#f1cd94'};
}

function gearRig(ctx,g,lift) {
  const {project,diamond,scale:s}=g;
  const paint=gearColors(lift.id);
  const grid=lift.tiles.map(tile=>({x:tile.x-lift.x,z:tile.z-lift.z}));
  for (const dock of lift.positions) {
    for (const offset of grid) {
      const slot={x:dock.x+offset.x,z:dock.z+offset.z,y:dock.y};
      ctx.setLineDash([3*s,4*s]);
      shape(ctx,diamond(slot,.469),'#4e414945',paint.edge+'9e',1.5*s);
      ctx.setLineDash([]);
      const point=project({...slot,x:slot.x-.39,z:slot.z+.4});
      ellipse(ctx,point[0],point[1],3.9*s,2.2*s,paint.edge);
    }
  }

  const far=grid.at(-1);
  for (const offset of [[-.48,-.43],[far.x+.48,far.z+.43]]) {
    const route=lift.positions.map(dock=>project({...dock,x:dock.x+offset[0],z:dock.z+offset[1]}));
    stroke(ctx,route,'#2a3643',9.5*s);
    stroke(ctx,route,paint.shaft,6.2*s);
    stroke(ctx,route.map(([x,y])=>[x-1.8*s,y]),paint.edge+'ac',1.4*s);
    for (const [x,y] of route) {
      rect(ctx,'#4f5056',x-7*s,y-4*s,14*s,6*s);
      rect(ctx,paint.edge,x-6*s,y-4*s,11*s,1.65*s);
    }
  }
}

function gearCable(ctx,g,lift) {
  const {project,scale:s}=g;
  const paint=gearColors(lift.id);
  const control=lift.controls.find(item=>item.canUse) ?? lift.controls[0];
  if (!control) return;
  const crown=Math.max(...lift.positions.map(point=>point.y))+.19;
  const attachment={x:lift.x-.43,z:lift.z+.43,y:lift.y};
  const route=[project({...control,x:control.x-.22,z:control.z+.31,y:control.y+.55}),
    project({...attachment,y:crown}),project(attachment)];
  stroke(ctx,route,'#24313b',4.4*s);
  stroke(ctx,route,paint.edge+'a0',1.45*s);
  for (const [cx,cy] of route.slice(1)) ellipse(ctx,cx,cy,3.1*s,2.5*s,paint.edge);
}

function towerRig(ctx,g,lift) {
  const {project,diamond,scale:s}=g;
  const top=Math.max(...lift.footprint.map(point=>point.y??0));
  const world=(x,z,y)=>towerPoint(lift,{x,z,y},lift.fraction);
  const at=(x,z,y)=>project(world(x,z,y));
  const square=(x,z,span,y)=>[at(x-span,z-span,y),at(x+span,z-span,y),
    at(x+span,z+span,y),at(x-span,z+span,y)];
  function plinth(upper,lower,colors) {
    const [left,front,right]=visibleCorners(upper);
    shape(ctx,[upper[left],upper[front],lower[front],lower[left]],colors[0],'#273946',1.5*s);
    shape(ctx,[upper[front],upper[right],lower[right],lower[front]],colors[1],'#253745',1.5*s);
    shape(ctx,upper,colors[2],colors[3],1.55*s);
    stroke(ctx,[upper[left],upper[front],upper[right]],colors[3],2*s);
  }

  // The collar stays in the foundation while the frame, walkways and caps turn.
  const rootY=lift.pivot.y-.27;
  const fixedRing=(radius,y)=>Array.from({length:36},(_,i)=>{
    const angle=i*Math.PI/18;
    return project({x:lift.pivot.x+Math.cos(angle)*radius,z:lift.pivot.z+Math.sin(angle)*radius,y});
  });
  const [groundX,groundY]=project({...lift.pivot,y:.07});
  ellipse(ctx,groundX,groundY+8*s,53*s,20*s,'#112735aa');
  const foundation=(radius,y)=>diamond({...lift.pivot,y},radius);
  plinth(foundation(.71,.19),foundation(.77,-.05),['#596467','#354b5b','#6a7b7c','#a79e7c']);
  plinth(foundation(.42,rootY-.07),foundation(.49,.18),['#46616a','#314754','#61777c','#9c9b7f']);
  for (const y of [.26,.83,1.34]) {
    const shelf=foundation(.49,y);
    stroke(ctx,visibleCorners(shelf).map(index=>shelf[index]),'#ad9f796c',2.6*s);
  }
  shape(ctx,fixedRing(.81,rootY-.15),'#364c57','#283b44',2.35*s);
  shape(ctx,fixedRing(.79,rootY),'#657571','#c7ad7d',2.45*s);
  shape(ctx,fixedRing(.63,rootY),'#384b54','#af8c67',1.45*s);
  for (const [i] of lift.angles.entries()) {
    const edge=towerPoint(lift,{x:-.73,z:0,y:rootY-lift.pivot.y},i);
    const [x,y]=project(edge);
    ellipse(ctx,x,y,3.8*s,2.65*s,Math.abs(lift.fraction-i)<.045?'#ffe4b4':'#bca67d');
  }

  const struts=[{x:-.36,z:-.36,r:.075},{x:-.36,z:.36,r:.075},
    {x:.36,z:-.36,r:.075},{x:.36,z:.36,r:.075},{x:-1.63,z:.22,r:.11}];
  struts.sort((a,b)=>g.order(world(a.x,a.z,0),world(b.x,b.z,0)));
  for (const {x,z,r} of struts) {
    const bottom=x< -1 ? -.16 : -.31;
    const height=top+.14;
    plinth(square(x,z,r,height),square(x,z,r,bottom),['#607174','#3e545d','#889488','#c5aa7b']);
    for (let level=0;level<=top;level++) {
      const band=square(x,z,r+.035,level-.18);
      const front=visibleCorners(band).map(index=>band[index]);
      stroke(ctx,front,level%2===0?'#ca9f73':'#9a9d87',(level%2===0?3.5:2)*s);
    }
  }

  const galleries=[...new Set(lift.footprint.map(point=>point.y??0))].filter(y=>y%2===0);
  for (const y of galleries) {
    plinth(square(0,0,.49,y-.10),square(0,0,.42,y-.31),['#556862','#3b4e58','#777d67','#c5a478']);
    const lattice=[[.36,-.36,.36,.36],[-.36,.36,.36,.36]];
    if (y>=top) continue;
    for (const [x1,z1,x2,z2] of lattice) {
      const weave=[at(x1,z1,y+.29),at(x2,z2,y+1.47)];
      stroke(ctx,weave,'#304750',5*s);
      stroke(ctx,weave,'#a68a69',1.65*s);
    }
  }
  const crown=top+.59;
  plinth(square(0,0,.26,crown),square(0,0,.51,top+.37),['#768473','#495d63','#bdab87','#dfbb88']);
  shape(ctx,square(0,0,.16,crown+.055),'#57736d','#98ae91',1.45*s);
  const [lightX,lightY]=at(.07,-.03,crown+.12);
  ellipse(ctx,lightX,lightY,7.8*s,5.1*s,'#e7bb7d38');
  ellipse(ctx,lightX,lightY,3*s,3*s,'#f1cb90');
}

function rotorTower(ctx,g,lift) {
  const {project,diamond,scale:s} = g;
  const root={...lift.pivot,y:0};
  const top={...lift.pivot,y:Math.max(...lift.positions.map(point=>point.y))+.52};
  const base = diamond(root,.38);
  const crown = diamond(top,.26);
  const [left,front,right] = visibleCorners(crown);
  const [x,y] = project(root);
  ellipse(ctx,x,y+10*s,39*s,12*s,'#111e29bb');

  ctx.setLineDash([3*s,6*s]);
  const count=(lift.positions.length-1)*22;
  const route=Array.from({length:count+1},(_,i)=>project(mechanismPoint(lift,i/22)));
  stroke(ctx,route,'#d4aa767a',2.15*s);
  ctx.setLineDash([]);
  for (const position of lift.positions) {
    shape(ctx,diamond(position,.48),'#654c3f4a','#ddb78199',1.25*s);
    const [dockX,dockY]=project(position);
    ellipse(ctx,dockX,dockY,4.8*s,2.15*s,'#d6ad719e');
  }

  const broad=[crown[left],crown[front],base[front],base[left]];
  shape(ctx,broad,'#725746','#2b3c3d',1.65*s);
  shape(ctx,[crown[front],crown[right],base[right],base[front]],'#385052','#253a44',1.55*s);
  shape(ctx,broad,'#b481642e');
  stroke(ctx,[crown[left],base[left]],'#b89871ac',2.1*s);
  stroke(ctx,[crown[front],base[front]],'#293e40',2.25*s);
  for (const point of [root,...lift.positions.map(position=>({...root,y:position.y})),top]) {
    const collar=diamond(point,.43);
    const [cx,cy]=project(point);
    shape(ctx,collar,'#615749','#3d4744',1.1*s);
    stroke(ctx,[collar[left],collar[front],collar[right]],'#d0a576',2*s);
    const windows=[[-19,-2],[-13,2],[11,2],[17,-2]];
    for (const [dx,dy] of windows) {
      rect(ctx,'#473d3b',cx+dx*s,cy+(dy+7)*s,3.5*s,10.5*s);
      rect(ctx,'#a98a64',cx+(dx+1)*s,cy+(dy+8)*s,1.4*s,7*s);
    }
  }
  shape(ctx,crown,'#a08661','#d6b582',1.45*s);
  const [capX,capY]=project(top);
  ellipse(ctx,capX,capY,9.5*s,5.8*s,'#685c4a');
  ellipse(ctx,capX,capY-1.7*s,5.7*s,3.5*s,'#d2b676');
}

function rotorArm(ctx,g,lift) {
  const {project,scale:s,diamond} = g;
  const axle={...lift.pivot,y:lift.y};
  const dx=lift.x-axle.x;
  const dz=lift.z-axle.z;
  const radius=Math.hypot(dx,dz)||1;
  const pin = (distance,side,drop=0)=>project({x:axle.x+dx*distance-dz*side/radius,
    z:axle.z+dz*distance+dx*side/radius,y:lift.y-drop});
  const left=pin(.11,-.16,.125),right=pin(.11,.16,.125);
  const endLeft=pin(1,-.115,.125),endRight=pin(1,.115,.125);
  shape(ctx,[left,endLeft,pin(1,-.115,.32),pin(.11,-.16,.32)],'#795444','#293c3c',2.2*s);
  shape(ctx,[right,endRight,pin(1,.115,.32),pin(.11,.16,.32)],'#4b4942','#263939',2.1*s);
  shape(ctx,[left,endLeft,endRight,right],'#b28b5f','#4b5147',1.4*s);
  for (let i=0;i<4;i++) {
    const start=.22+i*.175;
    stroke(ctx,[pin(start,-.115,.125),pin(start+.113,.115,.125)],'#ead2a0',1.7*s);
  }
  const rocker=diamond(axle,.27);
  shape(ctx,rocker,'#606b59','#c9ae80',1.7*s);
  const [x,y]=project(axle);
  ellipse(ctx,x,y,9*s,5*s,'#d7b381');
  ellipse(ctx,x,y,4.75*s,2.4*s,'#445248');
}

function liftShaft(ctx,g,lift) {
  if (lift.motion === 'tower') {
    towerRig(ctx,g,lift);
    return;
  }
  if (lift.motion === 'orbit') {
    rotorTower(ctx,g,lift);
    return;
  }
  if (lift.motion === 'gear') {
    gearRig(ctx,g,lift);
    return;
  }
  const {project,scale:s} = g;
  const bottom=lift.positions[0];
  const top=lift.positions.at(-1);
  const span=Math.max(0,...lift.tiles.map(tile=>tile.x-lift.x));
  for (const [dx,dz] of [[-.5,-.42],[span+.5,.44]]) {
    const align=point=>project({...point,x:point.x+dx,z:point.z+dz});
    const low=align(bottom);
    const high=align(top);
    stroke(ctx,[low,high],'#263b3a',10*s);
    stroke(ctx,[low,high],'#68877a',6.3*s);
    stroke(ctx,[[low[0]-1.6*s,low[1]],[high[0]-1.6*s,high[1]]],'#c7c7a2a8',1.4*s);
    for (const point of lift.positions) {
      const [x,y]=align(point);
      rect(ctx,'#aa885e',x-6*s,y-3*s,12*s,5*s);
      rect(ctx,'#e1bc80',x-5*s,y-3*s,9*s,1.4*s);
    }
  }
}

function liftDeck(ctx,g,tile,reachable,focused,angle) {
  const {scale:s,diamond,project} = g;
  const rotary=Number.isFinite(angle);
  const tower=Boolean(tile.tower);
  const geared=Boolean(tile.gear);
  const gear=geared ? gearColors(tile.gear) : null;
  const frame=span=>{
    if (!rotary) return diamond(tile,span);
    const cos=Math.cos(angle), sin=Math.sin(angle);
    return [[-span,-span],[span,-span],[span,span],[-span,span]].map(([x,z])=>project({...tile,
      x:tile.x+x*cos-z*sin,z:tile.z+x*sin+z*cos}));
  };
  const panel=frame(.49);
  const sides=extrudedFaces(panel,(tower?20:12)*s);
  shape(ctx,sides[0],tower?'#5b6162':rotary?'#735546':'#564f3c','#283b38',1.4*s);
  shape(ctx,sides[1],tower?'#374851':'#39464a','#273838',1.3*s);
  shape(ctx,panel,gear?.face ?? (tower?'#688782':rotary?'#977054':'#736653'),gear?.edge ?? '#bc9b67',1.8*s);
  if (tower) {
    const curb=frame(.451);
    const front=visibleCorners(curb).map(index=>curb[index]);
    stroke(ctx,front.map(([x,y])=>[x,y+8*s]),'#94ad984c',2.55*s);
    shape(ctx,frame(.394),'#445f6258','#b7b59d9c',1.5*s);
    shape(ctx,frame(.106),'#cbb08c8a','#7c8169',1.05*s);
  }
  shape(ctx,frame(.32),focused ? '#d7c69a48' : '#b5a07735',focused ? '#fff0ad' : '#ded1a393',1.3*s);
  for (const corner of frame(.384)) ellipse(ctx,...corner,2.5*s,1.5*s,'#e3be81');
  if (gear) {
    const fin=frame(.39);
    const front=visibleCorners(fin).map(index=>fin[index]);
    stroke(ctx,front,'#554f4b',4.7*s);
    stroke(ctx,front,gear.edge,1.8*s);
    for (const offset of [-.24,0,.24]) {
      const start=project({...tile,x:tile.x+offset,z:tile.z-.28});
      const end=project({...tile,x:tile.x+offset,z:tile.z+.28});
      stroke(ctx,[start,end],gear.edge+'80',1.05*s);
    }
  }
  if (reachable) {
    const [x,y]=g.project(tile);
    ellipse(ctx,x,y,4*s,1.7*s,'#a6e1bf');
  }
  return {panel,sides};
}

function rail(ctx, g, screen) {
  if (!screen.positions?.length || screen.positions.length < 2) return;
  const {project,diamond,scale} = g;
  const controls = screen.positions.map(point=>project(point));
  stroke(ctx, controls.map(([x,y])=>[x,y+4*scale]),'#1d2d32',6*scale);
  stroke(ctx,controls,'#ab8965a9',2*scale);
  for (const [i,point] of screen.positions.entries()) {
    shape(ctx,diamond(point,.26),null,i === screen.snap ? '#ddbb87' : '#b19168a0',1.45*scale);
    const [x,y] = project(point);
    stroke(ctx,[[x-9*scale,y-4*scale],[x+9*scale,y+4*scale]],'#ccac7f',1.2*scale);
  }
}

function drawPad(ctx, g, pad, pressed) {
  const {project,diamond,scale} = g;
  const [x,y] = project(pad);
  const rim = pressed ? '#edc78a' : pad.actor === 'bai' ? '#c9b192' : '#8cb4ab';
  shape(ctx,diamond(pad,.34),'#24393b',rim,1.7*scale);
  shape(ctx,diamond(pad,.27),pressed ? '#a18359' : '#556c63',pressed ? '#ffe3a0' : rim,1.8*scale);
  shape(ctx,diamond(pad,.18),null,'#dceac58e',1.15*scale);
  if (pad.actor === 'bai') {
    shape(ctx,[[x-5*scale,y+3*scale],[x-1*scale,y-5*scale],[x+6*scale,y-3*scale],[x+3*scale,y+1*scale]],rim);
  } else {
    ellipse(ctx,x,y,4*scale,2*scale,rim);
  }
  for (const offset of [-.3,.3]) {
    const [pX,pY] = project({...pad,x:pad.x+offset});
    ellipse(ctx,pX,pY,2*scale,1.3*scale,'#d0bb8b');
  }
}

function drawRay(ctx, g, ray) {
  const {project,scale} = g;
  const [x,y] = project(ray.from);
  const [endX,endY] = project(ray.to);
  const elevation = 20*scale;
  const a = [x,y-elevation];
  const b = [endX,endY-elevation];
  const length = Math.hypot(b[0]-a[0],b[1]-a[1]);
  if (length < 1) return;
  if (ray.kind === 'wash') {
    const broad = 21*scale;
    stroke(ctx,[a,b],'#f8da9857',broad+9*scale);
    stroke(ctx,[a,b],'#f5d09170',broad);
    stroke(ctx,[a,b],'#fff5d290',2.1*scale);
    const dx = (endY-y)/length * 7*scale;
    const dy = (x-endX)/length * 7*scale;
    stroke(ctx,[[a[0]+dx,a[1]+dy],[b[0]+dx,b[1]+dy]],'#ffe3a57c',1.6*scale);
    stroke(ctx,[[a[0]-dx,a[1]-dy],[b[0]-dx,b[1]-dy]],'#ffe3a57c',1.6*scale);
  } else {
    const gradient = ctx.createLinearGradient(...a,...b);
    ctx.lineCap = 'round';
    const cool = g.coolSources.has(ray.source);
    gradient.addColorStop(0,cool ? '#90ddd6' : '#f6d790');
    gradient.addColorStop(1,cool ? '#d4fbec' : '#fff4bd');
    stroke(ctx,[a,b],cool ? '#64dbc724' : '#fac97a24',17*scale);
    stroke(ctx,[a,b],cool ? '#8ce6cb6e' : '#ffdf926e',8*scale);
    stroke(ctx,[a,b],gradient,2.9*scale);
    stroke(ctx,[a,b],cool ? '#ddfff2' : '#fff8dd',1.1*scale);
  }
  ctx.lineCap = 'butt';
}

function foot(ctx, g, point, width=.31, fill='#28363b', rim='#9c8d6d') {
  shape(ctx,g.diamond(point,width),fill,rim,1.4*g.scale);
  const [x,y] = g.project(point);
  ellipse(ctx,x,y,19*g.scale,8*g.scale,'#182a334a');
  return [x,y];
}

function star(ctx, x,y, r, fill) {
  shape(ctx,[[x-r,y],[x-r*.25,y-r*.24],[x,y-r],[x+r*.25,y-r*.24],
    [x+r,y],[x+r*.25,y+r*.24],[x,y+r],[x-r*.25,y+r*.24]],fill);
}

function source(ctx,g, fixture) {
  const {scale:s} = g;
  const [x,y] = foot(ctx,g,fixture,.36,'#3e4b49','#c3a478');
  const px = (u,v)=>[x+u*s,y+v*s];
  const lit = fixture.active !== false;
  const frame = fixture.kind === 'wash' ? '#a49d68' : '#957150';
  const cool = g.coolSources.has(fixture.id);
  const flame = lit ? cool ? '#d2f7df' : '#ffe7ac' : '#728471';
  shape(ctx,[px(-12,0),px(12,0),px(16,-20),px(8,-28),px(-9,-28),px(-16,-20)],frame,'#253840',1.55*s);
  shape(ctx,[px(-9,-6),px(9,-6),px(13,-21),px(-13,-21)],'#3d4541','#c9ad74',1.1*s);
  ellipse(ctx,x,y-20*s,10*s,8*s,lit ? cool ? '#88dbc1' : '#ffd991' : '#536755');
  ellipse(ctx,x-2*s,y-21*s,5*s,4*s,flame);
  ellipse(ctx,x+1*s,y-21*s,15*s,9*s,lit ? '#f6cb6b33' : '#efc68500');
  stroke(ctx,[px(-16,-21),px(16,-21)],lit ? '#ffdfab80' : '#aabb9270',1.1*s);
  if (fixture.kind === 'wash') stroke(ctx,[px(-14,-27),px(0,-31),px(14,-27)],'#c8bc80',1.5*s);
}

function receiver(ctx,g, fixture) {
  const {scale:s} = g;
  const [x,y] = foot(ctx,g,fixture,.34,'#324847',fixture.active ? '#d1deac' : '#819f99');
  const px = (u,v)=>[x+u*s,y+v*s];
  const cool = g.district>=5 && g.receiverOrder.indexOf(fixture.id)%2===1;
  const lens=[cool ? '#82bbad' : '#d4c88a',cool ? '#a8d8bd' : '#e2bd80',cool ? '#dbfbe3' : '#fff8d7'];
  shape(ctx,[px(-12,0),px(11,0),px(14,-14),px(-13,-14)],'#516a63','#223a3a',1.5*s);
  ellipse(ctx,x,y-15*s,16*s,8*s,fixture.active ? lens[0] : '#8a9e87');
  ellipse(ctx,x,y-15*s,11*s,5*s,fixture.lit ? lens[1] : '#405a56');
  ellipse(ctx,x,y-14*s,6*s,2.8*s,fixture.active ? lens[2] : fixture.lit ? '#f9df9c' : '#7d9790');
  if (fixture.active) star(ctx,x,y-23*s,8*s,lens[2]+'e3');
  else if (fixture.lit) stroke(ctx,[px(-15,-13),px(-9,-9),px(9,-9),px(15,-13)],'#b0b5bd',2*s);
}

function drawMirror(ctx,g, fixture, hovered, preview) {
  const {scale:s} = g;
  const [x,y] = foot(ctx,g,fixture,.36,'#2f4949',hovered ? '#ffe2a5' : '#b4c6a8');
  const turned = fixture.orientation === '\\' || fixture.snap === 1;
  const amount = preview?.id === fixture.id && Number.isFinite(preview.position)
    ? Math.min(1,Math.max(0,preview.position)) : Number(turned);
  const half = 27-15*amount;
  const tilt = 4+16*amount;
  const px = (u,v)=>[x+u*s,y+v*s];
  stroke(ctx,[px(-21,4),px(-15,10),px(2,10),px(13,5)],'#c6b17d',2*s);
  shape(ctx,[px(10,9),px(19,3),px(8,1)],'#eed29a');
  shape(ctx,[px(-7,5),px(8,5),px(5,-8),px(-6,-8)],'#816e54','#223c42',1*s);
  const panel = [px(-half,-14-tilt),px(half,-14+tilt),px(half,-66+tilt),px(-half,-66-tilt)];
  shape(ctx,panel,turned ? '#5f858b' : '#9bc0ba','#283e43',4*s);
  shape(ctx,panel,null,'#d8dfc7',1.5*s);
  shape(ctx,[px(-half+4,-21-tilt),px(half-4,-40+tilt),px(half-4,-59+tilt),px(-half+4,-33-tilt)],
    turned ? '#b5ccc381' : '#dff3dd88');
  stroke(ctx,[px(-half+4,-63-tilt),px(half-4,-63+tilt)],'#eef3d9',1.45*s);
  stroke(ctx,[px(-half+4,-22-tilt),px(half-4,-22+tilt)],'#466d70',1.6*s);
  for (const side of [-1,1]) {
    ellipse(ctx,x+side*half*s,y+(-13+side*tilt)*s,3.7*s,3.7*s,'#d8b782');
  }
  return [px(-half-9,-73-tilt),px(half+9,-73+tilt),px(half+9,12),px(-half-9,12)];
}

function machineHandle(ctx,g, fixture,type,ready,preview) {
  const {scale:s,project} = g;
  const lift = type === 'lift';
  const center = lift ? {...fixture,x:fixture.x-.33,z:fixture.z+.54} : fixture;
  const [x,y] = lift ? project(center) : foot(ctx,g,center,.32,'#394d46',ready?'#eed49b':'#a29573');
  const px=(u,v)=>[x+u*s,y+v*s];
  if (lift) {
    const deck = project({...fixture,x:fixture.x-.29,z:fixture.z+.42});
    stroke(ctx,[[x,y],deck],'#34443e',5*s);
    stroke(ctx,[[x,y],deck],'#b79a70',2.1*s);
  }
  shape(ctx,[px(-7,2),px(8,2),px(7,-19),px(-6,-19)],'#695943','#243b3b',1.6*s);
  ellipse(ctx,x,y-25*s,14*s,11*s,'#253836');
  ellipse(ctx,x,y-25*s,11*s,8*s,ready?'#b9985b':'#91846b');
  ellipse(ctx,x,y-25*s,7*s,5.7*s,'#3c514a');
  if (fixture.motion === 'orbit') {
    const ring=Array.from({length:10},(_,i)=>{
      const angle=-1.1+i*.46;
      return px(Math.cos(angle)*5.4,-25+Math.sin(angle)*4.7);
    });
    stroke(ctx,ring,'#efce91',2*s);
    shape(ctx,[px(-7,-26),px(-2,-24),px(-5,-29)],'#efd6a0');
  } else if (lift) {
    stroke(ctx,[px(-5,-23),px(0,-30),px(5,-23)],'#e9c588',2*s);
    stroke(ctx,[px(0,-30),px(0,-20)],'#e9c588',1.75*s);
  } else {
    const amount = preview?.id === fixture.id && Number.isFinite(preview.position) ? preview.position : fixture.snap;
    const end = px(12-3*amount,-21-14*amount);
    stroke(ctx,[px(0,-25),end],'#d9b77e',3.3*s);
    ellipse(ctx,end[0],end[1],3.8*s,3.8*s,ready?'#ffe8ac':'#bb9c70');
  }
  return [px(-16,-37),px(18,-40),px(18,-10),px(-15,-10)];
}

function gearHub(g,fixture) {
  const anchor=fixture.anchor ?? {...fixture,x:fixture.x-.24,z:fixture.z+.29};
  const [x,y]=g.project(anchor);
  return [x,y-34*g.scale];
}

const gearPhase=fixture=>fixture.deckAngle ?? fixture.crankPosition*Math.PI*.72;

function drawGear(ctx,g, fixture) {
  const {scale:s}=g;
  const palette=gearColors(fixture.id);
  const ready=fixture.canUse;
  const [x,centerY]=gearHub(g,fixture);
  const y=centerY+34*s;
  const pivot=(angle,radius,depth=0)=>[x+(Math.cos(angle)*radius*.89+depth)*s,
    centerY+(Math.sin(angle)*radius+depth*.42)*s];
  const at=(dx,dy)=>[x+dx*s,y+dy*s];
  const phase=gearPhase(fixture);
  shape(ctx,[at(-14,0),at(14,4),at(15,-32),at(6,-44),at(-10,-43),at(-14,-31)],
    '#414650','#283540',2*s);
  shape(ctx,[at(-10,-4),at(11,0),at(12,-33),at(5,-40),at(-8,-40),at(-10,-31)],
    '#6c625a',ready?palette.edge:'#9a8678',1.4*s);
  stroke(ctx,[at(-17,3),at(10,7),at(18,3)],palette.edge+'a0',2.8*s);

  function toothed(depth=0) {
    const contour=[];
    for (let i=0;i<12;i++) {
      const root=i*Math.PI/6+phase;
      for (const [step,radius] of [[-.26,23],[-.15,27],[.15,27],[.26,23]]) {
        contour.push(pivot(root+step,radius,depth));
      }
    }
    return contour;
  }
  shape(ctx,toothed(3.3),'#4c403d','#263642',1.6*s);
  shape(ctx,toothed(),ready?palette.rim:palette.face,'#3e4148',1.45*s);
  ellipse(ctx,x,centerY,18.4*s,20.8*s,palette.edge);
  ellipse(ctx,x,centerY,16.6*s,18.8*s,'#4c4e50');
  for (let i=0;i<5;i++) {
    const arm=phase+i*2*Math.PI/5;
    shape(ctx,[pivot(arm-.33,6.5),pivot(arm-.095,17.1),pivot(arm+.095,17.1),pivot(arm+.33,6.5)],
      i===0 ? palette.accent : palette.rim,'#403e47',s);
  }
  ellipse(ctx,x,centerY,7.7*s,8.4*s,'#3e4d52');
  ellipse(ctx,x,centerY,5*s,5.9*s,palette.edge);
  ellipse(ctx,x,centerY,2.4*s,3*s,'#d9d1b3');
  const [dotX,dotY]=pivot(phase,21);
  ellipse(ctx,dotX,dotY,2.25*s,2.1*s,ready?'#f5dbab':palette.edge);
  if (ready) stroke(ctx,[at(-25,-58),at(-26,-66),at(-19,-65)],palette.accent,1.65*s);
  return Array.from({length:18},(_,i)=>pivot(i*Math.PI/9,29.2));
}

function drawScreen(ctx,g, fixture, hovered) {
  const {scale:s} = g;
  const [x,y] = foot(ctx,g,fixture,.36,'#414c45',hovered ? '#ffe0a2' : '#aa9575');
  const [endX,endY] = g.layered ? g.project({...fixture,x:fixture.x+1}) : [x+76*s,y+19*s];
  const stretch = (endX-x)/(76*s);
  const shear = (endY-y)/(76*s)-.25;
  const px = (u,v)=>[x+u*s*stretch,y+(v+u*shear)*s];
  const shell = [px(-30,-12),px(26,2),px(26,-68),px(18,-78),px(-21,-89),px(-30,-81)];
  shape(ctx,shell,'#734c44','#263237',3*s);
  shape(ctx,[px(-25,-17),px(20,-6),px(20,-66),px(13,-72),px(-18,-81),px(-25,-74)],
    '#80544a','#c5a370',1.2*s);
  for (const offset of [-18,-9,0,9,18]) {
    const skew = offset*.24;
    stroke(ctx,[px(offset,-75+skew),px(offset,-15+skew)],'#c69a73b5',1.35*s);
    stroke(ctx,[px(offset+2,-68+skew),px(offset+2,-20+skew)],'#3d423c98',1.15*s);
  }
  stroke(ctx,[px(-27,-24),px(22,-12)],'#d6aa74',2.2*s);
  stroke(ctx,[px(-29,-77),px(17,-66)],'#c9aa7a',1.35*s);
  shape(ctx,[px(20,-52),px(31,-49),px(31,-44),px(20,-47)],'#e6bd8c','#493e36',1*s);
  if (g.orbit && Math.abs(stretch)<.18) {
    return [[x-8*s,y-92*s],[x+8*s,y-92*s],[x+8*s,y+11*s],[x-8*s,y+11*s]];
  }
  return [px(-36,-92),px(36,-74),px(36,11),px(-36,11)];
}

function selection(ctx,g,point,who,focused,time) {
  const {project,diamond,scale:s} = g;
  const [x,y] = project(point);
  const shade = who === 'bai' ? '#f8d999' : '#b0eed3';
  shape(ctx,diamond(point,.29),focused ? '#bff1d437' : '#121f2991',focused ? shade : '#a4c9b17a',1.7*s);
  if (focused) {
    const rad = (21 + Math.sin(time*3)*1.1)*s;
    ellipse(ctx,x,y,rad,rad*.39,'#19303852');
    const tips = diamond(point,.33);
    for (let i=0;i<tips.length;i++) {
      const p = tips[i];
      const prev = tips[(i+3)%4];
      const next = tips[(i+1)%4];
      const a = [p[0]+(prev[0]-p[0])*.23,p[1]+(prev[1]-p[1])*.23];
      const b = [p[0]+(next[0]-p[0])*.23,p[1]+(next[1]-p[1])*.23];
      stroke(ctx,[a,p,b],shade,2.2*s);
    }
  }
}

function drawYan(ctx,g,point,focused,time) {
  const {project,scale:s} = g;
  const [x,y] = project(point);
  const p = (u,v)=>[x+u*s,y+v*s];
  selection(ctx,g,point,'yan',focused,time);
  ellipse(ctx,x,y-1*s,18*s,7*s,'#182b33b0');

  const deep = '#1f373a';
  const darkJade = '#23534f';
  const jade = '#3f8176';
  const paleJade = '#7cb09c';
  const paper = '#ceccac';
  const coat = [p(-16,-3),p(-10,-17),p(-11,-41),p(-5,-49),
    p(10,-49),p(16,-36),p(12,-20),p(18,-4),p(5,1),p(-5,0)];
  shape(ctx,[p(-10,-6),p(-2,-7),p(-2,-1),p(-14,1)],'#192a35',deep,1*s);
  shape(ctx,[p(6,-7),p(12,-8),p(17,-2),p(7,0)],'#192a35',deep,1*s);
  shape(ctx,coat,jade,deep,2*s);
  shape(ctx,[p(-16,-3),p(-10,-16),p(-11,-38),p(-3,-43),p(2,-17),p(-3,-3)],darkJade);
  shape(ctx,[p(2,-36),p(11,-42),p(15,-34),p(11,-19),p(17,-5),p(6,-2),p(5,-17)],'#4f8d7b');
  stroke(ctx,[p(-6,-44),p(4,-35),p(10,-44)],paper,2*s);
  stroke(ctx,[p(-7,-42),p(5,-30),p(5,-6)],'#97bda1',1.35*s);
  stroke(ctx,[p(-9,-24),p(5,-23),p(12,-25)],'#b99960',2.9*s);
  shape(ctx,[p(-11,-42),p(-20,-32),p(-17,-24),p(-8,-28),p(-5,-35)],'#487f72',deep,1.5*s);
  shape(ctx,[p(11,-43),p(22,-36),p(22,-29),p(14,-26),p(8,-31)],paleJade,deep,1.5*s);
  shape(ctx,[p(14,-31),p(20,-35),p(25,-31),p(20,-26)],'#dec5a0',deep,.9*s);
  shape(ctx,[p(19,-36),p(27,-36),p(30,-32),p(23,-29)],'#b7825b',deep,1*s);
  stroke(ctx,[p(21,-33),p(26,-34)],'#ffe0a7',1.15*s);
  stroke(ctx,[p(-11,-6),p(3,-4),p(14,-6)],'#a9c59e',1.25*s);

  shape(ctx,[p(-13,-51),p(-14,-64),p(-5,-73),p(6,-73),p(15,-64),
    p(13,-51),p(4,-44),p(-5,-46)],'#cfad88',deep,1.9*s);
  shape(ctx,[p(-13,-52),p(-16,-58),p(-13,-69),p(-5,-73),p(6,-74),
    p(15,-66),p(11,-61),p(1,-62),p(-4,-57),p(-9,-56)],'#293b40');
  shape(ctx,[p(-8,-68),p(-5,-74),p(-6,-81),p(0,-85),p(5,-81),p(7,-72)],'#2d4143',deep,1.45*s);
  stroke(ctx,[p(-5,-76),p(5,-76)],'#b7a26b',2*s);
  stroke(ctx,[p(-10,-64),p(-5,-70),p(4,-71)],'#6b7870',1.35*s);
  shape(ctx,[p(2,-57),p(9,-62),p(12,-58),p(10,-51),p(3,-48)],'#dfc39a');
  rect(ctx,'#24323a',x+5*s,y-57*s,2*s,2*s);
  rect(ctx,'#c88e77',x+8*s,y-52*s,3*s,1.15*s);
  if (focused) star(ctx,x-19*s,y-66*s,3*s,'#c6eed5');
  return [p(-23,-81),p(24,-82),p(31,-24),p(19,6),p(-22,6)];
}

function drawBai(ctx,g,point,focused,time) {
  const {project,scale:s} = g;
  const [x,y] = project(point);
  const hovering = Math.sin(time*4.7)*1.3;
  const p = (u,v)=>[x+u*s,y+(v+hovering)*s];
  selection(ctx,g,point,'bai',focused,time);
  ellipse(ctx,x,y,21*s,7*s,'#182a3499');
  const die = '#544a45';
  shape(ctx,[p(-14,-8),p(-34,-5),p(-22,-22),p(-10,-20)],'#9c896d',die,1.1*s);
  shape(ctx,[p(-3,-12),p(-35,-37),p(-22,-33),p(-5,-28),p(2,-41)],'#c9bd9a',die,1.45*s);
  shape(ctx,[p(-35,-37),p(-29,-16),p(-13,-14),p(-6,-20)],'#eadbb7',die,1*s);
  shape(ctx,[p(-16,-19),p(0,-30),p(16,-28),p(24,-17),p(10,-7),p(-8,-9)],'#dcc5a0',die,1.7*s);
  shape(ctx,[p(-12,-18),p(-3,-28),p(14,-24),p(22,-17),p(6,-17),p(5,-9)],'#faecd0');
  shape(ctx,[p(-1,-18),p(3,-34),p(24,-53),p(16,-34),p(12,-17)],'#fff0ce',die,1.55*s);
  shape(ctx,[p(3,-34),p(24,-53),p(15,-29),p(10,-30)],'#dec8a0');
  stroke(ctx,[p(24,-53),p(9,-33),p(-1,-18)],'#fff8df',1.35*s);
  shape(ctx,[p(14,-26),p(19,-38),p(26,-42),p(30,-33),p(22,-23)],'#ecd7aa',die,1.1*s);
  shape(ctx,[p(27,-40),p(37,-30),p(29,-31)],'#d69760',die,.85*s);
  rect(ctx,'#403d38',x+26*s,y+(-36+hovering)*s,2.1*s,2*s);
  stroke(ctx,[p(-7,-9),p(6,-12),p(14,-17)],'#b39e80',1.3*s);
  if (focused) star(ctx,x-23*s,y-48*s,3.3*s,'#f0e2aa');
  return [p(-37,-43),p(25,-56),p(38,-30),p(25,-5),p(-35,2)];
}

function covered(samples,hits,after) {
  const blockers=hits.slice(after).filter(hit=>hit.opaque);
  return samples.filter(sample=>blockers.some(hit=>inside(sample,hit.outline))).length;
}

function revealHiddenGears(ctx,g,gears,hits) {
  for (const {point,result,after} of gears) {
    const [x,y]=gearHub(g,point);
    if (!covered([[x,y]],hits,after)) continue;
    const palette=gearColors(point.id);
    const radius=15*g.scale;
    const phase=gearPhase(point);
    const pivot=(i,r)=>[x+Math.cos(phase+i*Math.PI/8)*r,y+Math.sin(phase+i*Math.PI/8)*r];
    const outline=Array.from({length:16},(_,i)=>pivot(i,i%2 ? radius*.86 : radius));
    shape(ctx,outline,'#2c3840',palette.accent,1.35);
    ellipse(ctx,x,y,radius*.47,radius*.47,palette.edge);
    ellipse(ctx,x,y,radius*.24,radius*.24,'#2a3940');
    hits.push({outline,result});
  }
}

function revealHiddenActors(ctx,g,actors,hits,time) {
  const {project,scale:s,diamond}=g;
  for (const {point,id,drawActor,focused,result,after} of actors) {
    const [x,y]=project(point);
    const bird=id==='bai';
    const px=(dx,dy)=>[x+dx*s,y+dy*s];
    const samples=bird ? [px(-13,-24),px(2,-20),px(21,-31)]
      : [px(-5,-60),px(6,-55),px(0,-35),px(0,-18)];
    const hidden=covered(samples,hits,after);
    if (!hidden) continue;

    const tone=bird ? '#ffe9b9' : '#bdfbe4';
    ctx.save();
    ctx.globalAlpha=hidden>=2 ? .82 : .57;
    ctx.shadowColor=tone+'99';
    ctx.shadowBlur=9*s;
    drawActor(ctx,g,point,focused,time);
    ctx.restore();
    const halo=diamond(point,.23);
    shape(ctx,halo,null,tone+'d0',1.55*s);

    const font=Math.max(13,16*s);
    const w=font*2+12, h=font+8;
    const side=bird ? -1 : 1;
    const labelX=Math.min(SCENE_WIDTH-w-12,Math.max(12,x+(side<0 ? -w-21*s : 21*s)));
    const labelY=Math.max(12,y-(bird ? 59 : 98)*s-h*.25);
    const bodyCorner=px(side*(bird ? 20 : 10),bird ? -45 : -80);
    stroke(ctx,[bodyCorner,[labelX+(side<0 ? w : 0),labelY+h*.63]],tone+'a0',1.5*s);
    const label=[[labelX,labelY],[labelX+w,labelY],[labelX+w,labelY+h],[labelX,labelY+h]];
    shape(ctx,label,'#142531f2',tone,1.2);
    ctx.save();
    ctx.fillStyle=tone;
    ctx.font=`600 ${font}px system-ui, sans-serif`;
    ctx.textAlign='center';
    ctx.textBaseline='middle';
    ctx.fillText(bird ? '白栖' : '砚青',labelX+w/2,labelY+h/2);
    ctx.restore();
    const head=bird ? [px(8,-47),px(29,-47),px(29,-22),px(8,-22)]
      : [px(-11,-79),px(12,-79),px(12,-47),px(-11,-47)];
    hits.push({outline:head,result}, {outline:label,result});
  }
}

function inside(point, polygon) {
  const [x,y] = point;
  let hit = false;
  for (let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [iX,iY] = polygon[i];
    const [jX,jY] = polygon[j];
    if ((iY>y) !== (jY>y) && x < (jX-iX)*(y-iY)/(jY-iY)+iX) hit = !hit;
  }
  return hit;
}

function floorOrder(a,b) {
  return a.x+a.z-b.x-b.z+((a.y ?? 0)-(b.y ?? 0))*.06;
}

function liftEntries(lift) {
  if (lift.motion==='gear') {
    return lift.controls.map(control=>({type:'gear',point:{...control,id:lift.id,crankPosition:lift.crankPosition}}));
  }
  if (lift.motion==='tower') return lift.towerHandles.map(point=>({type:'tower',point}));
  return [{type:'lift',point:lift}];
}

export function drawScene(canvas, {
  state,view,actors=state.actors,focusedTile,viewAngle,cameraYaw,cameraBlend,shutterPreview,mirrorPreview,foldPreview,liftPreview,
}, time=0) {
  if (canvas.width !== SCENE_WIDTH) canvas.width = SCENE_WIDTH;
  if (canvas.height !== SCENE_HEIGHT) canvas.height = SCENE_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const district = state.levelIndex ?? 0;
  const geometry = createProjection(view,viewAngle ?? state.viewpoint ?? 0,district,cameraYaw,cameraBlend);
  const hits = [];
  const actorOutlines = [];
  const gearOutlines = [];
  const tiles = view.terrain.slice().sort(geometry.order);
  const reachable = new Set(view.reachable.map(tileKey));
  const shadows = new Set(view.shadows.map(tileKey));
  const grid = new Set(tiles.filter(tile=>tile.kind==='stone').map(tileKey));
  const focused = focusedTile ? tileKey(focusedTile) : null;
  const {sources,receivers,mirrors,occluders,pads,hinges=[]} = view.fixtures;
  const controls = [...mirrors,...occluders,...hinges].flatMap(fixture=>(fixture.controls ??
    (fixture.control ? [fixture.control] : [])).map(point=>({point,fixture})));
  const screens = occluders.map(screen=>previewScreen(screen,shutterPreview));
  const runs = screens.map(shutterRuns);
  const gallery = (view.folds ?? []).flatMap(fold=>foldPieces(fold,foldPreview));
  const fixedGears = new Map((view.fixtures.lifts??[]).filter(lift=>lift.motion==='gear').map(lift=>[lift.id,lift.controls]));
  const actualLifts = view.lifts ?? view.fixtures.lifts ?? [];
  const lifts = actualLifts.map(lift=>{
    const staged=stagedLift(lift,liftPreview);
    return lift.motion==='gear' ? {...staged,controls:fixedGears.get(lift.id) ?? lift.controls ?? []} : staged;
  });
  const decks = lifts.flatMap((lift,liftIndex)=>lift.tiles.map((tile,index)=>({...tile,
    actual:actualLifts[liftIndex].tiles[index],
    angle:lift.deckAngle,gear:lift.motion==='gear' ? lift.id : null,tower:lift.motion==='tower' ? lift.id : null})));
  const stairs = [...(view.stairs ?? []).filter(stair=>!stair.tower), ...lifts.flatMap(lift=>lift.towerStairs ?? [])];
  const entries = [
    ...sources.map(point=>({type:'source',point})),
    ...receivers.map(point=>({type:'receiver',point})),
    ...mirrors.map(point=>({type:'mirror',point})),
    ...runs.flat().map(point=>({type:'occluder',point})),
    ...hinges.map(point=>({type:'hinge',point})),
    ...lifts.flatMap(liftEntries),
    ...Object.entries(actors).map(([id,point])=>({type:'actor',point,id})),
  ].filter(entry=>entry.point).sort((a,b)=>geometry.order(a.point,b.point));

  backdrop(canvas,ctx,district);
  for (const [i,tile] of tiles.entries()) {
    if (tile.kind !== 'stone') continue;
    const south = tileKey({...tile,z:tile.z+1});
    const east = tileKey({...tile,x:tile.x+1});
    const corner = !grid.has(south) && !grid.has(east);
    const span = district >=6 && tile.y>0 && (!grid.has(south) || !grid.has(east)) && (tile.x+tile.z)%4===1;
    if (corner || span) {
      if (geometry.layered && tile.y>0) storyPier(ctx,geometry,tile);
      else pier(ctx,geometry.diamond(tile),geometry.scale,i);
    }
  }
  for (const set of runs) carriage(ctx,geometry,set);
  for (const lift of lifts) liftShaft(ctx,geometry,lift);

  const operator = state.actors[state.selected];
  function hitSurface(panel,sides,point,solid,tower) {
    const result={type:'tile',...flatPoint(point),...(tower ? {tower} : {})};
    for (const outline of sides) hits.push({outline,result:geometry.orbit || tower ? result : null,opaque:true});
    hits.push({outline:panel,result,opaque:solid});
  }

  function drawTile(tile) {
    const key = tileKey(tile);
    const diamond = geometry.diamond(tile);
    const sides=tileBody(ctx,geometry,tile,reachable.has(key),focused === key,shadows.has(key));
    if (focused === key && tile.kind !== 'stone' && !tile.active) {
      shape(ctx,geometry.diamond(tile,.43),null,'#d4e8d9',2*geometry.scale);
    }
    hitSurface(diamond,sides,tile,sides.length>0);
  }

  function drawEntry({type,point,id}) {
    if (type === 'source') source(ctx,geometry,point);
    if (type === 'receiver') receiver(ctx,geometry,point);

    const controlReady = point.canUse ?? (operator && point.control && tileKey(operator) === tileKey(point.control));
    if (type === 'mirror') {
      const outline = drawMirror(ctx,geometry,point,controlReady,mirrorPreview);
      hits.push({outline,result:{type,id:point.id,...flatPoint(point)},opaque:true});
    }
    if (type === 'occluder') {
      const outline = drawScreen(ctx,geometry,point,controlReady);
      hits.push({outline,result:{type,id:point.id,...flatPoint(point)},opaque:true});
    }
    if (type === 'hinge' || type === 'lift') {
      const outline = machineHandle(ctx,geometry,point,type,controlReady,foldPreview);
      hits.push({outline,result:{type,id:point.id,...flatPoint(point)}});
    }
    if (type === 'gear' || type === 'tower') {
      const outline=drawGear(ctx,geometry,point);
      const result={type:'lift',id:point.id,grip:type,...flatPoint(point.actual ?? point)};
      hits.push({outline,result,opaque:true});
      if (point.canUse) gearOutlines.push({point,result,after:hits.length});
    }
    if (type === 'actor') {
      const drawActor = id === 'bai' ? drawBai : drawYan;
      const focused=state.selected===id;
      const result={type,actor:id,...flatPoint(state.actors[id] ?? point)};
      const outline = drawActor(ctx,geometry,point,focused,time);
      hits.push({outline,result});
      actorOutlines.push({point,id,drawActor,focused,result,after:hits.length});
    }
  }

  function drawGallery(piece) {
    const key=tileKey(piece.actual);
    const {panel,sides}=galleryBoard(ctx,geometry,piece,reachable.has(key),focused===key);
    hitSurface(panel,sides,piece.actual,true);
  }

  function drawDeck(tile) {
    const key=tileKey(tile.actual);
    const {panel,sides}=liftDeck(ctx,geometry,tile,reachable.has(key),focused===key,tile.angle);
    hitSurface(panel,sides,tile.tower ? tile.actual : tile,true,tile.tower);
  }

  const paintExit=exit=>exitMark(ctx,geometry,exit,pads.some(pad=>tileKey(pad)===tileKey(exit)));
  const paintControl=({point,fixture})=>controlMark(ctx,geometry,point,fixture);
  const paintPad=pad=>drawPad(ctx,geometry,pad,pad.pressed ?? view.pressedPads.includes(pad.id));
  const paintPath=()=>pathMark(ctx,geometry,state.path);
  const lastPoint=state.path?.length>1 ? state.path.at(-1) : null;
  const surfaces = tiles.filter(tile=>tile.kind !== 'gallery' && tile.kind !== 'lift');
  if (geometry.orbit) {
    const queue=[];
    const add=(point,draw,priority=1)=>queue.push({point,draw,priority});
    for (const tile of surfaces) add(tile,()=>drawTile(tile),0);
    for (const piece of gallery) add(piece.point,()=>drawGallery(piece),0);
    for (const lift of lifts) {
      if (lift.motion==='orbit') add(lift,()=>rotorArm(ctx,geometry,lift),-1);
      if (lift.motion==='gear') add(lift,()=>gearCable(ctx,geometry,lift),-1);
    }
    for (const deck of decks) add(deck,()=>drawDeck(deck),0);
    for (const exit of view.exits) add(exit,()=>paintExit(exit));
    for (const control of controls) add(control.point,()=>paintControl(control));
    if (lastPoint) add(lastPoint,paintPath);
    for (const stair of stairs) add(between(stair.from,stair.to,.57),()=>drawStair(ctx,geometry,stair));
    for (const set of runs) for (const screen of set) add(screen,()=>rail(ctx,geometry,screen));
    for (const pad of pads) add(pad,()=>paintPad(pad));
    for (const ray of view.rays) add(between(ray.from,ray.to,.5),()=>drawRay(ctx,geometry,ray),2);
    for (const link of view.perspectiveLinks ?? []) add(link.to,()=>markPerspectiveLink(ctx,geometry,link));
    for (const entry of entries) add(entry.point,()=>drawEntry(entry),3);
    queue.sort((a,b)=>geometry.order(a.point,b.point) || a.priority-b.priority);
    for (const item of queue) item.draw();
    revealHiddenGears(ctx,geometry,gearOutlines,hits);
    revealHiddenActors(ctx,geometry,actorOutlines,hits,time);
    elevationLegend(ctx,geometry,view.level);
    frames.set(canvas,{geometry,hits});
    return;
  }

  const tiers = geometry.layered
    ? [...new Set([...surfaces,...decks,...gallery.map(piece=>piece.point)].map(point=>point.y??0))].sort((a,b)=>a-b)
    : [undefined];
  const at = (point,tier) => tier === undefined || (point.y??0) === tier;
  for (const tier of tiers) {
    for (const tile of surfaces) if (at(tile,tier)) drawTile(tile);
    for (const piece of gallery) {
      if (!at(piece.point,tier)) continue;
      drawGallery(piece);
    }
    for (const lift of lifts) if (lift.motion==='orbit' && at(lift,tier)) rotorArm(ctx,geometry,lift);
    for (const lift of lifts) if (lift.motion==='gear' && at(lift,tier)) gearCable(ctx,geometry,lift);
    for (const deck of decks) {
      if (!at(deck,tier)) continue;
      drawDeck(deck);
    }
    for (const exit of view.exits) if (at(exit,tier)) paintExit(exit);
    for (const control of controls) if (at(control.point,tier)) paintControl(control);
    if (lastPoint && at(lastPoint,tier)) paintPath();
    for (const stair of stairs) if (at(stair.to,tier)) drawStair(ctx,geometry,stair);
    for (const set of runs) for (const screen of set) if (at(screen,tier)) rail(ctx,geometry,screen);
    for (const pad of pads) if (at(pad,tier)) paintPad(pad);
    for (const ray of view.rays) if (at(ray.from,tier)) drawRay(ctx,geometry,ray);
    for (const link of view.perspectiveLinks ?? []) if (at(link.to,tier)) markPerspectiveLink(ctx,geometry,link);
    for (const entry of entries) {
      if (at(entry.point,tier) || (tier === tiers.at(-1) && entry.type === 'actor' && !tiers.includes(entry.point.y))) {
        drawEntry(entry);
      }
    }
  }
  revealHiddenGears(ctx,geometry,gearOutlines,hits);
  revealHiddenActors(ctx,geometry,actorOutlines,hits,time);
  elevationLegend(ctx,geometry,view.level);
  frames.set(canvas,{geometry,hits});
}

export function projectScene(canvas, point) {
  const frame = frames.get(canvas);
  if (!frame) return null;
  const [x,y] = frame.geometry.project(point);
  const bounds = canvas.getBoundingClientRect();
  return {x: bounds.left+x*bounds.width/SCENE_WIDTH, y: bounds.top+y*bounds.height/SCENE_HEIGHT};
}

export function hitScene(canvas, clientX, clientY) {
  const frame = frames.get(canvas);
  if (!frame) return null;
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return null;
  const point = [((clientX-bounds.left)/bounds.width)*SCENE_WIDTH,
    ((clientY-bounds.top)/bounds.height)*SCENE_HEIGHT];
  for (let i=frame.hits.length-1;i>=0;i--) {
    const {outline,result}=frame.hits[i];
    if (result && inside(point,outline)) return result;
  }
  return null;
}
