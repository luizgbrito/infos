'use strict';
(() => {
  const faces = [
    {vertices:[0,1,5,4],normal:[0,-1,0]},
    {vertices:[1,2,6,5],normal:[1,0,0]},
    {vertices:[2,3,7,6],normal:[0,1,0]},
    {vertices:[3,0,4,7],normal:[-1,0,0]},
    {vertices:[4,5,6,7],normal:[0,0,1]},
  ];
  const colors = new Map();

  function pigment(hex, exposure, amber = 0) {
    const light = Math.round(exposure * 64);
    const key = hex + light + ':' + amber;
    if (!colors.has(key)) {
      const rgb = [1,3,5].map((position, channel) =>
        Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(position,position+2),16)*light/64 + [7,2,-5][channel]*amber))));
      colors.set(key,'rgb('+rgb.join(',')+')');
    }
    return colors.get(key);
  }

  function surface(ctx, points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0],points[0][1]);
    points.slice(1).forEach(([x,y])=>ctx.lineTo(x,y));
    ctx.closePath();
  }

  function position(x,y,z,width,height,camera) {
    const sin=Math.sin(camera.angle), cos=Math.cos(camera.angle);
    const px=x*cos-y*sin, py=x*sin+y*cos;
    const scale=Math.min(width/18.5,height/12.5)*camera.zoom;
    return [width/2+px*scale,height*.57+(py*Math.cos(camera.tilt)-z*Math.sin(camera.tilt))*scale,
      py*Math.sin(camera.tilt)+z*Math.cos(camera.tilt)];
  }

  function interpolate(a,b,t) {
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  }

  function masonry(ctx, face) {
    const [a,b,c,d]=face.points;
    if (face.roof || face.gold || face.width<.27 || face.height<.19) return;
    const rows=Math.min(11,Math.max(2,Math.ceil(face.height*6)));
    const joints=Math.min(24,Math.max(2,Math.round(face.width*2)));
    ctx.strokeStyle=face.linen?'#fff3ca26':'#28190954';
    ctx.lineWidth=.44;
    ctx.beginPath();
    for(let row=1;row<rows;row++){
      const p=interpolate(a,d,row/rows),q=interpolate(b,c,row/rows);
      ctx.moveTo(...p);ctx.lineTo(...q);
    }
    for(let row=0;row<rows;row++) for(let column=0;column<joints;column++){
      const u=(column+(row%2?.3:.73))/joints;
      const start=interpolate(interpolate(a,d,row/rows),interpolate(b,c,row/rows),u);
      const end=interpolate(interpolate(a,d,(row+1)/rows),interpolate(b,c,(row+1)/rows),u);
      ctx.moveTo(...start);ctx.lineTo(...end);
    }
    ctx.stroke();
  }

  function draw(canvas, scene, camera) {
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!scene||width<4||height<4)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    const dw=Math.round(width*dpr),dh=Math.round(height*dpr);
    if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;}
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const bg=ctx.createRadialGradient(width*.46,height*.33,5,width*.49,height*.42,Math.max(width,height)*.73);
    bg.addColorStop(0,'#614427');bg.addColorStop(.46,'#392518');bg.addColorStop(1,'#130e0b');
    ctx.fillStyle=bg;ctx.fillRect(0,0,width,height);

    const ground=ctx.createRadialGradient(width*.51,height*.69,0,width*.51,height*.69,width*.48);
    ground.addColorStop(0,'#0d0705d9');ground.addColorStop(.54,'#110805a0');ground.addColorStop(1,'#11080500');
    ctx.save();
    ctx.translate(width*.50,height*.69);ctx.scale(1,.49);ctx.translate(-width*.50,-height*.69);
    ctx.fillStyle=ground;ctx.fillRect(0,-height,width,height*3);
    ctx.restore();

    const project=(...xyz)=>position(...xyz,width,height,camera);
    const spotlight=[-.5,-.63,.78];
    const polygons=[];
    for(const [x,y,z,dx,dy,dz,base,part] of scene.geometry) {
      if(camera.inside&&['Techo','Fachada de corte'].includes(part))continue;
      const p=[[x,y,z],[x+dx,y,z],[x+dx,y+dy,z],[x,y+dy,z],[x,y,z+dz],[x+dx,y,z+dz],[x+dx,y+dy,z+dz],[x,y+dy,z+dz]].map(coords=>project(...coords));
      faces.forEach(({vertices,normal})=>{
        const points=vertices.map(i=>p[i]);
        const [a,b,c]=points;
        if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=.035)return;
        const [nx,ny,nz]=normal;
        const mix=Math.max(0,(nx*Math.cos(camera.angle)-ny*Math.sin(camera.angle))*spotlight[0]+
          (nx*Math.sin(camera.angle)+ny*Math.cos(camera.angle))*spotlight[1]+nz*spotlight[2]);
        const gold=/Arca|Candelabro|Lámpara|Altar|incens|Mesa/.test(part||'');
        const linen=/Velo|Techo|Entrada/.test(part||'');
        const water=/Agua|Mar|Lago|Río/.test(part||'');
        polygons.push({points,depth:points.reduce((sum,point)=>sum+point[2],0)/4,nz,part,base,gold,linen,water,
          light:.64+mix*.58,width:nx?dy:dx,height:dz,roof:Boolean(nz),selected:Boolean(part&&camera.focus===part)});
      });
    }
    polygons.sort((a,b)=>a.depth-b.depth);
    for(const f of polygons){
      const [a,b,c,d]=f.points;
      const start=interpolate(d,c,.25),end=interpolate(a,b,.64);
      const grad=ctx.createLinearGradient(...start,...end);
      const light=f.light;
      if(f.selected){
        grad.addColorStop(0,'#fff2b5');grad.addColorStop(1,'#b97823');
      }else{
        grad.addColorStop(0,pigment(f.base,light*1.19,2));
        grad.addColorStop(.5,pigment(f.base,light*1.04,1));
        grad.addColorStop(1,pigment(f.base,light*(f.gold?.59:.85)));
      }
      surface(ctx,f.points);
      ctx.fillStyle=grad;ctx.fill();
      ctx.strokeStyle=f.selected?'#fff2c5':f.gold?'#ffe49a70':'#24150d65';
      ctx.lineWidth=f.selected?1.35:.42;
      ctx.stroke();
      if (f.water && f.roof) {
        ctx.save();ctx.clip();ctx.strokeStyle='#f6e6af39';ctx.lineWidth=.6;
        for(let i=1;i<8;i++){
          const p=interpolate(a,d,i/8),q=interpolate(b,c,i/8);
          ctx.beginPath();ctx.moveTo(...p);ctx.quadraticCurveTo((p[0]+q[0])/2,(p[1]+q[1])/2+2,...q);ctx.stroke();
        }
        ctx.restore();
      } else if (f.width>.55 || f.linen) masonry(ctx,f);
    }
    const highlight=scene.geometry.find(p=>p[7]===camera.focus);
    if(highlight){
      const [x,y,z,a,b,c]=highlight;
      const [px,py]=project(x+a/2,y+b/2,z+c);
      const targetX=Math.max(10,Math.min(width-10,px)),targetY=Math.max(53,Math.min(height-18,py));
      ctx.font='700 13px Georgia';
      const tag=Math.min(width-18,ctx.measureText(camera.focus).width+24);
      const tx=Math.max(8,Math.min(width-tag-8,targetX-tag/2));
      ctx.strokeStyle='#edca82';ctx.lineWidth=1;
      ctx.beginPath();ctx.moveTo(targetX,targetY);ctx.lineTo(targetX,targetY-17);ctx.stroke();
      ctx.fillStyle='#342215';ctx.fillRect(tx,targetY-43,tag,25);
      ctx.strokeRect(tx,targetY-43,tag,25);
      ctx.fillStyle='#ffedc2';ctx.textAlign='center';ctx.fillText(camera.focus,tx+tag/2,targetY-27,tag-10);
    }
  }
  window.BW3DModelo={draw};
})();
