// Optional WebGL enhancement. Existing CSS book remains the fallback.
const host=document.querySelector('.scene');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
if(host && !reduced.matches && !navigator.connection?.saveData && 'ResizeObserver' in window && 'IntersectionObserver' in window){
 const start=new IntersectionObserver(([entry])=>{if(entry.isIntersecting){start.disconnect();if(!reduced.matches)enhance().catch(()=>{});}}, {rootMargin:'100px'});
 start.observe(host);
}
async function enhance(){
 const T=await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'low-power'});
 renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer:coarse)').matches?1.25:1.5));
 renderer.setClearColor(0,0);
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,1,.1,50);
 camera.position.set(0,0,8);
 scene.add(new T.HemisphereLight(0xffefd1,0x164936,2.2));
 const key=new T.DirectionalLight(0xffd28b,3);key.position.set(-3,5,5);scene.add(key);
 const rim=new T.DirectionalLight(0x65cbb1,2);rim.position.set(4,1,-4);scene.add(rim);
 const book=new T.Group();scene.add(book);
 const canvas=document.createElement('canvas');canvas.width=768;canvas.height=1024;
 const c=canvas.getContext('2d');c.fillStyle='#123d30';c.fillRect(0,0,768,1024);
 c.strokeStyle='#d9b56b';c.lineWidth=8;
 for(const n of [25,45,65])c.strokeRect(n,n,768-2*n,1024-2*n);
 c.translate(384,512);
 for(let i=0;i<8;i++){c.save();c.rotate(i*Math.PI/4);c.strokeRect(-125,-125,250,250);c.restore();}
 c.fillStyle='#123d30';c.beginPath();c.ellipse(0,0,175,105,0,0,Math.PI*2);c.fill();c.stroke();
 c.fillStyle='#f5dca0';c.font='bold 64px Tahoma, Arial';c.textAlign='center';c.textBaseline='middle';c.direction='rtl';c.fillText('قرآن کریم',0,0);
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const green=new T.MeshStandardMaterial({color:0x123d30,roughness:.65});
 const gold=new T.MeshStandardMaterial({color:0xd8b56c,metalness:.55,roughness:.4});
 const paper=new T.MeshStandardMaterial({color:0xe9d9b0,roughness:.95});
 const front=new T.MeshStandardMaterial({map:texture,roughness:.65});
 function box(w,h,d,mat,x,y,z){const m=new T.Mesh(new T.BoxGeometry(w,h,d),mat);m.position.set(x,y,z);book.add(m);}
 box(1.85,2.55,.32,paper,0,0,0);
 box(1.98,2.68,.08,[green,green,green,green,front,green],0,0,.21);
 box(1.98,2.68,.08,green,0,0,-.21);
 box(.09,2.68,.45,green,-.98,0,0);
 for(let i=0;i<5;i++)box(.095,.025,.46,gold,-.98,-1+i*.5,0);
 const ring=new T.Mesh(new T.TorusGeometry(1.75,.009,8,96),gold);ring.rotation.x=Math.PI/2;ring.position.y=-1.6;scene.add(ring);
 renderer.domElement.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none';
 let visible=true,queued=false,px=0,py=0,lost=false;
 function draw(){queued=false;if(lost||reduced.matches||!visible||document.hidden)return;const r=host.getBoundingClientRect();const t=Math.max(0,Math.min(1,(innerHeight*.65-r.top)/Math.max(1,r.height)));book.rotation.set(.12+t*.25+py*.12,-.38+t*1.05+px*.2,0);book.position.y=.08+t*.18;camera.position.z=8-t*.7;renderer.render(scene,camera);}
 function schedule(){if(!queued){queued=true;requestAnimationFrame(draw)}}
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=Math.max(35,2*Math.atan(1.35/(7.3*camera.aspect))*180/Math.PI+5);camera.updateProjectionMatrix();schedule();}
 host.append(renderer.domElement);resize();draw();host.querySelector('.book').style.visibility='hidden';
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;renderer.domElement.remove();host.querySelector('.book').style.visibility='visible';visible=false;});
 new ResizeObserver(resize).observe(host);
 new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible)schedule()}).observe(host);
 addEventListener('scroll',schedule,{passive:true});document.addEventListener('visibilitychange',schedule);
 host.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=host.getBoundingClientRect();px=(e.clientX-r.left)/r.width-.5;py=(e.clientY-r.top)/r.height-.5;schedule()});
 host.addEventListener('pointerleave',()=>{px=py=0;schedule()});
 reduced.addEventListener('change',()=>{if(lost)return;if(reduced.matches){visible=false;renderer.domElement.style.display='none';host.querySelector('.book').style.visibility='visible';}else{visible=true;renderer.domElement.style.display='block';host.querySelector('.book').style.visibility='hidden';schedule()}});
}
