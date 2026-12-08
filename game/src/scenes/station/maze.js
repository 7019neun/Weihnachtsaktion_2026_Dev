/* Station mission: the S21 maze with the security guard. */
import { $, VH, VW, ctx } from '../../engine/canvas.js';
import { INK } from '../../engine/palette.js';
import { FR } from '../../sprites/player.js';
import { down, setUseEdge, useEdge } from '../../engine/input.js';
import { RM, tr } from '../../engine/i18n.js';
import { setQSig, story } from '../../game/state.js';
import { registerMinigame, registerMission } from '../../game/minigames.js';
import { toast } from '../../game/hud.js';
import { tone } from '../../engine/audio/synth.js';
import { advance, dlg, tickDialog } from '../../game/dialog.js';
import { clack, noiseHit, sweep } from '../../engine/audio/sounds.js';
import { drawSnow } from '../../game/effects.js';
import { setNear } from '../../game/interact.js';
import { arcText, arcTextW } from '../../engine/font3x5.js';
import { tgStart } from './climb.js';

function startStationRun() {
  if (story.fadeDir !== 0) return;
  tone(392, 0.1, 'triangle', 0.05); tone(587, 0.14, 'triangle', 0.05, 0.08);
  story.fadeDir = 1; story.fadeCb = mzStart; // first the S21 construction-site maze (part_m.js); its goal leads to the roof (tgStart)
}
const MZ_SPEED = 4.8;          // tiles per second while a direction is held
const MZ_GUARD = 2.0;     // security guard walks your exact footsteps this many seconds behind you.
                             // Any dead end longer than ~GUARD_DELAY*SPEED/2 tiles gets you caught.
const MZ_TS = 16;           // tile size in art pixels
const MZ_VW = 20, MZ_VH = 12; // visible tiles (canvas is 320×192)

/* Map legend
   #  solid (mz_fence on border, mz_gravel/props inside – props are placed automatically)
   .  mz_walkable mz_dirt     S start     G goal (stairs down to the platform)
   T  red/white tape    B barrier   P wood planks   C cones + chain
   T/B/P/C are solid and close off some wrong paths; other dead ends are
   left open, so you sometimes have to backtrack. Bolts appear on every
   mz_reachable tile, so open dead ends reward the detour with extra bolts. */
const MZ_MAP = [
  "####################",
  "#######...G....P..##", // the ladder in the middle of the top row (Nov 10); the barrier moved into the right-hand dead end
  "###########.########",
  "#####.............##",
  "#####.###########.##",
  "#####.###########.##",
  "##...############.##",
  "##.######.........##",
  "##.######.###.######",
  "##B######.###.######",
  "##........##########",
  "##.#################",
  "##.#################",
  "##.#################",
  "##................##",
  "##############.##.##",
  "##############.##.##",
  "##############.#####",
  "#####..........T..##",
  "#####.###C#######.##",
  "#####.###.#######.##",
  "#####.##############",
  "#.................##",
  "#.###############.##",
  "#.##########.####.##",
  "############B####.##",
  "############......##",
  "############.#######",
  "############.####.##",
  "ES................##",
  "####################",
];
const MZ_W = MZ_MAP[0].length, MZ_H = MZ_MAP.length;

/* Props are scattered over solid areas automatically (deterministic).
   [type, widthTiles, heightTiles, weight, maxCount] */
const MZ_PROPS = [
  ['office',        4,2, 1.0, 1],
  ['excavator',     3,2, 1.4, 3],
  ['pit',           3,2, 0.9, 2],
  ['craneBase',     2,2, 0.8, 3],
  ['crane',         4,1, 0.5, 3],
  ['pipes',         5,1, 0.9, 99],
  ['pipes',         4,1, 0.9, 99],
  ['containerBlue', 3,1, 0.8, 99],
  ['containerRed',  3,1, 0.8, 99],
  ['rebar',         2,1, 0.7, 99],
  ['concretePipes', 2,1, 0.7, 99],
  ['sand',          2,1, 0.7, 99],
  ['sand',          1,1, 0.4, 99],
  ['pallet',        1,1, 0.6, 99],
  ['mz_cone',          1,1, 0.5, 99],
  ['mixer',         1,1, 0.4, 99],
  ['loo',           1,1, 0.3, 99],
];

/* =====================================================================
   MZ_MAP HELPERS
   ===================================================================== */
const mz_cell = (x,y) => (x<0||y<0||x>=MZ_W||y>=MZ_H) ? '#' : MZ_MAP[y][x];
const mz_walkable = (x,y) => '.SG'.includes(mz_cell(x,y));
const mz_isBlocker = (x,y) => 'TBPC'.includes(mz_cell(x,y));
const mz_isBorder = (x,y) => x===0||y===0||x===MZ_W-1||y===MZ_H-1;
let mz_START, mz_GOAL;
for (let y=0;y<MZ_H;y++) for (let x=0;x<MZ_W;x++){
  if (mz_cell(x,y)==='S') mz_START={x,y};
  if (mz_cell(x,y)==='G') mz_GOAL={x,y};
}
function mz_reachable(){
  const seen=new Set([mz_START.x+','+mz_START.y]), q=[mz_START];
  while(q.length){
    const {x,y}=q.shift();
    for (const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx, ny=y+dy, k=nx+','+ny;
      if (mz_walkable(nx,ny) && !seen.has(k)){ seen.add(k); q.push({x:nx,y:ny}); }
    }
  }
  return seen;
}

/* =====================================================================
   PLACEHOLDER PIXEL ART (procedural – swap for sprites later)
   ===================================================================== */
let mz_bg = null, mzb = null; // built on first use

