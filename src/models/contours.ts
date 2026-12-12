import {lin} from './geometry'

// Per-body styling stations. Longitudinal positions are fractions of half
// length, while the cowl, overhangs and track dimensions remain in shapes.ts.
type Proportions={
  waist:number; frontHip:number; rearHip:number; noseInset:number; tailInset:number
  hood:number; trunk:number; roofWidth:number; crown:number; rake:number; fall:number
  brow:number; archLip:number; undercut:number; stem:number; rearDoor:number
}
const forms:Record<string,Proportions>={
  mu7:{waist:.956,frontHip:.026,rearHip:.032,noseInset:.12,tailInset:.123,
    hood:.072,trunk:.047,roofWidth:.768,crown:.027,rake:1.37,fall:1.32,
    brow:.013,archLip:.008,undercut:.032,stem:.072,rearDoor:.528},
  tm3:{waist:.962,frontHip:.021,rearHip:.026,noseInset:.115,tailInset:.112,
    hood:.07,trunk:.042,roofWidth:.78,crown:.036,rake:1.65,fall:1.4,
    brow:.008,archLip:.009,undercut:.024,stem:.087,rearDoor:.559},
  sui:{waist:.966,frontHip:.017,rearHip:.024,noseInset:.089,tailInset:.105,
    hood:.056,trunk:.045,roofWidth:.79,crown:.031,rake:1.36,fall:1.32,
    brow:.011,archLip:.011,undercut:.054,stem:.045,rearDoor:.501},
  m10:{waist:.974,frontHip:.018,rearHip:.026,noseInset:.109,tailInset:.11,
    hood:.068,trunk:.033,roofWidth:.832,crown:.036,rake:1.35,fall:1.26,
    brow:.013,archLip:.023,undercut:.028,stem:.018,rearDoor:.493},
  v800:{waist:.984,frontHip:.008,rearHip:.009,noseInset:.094,tailInset:.072,
    hood:.043,trunk:.018,roofWidth:.886,crown:.027,rake:1.24,fall:1.18,
    brow:.008,archLip:.012,undercut:.014,stem:-.074,rearDoor:.493},
  mega:{waist:.981,frontHip:.009,rearHip:.016,noseInset:.104,tailInset:.076,
    hood:.012,trunk:.018,roofWidth:.853,crown:.067,rake:1.56,fall:1.32,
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
