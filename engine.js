/* Shepherd's Journey 3.0 — determinista, sin DOM. Todas las medidas son unidades de mundo y segundos. */
(function(root,factory){const api=factory();if(typeof module==='object')module.exports=api;else root.SJ=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const W=1280,H=720,PLAYER_X=300,LENGTH=48000,START=530,JUMP=690,GRAVITY=1100,BARK_RANGE=295,BOSS_BARK_RANGE=650,BOSS_WARN=1.9,BARK_CD=.95,PLAYER_HALF=28,STAND_H=78,DUCK_H=40;
const TYPES={
 cerca:{action:'jump',w:135,h:52,hit:105,label:'Cerca'},tronco:{action:'jump',w:142,h:38,hit:111,label:'Tronco'},
 heno:{action:'jump',w:116,h:58,hit:85,label:'Heno'},rocas:{action:'jump',w:112,h:49,hit:83,label:'Rocas'},
 rama:{action:'duck',w:300,h:176,hit:106,clear:56,label:'Rama baja'},barrera:{action:'duck',w:150,h:15,hit:126,clear:56,label:'Barrera elevada'},
 carreta:{action:'decor',w:208,h:95,label:'Carreta'},molino:{action:'decor',w:200,h:140,label:'Molino'},
 zanja:{action:'gap',w:152,h:85,hit:152,label:'Canal de riego'},puente:{action:'gap',w:172,h:106,hit:172,label:'Puente roto'},
 barro:{action:'mud',w:166,h:24,hit:135,label:'Barro'},heno_rodante:{action:'jump',w:65,h:65,hit:53,move:-42,label:'Heno rodante'},
 cuervos:{action:'duck',w:92,h:90,hit:59,clear:61,move:-70,label:'Buitre'},jabali:{action:'jump',w:125,h:78,hit:95,move:-72,label:'Jabalí'},
 lobo:{action:'wolf',w:150,h:80,hit:72,label:'Lobo'}
};
const COURSE=[[1150,'cerca'],[2160,'rama'],[3240,'lobo'],[4350,'tronco'],[5400,'rocas'],[6500,'zanja'],[7550,'heno'],[8700,'cuervos'],[9900,'carreta'],[10950,'barro'],[12000,'lobo'],[13100,'barrera'],[14200,'heno_rodante'],[15400,'puente'],[16500,'jabali'],[17600,'rama'],[18600,'cerca'],[19700,'lobo'],[20800,'zanja'],[21900,'tronco'],[23000,'cuervos'],[24100,'heno'],[24900,'barrera'],[26000,'lobo'],[27200,'rocas'],[28000,'rama'],[29100,'jabali'],[30200,'puente'],[31300,'carreta'],[32400,'lobo'],[33500,'heno_rodante'],[34300,'cerca'],[35400,'cuervos'],[36500,'zanja'],[37600,'lobo'],[38600,'barro'],[39600,'rama'],[40350,'heno'],[41400,'lobo'],[42500,'puente'],[43250,'barrera'],[44300,'jabali'],[45300,'heno_rodante'],[46100,'lobo'],[47000,'cerca']];
const ATTACKS={sismo:{action:'jump',w:84,hit:60,h:30,relative:285,label:'Onda sísmica'},rodante:{action:'jump',w:98,hit:75,h:50,relative:265,label:'Tronco rodante'},aereo:{action:'duck',w:93,hit:74,h:37,clear:55,relative:275,label:'Tronco elevado'}};
const SEQUENCES=[['sismo','rodante','aereo'],['aereo','sismo','rodante'],['rodante','aereo','sismo']];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function terrainAt(terrain,x){const scale=H/terrain.alto,span=terrain.ancho*scale,q=START+PLAYER_X+x,k=Math.floor(q/span);let v=q-k*span;if(k%2!==0)v=span-v;const u=clamp(v/scale/terrain.paso,0,terrain.sueloY.length-1),i=Math.floor(u);return (terrain.sueloY[i]+((terrain.sueloY[i+1]??terrain.sueloY[i])-terrain.sueloY[i])*(u-i))*scale;}
function makeLevel(){const obs=COURSE.map(([x,type],i)=>({id:i,x,origin:x,type,...TYPES[type],state:type==='lobo'?'acechar':'normal',age:0,active:false,done:false,resolved:false,damage:false}));const coins=[];for(const o of obs){if(o.action==='decor')continue;if(o.action==='jump'||o.action==='gap'){for(let k=-1;k<=1;k++)coins.push({x:o.origin+k*60,height:235-Math.abs(k)*27,taken:false,link:o.move?o.id:null,offset:k*60});}else if(o.action==='duck'){for(let k=-1;k<=1;k++)coins.push({x:o.origin+k*36,height:24,taken:false,link:o.move?o.id:null,offset:k*36});}else if(o.action==='wolf'||o.action==='mud'){for(let k=0;k<3;k++)coins.push({x:o.origin+170+k*55,height:28,taken:false});}}
return {obs,coins};}
function create(terrain){const l=makeLevel();return {terrain,mode:'menu',time:0,x:0,speed:0,foot:terrainAt(terrain,0),vy:0,grounded:true,anim:'reposo',animTime:0,lives:3,farm:100,score:0,paws:0,cleared:0,scared:0,bark:0,cooldown:0,invul:0,stumble:0,land:0,mud:0,duck:false,events:[],obs:l.obs,coins:l.coins,section:0,boss:null,attacks:[],jumpBuffer:0};}
function start(s){s.mode='play';s.anim='correr';s.animTime=0;}
function event(s,type,text='',x=s.x,id=null){s.events.push({type,text,x,id});}
function cameraShift(s){return s.boss?420*clamp((s.x-LENGTH)/650,0,1):0;}
function screenX(s,x){return x-s.x+PLAYER_X+cameraShift(s);}
function offLeft(s,x,w){return screenX(s,x)+w/2 < -30;}
function offRight(s,x,w){return screenX(s,x)-w/2 > W+30;}
function attackCue(s,a){const d=s.x-a.x;if(a.resolved||a.done)return 'passed';if(a.action==='duck')return d>180?'prepare':d>-(a.hit/2+PLAYER_HALF+18)?'duck':'passed';return d>a.relative*.60?'prepare':d>0?'jump':'passed';}
function state(o,name){if(o.state!==name){o.state=name;o.age=0;}}
function hurt(s,why){if(s.invul>0)return false;s.lives=Math.max(0,s.lives-1);s.invul=1.45;s.stumble=.42;s.bark=0;s.land=0;event(s,'hurt',why);return true;}
function rescue(s,o){if(o.resolved)return;o.resolved=true;s.scared++;s.score+=150;event(s,'scare','Lobo ahuyentado · +150',o.x);state(o,'huir');}
function harmFarm(s,o){if(o.damage||o.resolved)return;o.damage=true;s.farm=clamp(s.farm-20,0,100);event(s,'farm','Cultivos dañados · −20%',o.x);}
function floorAt(s,x){return terrainAt(s.terrain,x);}
function gapAt(s,x){return s.obs.find(o=>o.action==='gap'&&Math.abs(x-o.x)<o.hit/2);}
function animation(s,dt){const a=s.mode==='menu'?'reposo':s.stumble>0?'tropezar':!s.grounded?'saltar':s.duck?'agacharse':s.bark>0?'ladrar':s.land>0?'aterrizar':'correr';if(a!==s.anim){s.anim=a;s.animTime=0;}else s.animTime+=dt;}
function progress(s){if(s.mode==='won')return 100;if(!s.boss)return Math.min(82,s.x/LENGTH*82);return Math.min(99,82+(3-s.boss.hp)*5+(s.boss.state==='huir'?2:0));}
function bossStart(s){s.boss={state:'correr',age:0,x:s.x-850,hp:3,round:0,index:0,kind:null,phase:'entry',fired:false,defeated:false};event(s,'boss','¡Un oso se acerca por detrás!');}
function bossPhase(b,phase,anim){b.phase=phase;b.state=anim;b.age=0;b.fired=false;}
function bossNext(s){const b=s.boss;b.kind=SEQUENCES[b.round%3][b.index];bossPhase(b,'warn','rugir');event(s,'bossWarn','¡El oso prepara un ataque!',b.x);}
function bossBark(s){const b=s.boss;if(!b||b.phase!=='tired'||b.age<.6||s.x-b.x>BOSS_BARK_RANGE||b.defeated)return false;b.hp--;s.score+=300;event(s,'bossHit','¡Ladrido efectivo! · +300',b.x);bossPhase(b,'recoil','retroceder');return true;}
function bossStep(s,dt){const b=s.boss;if(!b)return;b.age+=dt;
 const target=b.phase==='recoil'?-570:b.phase==='tired'?-545:-500;
 if(b.phase==='flee'){b.x-=85*dt;if(offLeft(s,b.x,310)&&s.x>=b.finishX){b.defeated=true;s.mode='won';s.score+=500;event(s,'end');}return;}
 // During the chase the bear keeps up with the camera; slow drift preserves physical contact with the terrain.
 b.x+=s.speed*dt+clamp((s.x+target-b.x)*3,-250,250)*dt;
 if(b.phase==='entry'&&b.age>=2.8)bossNext(s);
 else if(b.phase==='warn'&&b.age>=BOSS_WARN)bossPhase(b,'attack',b.kind==='sismo'?'golpear':'lanzar');
 else if(b.phase==='attack'){
  const release=b.kind==='sismo'?.55:.66;
  if(!b.fired&&b.age>=release){b.fired=true;const cfg=ATTACKS[b.kind];s.attacks.push({id:s.time,kind:b.kind,...cfg,x:b.x+100,age:0,done:false,resolved:false,hitPlayer:false});event(s,b.kind==='sismo'?'slam':'throw','',b.x+100);}
  if(b.fired&&b.age>=1.75&&s.attacks.every(a=>a.resolved||a.done)){bossPhase(b,'recover','correr');}
 }else if(b.phase==='recover'&&b.age>=.95){b.index++;if(b.index===3){bossPhase(b,'tired','agotado');event(s,'tired','¡El oso está agotado!');}else bossNext(s);}
 else if(b.phase==='tired'&&b.age>=4.0){b.index=0;bossNext(s);}
 else if(b.phase==='recoil'&&b.age>=.85){if(b.hp===0){bossPhase(b,'flee','huir');b.finishX=s.x+450;event(s,'bossWin','¡El oso huye! La granja está a salvo.');}else{b.round++;b.index=0;bossNext(s);}}
}
function hitbox(s){return {top:s.foot-(s.duck?DUCK_H:STAND_H),bottom:s.foot-7};}
function intersects(s,ox,half,top,bottom){const p=hitbox(s);return Math.abs(ox-s.x)<half+PLAYER_HALF&&p.bottom>top&&p.top<bottom;}
function step(s,dt,input={}){s.events=[];if(s.mode!=='play'){if(s.mode==='menu')s.animTime+=dt;return s;}dt=clamp(dt,0,.05);s.time+=dt;
 for(const k of ['bark','cooldown','invul','stumble','land','mud','jumpBuffer'])s[k]=Math.max(0,s[k]-dt);
 if(input.jump)s.jumpBuffer=.12;
 s.duck=!!input.duck&&s.grounded&&s.stumble<=0;
 if(s.jumpBuffer>0&&s.grounded&&!s.duck&&s.stumble<=0){s.jumpBuffer=0;s.vy=-JUMP;s.grounded=false;s.land=0;s.bark=0;event(s,'jump');}
 if(input.bark&&s.cooldown<=0&&s.grounded&&!s.duck&&s.stumble<=0){s.bark=.40;s.cooldown=BARK_CD;event(s,'bark');bossBark(s);for(const o of s.obs){const d=o.x-s.x;if(d>=-18&&d<=BARK_RANGE&&o.action==='wolf'&&!o.done&&!o.resolved&&o.state!=='huir')rescue(s,o);}}
 const prev=s.x;s.speed=(235+65*clamp(s.x/LENGTH,0,1))*(s.stumble>0?.55:s.mud>0?.70:s.duck?.96:1);s.x+=s.speed*dt;s.score+=(s.x-prev)*.025;
 const gap=gapAt(s,s.x),floor=floorAt(s,s.x);
 if(s.grounded&&gap){s.grounded=false;s.vy=0;s.fallingGap=gap;}
 if(s.grounded)s.foot=floor;else{s.vy+=GRAVITY*dt;s.foot+=s.vy*dt;
  if(s.fallingGap&&(!gap||s.foot>floor+55)){const g=s.fallingGap;hurt(s,'Caída · −1 vida');g.hitPlayer=true;g.done=true;s.x=Math.max(s.x,g.x+g.hit/2+30);s.foot=floorAt(s,s.x);s.vy=0;s.grounded=true;s.fallingGap=null;}
  else if(!gap&&s.vy>=0&&s.foot>=floor){s.foot=floor;s.vy=0;s.grounded=true;s.land=.25;event(s,'land');}
  else if(gap&&s.foot>floor+75){hurt(s,'Caída · −1 vida');s.x=gap.x+gap.hit/2+30;gap.done=true;gap.hitPlayer=true;s.foot=floorAt(s,s.x);s.vy=0;s.grounded=true;s.fallingGap=null;}}
 for(const o of s.obs){if(o.done||o.action==='decor')continue;let d=o.x-s.x;if(!o.active&&d<710&&d>-100)o.active=true;if(o.active)o.age+=dt;
  if(o.type==='lobo'&&o.active){if(o.state==='huir'){o.x+=(s.speed+165)*dt;if(offRight(s,o.x,225))o.done=true;continue;}
   if(o.state==='acechar'){o.x-=18*dt;if(d<480)state(o,'correr');}else if(o.state==='correr'){o.x-=50*dt;if(d<335){state(o,'grunir');event(s,'growl','¡Lobo cerca!',o.x,o.id);}}else if(o.state==='grunir'&&o.age>=.72)state(o,'cultivos');else if(o.state==='cultivos'&&o.age>=.95){harmFarm(s,o);state(o,'huir');continue;}
  }else if(o.active&&o.move)o.x+=o.move*dt;
  d=o.x-s.x;
  if(!o.announced&&d<=540&&d>0&&['jabali','cuervos'].includes(o.type)){o.announced=true;event(s,o.type==='jabali'?'boarNear':'birdNear','',o.x,o.id);}
  // Resolution ends the collision and reward, not the visual motion.
  if(o.resolved){if(offLeft(s,o.x,Math.max(o.w||0,200)))o.done=true;continue;}const y=floorAt(s,o.x);
  if(o.action==='mud'&&Math.abs(d)<o.hit/2+18&&s.grounded){s.mud=.18;if(!o.muddy){o.muddy=true;event(s,'mud','Barro · velocidad reducida',o.x);}}
  else if(!['gap','mud'].includes(o.action)){let top=y-o.h*.94,bottom=y-2;if(o.action==='duck'){top=y-o.clear-(o.type==='cuervos'?37:18);bottom=y-o.clear;}if(o.type==='lobo'){top=y-60;bottom=y-4;}
   if(intersects(s,o.x,o.hit/2,top,bottom)&&hurt(s,o.label+' · −1 vida')){o.hitPlayer=true;if(o.type==='lobo'){harmFarm(s,o);state(o,'huir');}else{o.resolved=true;}}}
  if(d<-150){if(o.type==='lobo'){harmFarm(s,o);state(o,'huir');}else{if(!o.hitPlayer&&o.action!=='mud'){s.cleared++;s.score+=45;event(s,'clear');}o.resolved=true;if(offLeft(s,o.x,Math.max(o.w||0,200)))o.done=true;}}
 }
 for(const c of s.coins){if(c.link!=null&&!c.taken)c.x=s.obs[c.link].x+c.offset;if(c.taken||Math.abs(c.x-s.x)>38)continue;const y=floorAt(s,c.x)-c.height;if(y>=s.foot-(s.duck?44:92)&&y<=s.foot+8){c.taken=true;s.paws++;s.score+=25;event(s,'coin','',c.x);}}
 if(!s.boss&&s.x>=LENGTH)bossStart(s);
 bossStep(s,dt);
 for(const a of s.attacks){if(a.done)continue;a.age+=dt;a.x+=(s.speed+a.relative)*dt;const y=floorAt(s,a.x);let bottom=y-2,top=y-a.h;if(a.action==='duck'){bottom=y-a.clear;top=bottom-a.h;}
  if(!a.resolved&&!a.hitPlayer&&intersects(s,a.x,a.hit/2,top,bottom)){if(hurt(s,a.label+' · −1 vida'))a.hitPlayer=true;}
  if(!a.resolved&&a.x-s.x>160){a.resolved=true;if(!a.hitPlayer){s.cleared++;s.score+=70;event(s,'clear','Ataque esquivado · +70');}}if(a.resolved&&offRight(s,a.x,Math.max(a.w,180)))a.done=true;
 }
 s.section=s.boss?4:s.x/LENGTH<.2?0:s.x/LENGTH<.5?1:s.x/LENGTH<.8?2:3;animation(s,dt);
 if(s.lives<=0||s.farm<=0){s.mode='lost';event(s,'end');}return s;
}
return {W,H,PLAYER_X,LENGTH,START,JUMP,GRAVITY,TYPES,COURSE,ATTACKS,BARK_RANGE,BOSS_BARK_RANGE,BOSS_WARN,BARK_CD,PLAYER_HALF,STAND_H,DUCK_H,terrainAt,create,start,step,clamp,progress,cameraShift,screenX,attackCue};
});