const mzR = (c,x,y,w,h,col) => { c.fillStyle=col; c.fillRect(x,y,w,h); };
const mz_rnd = (x,y,s) => {
  let h = Math.imul(x+11,374761393) ^ Math.imul(y+7,668265263) ^ Math.imul(s+3,2246822519);
  h = Math.imul(h ^ (h>>>13), 1274126177); h ^= h>>>16;
  return (h>>>0)/4294967296;
};
const mz_FONT = {
  S:['111','100','111','001','111'], '2':['111','001','111','100','111'], '1':['010','110','010','010','111'],
  H:['101','101','111','101','101'], B:['110','101','110','101','110'], F:['111','100','110','100','100'],
};
function mz_text(c,str,x,y,col){
  [...str].forEach((ch,i)=>mz_FONT[ch].forEach((row,ry)=>[...row].forEach((v,rx)=>{ if(v==='1') mzR(c,x+i*4+rx,y+ry,1,1,col); })));
}
function mz_oriented(ox,oy,vertical,fn){
  mzb.save(); mzb.translate(ox+8,oy+8); if(vertical) mzb.rotate(Math.PI/2); mzb.translate(-8,-8); fn(); mzb.restore();
}
// winter versions: the paths are trampled, slightly muddy snow; everything off the paths is clean snow
function mz_dirt(x,y){
  const ox=x*MZ_TS, oy=y*MZ_TS;
  mzR(mzb,ox,oy,16,16,'#c9b49a');
  const cols=['#b39d82','#dccbb4','#bda68a'];
  for(let i=0;i<8;i++) mzR(mzb,ox+Math.floor(mz_rnd(x,y,i)*15),oy+Math.floor(mz_rnd(x,y,i+40)*15),1+(i%3===0),1,cols[i%3]);
  for(let i=0;i<3;i++) mzR(mzb,ox+Math.floor(mz_rnd(x,y,i+80)*13),oy+Math.floor(mz_rnd(x,y,i+90)*14),2+(i%2),1,'#eef2f7'); // little snow tufts
  if(!mz_walkable(x,y-1)) mzR(mzb,ox,oy,16,2,'rgba(60,70,100,.16)');
  if(!mz_walkable(x-1,y)) mzR(mzb,ox,oy,1,16,'rgba(60,70,100,.1)');
}
function mz_gravel(x,y){
  const ox=x*MZ_TS, oy=y*MZ_TS;
  mzR(mzb,ox,oy,16,16,'#eef2f7');
  for(let i=0;i<6;i++) mzR(mzb,ox+Math.floor(mz_rnd(x,y,i)*15),oy+Math.floor(mz_rnd(x,y,i+50)*15),1+(i%3===0),1,i%2?'#dfe7f0':'#f8fafc');
  if(mz_rnd(x,y,77)<0.5) mzR(mzb,ox+Math.floor(mz_rnd(x,y,78)*14),oy+Math.floor(mz_rnd(x,y,79)*14),1,1,'#9d948a'); // a stone peeking out
}
function mz_fence(x,y){
  mz_gravel(x,y);
  const ox=x*MZ_TS, oy=y*MZ_TS;
  const draw = () => {
    mzR(mzb,0,5,16,6,'#aab3bc');
    for(let i=0;i<16;i++) for(let j=6;j<10;j++) if((i+j)%2===0) mzR(mzb,i,j,1,1,'#76808a');
    mzR(mzb,0,5,16,1,'#4a4f55'); mzR(mzb,0,10,16,1,'#4a4f55');
    mzR(mzb,1,3,3,10,'#d9d6cf'); mzR(mzb,1,3,3,1,'#f2efe8'); // concrete foot
    mzR(mzb,2,4,1,8,'#3d4247');                        // post
  };
  if (x===0||x===MZ_W-1) mz_oriented(ox,oy,true,draw);
  if (y===0||y===MZ_H-1) mz_oriented(ox,oy,false,draw);
}
function mz_blocker(x,y){
  const ox=x*MZ_TS, oy=y*MZ_TS, c=mz_cell(x,y);
  const corridorHorizontal = mz_cell(x-1,y)!=='#' && mz_cell(x+1,y)!=='#';
  const vertical = corridorHorizontal; // line runs across the corridor
  mz_oriented(ox,oy,vertical,()=>{
    if(c==='T'){ // red/white tape between two posts
      mzR(mzb,0,6,3,4,'#3b3b3b'); mzR(mzb,13,6,3,4,'#3b3b3b');
      for(let i=3;i<13;i+=2) mzR(mzb,i,7,2,2,((i-3)/2)%2?'#ffffff':'#d7263d');
      for(let i=3;i<13;i+=2) mzR(mzb,i,11,2,1,((i-3)/2)%2?'#d7263d':'#ffffff');
      mzR(mzb,0,11,3,1,'#3b3b3b'); mzR(mzb,13,11,3,1,'#3b3b3b');
    } else if(c==='B'){ // barrier with lamp
      mzR(mzb,1,3,3,10,'#505050'); mzR(mzb,12,3,3,10,'#505050');
      for(let i=1;i<15;i+=3) mzR(mzb,i,6,3,4,((i-1)/3)%2?'#ffffff':'#d7263d');
      mzR(mzb,1,5,14,1,'#7a1020'); mzR(mzb,1,10,14,1,'#7a1020');
      mzR(mzb,7,3,2,2,'#ffd400'); mzR(mzb,7,3,1,1,'#fff6a8');
    } else if(c==='P'){ // nailed planks
      mzR(mzb,0,3,16,4,'#a8743a'); mzR(mzb,0,3,16,1,'#c99459'); mzR(mzb,0,6,16,1,'#7d5427');
      mzR(mzb,0,9,16,4,'#9a6631'); mzR(mzb,0,9,16,1,'#b8834a'); mzR(mzb,0,12,16,1,'#6f4a22');
      for(let k=0;k<12;k++) mzR(mzb,2+k,1+k,2,2,'#b5824a');
      [[2,4],[13,4],[2,10],[13,10]].forEach(([a,d])=>mzR(mzb,a,d,1,1,'#e0e0e0'));
    } else if(c==='C'){ // cones + chain
      for(let i=6;i<11;i++) mzR(mzb,i,8,1,1,i%2?'#d7263d':'#ffffff');
      mz_cone(mzb,3,8); mz_cone(mzb,12,8);
    }
  });
}
function mz_cone(c,cx,cy){
  mzR(c,cx-3,cy-3,7,7,'#2d2d2d');
  mzR(c,cx-2,cy-3,5,7,'#ff7a1a'); mzR(c,cx-3,cy-2,7,5,'#ff7a1a');
  mzR(c,cx-2,cy-2,5,5,'#ffffff'); mzR(c,cx-1,cy-1,3,3,'#ff7a1a'); mzR(c,cx,cy,1,1,'#ffc08a');
}
function mz_goalTile(x,y){ // a ladder up to the roof (it reaches over the fence above)
  const ox=x*MZ_TS, oy=y*MZ_TS;
  for (const yy of [oy - MZ_TS, oy]) {
    mzR(mzb,ox+3,yy,2,16,'#8a8f96'); mzR(mzb,ox+11,yy,2,16,'#8a8f96'); mzR(mzb,ox+3,yy,1,16,'#c0c6cc'); mzR(mzb,ox+11,yy,1,16,'#c0c6cc');
    for (let k = 2; k < 16; k += 4) { mzR(mzb,ox+5,yy+k,6,2,'#a3a9b0'); mzR(mzb,ox+5,yy+k,6,1,'#d4d9de'); }
  }
  mzR(mzb,ox+2,oy+14,12,2,'rgba(0,0,0,.25)');
}
function mz_entryTile(x,y){ // the entrance: an open gate in the fence, the leaf swung inwards
  const ox=x*MZ_TS, oy=y*MZ_TS;
  mzR(mzb,ox+5,oy-2,4,5,'#d9d6cf'); mzR(mzb,ox+6,oy-4,2,6,'#3d4247');
  mzR(mzb,ox+5,oy+13,4,5,'#d9d6cf'); mzR(mzb,ox+6,oy+12,2,6,'#3d4247');
  mzR(mzb,ox+8,oy+12,9,2,'#aab3bc'); mzR(mzb,ox+8,oy+12,9,1,'#4a4f55'); for (let i = 9; i < 17; i += 2) mzR(mzb,ox+i,oy+9,1,4,'#76808a');
  mzR(mzb,ox+8,oy+9,9,1,'#4a4f55');
}
function mz_startTile(x,y){
  const ox=x*MZ_TS, oy=y*MZ_TS;
  mzR(mzb,ox+3,oy+12,10,2,'#f5c400'); // painted start line
}

