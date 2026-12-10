export function createMinimap(canvas, region, learningBirds = []) {
  const context = canvas?.getContext('2d');
  if (!context) return { update() {} };
  const { minX, maxX, minZ, maxZ } = region.bounds;
  const width = canvas.width, height = canvas.height;
  const point = ({ x, z }) => [
    Math.max(0, Math.min(width, (x - minX) / (maxX - minX) * width)),
    Math.max(0, Math.min(height, (z - minZ) / (maxZ - minZ) * height)),
  ];
  // Keep static geometry off the frame path; no extra WebGL context.
  const background = canvas.ownerDocument.createElement('canvas');
  background.width = width; background.height = height;
  const map = background.getContext('2d');
  const palettes = { cave: ['#aaa2bd', '#8babc4'], 'sky-ridge': ['#c2d4df', '#c2d4df'], waterfall: ['#a9c9b9', '#8dc5d5'],
    'echo-canyon':['#d3a075','#d3a075'], 'prism-depths':['#9bacbf','#9bacbf'],
    'sun-grassland':['#d5bd7b','#d5bd7b'], 'shell-coast':['#e7d4a4','#71b9cb'], 'mist-snowfield':['#cce3ee','#cce3ee'] };
  const [groundColor, waterColor] = palettes[region.props] || ['#b6cc93', '#8dc5d5'];
  map.fillStyle = groundColor; map.fillRect(0, 0, width, height);
  if (region.water) { map.fillStyle = waterColor; map.fillRect(0, 0, width, point({ x: minX, z: region.water.edgeZ })[1]); }
  map.strokeStyle = '#99734d'; map.lineWidth = 3; map.lineJoin = 'round';
  for (const trail of [region.trail, ...region.trails]) {
    map.beginPath();
    trail.points.forEach((value, index) => map[index ? 'lineTo' : 'moveTo'](...point(value)));
    map.stroke();
  }
  map.strokeStyle = '#753941'; map.lineWidth = 2;
  for (const trail of region.passageTrails ?? []) {
    map.beginPath();
    trail.points.forEach((value,index) => map[index ? 'lineTo' : 'moveTo'](...point(value)));
    map.stroke();
  }
  if (region.specialRoute) {
    map.beginPath();
    region.specialRoute.points.forEach((value,index) => map[index ? 'lineTo' : 'moveTo'](...point(value)));
    map.strokeStyle = region.props === 'cave' ? '#285e6f' : '#596828';
    map.lineWidth = 2;
    map.stroke();
  }
  for (const landmark of Object.values(region.landmarks)) {
    map.beginPath(); map.arc(...point(landmark), 3, 0, Math.PI * 2);
    map.fillStyle = '#f7df72'; map.fill();
  }
  let passages = [];
  let targets = learningBirds;
  let lastUpdate = -Infinity;
  return {
    setTargets(items) { targets = items; lastUpdate = -Infinity; },
    setPassages(items) { passages = items; lastUpdate = -Infinity; },
    update(position, timestamp, storyTarget, liveTargets = targets) {
      if (timestamp - lastUpdate < 100) return;
      lastUpdate = timestamp;
      context.drawImage(background, 0, 0);
      for (const passage of passages) {
        const [x,z] = point(passage);
        context.fillStyle = passage.locked ? '#8b2927' : '#12604b';
        context.fillRect(x-3,z-3,6,6);
      }
      for (const target of liveTargets) {
        context.beginPath(); context.arc(...point(target), 2.6, 0, Math.PI * 2);
        context.fillStyle = '#d87640'; context.fill();
        context.strokeStyle = '#fff8df'; context.lineWidth = 1; context.stroke();
      }
      if (storyTarget) {
        context.beginPath(); context.arc(...point(storyTarget), 6.5, 0, Math.PI * 2);
        context.strokeStyle = '#302448'; context.lineWidth = 3; context.stroke();
        context.strokeStyle = '#ffdc64'; context.lineWidth = 1.5; context.stroke();
      }
      context.beginPath(); context.arc(...point(position), 4, 0, Math.PI * 2);
      context.fillStyle = '#176ac7'; context.fill();
      context.strokeStyle = '#fff'; context.lineWidth = 2; context.stroke();
    },
  };
}
