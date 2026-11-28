import * as THREE from 'three';

const geometry = new THREE.BoxGeometry(0.07, 0.07, 0.65);
const materials = {
  player: new THREE.MeshLambertMaterial({ color: '#d8c79b' }),
  skeleton: new THREE.MeshLambertMaterial({ color: '#b7c2b0' }),
};

function intersectsEntity(ray, entity, maxDistance, baby = false) {
  const scale = baby ? 0.55 : 1;
  const isSkeleton = entity.ranged === true;
  const width = isSkeleton ? 0.38 : entity.type === 'animal' ? 0.45 * scale : 0.38;
  const depth = entity.type === 'animal' ? 0.65 * scale : 0.38;
  const height = entity.type === 'animal' ? 1.3 * scale : 1.82;
  const box = new THREE.Box3(
    new THREE.Vector3(entity.position.x - width, entity.position.y, entity.position.z - depth),
    new THREE.Vector3(entity.position.x + width, entity.position.y + height, entity.position.z + depth),
  );
  const point = ray.intersectBox(box, new THREE.Vector3());
  if (!point) return null;
  const distance = ray.origin.distanceTo(point);
  return distance <= maxDistance ? distance : null;
}

export class ArrowManager {
  constructor(scene, hooks = {}) {
    this.scene = scene;
    this.hooks = hooks;
    this.arrows = [];
  }

  clear() {
    for (const arrow of this.arrows) arrow.mesh.removeFromParent();
    this.arrows.length = 0;
  }

  shoot(origin, direction, owner = 'player', options = {}) {
    const heading = direction.clone().normalize();
    const mesh = new THREE.Mesh(geometry, materials[owner] || materials.player);
    mesh.position.copy(origin);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), heading);
    mesh.castShadow = true;
    this.scene.add(mesh);
    const arrow = {
      owner,
      position: origin.clone(),
      velocity: heading.multiplyScalar(options.speed ?? (owner === 'skeleton' ? 14 : 26)),
      damage: options.damage ?? (owner === 'skeleton' ? 4 : 6),
      age: 0,
      mesh,
    };
    this.arrows.push(arrow);
    return arrow;
  }

  remove(index, recover = false) {
    const arrow = this.arrows[index];
    if (!arrow) return;
    if (recover && arrow.owner === 'player') this.hooks.onRecover?.(arrow);
    arrow.mesh.removeFromParent();
    this.arrows.splice(index, 1);
  }

  update(delta, world, player, monsterManager, sheepManager, chickenManager, cowManager) {
    for (let index = this.arrows.length - 1; index >= 0; index--) {
      const arrow = this.arrows[index];
      arrow.age += delta;
      arrow.velocity.y -= 9.8 * delta;
      const length = arrow.velocity.length() * delta;
      if (length <= 0) continue;
      const direction = arrow.velocity.clone().normalize();
      const ray = new THREE.Ray(arrow.position, direction);
      const blockHit = world.raycast(arrow.position, direction, length, false);
      let nearest = blockHit ? { distance: blockHit.distance, type: 'block' } : null;
      if (arrow.owner === 'skeleton') {
        const distance = intersectsEntity(ray, { position: player, type: 'player' }, length);
        if (distance !== null && (!nearest || distance < nearest.distance)) nearest = { distance, type: 'player' };
      } else {
        for (const entity of monsterManager?.entities || []) {
          const distance = intersectsEntity(ray, entity, length);
          if (distance !== null && (!nearest || distance < nearest.distance)) nearest = { distance, type: 'monster', entity };
        }
        for (const entity of sheepManager?.entities || []) {
          const distance = intersectsEntity(ray, entity, length, entity.baby);
          if (distance !== null && (!nearest || distance < nearest.distance)) nearest = { distance, type: 'animal', entity, manager: sheepManager };
        }
        for (const entity of chickenManager?.entities || []) {
          const distance = intersectsEntity(ray, entity, length, entity.baby);
          if (distance !== null && (!nearest || distance < nearest.distance)) nearest = { distance, type: 'animal', entity, manager: chickenManager };
        }
        for (const entity of cowManager?.entities || []) {
          const distance = intersectsEntity(ray, entity, length, entity.baby);
          if (distance !== null && (!nearest || distance < nearest.distance)) nearest = { distance, type: 'animal', entity, manager: cowManager };
        }
      }
      if (nearest?.type === 'player') {
        this.hooks.onPlayerHit?.(arrow.damage, arrow.position);
        this.remove(index);
        continue;
      }
      if (nearest?.type === 'monster' || nearest?.type === 'animal') {
        const manager = nearest.type === 'monster' ? monsterManager : nearest.manager || sheepManager;
        const result = manager.hit(nearest.entity, arrow.damage, arrow.owner === 'player' ? player : nearest.entity.position);
        this.hooks.onEntityHit?.(nearest.type, nearest.entity, arrow, result);
        this.remove(index);
        continue;
      }
      if (nearest?.type === 'block' || arrow.age > 8 || arrow.position.y < 0) {
        this.remove(index, true);
        continue;
      }
      arrow.position.addScaledVector(direction, length);
      arrow.mesh.position.copy(arrow.position);
      arrow.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), direction);
    }
  }
}