const mz_PROP_DRAW = {
  office(X,Y){
    mzR(mzb,X+2,Y+30,62,2,'rgba(0,0,0,.25)');
    mzR(mzb,X+1,Y+2,62,28,'#e9e6de'); mzR(mzb,X+1,Y+2,62,2,'#b9b5aa'); mzR(mzb,X+1,Y+28,62,2,'#a19d93');
    for(let i=4;i<62;i+=4) mzR(mzb,X+1+i,Y+4,1,24,'#d6d2c8');
    [6,49].forEach(wx=>{ mzR(mzb,X+wx,Y+10,10,8,'#5b7f9c'); mzR(mzb,X+wx+1,Y+11,8,6,'#8ec9ef'); mzR(mzb,X+wx+2,Y+12,2,1,'#fff'); });
    mzR(mzb,X+20,Y+12,8,16,'#7a8590'); mzR(mzb,X+26,Y+19,1,2,'#d9d9d9');
    mzR(mzb,X+31,Y+9,15,9,'#d7263d'); mzR(mzb,X+32,Y+10,13,7,'#ffffff'); mz_text(mzb,'S21',X+33,Y+11,'#d7263d');
  },
  crane(X,Y){
    mzR(mzb,X,Y+13,64,2,'rgba(0,0,0,.2)');
    mzR(mzb,X,Y+4,64,1,'#c99400'); mzR(mzb,X,Y+11,64,1,'#c99400');
    for(let i=0;i<64;i+=8){ mzR(mzb,X+i,Y+4,1,8,'#f2b705'); for(let k=0;k<8;k++) mzR(mzb,X+i+k,Y+4+k,1,1,'#f2b705'); }
    mzR(mzb,X,Y+3,9,10,'#9a9a9a'); mzR(mzb,X,Y+6,9,1,'#7a7a7a'); mzR(mzb,X,Y+9,9,1,'#7a7a7a');
    mzR(mzb,X+44,Y+3,5,10,'#3d3d3d'); mzR(mzb,X+46,Y+12,1,3,'#3d3d3d');
  },
  pit(X,Y){
    mzR(mzb,X+1,Y+1,46,30,'#6f7377');
    for(let i=1;i<46;i+=4){ mzR(mzb,X+i,Y+1,2,3,'#8b9095'); mzR(mzb,X+i,Y+28,2,3,'#8b9095'); }
    mzR(mzb,X+4,Y+4,40,24,'#5b3d22'); mzR(mzb,X+4,Y+4,40,3,'#3e2916');
    mzR(mzb,X+15,Y+14,20,10,'#3f6f8f'); mzR(mzb,X+14,Y+15,22,8,'#3f6f8f'); mzR(mzb,X+17,Y+16,6,1,'#7fb0cf'); mzR(mzb,X+26,Y+20,4,1,'#7fb0cf');
    mzR(mzb,X+6,Y+4,1,14,'#c9c9c9'); mzR(mzb,X+10,Y+4,1,14,'#c9c9c9');
    for(let j=6;j<18;j+=3) mzR(mzb,X+6,Y+j,5,1,'#c9c9c9');
  },
  sand(X,Y,w){
    mzR(mzb,X+2,Y+7,w-4,7,'#d4ad62'); mzR(mzb,X+4,Y+5,w-8,10,'#d4ad62');
    mzR(mzb,X+6,Y+6,Math.max(2,w-12),3,'#ead08f'); mzR(mzb,X+3,Y+13,w-6,2,'#b48f4c');
  },
  pallet(X,Y){
    mzR(mzb,X+2,Y+3,12,11,'#b5874e'); for(let j=5;j<14;j+=3) mzR(mzb,X+2,Y+j,12,1,'#8a6436');
    [[3,4],[8,4],[3,9],[8,9]].forEach(([a,d])=>{ mzR(mzb,X+a,Y+d,5,4,'#efeadf'); mzR(mzb,X+a,Y+d+3,5,1,'#cfc8b8'); });
  },
  mz_cone(X,Y){ mz_cone(mzb,X+8,Y+8); },
  craneBase(X,Y){
    mzR(mzb,X+2,Y+2,28,28,'#a7a39b'); mzR(mzb,X+2,Y+28,28,2,'#8c887f'); mzR(mzb,X+2,Y+2,28,1,'#c2beb5');
    mzR(mzb,X+9,Y+9,14,14,'#c99400'); mzR(mzb,X+10,Y+10,12,12,'#f2b705');
    for(let k=0;k<12;k++){ mzR(mzb,X+10+k,Y+10+k,1,1,'#b88a00'); mzR(mzb,X+21-k,Y+10+k,1,1,'#b88a00'); }
    [[4,4],[26,4],[4,26],[26,26]].forEach(([a,d])=>mzR(mzb,X+a,Y+d,2,2,'#6d6a64'));
  },
  mixer(X,Y){
    mzR(mzb,X+2,Y+4,2,4,'#222'); mzR(mzb,X+12,Y+4,2,4,'#222');
    mzR(mzb,X+4,Y+3,8,11,'#e46a2c'); mzR(mzb,X+3,Y+5,10,7,'#e46a2c');
    mzR(mzb,X+5,Y+6,6,1,'#b84e1a'); mzR(mzb,X+5,Y+9,6,1,'#b84e1a'); mzR(mzb,X+6,Y+2,4,2,'#3a2a20');
  },
  pipes(X,Y,w){
    const pipe=(y,c,hi,sh)=>{ mzR(mzb,X,y,w,5,c); mzR(mzb,X,y,w,1,hi); mzR(mzb,X,y+4,w,1,sh); for(let f=6;f<w;f+=16) mzR(mzb,X+f,y-1,2,7,sh); };
    pipe(Y+2,'#e0569b','#f59cc6','#a8306c'); // the famous pink groundwater pipes
    pipe(Y+9,'#4a7fd1','#8fb5f0','#2c5296');
  },
  containerBlue(X,Y,w){ mz_container(X,Y,w,'#2f5f9e','#1f4170','#5584c4'); },
  containerRed(X,Y,w){ mz_container(X,Y,w,'#a8322d','#74201c','#cc5650'); },
  loo(X,Y){
    mzR(mzb,X+4,Y+14,10,2,'rgba(0,0,0,.25)');
    mzR(mzb,X+3,Y+2,10,12,'#2b6cb0'); mzR(mzb,X+4,Y+3,8,8,'#3d86d6'); mzR(mzb,X+7,Y+5,2,2,'#e8e8e8'); mzR(mzb,X+3,Y+12,10,2,'#1f4f82');
  },
  rebar(X,Y,w){
    for(let j=0;j<5;j++) mzR(mzb,X+1,Y+4+j*2,w-2,1,j%2?'#8a3f22':'#a8522b');
    mzR(mzb,X+6,Y+3,1,10,'#444'); mzR(mzb,X+w-7,Y+3,1,10,'#444');
  },
  concretePipes(X,Y,w){
    for(let cx=X+8;cx<X+w;cx+=16){ const cy=Y+8;
      mzR(mzb,cx-4,cy-6,8,12,'#a3a09a'); mzR(mzb,cx-6,cy-4,12,8,'#a3a09a');
      mzR(mzb,cx-2,cy-4,4,8,'#4d4a45'); mzR(mzb,cx-4,cy-2,8,4,'#4d4a45'); mzR(mzb,cx-4,cy-6,8,1,'#c2beb6'); }
  },
  excavator(X,Y){
    mzR(mzb,X+4,Y+29,40,2,'rgba(0,0,0,.25)');
    mzR(mzb,X+4,Y+3,26,7,'#2b2b2b'); mzR(mzb,X+4,Y+22,26,7,'#2b2b2b');
    for(let i=5;i<30;i+=3){ mzR(mzb,X+i,Y+4,1,5,'#4a4a4a'); mzR(mzb,X+i,Y+23,1,5,'#4a4a4a'); }
    mzR(mzb,X+6,Y+8,22,16,'#f2b705'); mzR(mzb,X+6,Y+21,22,3,'#c99400'); mzR(mzb,X+6,Y+8,22,1,'#ffd95a');
    mzR(mzb,X+20,Y+10,7,12,'#d9a300');
    mzR(mzb,X+8,Y+10,10,9,'#2b2b2b'); mzR(mzb,X+9,Y+11,8,7,'#7fc8f8'); mzR(mzb,X+10,Y+12,3,1,'#ffffff');
    mzR(mzb,X+27,Y+13,14,5,'#c99400'); mzR(mzb,X+27,Y+14,14,3,'#f2b705');
    mzR(mzb,X+39,Y+6,5,16,'#c99400'); mzR(mzb,X+40,Y+7,3,14,'#f2b705');
    mzR(mzb,X+37,Y+20,10,7,'#5a5a5a'); mzR(mzb,X+37,Y+26,10,1,'#3a3a3a');
    for(let t=38;t<47;t+=3) mzR(mzb,X+t,Y+27,1,2,'#9a9a9a');
  },
};
function mz_container(X,Y,w,col,dark,light){
  mzR(mzb,X+2,Y+14,w-3,2,'rgba(0,0,0,.25)');
  mzR(mzb,X+1,Y+2,w-2,12,col); mzR(mzb,X+1,Y+2,w-2,1,light); mzR(mzb,X+1,Y+13,w-2,1,dark);
  for(let i=3;i<w-4;i+=3) mzR(mzb,X+1+i,Y+3,1,10,dark);
}

