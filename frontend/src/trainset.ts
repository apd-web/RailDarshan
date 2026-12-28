import * as T from "three"
// End cab attached to the driving coach. Lofted body sections share a curved windscreen.
export function drivingCab(rear:boolean){
 const cab=new T.Group()
 if(rear)cab.rotation.y=Math.PI
 const blue=0x174c96,white=0xe7eef6
 const sections=[
 [0.69,1.32,12.83,1.09],[0.86,1.42,13.14,1.34],[1.22,1.54,13.49,1.65],
 [1.5,1.58,13.63,1.77],[1.77,1.59,13.65,1.81],[2.01,1.59,13.56,1.76],
 [2.25,1.59,13.36,1.63],[2.47,1.59,13.17,1.47],[2.7,1.59,12.98,1.32],
 [3.1,1.59,12.65,1.04],[3.55,1.58,12.17,.7],[3.73,1.55,12.13,.47],
 [3.88,1.44,11.96,.34],[4.05,1.2,11.61,.32],[4.16,.82,11.5,.23],[4.21,.37,11.42,.2]
 ]
 const surface=([y,w,z,r]:number[],u:number)=>[w*Math.sin(u),y,-z+r*(1-Math.cos(u))]
 const vertices:number[]=[],indices:number[]=[]
 for(const [i,row] of sections.entries()){
 for(let j=0;j<=48;j++){
 const u=(j-24)*Math.PI/48
 const [x,y,z]=surface(row,u)
 vertices.push(x,y,Math.abs(j-24)===24?-11.04:z)
 if(!i||!j)continue
 const a=i*49+j
 indices.push(a-50,a-49,a,a-50,a,a-1)
 }
 }
 const g=new T.BufferGeometry()
 g.setAttribute("position",new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals()
 const materials=[white,blue,0x102135,0x303945].map(color=>new T.MeshStandardMaterial({color,side:T.DoubleSide,metalness:.25,roughness:color===0x102135?.13:.36}))
 for(let i=1;i<sections.length;i++){
 for(let j=0;j<48;j++){
 const edge=Math.abs(j-23.5)
 const material=i<2?3:i<=3?1:i>=8&&i<=11&&edge<(i===11?13:16)?2:
 i===6&&edge>8&&edge<17?2:edge>16&&i>=5&&i<=11?1:0
 g.addGroup(((i-1)*48+j)*6,6,material)
 }
 }
 // Merge adjacent strips sharing paint into one draw call.
 const faces=g.index!.array
 const grouped:number[]=[]
 const groups=g.groups.slice()
 g.clearGroups()
 for(let m=0;m<materials.length;m++){
 const start=grouped.length
 for(const group of groups)if(group.materialIndex===m)grouped.push(...faces.slice(group.start,group.start+6))
 g.addGroup(start,grouped.length-start,m)
 }
 g.setIndex(grouped)
 const skin=new T.Mesh(g,materials)
 skin.castShadow=true;cab.add(skin)
 for(const sign of [-1,1]){
 for(const u of [.67,.83]){
 const lamp=new T.Mesh(new T.SphereGeometry(.096,14,10),new T.MeshBasicMaterial({color:rear?0xe83432:0xffefbd}))
 lamp.position.set(1.59*Math.sin(sign*u),2.13,-13.48+1.69*(1-Math.cos(u)))
 cab.add(lamp)
 }
 const wiper=new T.Mesh(new T.BoxGeometry(.034,.034,.83),materials[3])
 wiper.position.set(sign*.56,2.78,-12.88)
 wiper.rotation.y=Math.PI/2-sign*.3
 cab.add(wiper)
 }
 return cab
}
