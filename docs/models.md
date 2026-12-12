# 玩家车型美术与扩展

六辆车均是为本游戏生成的外观模型，不使用厂商的模型、商标、照片贴图或运行时外链。原型公开资料只用于研究比例和外形语言；品牌、宣传语、性能参数、故障及驾驶辅助均为虚构。不要用游戏事件推断实车表现。

## 外形参考

| ID | 参考版本和图集 | 车长 × 车宽 × 车高 / 轴距（mm） | 外观对照重点 |
| --- | --- | --- | --- |
| `mu7` | [SU7 Ultra 固定尾翼版](https://www.autohome.com.cn/news/202410/1301500.html) / [申报尺寸](https://www.autohome.com.cn/news/202411/1301767.html) | 5115 × 1970 × 1465 / 3000 | 前舱盖双风道、侧裙拉花、双五辐轮圈、翼面和扩散器。 |
| `m10` | [问界 M9 领世加长版](https://hima.auto/wenjie/m9-new/) / [配置](https://hima.auto/wenjie/m9-new/configuration/) | 5402 × 2026 × 1845 / 3236 | 双拼车身、银色菱形下格栅、投射灯、点阵尾灯和多辐轮圈。 |
| `v800` | [尊界 V800](https://hima.auto/zunjie/v800/) / [加长版配置](https://hima.auto/zunjie/v800/configuration/) | 5495 × 2006 × 1850 / 3430 | 长顶、前侧三角窗、竖灯金属边框、对置拉手、密辐轮圈。 |
| `tm3` | [Model 3 Performance](https://www.autohome.com.cn/news/202406/1297369.html) / [厂商尺寸表](https://www.tesla.com/ownersmanual/model3/en_us/GUID-56562137-FC31-4110-A13C-9A9FC6657BF0.html) | 4724 × 1850 × 1431 / 2875 | 低车头、窄灯、玻璃顶、红色卡钳、分离尾灯和小尾唇。 |
| `sui` | [第三代秦 PLUS DM-i](https://chejiahao.autohome.com.cn/info/26748513) / [轮距和前后悬](https://chejiahao.autohome.com.cn/info/26701795) | 4840 × 1900 × 1498 / 2800 | 半封闭前脸、分段灯、腰线、溜背车顶和后灯。 |
| `mega` | [理想 MEGA 2026 Home](https://price.pcauto.com.cn/pk/photo/m141150.html?ad=21495) / [车型尺寸](https://www.cqn.com.cn/auto/content/2026-06/11/content_9160597.htm) | 5355 × 1965 × 1850 / 3300 | 水滴前舱、立式后窗、盘式轮圈，保留游戏的全黑涂装和白色「尊」字。 |

本表是对照基准，并非原厂工程图。`fitBody()` 以车轮接地面为零高，校准静态车身网格的长度、宽度（不含外后视镜）和最高点；轮组间距单独测量。测试允许与配置相差 1 mm，这是程序内的校准容差，不代表与实车曲面的误差。没有公开测量值的曲率、灯腔、轮距、前后悬、座舱和局部饰件按图估算，部分选装细节组合与实车不同。

## 画质与验证

`createCar(id, color, plate, detailed)` 的最后一个参数默认开启。展厅缩略图和流畅档使用低模，高清档保留高模。自动档先用高模，驾驶时每 45 个可见帧检查一次：若至少 25 帧超过 32 ms，先换低模；若下一轮仍然慢，再降低渲染分辨率。暂停、小游戏和闭眼不计入采样。驾驶姿态只作用于车身，四个轮组在地面上独立转动。改色与更改车牌复用几何体。

在 `npm run dev -- --port 5264` 启动后，分别执行以下命令。测试产物保存在 `output/playwright/`，不随游戏上传。

```sh
node tests/performance.mjs release-high high
node tests/performance.mjs release-low low
node tests/quality.mjs
node tests/showroom.mjs
node tests/browser.mjs
```

`performance.mjs` 测量单辆玩家车，包含四轮，不含展厅倒影、场景和 NPC。几何内存仅统计去重后的顶点和索引数组，不含材质和纹理。每车构建 4 次取中位数，渲染基准在固定路段放置 14 个 NPC，预热 0.5 秒后采样 2 秒。帧间隔来自浏览器实际提交画面的时间；GPU 查询仅作参考。结果受浏览器、屏幕刷新率和硬件影响。`quality.mjs` 验证慢帧自动降级、恢复高清、双指驾驶、横竖屏切换及存档恢复。

### 实测记录

2026-12-12，Windows / Edge / RTX 5080 Laptop，1920 × 1080 浏览器窗口，高清以原分辨率渲染，流畅档按 0.72 倍渲染。单车三角面上限为 1,000,000，两档均验证了所有顶点、轮组姿态、车身外廓和轴距。下表的内存、生成时间和帧率均是高清档数据。

| 车型 | 高清三角面 | 流畅三角面 | 几何数组 MiB | 生成 ms | FPS | 帧间隔 P95 ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| mu7 | 780200 | 139894 | 18.55 | 183.8 | 119.5 | 8.7 |
| m10 | 766232 | 142532 | 16.81 | 223.7 | 119.8 | 8.7 |
| v800 | 744084 | 144562 | 15.72 | 205.4 | 119.8 | 8.8 |
| tm3 | 702052 | 123598 | 16.04 | 192.4 | 120.0 | 8.7 |
| sui | 683956 | 121820 | 15.55 | 206.6 | 119.7 | 8.7 |
| mega | 655404 | 119012 | 14.77 | 213.6 | 120.0 | 8.8 |

同机旧版参考值：每车 116140 至 134646 面，几何数组 2.80 至 3.15 MiB，驾驶约 120 FPS。高模在这台机器上的主要代价是切换车型时的同步生成和内存；换色、改车牌不再重建模型。此表是短时受控测试，不是移动端真机或长时间热稳定性测试。

## 新增模型

1. 在 `src/models/shapes.ts` 的 `shapes` 中复制相近车型的数据，以与车辆清单相同的 `id` 注册。`length`、`width`、`height`、`radius`、`wheelbase` 的单位是米。`axleOffset` 为两轴中点相对车身中心的 Z 偏移。`tracks` 和 `tireWidth` 分别按前、后轴填写轮距和胎宽。`nose`、`belt`、`tail` 控制车头、腰线、后甲板的高度。模型原点为底面中心，车头朝 `-Z`，`+Y` 向上，`+X` 向右。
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