function mz_placeProps(){
  const free = new Set();
  for(let y=1;y<MZ_H-1;y++) for(let x=1;x<MZ_W-1;x++) if(mz_cell(x,y)==='#') free.add(x+','+y);
  const fits=(x,y,w,h)=>{ for(let j=0;j<h;j++) for(let i=0;i<w;i++) if(!free.has((x+i)+','+(y+j))) return false; return true; };
  const counts={}, placed=[];
  for(let y=1;y<MZ_H-1;y++) for(let x=1;x<MZ_W-1;x++){
    if(!free.has(x+','+y)) continue;
    if(mz_rnd(x,y,99)<0.15) { free.delete(x+','+y); continue; } // leave some plain mz_gravel
    const near=(t)=>placed.some(([pt,px,py])=>pt===t && Math.abs(px-x)<8 && Math.abs(py-y)<6);
    const opts = MZ_PROPS.filter(([t,w,h,,max])=>(counts[t+w]||0)<max && fits(x,y,w,h) && !(w*h>=3 && near(t)));
    if(!opts.length) continue;
    const total = opts.reduce((s,o)=>s+o[3]*o[1]*o[2],0);
    let r = mz_rnd(x,y,7)*total, pick=opts[0];
    for(const o of opts){ r-=o[3]*o[1]*o[2]; if(r<=0){ pick=o; break; } }
    const [t,w,h]=pick;
    counts[t+w]=(counts[t+w]||0)+1;
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) free.delete((x+i)+','+(y+j));
    placed.push([t,x,y,w,h]);
  }
  return placed;
}

function mz_buildBackground(){
  for(let y=0;y<MZ_H;y++) for(let x=0;x<MZ_W;x++){
    const c=mz_cell(x,y);
    if(c==='#'){ mz_isBorder(x,y) ? mz_fence(x,y) : mz_gravel(x,y); }
    else { mz_dirt(x,y); if(mz_isBlocker(x,y)) mz_blocker(x,y); if(c==='G') mz_goalTile(x,y); if(c==='S') mz_startTile(x,y); if(c==='E') mz_entryTile(x,y); }
  }
  for(const [type,tx,ty,tw] of mz_placeProps()) mz_PROP_DRAW[type](tx*MZ_TS,ty*MZ_TS,tw*MZ_TS);
}

function mz_drawGuard(c,px,py,face,frame,moving){
  c.save();
  c.translate(px,py);
  if(face==='left'){ c.translate(16,0); c.scale(-1,1); }
  const step = moving ? frame : 0;
  mzR(c,3,13,10,2,'rgba(0,0,0,.3)');
  mzR(c,5,11+(step?1:0),2,3-(step?1:0),'#1b1d22'); mzR(c,9,11+(step?0:1),2,3-(step?0:1),'#1b1d22');
  mzR(c,4,5,8,7,'#262a33'); mzR(c,4,5,8,1,'#3a404c');            // black uniform
  mzR(c,5,8,6,1,'#e9e9e9');                                       // SECURITY strip
  mzR(c,9,6,1,1,'#ffd400');                                       // badge
  mzR(c,3,6+(step?1:0),1,4,'#262a33'); mzR(c,12,6+(step?0:1),1,4,'#262a33');
  mzR(c,12,10+(step?0:1),2,1,'#9aa1a8'); mzR(c,14,10+(step?0:1),1,1,'#fff6a8'); // torch
  mzR(c,5,2,6,4,'#e0ac69');
  if(face==='down'){ mzR(c,6,4,1,1,'#222'); mzR(c,9,4,1,1,'#222'); mzR(c,6,3,4,1,'#5a3b1e'); }
  if(face==='left'||face==='right'){ mzR(c,9,4,1,1,'#222'); mzR(c,11,4,1,1,'#e0ac69'); }
  mzR(c,4,0,8,2,'#1b1d22'); mzR(c,4,2,9,1,'#111318');               // cap + peak
  c.restore();
}

