# 玩家车型美术与扩展

六辆车均是为本游戏生成的外观模型，不使用厂商的模型、商标、照片贴图或运行时外链。原型公开资料只用于研究比例和外形语言；品牌、宣传语、性能参数、故障及驾驶辅助均为虚构。不要用游戏事件推断实车表现。

## 外形参考

| ID | 厂商外观资料 | 游戏里的改造 |
| --- | --- | --- |
| `mu7` | [SU7 Ultra](https://www.mi.com/au/discover/article/?id=4047) | 以低车头和长轴距为基础，设计斜向双翼灯、固定宽翼、双列导风口和方形麦穗标。 |
| `m10` | [问界 M9](https://hima.auto/wenjie/m9-new/) | 高腰线 SUV，石墨色悬浮车顶、镀铬侧窗线、羽状分段尾灯和双峰标。 |
| `v800` | [尊界 V800](https://hima.auto/zunjie/v800/) | 长顶 MPV，双色车身、盾形标、四点竖灯、侧滑门对置拉手和金属盘式轮圈。 |
| `tm3` | [Model 3](https://www.tesla.com/model3) | 简洁溜背轮廓、开叉前标、窄灯、独立后灯和小尾唇。 |
| `sui` | [秦 PLUS DM-i](https://www.byd.com/en-qa/car/qin-plus-dmi) | 紧凑三厢车、点阵宽格栅、贯穿镀铬带、椭圆字形标和斜列尾灯。 |
| `mega` | [MEGA](https://ir.lixiang.com/news-releases/news-release-details/li-auto-inc-hosts-2024-spring-launch-event) | 水滴前舱、大侧窗、分体前灯、全黑车身，后窗单独贴上白色「尊」字。 |

## 新增模型

1. 在 `src/models/shapes.ts` 的 `shapes` 中复制相近车型的数据，以与车辆清单相同的 `id` 注册。`length`、`width`、`height`、`radius`、`wheelbase` 的单位是米。`nose`、`belt`、`tail` 控制车头、腰线、后甲板的高度。模型原点为底面中心，车头朝 `-Z`，`+Y` 向上，`+X` 向右。
2. `cabin` 是四个沿车长递增的坐标（车头 `-1`，车尾 `1`），依次对应前挡下沿、前挡上沿、后窗上沿和后窗下沿。前后两个坐标的间隔越大，挡风玻璃越倾斜。`blades` 为轮毂辐数，`badge` 为尾部字标。`mark` 填 100×100 坐标系的 SVG 路径，方向盘和车身共用这一图形。
3. `src/models/index.ts` 中的 `createCar()` 根据这些值计算车身。微调轮拱和舱线时，先检查轮胎上缘与肩线之间的净空，再改 `deck`（上表面）、`rocker`（侧面）、`pane`（车窗）或 `cap`（前后围）。新车应在 `createCar()` 里指定合适的车身类型和前后灯分支。只添加参数的普通轿车可以复用现有前后灯结构。
4. 用 `Bodywork.grid()` 让贴花和灯带贴合曲面。相邻面板尽量共用材质，`finish()` 会将同材质的几何体合并。独立转动的轮毂不要合并进车身。车牌使用本地 Canvas 生成，传入六位号码或带前缀的完整车牌均可。
5. 更新 `src/cars.ts` 中的配置及对应驾驶规则。`length` 和 `width` 同时确定碰撞范围，半车长用来定位越线时刻。`radius` 决定滚动角速度，`wheelbase` 决定前轮脱落位置。不要为这些行为另设一套尺寸。
6. [座舱](../src/models/cabin.ts) 生成腰线以上的座椅、屏幕和方向盘。前后挡风玻璃、侧窗和后视镜锚点在 `createCar()` 中跟随各自的曲面。调整车顶后检查极端角度，特别是第三排头枕和车尾。
7. [外形曲线](../src/models/contours.ts) 按 `id` 配置腰线宽度、前后轮肩、车头与车尾收窄幅度、车顶拱高、前后挡斜率和门柱位置。未配置时按普通轿车处理。轮拱开口在世界坐标中与轴心对齐，不要用车长比例直接代替曲面上的轮心距离。
8. [反射环境](../src/models/lighting.ts) 分别为展厅和道路生成局部光照贴图。车漆、玻璃和金属共用场景环境，胎壁纹理与轮毂标识共用一张贴图。展厅在停止转动后重绘一张更清晰的静帧，流畅模式和驾驶过程不启用这次额外采样。

在 `npm run dev -- --port 5264` 运行时执行 `node tests/showroom.mjs`，在 `output/playwright/models/fleet.png` 检查所有车的前侧、侧面和后侧。`node tests/browser.mjs` 另外覆盖驾驶视角和模拟横屏触控。

## 动画接口

```ts
import { createCar, updateCar, createWheel, logo } from './models'

const body = createCar('m10', '#235376', '缅A·D88888')
updateCar(body, {
  roll: 1.5,       // 累计转角，弧度，正数向前
  steer: -0.2,     // 左 -1 到右 +1
  brake: false,
  reverse: false,
  lostWheel: true, // 隐藏左前轮
  lights: false,
})
const detached = createWheel('m10') // 独立滚动的轮胎，轮轴为 X
const badge = logo('m10')          // 方向盘内嵌 SVG
```

`updateCar` 通过 `WeakMap` 查找轮组和灯，不在每帧遍历几何体。需要驾驶的实例应直接调用 `createCar()`；静态镜像可以克隆。离开展厅或切换车型后应释放不再使用的几何、材质和贴图，避免长时间切车占用显存。
