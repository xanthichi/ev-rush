# 扩展驾驶规则与交通

车辆事件是跟游戏一起编译的 TypeScript 模块。每局从车辆 `id` 创建独立状态，不需要服务器，也不接受玩家上传代码。模拟使用虚构游戏数值，不用于验证真实车辆行为。

## 用一段脚本试车

在项目根目录执行 `npm ci`，再运行：

```sh
node --import tsx --input-type=module -e "import { start } from './src/sim/index.ts'; import { cars } from './src/cars.ts'; const sim = await start(cars[0]); sim.shift('D'); sim.step(1,{gas:true,brake:false,steer:0}); console.log(sim.state.s, sim.state.speed); sim.dispose()"
```

脚本模拟直线加速一秒，打印前进的米数与瞬时速度（米/秒）。不调用 `shift('D')` 时，初始 P 挡不会移动车辆。

| 文件 | 负责内容 |
| --- | --- |
| [车型数据](../src/cars.ts) | `id`、车速上限（km/h）、零百用时（秒）、转向和制动参数；`batteryLevel` 仅预留 |
| [数据接口](../src/contracts.ts) | `Controls` 输入、`Drive` 状态、`Simulation` 操作、任务和音效类别 |
| [模拟主循环](../src/sim/index.ts) | 速度、转向、Rapier 连续碰撞检测、AEB、驾驶辅助、救援与终点 |
| [事件注册表](../src/sim/events.ts) | 各车型独有的状态、概率、任务与结算统计 |
| [车流模拟](../src/sim/traffic.ts) | 交通参与者、跟车、变道、绕行、路口和迎面重卡 |
| [地图配置](../src/maps/home.ts) | 路段、车道、限速、路口和高速摄像头；灯色逻辑见 [track.ts](../src/track.ts) |
| [回归测试](../tests/simulation.test.ts) | 单项操作测试与固定随机种子的完整线路测试 |

## 增加一个车辆事件

例如新车 `demo` 每累计加速 10 秒响一声，结算时显示响了几次。将下列函数加入 `src/sim/events.ts`，并在文件末尾的 `events` 对象中追加 `demo`。此示例只扩展驾驶行为；车辆清单需要同一 `id`，外观见 [建模说明](./models.md)。

```ts
function demo({ d }: EventContext): CarEvents {
  let seconds = 0
  d.stats['加速提示'] = 0
  return {
    update(dt, input) {
      if (!input.gas || d.gear !== 'D' || d.speed <= 0) return
      seconds += dt
      if (seconds < 10) return
      seconds -= 10
      d.stats['加速提示']++
      d.cues.push('beep')
    },
  }
}
```

每次 `start()` 都会重新调用事件函数。计时器写在函数内部，避免重新驾驶时继承上一局。`d.stats` 的键就是结算面板的字段名，需要时在字段名中注明单位。

| 可选字段 | 何时生效 |
| --- | --- |
| `update(dt,input)` | 每个正常驾驶子步调用；`dt` 是秒，最大 `1/60`。持续故障用计时器判定，不要每帧抽相同概率 |
| `onBrake()` | 手动刹车从松开到按下的瞬间；返回 `true` 表示本次踩踏无效 |
| `drift()` | 返回额外横向速度（米/秒），不会转动玩家手中的方向盘 |
| `takeover(dt)` | 返回 `true` 时，由此函数接管速度、位置等控制，例如缺轮滑行、自动接客 |
| `onGrass()` | 进入非高架/高速路肩时触发一次，必须离开后才能再次触发 |
| `onSolve(task)` | 玩家完成当前小游戏时执行，随后清除任务 |
| `assist` | 开启自动紧急制动与驾驶辅助逻辑。新车型还需在 [中控](../src/hud.ts) 添加对应按钮 |

`EventContext` 还提供 `rand()`、`traffic` 和 `interrupt(task)`。随机数取值区间 `[0,1)`；测试可传 `start(car, seededRandom)` 重现某个场景。开始任务时调用 `interrupt('tire' | 'fire' | 'code')`，不要直接改 `d.task`，否则可能未退出驾驶辅助或未停车。新增小游戏还需要修改 `Task` 类型及 [小游戏页面](../src/tasks.ts)。任务期间，车流和比赛计时继续推进。

## 调整道路与车流

`motionScale` 将表速换算为场景纵向位移，当前为 1.5。跟车、制动、轮速和碰撞均按同一场景距离计算，摄像头和仪表仍读取未放大的速度。`roadEdge()` 供碰撞与道路网格共用，在收窄前的 40 米内连续变化。普通机动车变道只能选择同向车道，单向一车道遇阻排队；MEGA 的专属迎面重卡是独立事件。

所有车损统一经过 `events.ts` 的 `damage()`，按原值的 50% 结算。MEGA 的重卡间隔为行驶时间 `(3 + 5 × 随机数) / 0.3` 秒。大麦每 20 秒独立判定一次打滑，松油门概率 20%，持续踩油门概率 50%。隋的 `offer` 在靠右停稳时出现，`answerRide(true)` 接单，`answerRide(false)` 拒绝当前乘客，完成送达后才累计完成数。

`s` 为从起点沿直路前进的米数，对应场景坐标 `-Z`；`x` 向右为正。右侧是顺行车道，中心点为 `2` 和 `6`；对向取负数。`lanes` 是单向车道数，目前支持 `1`、`2`。每条车道宽 4 米。路口 `s` 指中心，停止线在前方 11 米处，斑马线在中心两侧各 8 米处。

1. 路段按起点升序排列，从 `s:0` 开始。`limit >= 80` 使用高架/高速车流；要让隋有完整的 15 个招手点，请留足 30 至 60 km/h 的市区路段和路边停车空间。
2. 调整 `traffic.ts` 里的 `kinds`、`expressKinds` 即可改变不同路段的车辆构成。数组中的重复次数是相对权重。驾驶性格在 `add()` 中抽取一次；斑马线闯灯概率在 `crossings()` 中单独判定。
3. 新增交通参与者类型时，同时更新 `NPCType`、`halfSize`（半宽、半长，单位米）、`move()` 行为及 [场景中的模型](../src/city/traffic.ts)。`vx` 和 `vs` 是两个轴上的有符号速度，供 Rapier 判断相对运动。
4. `track.crossings` 同时驱动信号灯和路口违法判定。以车头越过对应方向停止线的时刻为准，在物理步内插值取灯色，车身随后通过不再检查。绿灯仍检查超速、逆行，测速和仪表共用 `indicatedSpeed()`。一次抓拍的各项原因保存在 `Drive.photo` 并短暂显示在通缉星下方。`highwayCameras` 只查车速与方向。不要把同一位置同时登记成两类摄像头。

## 验证修改

```sh
npm test
npm run check
```

新车不显示事件时，先核对清单和注册表的 `id`。若车辆在窄路停住不动，检查前车间距、横穿角色是否已经离场、是否还有未完成订单。修改默认地图后，按新路段重新核对测试里的起点附近路况和固定种子的通行时间。
