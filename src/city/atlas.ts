import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { track } from '../track'

export function seeded(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}

function surface(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas.getContext('2d')!
}

function texture(ctx: CanvasRenderingContext2D) {
  const t = new CanvasTexture(ctx.canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

export function asphalt() {
  const ctx = surface(512, 512)
  const image = ctx.createImageData(512, 512)
  const rand = seeded(123)
  for (let y = 0; y < 512; ++y) {
    for (let x = 0; x < 512; ++x) {
      const off = (y * 512 + x) * 4
      const v = 92 + (rand() - .5) * 28 + (rand() > .99 ? -17 : 0)
        + 1.8 * Math.sin(y * Math.PI / 128 + 2 * Math.sin(x * Math.PI / 64))
        - 8 * Math.pow(Math.sin(x * Math.PI / 128), 6)
      image.data.set([v, v + 5, v + 11, 255], off)
    }
  }
  ctx.putImageData(image, 0, 0)
  const map = texture(ctx)
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  return map
}

export function sky() {
  const ctx = surface(2048, 512)
  if (track.weather!=='sunny') {
    const overcast = ctx.createLinearGradient(0,0,0,250)
    overcast.addColorStop(0,'#7786a1')
    overcast.addColorStop(1,'#ffffff')
    ctx.fillStyle = overcast
    ctx.fillRect(0,0,2048,512)
    return texture(ctx)
  }
  const gradient = ctx.createLinearGradient(0, 0, 0, 266)
  gradient.addColorStop(0, '#1774cb')
  gradient.addColorStop(.58, '#50acf5')
  gradient.addColorStop(.78, '#85ccfb')
  gradient.addColorStop(.98, '#dcf0fc')
  gradient.addColorStop(1, '#def1fc')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 2048, 512)
  const rand = seeded(209)
  for (let i = 0; i < 37; ++i) {
    const x = 100 + rand() * 1848, y = 143 + rand() * 98
    const scale = rand() * .75 + .4
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.beginPath()
    for (let k = 0; k < 35; ++k) {
      const a = rand() * 160 - 80, b = 1 - Math.abs(a) / 80
      const r = 1 + rand() * 7 + b * 12
      ctx.moveTo(a, 0)
      ctx.ellipse(a, -b * 16 * rand(), r * 1.5, r, 0, 0, Math.PI * 2)
    }
    const cloud = ctx.createLinearGradient(0, -20, 0, 12)
    cloud.addColorStop(0, '#ffffffeb')
    cloud.addColorStop(.6, '#ebf9ffb8')
    cloud.addColorStop(1, '#bcdff900')
    ctx.fillStyle = cloud
    ctx.fill()
    ctx.restore()
  }
  return texture(ctx)
}

const stores = [
  ['悦 享 便 利', '#147b65'], ['初见咖啡', '#a64b38'], ['海棠书店', '#254866'],
  ['万 家 药 房', '#208986'], ['老 街 面 馆', '#ad3e2c'], ['清 香 茶 社', '#296863'],
  ['华庭酒店', '#394452'], ['兰庭花店', '#995876'], ['家家水果', '#679024'],
  ['光明眼镜', '#235e87'], ['城市银行', '#aa3843'], ['小麦烘焙', '#bf7128']
]

type Tile = [number, number, number, number]
export function atlas(plate: string, mobile: boolean) {
  const dim = mobile ? 1024 : 2048
  const ctx = surface(dim, dim)
  const rand = seeded(3384)
  const tiles: Record<string, Tile> = {}
  ctx.scale(dim / 2048, dim / 2048)
  const tile = (name: string, x: number, y: number, w: number, h: number, draw: () => void) => {
    tiles[name] = [(x + 2) / 2048, 1 - (y + h - 2) / 2048, (w - 4) / 2048, (h - 4) / 2048]
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    draw()
    ctx.restore()
  }
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  const label = (text: string, size: number, x: number, y: number, width: number, color = 'white') => {
    ctx.fillStyle = color
    ctx.font = `bold ${size}px "Microsoft YaHei", sans-serif`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, x, y, width)
  }

  // A single atlas carries architecture, transit markings and road signs.
  const walls = ['#6a899a', '#839fae', '#cdd9df', '#465f70', '#dfd7c8', '#eeeeef', '#bfa788', '#b6c3c6']
  walls.forEach((wall, index) => {
    tile('wall' + index, (index % 4) * 512, Math.floor(index / 4) * 512, 512, 512, () => {
      const office = index < 4
      rect(wall, 0, 0, 512, 512)
      const rows = office ? 12 : 8, cols = office ? 12 : 7
      const w = 512 / cols, h = 512 / rows
      for (let j = 0; j < rows; j++) {
        const y = j * h
        rect('#233d4a38', 0, y, 512, 2)
        for (let i = 0; i < cols; i++) {
          const x = w * i, pad = office ? 1.8 : 11
          const width = w - 2 * pad, height = h * (office ? .79 : .54)
          const yy = y + (h - height) * .5
          rect('#122734', x + pad, yy, width, height)
          const tint = 45 + rand() * 16 - (j / rows) * 14
          rect(`hsl(${195 + index * 2} 28% ${tint}%)`, x + pad + 1, yy + 3, width - 2, height - 4)
          if (track.time==='night' && rand()<.26)
            rect('#ffe4a1',x+pad+1,yy+3,width-2,height-4)
          if (rand() < .25) rect('#ebf8ff55', x + pad + 1, yy + 3, width - 1, height * rand())
          if (office) {
            rect('#caecff77', x, 0, 1.2, 512)
            if (index === 2 && i % 3 === 0) rect('#e9eef2', x, 0, 7, 512)
          } else {
            rect('#232b35', x + w / 2, yy, 2, height)
            rect('#36485d55', x + pad - 1, yy + height + 1, width + 2, 5)
            rect('#f4f0e4', x + pad - 3, yy + height, width + 6, 2)
            if (rand() < .58) {
              rect('#494e52', x - 6, yy + height - 9, 16, 15)
              rect('#e6e5df', x - 6, yy + height - 11, 16, 14)
              rect('#888c8d', x - 4, yy + height - 9, 9, 9)
            }
          }
        }
      }
    })
  })
  stores.forEach(([store, color], i) => {
    tile('shop' + i, i % 4 * 512, 1024 + Math.floor(i / 4) * 112, 512, 112, () => {
      rect(color, 0, 0, 512, 112)
      rect('#ffffff77', 9, 9, 494, 2)
      rect('#ffffff77', 9, 101, 494, 2)
      label(store, 65, 256, 58, 460)
    })
  })
  const signs = [
    ['新车交付中心', '#263b4b'], ['天悦花园   地下车库', '#234958'], ['XX出行', '#fe7736'],
    ['城市公交', '#1e3352'], ['星达物流', '#223649'], [plate, '#0d2c30'],
    ['TAXI', '#176e68'], ['欢迎回家', '#234958'], ['东湖大道', '#1e60a9'],
    ['新城高架', '#216c99'], ['环城高速', '#087159'], ['海棠路', '#20659a'],
    ['梅园小区站', '#117969'], ['建业中心', '#2164a2'], ['天悦花园', '#16518b'], ['乘云', '#bb3831']
  ]
  signs.forEach(([text, bg], i) => {
    tile('text' + i, i % 4 * 512, 1360 + Math.floor(i / 4) * 112, 512, 112, () => {
      rect(bg, 0, 0, 512, 112)
      label(text, i === 5 ? 86 : 73, 256, 58, 470, i === 5 ? '#91ff87' : 'white')
    })
  })
  for (const [index, limit] of [...new Set(track.segments.map(t=>t.limit))].entries()) {
    tile('speed' + limit, index * 192, 1816, 192, 192, () => {
      ctx.fillStyle = '#e22f2f'
      ctx.beginPath()
      ctx.arc(96, 96, 93, 0, 2 * Math.PI)
      ctx.fill()
      ctx.fillStyle = 'white'
      ctx.beginPath()
      ctx.arc(96, 96, 76, 0, 2 * Math.PI)
      ctx.fill()
      label(String(limit), 94, 96, 103, 133, '#181b1e')
    })
  }
  tile('parking', 1730, 1816, 192, 192, () => {
    rect('#1e69ab', 0, 0, 192, 192)
    label('P', 162, 96, 102, 179)
  })
  const map = texture(ctx)
  map.anisotropy = 4
  return { tiles, map }
}
