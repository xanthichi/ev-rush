# 新能源大乱斗

[开始游戏](https://xanthichi.github.io/ev-rush/) · [车辆建模与参考资料](docs/models.md) · [事件及交通规则](docs/simulation.md) · [制作新地图](docs/maps.md)

从交付中心出发，直行 6.8 公里回到小区地库。六辆车可免费选择，每辆都有不同的驾驶体验。游戏采用虚构品牌和夸张情节，故障、宣传语与性能都是游戏设定，不描述真实车辆，也不能作为驾驶建议。

## 驾驶

- 倒计时后仍在 P 挡。用鼠标或手指把方向盘右侧的怀挡向下拖至 D；Tm3 中控左侧的挡位条从上到下为 D、P、R，上滑前进，下滑倒车。近乎静止时才可以切换挡位。
- 拖动方向盘外圈变道，松开自动回正，按住车标鸣笛。W 或上箭头加速，S 或下箭头制动，也可以按住左油门、右刹车。倒车时挂 R 后踩油门。电脑上按住右键拖动可环视。
- 手机横屏可多点触控。中控显示道路、剩余距离、限速和摄像头。右上角可调音量、画质、暂停和道路救援。救援增加 15 秒，不修车。
- 隋停在招手乘客旁时可选择接单或拒绝。接单后核对四位尾号，在导航目的地的绿色停车区内停稳即可送达。主动接单可抵本局的派单，商业中心有跨高速前往老城区的长途订单。
- 车况归零则报废。抵达地库入口即结束计时。以 5 分钟为基准，越快、车况越好、通缉星越少，得分越高。超时仍能完赛，得分可以为负。成绩和选车偏好只保存在本机浏览器。

## 构建与测试

使用 Node.js 22.12+、支持 WebGL 2 的浏览器。安装依赖后可启动 Vite：

```sh
npm ci
npm run dev -- --port 5264
```

在另一终端运行 `npm test` 和 `node tests/browser.mjs`。浏览器测试默认使用已安装的 Edge，可设置 `BROWSER_CHANNEL=chrome` 切换到 Chrome。开发环境额外提供模拟状态注入以重复触发低概率事件，生产版不暴露该接口。截图位于 `output/playwright/`。

`npm run build` 做类型检查并生成 `dist/`。`npm run preview` 可本地检查生产包，`node tests/browser.mjs http://localhost:4173/` 验证真实操作。把 `dist/` 的内容发布到 `gh-pages` 分支根目录即可。使用相对路径，支持 GitHub Pages 仓库子目录。无需服务端、外部模型或在线音效。

## 项目结构

- `src/models`、`src/cars.ts`：原创车身、轮组、灯组、品牌图形和性能参数。
- `src/city`、`src/maps`：道路分块、建筑、交通渲染、天气和地图注册。
- `src/sim`：Rapier 2D 俯视碰撞扫掠、交通和车型独立事件。
- `src/studio.ts`、`src/race.ts`：Three.js 展厅和驾驶镜头。
- `src/hud.ts`、`src/tasks.ts`、`src/sound.ts`：操控、小游戏、Web Audio 音效。
- `src/profile.ts`：计分与本地存档。

## 相关网页
b站视频https://www.bilibili.com/video/BV18dyPz4E8Q/
论坛交流https://linux.do
