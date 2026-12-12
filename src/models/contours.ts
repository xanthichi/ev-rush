import {lin} from './geometry'

// Per-body styling stations. Longitudinal positions are fractions of half
// length, while the cowl, overhangs and track dimensions remain in shapes.ts.
type Proportions={
  waist:number; frontHip:number; rearHip:number; noseInset:number; tailInset:number
  hood:number; trunk:number; roofWidth:number; crown:number; rake:number; fall:number
  brow:number; archLip:number; undercut:number; stem:number; rearDoor:number
}
const forms:Record<string,Proportions>={
  mu7:{waist:.943,frontHip:.046,rearHip:.061,noseInset:.167,tailInset:.139,
    hood:.118,trunk:.071,roofWidth:.763,crown:.027,rake:1.52,fall:1.44,
    brow:.027,archLip:.019,undercut:.056,stem:.035,rearDoor:.51},
  tm3:{waist:.962,frontHip:.024,rearHip:.036,noseInset:.186,tailInset:.134,
    hood:.092,trunk:.049,roofWidth:.766,crown:.036,rake:1.63,fall:1.59,
    brow:.009,archLip:.014,undercut:.047,stem:.05,rearDoor:.536},
  sui:{waist:.966,frontHip:.02,rearHip:.028,noseInset:.116,tailInset:.113,
    hood:.061,trunk:.045,roofWidth:.79,crown:.032,rake:1.45,fall:1.35,
    brow:.018,archLip:.013,undercut:.032,stem:.012,rearDoor:.485},
  m10:{waist:.974,frontHip:.018,rearHip:.026,noseInset:.109,tailInset:.11,
    hood:.068,trunk:.033,roofWidth:.832,crown:.036,rake:1.35,fall:1.26,
    brow:.013,archLip:.023,undercut:.028,stem:.018,rearDoor:.493},
  v800:{waist:.984,frontHip:.008,rearHip:.009,noseInset:.094,tailInset:.072,
    hood:.043,trunk:.018,roofWidth:.886,crown:.027,rake:1.24,fall:1.18,
    brow:.008,archLip:.012,undercut:.014,stem:-.074,rearDoor:.493},
  mega:{waist:.981,frontHip:.009,rearHip:.016,noseInset:.144,tailInset:.076,
    hood:.032,trunk:.018,roofWidth:.84,crown:.058,rake:1.83,fall:1.42,
    brow:.003,archLip:.01,undercut:.023,stem:-.093,rearDoor:.512}
}

export const formFor=(id:string)=>forms[id]??forms.sui
export const bell=(x:number,w:number)=>Math.exp(-(x*x)/(w*w))
export function smooth(a:number,b:number,x:number){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// Ease the last few centimetres into the painted header without flattening
// the lower windscreen. A smooth tangent here also keeps reflections unbroken.
export function canopyRise(t:number,power:number){
  if(t>=.16)return t**power
  const u=t/.16
  return .16**power*u*u*lin(3-power,1,u)
}
