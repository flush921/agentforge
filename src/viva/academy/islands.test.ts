import * as T from 'three'
import { describe, it, expect } from 'vitest'
import { stations } from '@/defense/academy/trail'
import { archipelago } from './islands'
import { releaseGraphics, workshop } from '../atelier'
import { pins } from './trail-art'

describe('问辩之路', () => {
  it('在无浏览器的环境中建模，检查每个站点昼夜切换后的几何和选取目标', () => {
    const shop = workshop(),
      scene = new T.Scene()
    try {
      const world = archipelago(scene, shop)
      expect(world.marks).toHaveLength(stations.length)
      expect(world.targets).toHaveLength(stations.length)
      expect(pins).toHaveLength(stations.length)
      stations.forEach((_, i) => {
        for (const night of [false, true]) {
          world.animate(i * 1.57, i, 0.04, -1, night)
          scene.updateMatrixWorld(true)
          let valid = true
          scene.traverse((o) => {
            if (!o.matrixWorld.elements.every(Number.isFinite)) valid = false
          })
          expect(valid).toBe(true)
          const [x, , z] = world.marks[i]!
          const hit = new T.Raycaster(
            new T.Vector3(x, 10, z),
            new T.Vector3(0, -1, 0),
          ).intersectObjects(world.targets!)
          expect(hit[0]?.object).toBe(world.targets![i])
        }
      })
      // The lake should support the outer piers as well as the central islands.
      const water = new T.Box3()
      scene.traverse((obj) => {
        if (obj instanceof T.Mesh && obj.material === shop.color('#439e99'))
          water.expandByObject(obj)
      })
      for (const [x, , z] of world.marks)
        expect(water.containsPoint(new T.Vector3(x, -1.43, z))).toBe(true)
    } finally {
      releaseGraphics(scene)
      shop.dispose()
    }
  })
})
