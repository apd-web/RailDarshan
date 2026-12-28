import {colors,type Train,type Network} from "./engine"
export function postcard(train:Train, stations:Network['stations']){
 const canvas=document.createElement('canvas')
 canvas.width=1200;canvas.height=680
 const ctx=canvas.getContext('2d')!
 const gradient=ctx.createLinearGradient(0,0,1200,680)
 gradient.addColorStop(0,'#081325');gradient.addColorStop(1,'#133a48')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,1200,680)
 const accent=colors[train.type]
 const line=train.geometry??train.path.map(k=>stations[k])
 const x=line.map(p=>p[0]),y=line.map(p=>p[1])
 const xmin=Math.min(...x),xmax=Math.max(...x),ymin=Math.min(...y),ymax=Math.max(...y)
 const scale=Math.min(980/(xmax-xmin||.01),290/(ymax-ymin||.01))
 ctx.lineJoin="round";ctx.strokeStyle=accent;ctx.lineWidth=5
 ctx.beginPath()
 line.forEach(([lng,lat],i)=>{
 const a=600+(lng-(xmin+xmax)/2)*scale,b=355-(lat-(ymax+ymin)/2)*scale
 ctx.lineTo(a,b)
 if(!i||i===line.length-1){ctx.fillStyle='white';ctx.fillRect(a-8,b-8,16,16)}
 })
 ctx.stroke()
 ctx.fillStyle=accent;ctx.font="bold 26px Manrope Variable, sans-serif"
 ctx.fillText('RAILDARSHAN    /    '+train.n+'    /    '+train.type.toUpperCase(),65,75)
 ctx.fillStyle='#fff';ctx.font='bold 49px sans-serif';ctx.fillText(train.name,65,147,1070)
 ctx.font='bold 32px sans-serif'
 ctx.fillText(train.path[0]+'   →   '+train.path.at(-1)+'     ·     '+train.stops.length+' stops',65,576)
 ctx.font='24px sans-serif';ctx.fillStyle='#b7ced8'
 ctx.fillText((train.geometry?'RailRadar route':'Station connections · may include archived data')+'   /   Schematic',65,625)
 const link=document.createElement('a');link.download=train.n+'-RailDarshan.png';link.href=canvas.toDataURL();link.click()
}
