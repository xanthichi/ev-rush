import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Euler,
  Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Material, Matrix4, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry
} from 'three'
import { asphalt, atlas } from './atlas'

// Cross sections from front to rear: longitudinal position, half width, base, height.
function shell(profile: number[][]) {
  const pos: number[] = [], indices: number[] = []
  for (const [s, x, y, h] of profile) {
    const n = pos.length / 3
    pos.push(-x, y, s, x, y, s, x * .97, h * .85, s, x * .86, h, s, -x * .86, h, s, -x * .97, h * .85, s)
    if (!n) continue
    for (let j = 0; j < 6; ++j) {
      const a = n + j, b = n + (j + 1) % 6
      indices.push(a - 6, b - 6, b, a - 6, b, a)
    }
  }
  const end = pos.length / 3 - 6
  for (let j = 1; j < 5; ++j) indices.push(0, j + 1, j, end, end + j, end + j + 1)
  const raw = new BufferGeometry()
  raw.setAttribute('position', new Float32BufferAttribute(pos, 3))
  raw.setIndex(indices)
  const g = raw.toNonIndexed()
  g.computeVertexNormals()
  return g
}

export class Catalog {
  readonly atlas: ReturnType<typeof atlas>
  readonly road = asphalt()
  readonly solid = new MeshLambertMaterial()
  readonly shine = new MeshBasicMaterial()
  readonly shadow = new MeshBasicMaterial({ color: 0x142035, transparent: true, opacity: .33, depthWrite: false })
  readonly roadMaterial = new MeshLambertMaterial({ map: this.road })
  readonly paper: MeshLambertMaterial
  readonly geometries = {
    box: new BoxGeometry(),
    glow: new BoxGeometry(),
    ball: new IcosahedronGeometry(.5),
    wheel: new CylinderGeometry(.5, .5, 1, 12).rotateZ(Math.PI / 2),
    body: shell([[-.5,.4,-.26,.17],[-.43,.49,-.43,.37],[-.27,.5,-.46,.45],
      [.25,.5,-.46,.5],[.41,.49,-.43,.45],[.49,.457,-.356,.366],[.5,.41,-.284,.163]]),
    glass: shell([[-.5,.5,-.5,-.41],[-.2,.432,-.5,.45],[.02,.422,-.5,.5],
      [.25,.426,-.5,.44],[.5,.5,-.5,-.39]]),
    mark: new PlaneGeometry(),
    road: new PlaneGeometry(),
    shadow: new CylinderGeometry(.5, .5, .001, 10),
    light: new CylinderGeometry(.5, .5, 1, 16).rotateX(Math.PI/2)
  }

  constructor(plate: string, mobile: boolean) {
    this.atlas = atlas(plate, mobile)
    this.paper = new MeshLambertMaterial({ map:this.atlas.map, alphaTest:.5 })
    // One quad stream draws every sign and facade regardless of atlas coordinates.
    for (const mat of [this.paper, this.roadMaterial]) {
      mat.onBeforeCompile = shader => {
        shader.vertexShader = 'attribute vec4 tile;\n' + shader.vertexShader
          .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = uv * tile.zw + tile.xy;')
      }
    }
  }

  material(key: Shape): Material {
    switch (key) {
      case 'mark': return this.paper
      case 'road': return this.roadMaterial
      case 'glow': case 'light': return this.shine
      case 'shadow': return this.shadow
      default: return this.solid
    }
  }

  dispose() {
    for (const g of Object.values(this.geometries)) g.dispose()
    for (const m of [this.solid, this.roadMaterial, this.paper, this.shine, this.shadow]) m.dispose()
    this.atlas.map.dispose()
    this.road.dispose()
  }
}

type Shape = keyof Catalog['geometries']
type Stream = { mesh: InstancedMesh, tile?: InstancedBufferAttribute }
const rotation = new Euler(0,0,0,'YXZ')
const matrix = new Matrix4()
const color = new Color()

export class Batch extends Group {
  private streams = new Map<Shape,Stream>()
  private transform = new Matrix4()
  private local = false
  constructor(readonly catalog: Catalog, readonly dynamic = false) { super() }

