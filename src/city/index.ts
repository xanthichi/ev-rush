import { BackSide, Color, Fog, Mesh, MeshBasicMaterial, Scene, SphereGeometry } from 'three'
import type { Drive } from '../contracts'
import { track } from '../track'
import { sky } from './atlas'
import { Batch, Catalog } from './batch'
import { chunkLength, street } from './streets'
import { traffic } from './traffic'
import { Windshield } from './weather'

export class City {
  private readonly catalog: Catalog
  private readonly actors: Batch
  private readonly dome = new Mesh(new SphereGeometry(335, 48, 32), new MeshBasicMaterial({
    map:sky(), side:BackSide, fog:false, depthWrite:false
  }))
  private readonly blocks = new Map<number,Batch>()
  private readonly range: number
  private readonly windshield?: Windshield
  private last = NaN

  constructor(private scene: Scene, plate: string, private mobile: boolean) {
    this.catalog = new Catalog(plate, mobile)
    this.actors = new Batch(this.catalog, true)
    const {time,weather}=track
    const night=time==='night', mild=weather==='sunny'
    this.range = Math.min(mobile ? 206 : 282, night ? 164 : 282,
      weather==='fog' ? 92 : weather==='snow' ? 129 : weather==='rain' ? 187 : 282)
    this.dome.renderOrder = -10
    this.dome.scale.y = .67
    const skyColor = night ? 0x213354 : !mild ? 0xb7c5ce : time==='morning' ? 0xffdcac : 0xffffff
    const haze = night ? 0x1e304b : !mild ? 0xb7c5ce : time==='morning' ? 0xf7e3cf : 0xdef1fc
    this.dome.material.color.setHex(skyColor)
    this.catalog.solid.color.setHex(night ? 0x516280 : !mild ? 0xc3ccd4 : skyColor)
    this.catalog.paper.color.setHex(night ? 0x929dc2 : !mild ? 0xd8dae0 : skyColor)
    this.catalog.roadMaterial.color.setHex(night ? 0x616783 : weather==='rain' ? 0x8da4ba : skyColor)
    if (scene.environment) {
      const exposure = 1 / (1 + .78 * scene.environmentIntensity)
      for (const m of [this.catalog.solid, this.catalog.paper, this.catalog.roadMaterial])
        m.color.multiplyScalar(exposure)
    }
    if (weather==='snow') this.catalog.roadMaterial.emissive.setHex(night ? 0x364255 : 0x8d9bac)
    if (weather==='rain' || weather==='snow') this.windshield = new Windshield(weather==='snow')
    this.scene.background = new Color(haze)
    this.scene.fog = new Fog(haze, mild ? 42 : 12, this.range)
    this.scene.add(this.dome, this.actors)
  }

  update(state: Drive, finishSeconds: number) {
    const s = state.s
    this.dome.position.z = -s
    // Keep chunks in both directions for reverse gear and right-button camera orbit.
    if (Math.floor(s / 16) !== this.last) {
      this.last = Math.floor(s / 16)
      const first = Math.max(-chunkLength, Math.floor((s-this.range-19)/chunkLength)*chunkLength)
      const last = Math.min(track.length, s+this.range+19)
      for (const [pos,b] of this.blocks) {
        if (pos < first || pos > last) {
          b.dispose()
          this.blocks.delete(pos)
        }
      }
      for (let p=first;p<=last;p+=chunkLength) {
        if (this.blocks.has(p)) continue
        const block = street(this.catalog,p,this.mobile)
        this.scene.add(block)
        this.blocks.set(p,block)
      }
    }
    traffic(this.actors,state,finishSeconds,this.range)
    this.windshield?.update(state.elapsed,Math.abs(state.speed))
  }

  dispose() {
    this.actors.dispose()
    this.windshield?.dispose()
    for (const block of this.blocks.values()) block.dispose()
    this.blocks.clear()
    this.catalog.dispose()
    this.dome.removeFromParent()
    this.dome.material.map?.dispose()
    this.dome.material.dispose()
    this.dome.geometry.dispose()
    this.scene.background = null
    this.scene.fog = null
  }
}