function mz_drawPlayer(c,px,py,face,frame,moving){
  c.save();
  c.translate(px,py);
  if(face==='left'){ c.translate(16,0); c.scale(-1,1); }
  const step = moving ? frame : 0;
  mzR(c,4,13,8,2,'rgba(0,0,0,.28)');
  mzR(c,5,11+(step?1:0),2,3-(step?1:0),'#2d4a8a'); mzR(c,9,11+(step?0:1),2,3-(step?0:1),'#2d4a8a');
  mzR(c,5,14,2,1,'#3b2a1a'); mzR(c,9,14,2,1,'#3b2a1a');
  mzR(c,4,6,8,6,'#ff7a1a'); mzR(c,4,9,8,1,'#e8f0f0');
  mzR(c,3,7+(step?1:0),1,3,'#ff7a1a'); mzR(c,12,7+(step?0:1),1,3,'#ff7a1a');
  mzR(c,3,10+(step?1:0),1,1,'#f1c27d'); mzR(c,12,10+(step?0:1),1,1,'#f1c27d');
  mzR(c,5,3,6,4,'#f1c27d');
  if(face==='down'){ mzR(c,6,5,1,1,'#222'); mzR(c,9,5,1,1,'#222'); }
  if(face==='left'||face==='right'){ mzR(c,9,5,1,1,'#222'); mzR(c,11,5,1,1,'#f1c27d'); }
  mzR(c,4,1,8,3,'#ffd400'); mzR(c,3,3,10,1,'#e6b800'); mzR(c,6,1,2,1,'#fff38a');
  c.restore();
}


/* ---------- the level ---------- */
const MZ_DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const MZ_NAME = (dx, dy) => dx > 0 ? 'right' : dx < 0 ? 'left' : dy < 0 ? 'up' : 'down';
function mzBuild() { if (mz_bg) return; mz_bg = document.createElement('canvas'); mz_bg.width = MZ_W * MZ_TS; mz_bg.height = MZ_H * MZ_TS; mzb = mz_bg.getContext('2d'); mz_buildBackground(); mzSnowify(); }
/* winter: snow caps on every prop, fence and barrier (where something stands up from the ground), the gravel snowed in,
   trampled snow on the paths and snowbanks along their edges */
