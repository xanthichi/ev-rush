import type {Track} from '../track'
export default {
  name: '提车回家', length: 6800, weather: 'sunny', time: 'noon',
  segments:[
    {s:0, name:'交付中心', limit:30, lanes:2},
    {s:110, name:'城市主干道', limit:60, lanes:2},
    {s:920, name:'商业中心', limit:50, lanes:2},
    {s:1550, name:'城市高架', limit:80, lanes:2},
    {s:2760, name:'高速公路', limit:120, lanes:2},
    {s:5270, name:'老城区', limit:50, lanes:1},
    {s:6150, name:'居民区', limit:40, lanes:1},
    {s:6740, name:'小区地库', limit:20, lanes:1}
  ],
  crossings:[340,780,1150,1460,5500,5960,6440],
  highwayCameras:[3590,4720]
} satisfies Track
