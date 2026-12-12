import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute,
  Group, Material, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3,
} from 'three'

export type P = [number, number, number]
export type Surface = (u: number, v: number) => P
export const lin = (a: number, b: number, t: number) => a + (b - a) * t
export const sides = [-1, 1]
export const tau = 2 * Math.PI
export const metal = (color: number | string, metalness = .6, roughness = .31) =>
  new MeshStandardMaterial({ color, metalness, roughness, side: DoubleSide })

// Combine the static panels by material. Wheel/steering assemblies have separate batches.
export class Bodywork {
  private parts = new Map<Material, {
    points: number[]; normals: number[]; uvs: number[]; indices: number[]
  }>()

  geometry(mat: Material, mesh: BufferGeometry) {
    let pack = this.parts.get(mat)
    if (!pack) {
      pack = { points: [], normals: [], uvs: [], indices: [] }
      this.parts.set(mat, pack)
    }
    const start = pack.points.length / 3
    const { position, normal, uv } = mesh.attributes
    for (let i = 0; i < position.count; i++) {
      pack.points.push(position.getX(i), position.getY(i), position.getZ(i))
      pack.normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      pack.uvs.push(uv.getX(i), uv.getY(i))
    }
    for (let i = 0; i < (mesh.index?.count ?? position.count); i++) {
      pack.indices.push(start + (mesh.index?.getX(i) ?? i))
    }
    mesh.dispose()
  }

  grid(mat: Material, w: number, h: number, surface: Surface, project?: (p:P)=>[number,number]) {
    const points: number[] = [], uvs: number[] = [], indices: number[] = []
    for (let j = 0; j <= h; j++) {
      for (let i = 0; i <= w; i++) {
        const u = i / w, v = j / h
        const p=surface(u,v)
        points.push(...p)
        if(project)uvs.push(...project(p))
        else uvs.push(u, v)
        if (j < h && i < w) {
          const a = j * (w + 1) + i, b = a + w + 1
          indices.push(a, a + 1, b, a + 1, b + 1, b)
        }
      }
    }
    const mesh = new BufferGeometry()
    mesh.setAttribute('position', new Float32BufferAttribute(points, 3))
    mesh.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    this.geometry(mat, mesh)
  }

  box(mat: Material, size: P, pos: P, rot?: P) {
    const g = new BoxGeometry(...size)
    if (rot) g.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2])
    this.geometry(mat, g.translate(...pos))
  }

  oval(mat: Material, radii: P, pos: P) {
    const small=Math.max(...radii)<.019
    this.geometry(mat, new SphereGeometry(1, small?6:12, small?4:7).scale(...radii).translate(...pos))
  }

  trim(mat: Material, path: P[], radius = .005) {
    const curve = new CatmullRomCurve3(path.map(p => new Vector3(...p)))
    this.geometry(mat, new TubeGeometry(curve, Math.max(3, path.length), radius, 5))
  }

  finish() {
    const group = new Group()
    for (const [mat, pack] of this.parts) {
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(pack.points, 3))
      g.setAttribute('normal', new Float32BufferAttribute(pack.normals, 3))
      g.setAttribute('uv', new Float32BufferAttribute(pack.uvs, 2))
      g.setIndex(pack.indices)
      const mesh = new Mesh(g, mat)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}