function mzSnowify() {
  // snow caps: wherever a prop, fence or barrier stands up from the snow, its top edge gets a cap; snowbanks along the paths
  const W = mz_bg.width, H = mz_bg.height, im = mzb.getImageData(0, 0, W, H), d = im.data;
  const SNOW = ['#eef2f7', '#dfe7f0', '#f8fafc', '#9d948a'].map(h => parseInt(h.slice(1), 16));
  const col = i => (d[i * 4] << 16) | (d[i * 4 + 1] << 8) | d[i * 4 + 2];
  const snow = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) snow[i] = SNOW.includes(col(i)) ? 1 : 0;
  const put = (x, y, h) => { const i = (y * W + x) * 4, v = parseInt(h.slice(1), 16); d[i] = v >> 16; d[i + 1] = (v >> 8) & 255; d[i + 2] = v & 255; d[i + 3] = 255; };
  for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x; if (snow[i] || !snow[i - W]) continue;
    const tx = x / MZ_TS | 0, ty = y / MZ_TS | 0; if (mz_walkable(tx, ty)) continue; // only on things standing in the snow
    put(x, y, '#f7f9fc'); if (y + 1 < H && !snow[i + W] && mz_rnd(x, y, 3) < 0.6) put(x, y + 1, '#dfe7f0');
  }
  for (let ty = 0; ty < MZ_H; ty++) for (let tx = 0; tx < MZ_W; tx++) { // snowbanks: an uneven white rim where a path meets the snow
    if (!mz_walkable(tx, ty)) continue; const ox = tx * MZ_TS, oy = ty * MZ_TS;
    for (let k = 0; k < MZ_TS; k++) {
      const a = 1 + (mz_rnd(tx * 16 + k, ty, 11) < 0.45 ? 1 : 0);
      if (!mz_walkable(tx, ty - 1)) for (let j = 0; j < a; j++) put(ox + k, oy + j, j ? '#dfe7f0' : '#f4f7fb');
      if (!mz_walkable(tx, ty + 1)) for (let j = 0; j < a; j++) put(ox + k, oy + MZ_TS - 1 - j, j ? '#dfe7f0' : '#f4f7fb');
      if (!mz_walkable(tx - 1, ty)) for (let j = 0; j < a; j++) put(ox + j, oy + k, j ? '#dfe7f0' : '#f4f7fb');
      if (!mz_walkable(tx + 1, ty)) for (let j = 0; j < a; j++) put(ox + MZ_TS - 1 - j, oy + k, j ? '#dfe7f0' : '#f4f7fb');
    }
  }
  mzb.putImageData(im, 0, 0);
}
function mzStart() {
  mzBuild(); story.place = 'station'; setQSig('#'); setNear(null); story.think = 0; try { $('think').hidden = true; } catch (e) {}
  story.recording = null; try { $('rec').hidden = true; } catch (e) {}
  story.mg = { mz: true, phase: 'play', t: 0, pops: [] }; mzReset(story.mg);
}
function mzReset(m) { // (also after being caught) the player walks in through the gate at the bottom left
  m.P = { fx: MZ_START_X(), fy: MZ_START_Y(), tx: MZ_START_X(), ty: MZ_START_Y(), t: 0, dx: 0, dy: -1, moving: false, face: 'right', anim: 0 };
  m.bolts = mz_reachable(); m.bolts.delete(mz_START.x + ',' + mz_START.y); m.bolts.delete(mz_GOAL.x + ',' + mz_GOAL.y); m.total = m.bolts.size;
  m.trail = []; m.el = 0; m.started = false; m.Gs = MZ_GUARDS.map(g => ({ ...g, gi: 0, shown: false, x: 0, y: 0, face: 'right', moving: false, anim: 0 })); m.G = m.Gs[0]; m.gShown = false;
  m.bumpCd = {}; m.phase = 'enter'; m.wt = 0; m.camY = mzCamTarget(m);
  noiseHit(0.25, 0.04, 700, 3); // the gate creaks
}
const MZ_START_X = () => mz_START.x, MZ_START_Y = () => mz_START.y;
function mzHeldList() { return ['up', 'down', 'left', 'right'].filter(d => down(d)); }
// one direction from what is held: while moving, a held turn that is open wins (the original's cornering help); else the current one
function mzHeld(m) {
  const hs = mzHeldList(); if (!hs.length) return null; if (hs.length === 1) return hs[0];
  const P = m.P, cur = MZ_NAME(P.dx, P.dy);
  const turn = hs.find(d => d !== cur && mz_walkable(P.fx + MZ_DIRS[d][0], P.fy + MZ_DIRS[d][1])); if (turn) return turn;
  return hs.includes(cur) ? cur : hs[0];
}
function mzPx(m) { if (m.phase === 'win') { const k = Math.min(1, Math.max(0, m.wt - 0.15) / 1.3); return { x: mz_GOAL.x * MZ_TS, y: (mz_GOAL.y - k * 2.2) * MZ_TS }; } if (m.phase === 'enter') { const k = Math.min(1, m.wt / 0.7); return { x: (-1 + 2 * k) * MZ_TS, y: mz_START.y * MZ_TS }; } const P = m.P; return { x: (P.fx + (P.tx - P.fx) * P.t) * MZ_TS, y: (P.fy + (P.ty - P.fy) * P.t) * MZ_TS }; }
function mzCamTarget(m) { const vh = Math.min(VH, MZ_H * MZ_TS); /* the whole screen (Dec 8; was at most 232 px) */ return Math.max(0, Math.min(MZ_H * MZ_TS - vh, mzPx(m).y + 8 - vh / 2)); }
function mzPop(m, label, x, y) { m.pops.push({ l: label, x: x * MZ_TS + 8, y: y * MZ_TS + 2, t: 0 }); }
function mzBump(m, x, y) {
  if (!mz_isBlocker(x, y)) return; const k = x + ',' + y;
  if ((m.bumpCd[k] || 0) > m.t) return; m.bumpCd[k] = m.t + 0.9;
  mzPop(m, tr({ en: 'Blocked!', de: 'Gesperrt!' }), x, y); clack(0, 0.07); tone(165, 0.08, 'triangle', 0.04); // a soft clunk against the barrier
}
function mzStep() { noiseHit(0.03, 0.02, 1800, 1); } // a soft crunch in the snow
function mzArrive(m, x, y) {
  if (m.bolts.delete(x + ',' + y)) { tone(988, 0.05, 'triangle', 0.03); tone(1319, 0.07, 'triangle', 0.03, 0.05); } // like the bells in the market
  else mzStep();
  if (mz_cell(x, y) === 'G') mzWin(m);
}
function mzMove(m, dt) {
  const P = m.P, want = mzHeld(m);
  if (!P.moving) {
    if (want) { const [wx, wy] = MZ_DIRS[want]; P.face = want;
      if (mz_walkable(P.fx + wx, P.fy + wy)) { P.dx = wx; P.dy = wy; P.tx = P.fx + wx; P.ty = P.fy + wy; P.t = 0; P.moving = true; } else mzBump(m, P.fx + wx, P.fy + wy); }
  } else {
    if (want) { const [wx, wy] = MZ_DIRS[want]; if (wx === -P.dx && wy === -P.dy) { [P.fx, P.tx] = [P.tx, P.fx]; [P.fy, P.ty] = [P.ty, P.fy]; P.t = 1 - P.t; P.dx = wx; P.dy = wy; P.face = want; } }
    P.t += MZ_SPEED * dt;
    while (P.moving && P.t >= 1) {
      const left = P.t - 1; P.fx = P.tx; P.fy = P.ty; mzArrive(m, P.fx, P.fy); if (m.phase !== 'play') return;
      const w = mzHeld(m), stop = () => { P.moving = false; P.t = 0; P.tx = P.fx; P.ty = P.fy; };
      if (!w) { stop(); break; }
      const [ax, ay] = MZ_DIRS[w];
      if (mz_walkable(P.fx + ax, P.fy + ay)) { P.dx = ax; P.dy = ay; }
      else { mzBump(m, P.fx + ax, P.fy + ay); const cur = MZ_NAME(P.dx, P.dy); if (!(down(cur) && mz_walkable(P.fx + P.dx, P.fy + P.dy))) { stop(); break; } }
      P.tx = P.fx + P.dx; P.ty = P.fy + P.dy; P.t = left; P.face = MZ_NAME(P.dx, P.dy);
    }
  }
  if (P.moving) P.anim += dt;
}
/* four guards: the first walks your footsteps 2 s behind you (he is the only one who can catch you); three colleagues come in
   through the gate later (after 4.5, 7 and 9.5 s) and walk your whole route from the start. They make it feel more and more
   crowded, but they are always further behind on the same path, so the actual danger stays the same. */
