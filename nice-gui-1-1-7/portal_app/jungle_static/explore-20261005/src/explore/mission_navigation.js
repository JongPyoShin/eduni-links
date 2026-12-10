// Reuse the real movement clearance check for every proposed leg of the walk.
export function planMissionWalk(world, start, goal, radius = 0.25) {
  const remaining = point => Math.hypot(point.x - goal.x, point.z - goal.z);
  if (remaining(start) <= goal.reach) return [];
  if (world.clearSegment(start, goal, radius)) return [{ x: goal.x, z: goal.z }];

  const stride = world.region.cellSize;
  const { minX, maxX, minZ, maxZ } = world.region.bounds;
  const columns = Math.floor((maxX - minX) / stride) + 1;
  const rows = Math.floor((maxZ - minZ) / stride) + 1;
  const column = Math.round((start.x - minX) / stride);
  const row = Math.round((start.z - minZ) / stride);
  const queue = [];
  const costs = new Map();
  const steps = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]];

  function add(column, row, parent, point) {
    if (column < 0 || column >= columns || row < 0 || row >= rows) return;
    const id = row * columns + column;
    const cost = parent.cost + Math.hypot(point.x - parent.x, point.z - parent.z);
    if (cost >= (costs.get(id) ?? Infinity) || !world.clearSegment(parent, point, radius)) return;
    costs.set(id, cost);
    queue.push({ ...point, id, column, row, cost, rank:cost + Math.max(0, remaining(point) - goal.reach), parent });
  }

  const origin = { ...start, cost:0 };
  for (const [dx,dz] of [[0,0], ...steps]) {
    const x = column + dx, z = row + dz;
    add(x, z, origin, { x:minX + x * stride, z:minZ + z * stride });
  }
  while (queue.length) {
    let best = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].rank < queue[best].rank) best = i;
    const [node] = queue.splice(best, 1);
    if (costs.get(node.id) !== node.cost) continue;
    if (remaining(node) <= goal.reach) {
      const route = [];
      for (let point = node; point.parent; point = point.parent) route.push({ x:point.x, z:point.z });
      return route.reverse();
    }
    for (const [dx,dz] of steps) {
      const x = node.column + dx, z = node.row + dz;
      add(x, z, node, { x:minX + x * stride, z:minZ + z * stride });
    }
  }
  return null;
}
