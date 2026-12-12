import type { Car } from './contracts'

export const cars:Car[] = [
  {id:'mu7',name:'大麦 MU7 Low',top:320,zero:3.2,handling:90,braking:95,batteryLevel:100,
    colors:['#ffda12','#30b8ed','#6ac3a6','#ae2640','#f1f4f6','#292b31'],
    slogan:'驾驭自然，向绿而行。',description:'澎湃动力，突破驾驶边界，让每一次出行都更贴近自然。'},
  {id:'m10',name:'蒋界 M10',top:245,zero:4.8,handling:70,braking:85,batteryLevel:100,
    colors:['#235376','#394640','#846558','#e4e6ea','#989ea1','#17191a'],
    slogan:'安心入眠，醒来即达。',description:'全场景智慧出行，让驾驶者享受旅途中的每一刻休憩。'},
  {id:'v800',name:'卧槽这么好的车你怎么不早点告诉我',top:200,zero:6,handling:68,braking:90,batteryLevel:100,
    colors:['#702638','#524663','#edeae0','#112d49','#696966','#101115'],
    slogan:'从容，自有分寸。',description:'告别频繁踩踏的劳累，让每一段旅程都成为一场深度睡眠。'},
  {id:'tm3',name:'Tm3',top:260,zero:3.9,handling:95,braking:88,batteryLevel:100,
    colors:['#e63c3f','#3672cc','#eeeef1','#67686d','#191a1b'],
    slogan:'少，即是多。',description:'去除一切不必要的部件，点燃你对出行的热情。'},
  {id:'sui',name:'隋',top:180,zero:7.5,handling:85,braking:75,batteryLevel:100,
    colors:['#f2f2ed','#92a4b1','#c53b40','#253548','#212223'],
    slogan:'每一次出发，都有回报。',description:'宽敞空间，经济出行。连接城市中的每一个你，让每一公里都创造价值。'},
  {id:'mega',name:'Make American Great Again',top:200,zero:5.4,handling:65,braking:80,batteryLevel:100,
    colors:Array(6).fill('#101113'),
    slogan:'无惧重卡，从容同行。',description:'旗舰级车身，尊贵黑色外观，为每一位乘客提供人生旅途中的终极舒适体验。'}
]