const MZ_GUARDS = [
  { delay: 2, shout: { en: 'Halt!', de: 'Halt!' } }, { delay: 4.5, shout: { en: 'Stop!', de: 'Stopp!' } },
  { delay: 7, shout: { en: 'Hey, you!', de: 'He, du!' } }, { delay: 9.5, shout: { en: 'Permit?!', de: 'Genehmigung?!' } }
];
function mzGuard(m, dt) {
  for (const G of m.Gs) {
    const target = m.el - G.delay; if (target < 0) continue;
    while (G.gi < m.trail.length - 1 && m.trail[G.gi + 1].t <= target) G.gi++;
    const s = m.trail[G.gi]; if (!s) continue;
    G.moving = Math.hypot(s.x - G.x, s.y - G.y) > 0.01 && G.shown; G.x = s.x; G.y = s.y; G.face = s.face; if (G.moving) G.anim += dt;
    if (!G.shown) { G.shown = true; if (G === m.G) m.gShown = true; mzPop(m, tr(G.shout), mz_START.x, mz_START.y); sweep(1700, 2300, 0.16, 'sine', 0.035, 0); sweep(1700, 2300, 0.22, 'sine', 0.035, 0.24); } // the whistle
  }
  // keep the trail as long as the last guard still needs it
  const need = Math.min(...m.Gs.map(G => G.gi));
  if (need > 600) { m.trail.splice(0, need); for (const G of m.Gs) G.gi -= need; }
  const p = mzPx(m), G = m.G; if (G.shown && Math.hypot(p.x - G.x, p.y - G.y) < 10) mzCaught(m);
}
function mzCaught(m) {
  m.phase = 'caught'; m.wt = 0; tone(180, 0.14, 'sawtooth', 0.045); tone(130, 0.2, 'sawtooth', 0.04, 0.1); // the game's hurt sound
  toast(tr({ en: 'Caught by security! “No hard hat access without a permit!” Back to the start.', de: 'Vom Sicherheitsdienst erwischt! „Kein Zutritt ohne Genehmigung!“ Zurück zum Start.' }), 3.2);
}
function mzWin(m) {
  m.phase = 'win'; m.wt = 0; m.P.face = 'up'; m.P.anim = 0; tone(784, 0.1, 'triangle', 0.05); tone(1047, 0.1, 'triangle', 0.05, 0.1); tone(1319, 0.25, 'triangle', 0.05, 0.2); // like finding the trumpet
  const left = m.bolts.size;
  toast(tr(left === 0 ? { en: 'Up the ladder to the roof! Every single bolt accounted for.', de: 'Die Leiter rauf aufs Dach! Jede einzelne Schraube eingesammelt.' }
    : { en: 'Up the ladder to the roof! ' + left + ' bolt' + (left === 1 ? '' : 's') + ' left lying around. Someone will find ' + (left === 1 ? 'it' : 'them') + ' in 2035.', de: 'Die Leiter rauf aufs Dach! ' + left + (left === 1 ? ' Schraube bleibt' : ' Schrauben bleiben') + ' liegen. Die findet jemand 2035.' }), 3.4);
}
function mzUpdate(dt) {
  const m = story.mg; if (!m) return;
  dt = Math.min(dt, 0.05); story.t += dt; m.t += dt;
  if (story.fadeDir > 0) { story.fade = Math.min(1, story.fade + dt * 4.5); if (story.fade >= 1) { const cb = story.fadeCb; story.fadeCb = null; story.fadeDir = -1; if (cb) cb(); } }
  else if (story.fadeDir < 0) { story.fade = Math.max(0, story.fade - dt * 4.5); if (story.fade <= 0) story.fadeDir = 0; }
  if (!story.mg || story.mg !== m) return;
  if (story.toast > 0) { story.toast -= dt; if (story.toast <= 0) { const t = $('toast'); t.classList.add('off'); setTimeout(() => { if (story.toast <= 0) t.hidden = true; }, 650); } }
  tickDialog(dt); if (useEdge) { setUseEdge(false); if (dlg.open) advance(); }
  m.pops = m.pops.filter(q => (q.t += dt) < 0.85);
  if (m.phase === 'enter') { m.wt += dt; m.P.anim += dt; if (Math.floor(m.wt * 9) !== Math.floor((m.wt - dt) * 9) && Math.floor(m.wt * 9) % 2) mzStep(); if (m.wt >= 0.7) { m.phase = 'play'; m.wt = 0; m.P.anim = 0; noiseHit(0.05, 0.08, 900, 2); } return; } // walks in, the gate clunks shut
  if (m.phase === 'caught') { m.wt += dt; if (m.wt > 1.6) mzReset(m); return; }
  if (m.phase === 'win') { // climbing the ladder (rung by rung), then on to the roof
    const was = m.wt; m.wt += dt; m.P.anim += dt;
    if (m.wt > 0.15 && m.wt < 1.45 && Math.floor(m.wt * 6) !== Math.floor(was * 6)) tone(1250 + (Math.floor(m.wt * 6) % 2) * 160, 0.035, 'triangle', 0.02);
    if (m.wt > 1.6 && story.fadeDir === 0) { story.fadeDir = 1; story.fadeCb = tgStart; } return;
  }
  if (!m.started && mzHeld(m)) m.started = true;
  mzMove(m, dt); if (m.phase !== 'play' || !m.started) return;
  m.el += dt; const p = mzPx(m); m.trail.push({ t: m.el, x: p.x, y: p.y, face: m.P.face, moving: m.P.moving });
  mzGuard(m, dt);
}
function mzRender() {
  const m = story.mg; if (!m || !mz_bg) return;
  let ox = Math.floor((VW - MZ_W * MZ_TS) / 2);
  if (ox < 0) ox = Math.round(Math.max(VW - MZ_W * MZ_TS, Math.min(0, VW / 2 - mzPx(m).x - 8))); // narrower than the maze (upright phones): follow the player sideways
  m.camY += (mzCamTarget(m) - m.camY) * Math.min(1, 0.016 * 8 * 2);
  const cy = Math.round(m.camY), vh = VH;
  ctx.fillStyle = '#2b2233'; ctx.fillRect(0, 0, VW, VH);
  ctx.drawImage(mz_bg, 0, cy, MZ_W * MZ_TS, Math.min(vh, MZ_H * MZ_TS - cy), ox, 0, MZ_W * MZ_TS, Math.min(vh, MZ_H * MZ_TS - cy));
  ctx.save(); ctx.translate(ox, -cy);
  for (const k of m.bolts) { const [x, y] = k.split(','), bx = x * MZ_TS + 7, by = y * MZ_TS + 7; if (by < cy - 16 || by > cy + vh + 16) continue;
    mzR(ctx, bx - 1, by, 4, 2, '#9aa1a8'); mzR(ctx, bx, by - 1, 2, 4, '#9aa1a8'); mzR(ctx, bx, by, 2, 2, '#dfe4e8'); mzR(ctx, bx + 1, by + 1, 1, 1, '#5f666d'); }
  ctx.globalAlpha = 0.35 + 0.35 * Math.sin(m.t * 5); const gx = mz_GOAL.x * MZ_TS, gy = mz_GOAL.y * MZ_TS;
  mzR(ctx, gx, gy, 16, 1, '#ffe14d'); mzR(ctx, gx, gy + 15, 16, 1, '#ffe14d'); mzR(ctx, gx, gy, 1, 16, '#ffe14d'); mzR(ctx, gx + 15, gy, 1, 16, '#ffe14d'); ctx.globalAlpha = 1;
  // THE WAY OUT, impossible to miss: a golden beam rising from the ladder, sparkles, a bouncing arrow and a sign 'TO THE ROOF'
  { const lx = mz_GOAL.x * MZ_TS, ly = mz_GOAL.y * MZ_TS, pulse = 0.5 + 0.5 * Math.sin(m.t * 3);
    for (let i = 0; i < 6; i++) { ctx.globalAlpha = (0.10 + 0.08 * pulse) * (1 - i / 6); ctx.fillStyle = '#ffe14d'; ctx.fillRect(lx + 4 - i, ly - 16 - i * 10, 8 + i * 2, 32 + i * 10); }
    ctx.globalAlpha = 1;
    if (!RM) for (let i = 0; i < 6; i++) { const k = (m.t * 0.6 + i / 6) % 1; ctx.globalAlpha = Math.sin(k * Math.PI); mzR(ctx, lx + 3 + ((i * 5) % 10), Math.round(ly + 10 - k * 34), 1, 1, '#fff6c0'); mzR(ctx, lx + 3 + ((i * 5) % 10), Math.round(ly + 9 - k * 34), 1, 3, 'rgba(255,240,170,.6)'); }
    ctx.globalAlpha = 1;
    const bob = RM ? 0 : Math.round(Math.sin(m.t * 5) * 2), ax = lx + 8, ay = ly + 19 + bob; // a big arrow on the snow just below the ladder, pointing up at it
    for (let i = 0; i < 6; i++) { mzR(ctx, ax - 1 - i, ay + i, 2 + i * 2, 1, '#ffe14d'); mzR(ctx, ax - 2 - i, ay + i, 1, 1, '#3a2a3c'); mzR(ctx, ax + 1 + i, ay + i, 1, 1, '#3a2a3c'); }
    mzR(ctx, ax - 7, ay + 6, 14, 1, '#3a2a3c'); mzR(ctx, ax - 3, ay + 6, 6, 7, '#3a2a3c'); mzR(ctx, ax - 2, ay + 6, 4, 6, '#ffe14d');
    const sg = tr({ en: 'To the roof', de: 'Zum Dach' }), sw = arcTextW(sg, 1), sx = lx + 18, sy = ly + 2; // a little wooden sign beside it
    mzR(ctx, sx - 2, sy - 2, sw + 4, 9, '#7d5545'); mzR(ctx, sx - 1, sy - 1, sw + 2, 7, '#c19478'); mzR(ctx, sx + Math.round(sw / 2), sy + 7, 1, 6, '#7d5545');
    arcText(ctx, sg, sx, sy, '#3a2a3c', 1); }
  const p = mzPx(m), G = m.G;
  const dP = () => { const dir = { up: 'u', down: 'd', left: 'l', right: 'r' }[m.P.face] || 'u', mv = m.P.moving || m.phase === 'enter' || (m.phase === 'win' && m.wt > 0.15 && m.wt < 1.45);
    const pose = mv ? (m.phase === 'win' ? (Math.floor(m.P.anim * 6) % 2 ? 'walk1' : 'walk3') : ['stand', 'walk1', 'stand', 'walk3'][Math.floor(m.P.anim * 9) % 4]) : 'stand', fx = Math.round(p.x) + 8, fy = Math.round(p.y) + 14;
    ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.fillRect(fx - 5, fy - 1, 10, 3); ctx.drawImage(FR[dir][pose], fx - 9, fy - 25); };
  const who = m.Gs.filter(g => g.shown).map(g => ({ y: g.y, f: () => mz_drawGuard(ctx, Math.round(g.x), Math.round(g.y), g.face, Math.floor(g.anim * 8) % 2, g.moving) }));
  who.push({ y: p.y + 0.5, f: dP }); who.sort((a, b) => a.y - b.y).forEach(w => w.f());
  for (const q of m.pops) { const s = q.l, w = arcTextW(s, 1); ctx.globalAlpha = Math.min(1, 2 * (1 - q.t / 0.85)); ctx.fillStyle = 'rgba(13,12,24,.75)'; ctx.fillRect(Math.round(q.x - w / 2 - 2), Math.round(q.y - 9 - q.t * 8), w + 4, 9); arcText(ctx, s, Math.round(q.x - w / 2), Math.round(q.y - 7 - q.t * 8), '#fff6e6', 1); ctx.globalAlpha = 1; }
  ctx.restore();
  // the guard is close: a red pulse at the edges
  if (m.gShown && m.phase === 'play') { const d = Math.min(...m.Gs.filter(g => g.shown).map(g => Math.hypot(p.x - g.x, p.y - g.y))) / MZ_TS;
    if (d < 4) { ctx.globalAlpha = (1 - d / 4) * (0.45 + 0.25 * Math.sin(m.t * 12)); ctx.fillStyle = '#d7263d'; ctx.fillRect(0, 0, VW, 3); ctx.fillRect(0, VH - 3, VW, 3); ctx.fillRect(0, 0, 3, VH); ctx.fillRect(VW - 3, 0, 3, VH); ctx.globalAlpha = 1; } }
  // the ladder is up there: an arrow with a label at the top, straight above the ladder, whenever it is off screen
  if (cy > 0 && m.phase !== 'win') { const ax = ox + mz_GOAL.x * MZ_TS + 8 - 4, lab = tr({ en: 'Ladder', de: 'Leiter' }), lw = arcTextW(lab, 1), b2 = RM ? 0 : Math.round(Math.sin(m.t * 5) * 1.5);
    ctx.globalAlpha = 0.75 + 0.25 * Math.sin(m.t * 4); for (let i = 0; i < 5; i++) { mzR(ctx, ax + i, 3 + (4 - i) + b2, 2, 2, '#ffe14d'); mzR(ctx, ax + 8 - i, 3 + (4 - i) + b2, 2, 2, '#ffe14d'); }
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(13,12,24,.75)'; ctx.fillRect(ax + 5 - Math.round(lw / 2) - 3, 11, lw + 6, 9); arcText(ctx, lab, ax + 5 - Math.round(lw / 2), 13, '#ffe14d', 1); }
  // bolts counter, top right
  { const s = tr({ en: 'Bolts', de: 'Schrauben' }) + ' ' + (m.total - m.bolts.size) + '/' + m.total, w = arcTextW(s, 1); const bx = VW - w - 8; ctx.fillStyle = 'rgba(13,12,24,.7)'; ctx.fillRect(bx - 4, 20, w + 8, 11); arcText(ctx, s, bx, 23, '#fff6e6', 1); } // top centre, under the 'site goes on' arrow (the ladder is top right)
  drawSnow();
  if (story.fade > 0) { ctx.globalAlpha = Math.min(1, story.fade); ctx.fillStyle = INK; ctx.fillRect(0, 0, VW, VH); ctx.globalAlpha = 1; }
}
/* ==========================================================================================
   RHYTHM RECORDINGS (Nov 10): the arrow game from the market trumpet, also for the church bells, the bird at the top of the
   tree and the sounds on the station roof. Same rules as the trumpet: press the arrow when it reaches the gold frame; a miss
   means 'Once more!' (after 3 tries the tempo gets gentler). Hitting a note plays it on the place's own instrument.
   startRecord() starts it for these ids inside a mission; finishing the tune ends the recording (R.dur = 0, the mission's
   own recording tick then calls finishRecord). The strip is drawn centred at the top; the quest card is hidden meanwhile and
   the instruction is shown under the strip during the count-in.
   ========================================================================================== */

registerMinigame({ key: 'mz', update: mzUpdate, render: mzRender, pad: () => 'race', audio: 'station_maze' }); // the normal zoom and screen (Dec 8: no minVW / maxVH); narrow screens follow the player sideways (mzRender) // the joystick in 4 directions, no action buttons
registerMission('station', startStationRun); // the maze first, its goal leads up to the roof (climb.js)
