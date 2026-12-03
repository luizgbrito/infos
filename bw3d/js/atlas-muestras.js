'use strict';
(() => {
  const data=window.BW3DMuestras;
  if (!data || !window.BW3DModelo) return;
  const el=(tag,label,attrs={})=>{
    const node=document.createElement(tag);
    if(label)node.textContent=label;
    Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,value));
    return node;
  };
  const control=(name,fn,attrs={})=>{
    const button=el('button',name,{type:'button',...attrs});
    button.addEventListener('click',fn);
    return button;
  };
  const scenes=new Map(data.scenes.map(scene=>[scene.id,scene]));
  const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
  const dialog=document.getElementById('atlas-preview-dialog');
  for(const link of document.querySelectorAll('.dentro-card a')){
    link.addEventListener('click',event=>{
      if(!dialog?.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)return;
      event.preventDefault();
      const image=dialog.querySelector('img');
      image.src=link.href;image.alt=link.querySelector('img').alt;
      dialog.showModal();
    });
  }
  dialog?.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
  dialog?.addEventListener('close',()=>dialog.querySelector('img').removeAttribute('src'));

  const mapRoot=document.getElementById('atlas-sample-map');
  if(mapRoot){
    const view=mapRoot.querySelector('.atlas-stage');
    const notes=mapRoot.querySelector('.atlas-selection');
    const tabs=mapRoot.querySelector('.atlas-controls');
    const svgNS='http://www.w3.org/2000/svg';
    let mapIndex=0,selected=null;
    const activeKeys=[['capernaum','herodes'],['filipos','malta']];
    const labels={'malta':['Malta','Hechos 27–28','El naufragio abre una escala que Hechos narra antes de la llegada a Roma.']};
    const coords={'malta':[14.42,35.90]};
    const svg=(type,attrs={})=>{
      const shape=document.createElementNS(svgNS,type);
      Object.entries(attrs).forEach(([key,value])=>shape.setAttribute(key,value));
      return shape;
    };
    const render=()=>{
      const chapter=data.maps[mapIndex];
      const extent=mapIndex===0?[34.17,31.12,36.47,33.58]:[9.6,29.4,38.8,44.7];
      const [a,b,c,d]=extent;
      const x=value=>(value-a)/(c-a)*1000;
      const y=value=>(d-value)/(d-b)*580;
      const layer=svg('svg',{viewBox:'0 0 1000 580',preserveAspectRatio:'none','aria-hidden':'true'});
      for(const region of (mapIndex===0?data.relief:data.relief.slice(0,1))){
        const [west,south,east,north]=region.extent;
        layer.append(svg('image',{href:'images/es/'+region.name+'.webp',x:x(west),y:y(north),
          width:x(east)-x(west),height:y(south)-y(north),preserveAspectRatio:'none'}));
      }
      const hues=['#ffce70','#57e5db','#f79483','#e2b4ff'];
      chapter.routes.forEach((route,i)=>{
        const points=route.points.map(([,lon,lat])=>x(lon)+','+y(lat)).join(' ');
        layer.append(svg('polyline',{points,fill:'none',stroke:'#241e20','stroke-width':7,'stroke-opacity':.72,'stroke-linejoin':'round'}));
        layer.append(svg('polyline',{points,fill:'none',stroke:hues[i],'stroke-width':3.8,'stroke-linejoin':'round','stroke-dasharray':i%2?'11 7':'none'}));
      });
      const compass=svg('text',{x:958,y:51,'text-anchor':'middle',fill:'#fff1c7','font-size':26,'font-family':'Georgia',stroke:'#3b2a1c','stroke-width':3,'paint-order':'stroke'});
      compass.textContent='↑ N';layer.append(compass);
      view.replaceChildren(layer);
      for(const key of activeKeys[mapIndex]){
        const record=scenes.get(key);
        const [lon,lat]=record?.anchor??coords[key];
        const title=record?.title??labels[key][0];
        const pin=control(title,()=>{
          selected=key;
          notes.querySelector('strong').textContent=title+' · '+(record?.ref??labels[key][1]);
          notes.querySelector('span').textContent=record?.modelNote??labels[key][2];
          view.querySelectorAll('button').forEach(item=>item.setAttribute('aria-pressed',String(item===pin)));
        },{class:'atlas-pin','aria-pressed':String(selected===key)});
        pin.style.left=x(lon)/10+'%';pin.style.top=y(lat)/5.8+'%';
        view.append(pin);
      }
      tabs.querySelectorAll('button').forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===mapIndex)));
    };
    data.maps.forEach((map,i)=>tabs.append(control(map.title,()=>{
      mapIndex=i;selected=null;render();
      notes.querySelector('strong').textContent=map.title;
      notes.querySelector('span').textContent='Selecciona un lugar para leer su contexto.';
    },{'aria-pressed':String(i===0)})));
    render();
  }

  const modelRoot=document.getElementById('atlas-sample-3d');
  if(modelRoot){
    const stage=modelRoot.querySelector('.atlas-stage');
    const buttons=modelRoot.querySelector('.atlas-controls');
    const desc=modelRoot.querySelector('.atlas-selection');
    const model=scenes.get('tabernaculo');
    const camera={angle:.53,tilt:.79,zoom:1,inside:true,focus:null};
    const canvas=el('canvas','',{class:'atlas-model',tabindex:'0','aria-label':'Maqueta giratoria del tabernáculo. Utiliza izquierda y derecha para girar.'});
    let drag=null,started=false,animating=false,frame=0,last=0;
    const draw=()=>window.BW3DModelo.draw(canvas,model,camera);
    const start=()=>{
      if(started)return;
      started=true;
      stage.replaceChildren(canvas);
      new ResizeObserver(draw).observe(canvas);
      draw();
    };
    function rotate(increment){start();camera.angle+=increment;draw();}
    function autoplay(time){
      if(!animating)return;
      const delta=last?Math.min(.05,(time-last)/1000):0;
      last=time;camera.angle+=delta*.56;draw();
      frame=requestAnimationFrame(autoplay);
    }
    buttons.append(control('Girar −',()=>rotate(-.38),{'aria-label':'Girar a la izquierda'}),
      control('Girar +',()=>rotate(.38),{'aria-label':'Girar a la derecha'}));
    const cut=control('Ver exterior',()=>{
      start();camera.inside=!camera.inside;draw();
      cut.textContent=camera.inside?'Ver exterior':'Ver el interior';
      cut.setAttribute('aria-pressed',String(camera.inside));
      desc.querySelector('strong').textContent=camera.inside?'Corte interior':'Vista exterior';
      desc.querySelector('span').textContent=camera.inside?'El velo separa el Lugar Santo del Lugar Santísimo.':'Gira la tienda para ver su cubierta.';
    },{'aria-pressed':'true'});
    buttons.append(cut);
    if(!reducedMotion.matches){
      const auto=control('Giro automático',()=>{
        start();animating=!animating;last=0;
        if(animating)frame=requestAnimationFrame(autoplay);else cancelAnimationFrame(frame);
        auto.setAttribute('aria-pressed',String(animating));
        auto.textContent=animating?'Pausar giro':'Giro automático';
      },{'aria-pressed':'false'});
      buttons.append(auto);
      new IntersectionObserver(entries=>{
        if(!entries[0].isIntersecting&&animating)auto.click();
      }).observe(stage);
    }
    canvas.addEventListener('keydown',event=>{
      if(!['ArrowLeft','ArrowRight'].includes(event.key))return;
      event.preventDefault();rotate(event.key==='ArrowLeft'?-.25:.25);
    });
    canvas.addEventListener('pointerdown',event=>{
      drag=[event.clientX,event.clientY];canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove',event=>{
      if(!drag)return;
      camera.angle+=(event.clientX-drag[0])*.01;
      camera.tilt=Math.min(1.42,Math.max(.18,camera.tilt+(event.clientY-drag[1])*.007));
      drag=[event.clientX,event.clientY];draw();
    });
    for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,()=>{drag=null;});
  }
})();
