"""Run with Python, Playwright and installed Chrome. Uses an isolated loopback game server."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[1] / "portal_app/jungle_static/explore-20261005"
HARNESS = """
<script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js",
"three/addons/":"/node_modules/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import { createPokemonPreview } from '/src/explore/pokemon_preview.js';
import { createPokemonPatrol } from '/src/explore/pokemon_roaming.js';
import { encounterTargets } from '/src/explore/pokemon_encounters.js';
import { POKEMON_3D_MODEL_IDS } from '/src/explore/pokemon_3d_models.js';
import { getLearningBirds } from '/src/explore/bird_learning.js';
import { MAPS } from '/src/explore/region.js';
import { createWorld } from '/src/explore/world.js';
const fixtures = new Map();
for (const map of Object.values(MAPS)) {
  const world = createWorld(map.region);
  const birds = getLearningBirds(map.region);
  for (let day = 0; day < 100; day++) {
    for (const target of encounterTargets(map, birds, day * 86400000)) {
      if (!fixtures.has(target.speciesId)) fixtures.set(target.speciesId, {world,target});
    }
  }
}
window.species = [...POKEMON_3D_MODEL_IDS];
window.checkHeading = async id => {
  const { world, target } = fixtures.get(id);
  const scene = new THREE.Scene(), root = new THREE.Group();
  const actor = createPokemonPreview(id, scene, root, 1, target.locomotion);
  if (!await actor.ready || actor.state.renderer !== 'model') throw Error('Missing 3D model ' + id);
  const holder = scene.children[0];
  let steps = 0;
  try {
    for (const interrupted of [false, true]) {
      const patrol = createPokemonPatrol(world, target);
      let previous = patrol.snapshot();
      let movingFrames = 0;
      for (let tick = 0; tick < 1100; tick++) {
        const nearby = interrupted && tick % 100 < 5;
        const player = nearby
          ? {x: previous.x - Math.sin(previous.yaw), z: previous.z - Math.cos(previous.yaw)}
          : {x: 999, z: 999};
        const locked = interrupted && tick % 200 > 130 && tick % 200 < 160;
        const current = patrol.update(1 / 45, player, locked);
        root.position.set(current.x, current.groundY + current.flightHeight, current.z);
        root.rotation.y = current.yaw;
        actor.update(1 / 45, current.walking, false);
        const dx = current.x - previous.x, dz = current.z - previous.z;
        const distance = Math.hypot(dx, dz);
        if (distance > .0001) {
          const heading = holder.rotation.y;
          const alignment = (Math.sin(heading) * dx + Math.cos(heading) * dz) / distance;
          if (alignment < .9) throw Error(JSON.stringify({id, tick, interrupted, alignment}));
          movingFrames++;
        }
        previous = current;
      }
      if (movingFrames < 20) throw Error('Insufficient movement for ' + id);
      steps += movingFrames;
    }
  } finally { actor.dispose(); }
  return steps;
};
</script>
"""


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(GAME))) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(channel="chrome", headless=True)
                page = browser.new_page()
                url = f"http://127.0.0.1:{server.server_port}/heading-check"
                page.route(url, lambda route: route.fulfill(content_type="text/html", body=HARNESS))
                page.goto(url)
                page.wait_for_function("typeof window.checkHeading === 'function'")
                species = page.evaluate("window.species")
                steps = sum(page.evaluate("id => window.checkHeading(id)", sid) for sid in species)
                print(f"{len(species)} local models passed across {steps} moving frames")
                browser.close()
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