  anchor(x: number, y: number, s: number, yaw: number, pitch=0, bank=0) {
    this.local = true
    this.transform.makeRotationFromEuler(rotation.set(pitch,yaw,bank)).setPosition(x, y, -s)
  }

  reset() { this.local = false }

  private stream(key: Shape, old?: Stream) {
    const size = old ? old.mesh.count * 2 : key === 'box' ? 512 : 32
    const textured = key === 'mark' || key === 'road'
    const base = this.catalog.geometries[key]
    const g = textured ? base.clone() : base
    const mesh = new InstancedMesh(g, this.catalog.material(key), size)
    const tile = textured ? new InstancedBufferAttribute(new Float32Array(4 * size), 4) : undefined
    if (tile) g.setAttribute('tile', tile)
    mesh.count = 0
    mesh.frustumCulled = !this.dynamic
    mesh.setColorAt(0, color)
    if (this.dynamic) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage)
      mesh.instanceColor!.setUsage(DynamicDrawUsage)
      tile?.setUsage(DynamicDrawUsage)
    }
    if (old) {
      mesh.instanceMatrix.array.set(old.mesh.instanceMatrix.array)
      mesh.instanceColor!.array.set(old.mesh.instanceColor!.array)
      mesh.count = old.mesh.count
      if (tile && old.tile) {
        tile.array.set(old.tile.array)
        old.mesh.geometry.dispose()
      }
      old.mesh.removeFromParent()
      old.mesh.dispose()
    }
    this.add(mesh)
    const stream = { mesh, tile }
    this.streams.set(key, stream)
    return stream
  }

  shape(key: Shape, paint: number, x: number, y: number, s: number,
    w: number, h: number, d: number, yaw = 0, pitch = 0, bank = 0, uv?: number[]) {
    let stream = this.streams.get(key)
    if (!stream || stream.mesh.count >= stream.mesh.instanceMatrix.count) stream = this.stream(key, stream)
    const { mesh, tile } = stream
    const n = mesh.count++
    if (yaw || pitch || bank) {
      matrix.makeRotationFromEuler(rotation.set(pitch, yaw, bank))
      const el = matrix.elements
      for (let i = 0; i < 3; i++) { el[i] *= w; el[i+4] *= h; el[i+8] *= d }
    } else matrix.makeScale(w,h,d)
    matrix.setPosition(x,y,-s)
    if (this.local) matrix.premultiply(this.transform)
    mesh.setMatrixAt(n, matrix)
    mesh.setColorAt(n, color.setHex(paint))
    if (tile && uv) tile.setXYZW(n, uv[0], uv[1], uv[2], uv[3])
  }

  box(paint:number,x:number,y:number,s:number,w:number,h:number,d:number,yaw=0,pitch=0,bank=0) {
    this.shape('box',paint,x,y,s,w,h,d,yaw,pitch,bank)
  }

  sign(name:string,x:number,y:number,s:number,w:number,h:number,yaw=0,pitch=0) {
    this.shape('mark',0xffffff,x,y,s,w,h,1,yaw,pitch,0,this.catalog.atlas.tiles[name])
  }

  road(x:number,y:number,s:number,w:number,d:number,pitch=-Math.PI/2) {
    this.shape('road',0xffffff,x,y,s,w,d,1,0,pitch,0,[x/8-w/16,s/8-d/16,w/8,d/8])
  }

  begin() {
    for (const {mesh} of this.streams.values()) mesh.count = 0
    this.reset()
  }

  commit() {
    for (const {mesh,tile} of this.streams.values()) {
      if (!mesh.count) continue
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor, tile]) {
        if (!attr) continue
        attr.clearUpdateRanges()
        attr.addUpdateRange(0, attr.itemSize * mesh.count)
        attr.needsUpdate = true
      }
    }
  }

  dispose() {
    for (const {mesh,tile} of this.streams.values()) {
      if (tile) mesh.geometry.dispose()
      mesh.dispose()
    }
    this.streams.clear()
    this.removeFromParent()
    this.clear()
  }
}
