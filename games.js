"use strict";
/* Star 小游戏：纯本地。蛇 rAF 插值 / 2048 transform 滑动 / 翻牌 3D。只动 transform/opacity。 */
(function (global) {
  function SnakeGame(size, rand){this.size=size||16;this.rand=rand||Math.random;
    this.obstacles=[];this.reset();}
  /* 障碍模式：固定砖块阵（避开出生行），撞砖死；默认关，老玩法不变 */
  SnakeGame.prototype.setObstacles=function(on){
    if(!on){this.obstacles=[];return;}
    var n=this.size,q=Math.floor(n/4),t=n-1-q;
    this.obstacles=[{x:q,y:q},{x:q,y:q+1},{x:t,y:t},{x:t,y:t-1},
      {x:t,y:q},{x:q,y:t}];};
  SnakeGame.prototype.reset=function(){var c=Math.floor(this.size/2);
    this.snake=[{x:c,y:c},{x:c-1,y:c},{x:c-2,y:c}];this.dir={x:1,y:0};
    this.queue=[];this.score=0;this.alive=true;this.ate=false;this.eaten=0;this.bonus=null;this.bonusLeft=0;this.ateBonus=false;
    this.deathReason=null;this.placeFood();};
  SnakeGame.prototype.placeFood=function(){var free=[];
    for(var y=0;y<this.size;y++)for(var x=0;x<this.size;x++)
      if(!this.snake.some(function(s){return s.x===x&&s.y===y;})&&
         !this.obstacles.some(function(s){return s.x===x&&s.y===y;}))free.push({x:x,y:y});
    this.food=free.length?free[Math.floor(this.rand()*free.length)]:null;};
  SnakeGame.prototype.placeBonus=function(){var free=[];
    for(var y=0;y<this.size;y++)for(var x=0;x<this.size;x++)
      if(!this.snake.some(function(s){return s.x===x&&s.y===y;})&&
         !this.obstacles.some(function(s){return s.x===x&&s.y===y;})&&
         !(this.food&&this.food.x===x&&this.food.y===y))free.push({x:x,y:y});
    this.bonus=free.length?free[Math.floor(this.rand()*free.length)]:null;
    this.bonusLeft=this.bonus?40:0;};
  SnakeGame.prototype.setDir=function(x,y){
    var last=this.queue.length?this.queue[this.queue.length-1]:this.dir;
    if((last.x===-x&&last.y===-y)||(last.x===x&&last.y===y))return;
    if(this.queue.length<3)this.queue.push({x:x,y:y});};
  SnakeGame.prototype.step=function(){this.ate=false;this.ateBonus=false;if(!this.alive)return false;
    if(this.queue.length)this.dir=this.queue.shift();
    var head={x:(this.snake[0].x+this.dir.x+this.size)%this.size,
      y:(this.snake[0].y+this.dir.y+this.size)%this.size}; /* 穿墙 wrap，只有撞自己才死 */
    var eating=this.food&&head.x===this.food.x&&head.y===this.food.y;
    var eatingBonus=this.bonus&&head.x===this.bonus.x&&head.y===this.bonus.y;
    var body=(eating||eatingBonus)?this.snake:this.snake.slice(0,-1);
    if(this.obstacles.some(function(s){return s.x===head.x&&s.y===head.y;})){
      this.alive=false;this.deathReason="obstacle";return false;}
    if(body.some(function(s){return s.x===head.x&&s.y===head.y;})){
      this.alive=false;this.deathReason="self";return false;}
    this.snake.unshift(head);
    if(eating){this.score+=10;this.ate=true;this.eaten++;this.placeFood();
      if(this.eaten%5===0&&!this.bonus)this.placeBonus();}
    else if(eatingBonus){this.score+=50;this.ate=true;this.ateBonus=true;
      this.bonus=null;this.bonusLeft=0;}
    else this.snake.pop();
    if(this.bonus&&!eatingBonus&&!eating){this.bonusLeft--;
      if(this.bonusLeft<=0){this.bonus=null;this.bonusLeft=0;}}
    return true;};
  SnakeGame.prototype.interval=function(){return snakeInterval(this.score,"normal");};
  /* 速度档：慢/标准/快只缩放步进间隔，分数越高越快的曲线不变 */
  var SNAKE_SPEEDS={slow:1.45,normal:1,fast:0.68};
  function snakeInterval(score,speed){
    var k=Object.prototype.hasOwnProperty.call(SNAKE_SPEEDS,speed)
      ?SNAKE_SPEEDS[speed]:1;
    return Math.max(45,Math.round(Math.max(70,180-(score||0))*k));}

  function slideRow(row){var vals=row.filter(function(v){return v!==0;}),out=[],gain=0;
    for(var i=0;i<vals.length;i++){
      if(vals[i]===vals[i+1]){out.push(vals[i]*2);gain+=vals[i]*2;i++;}
      else out.push(vals[i]);}
    while(out.length<row.length)out.push(0);
    return{row:out,gain:gain};}
  function plan2048(tiles,dir){var moves=[],survivors=[],gain=0,moved=false;
    for(var line=0;line<4;line++){
      var inLine=tiles.filter(function(t){return(dir===0||dir===1)?t.y===line:t.x===line;})
        .sort(function(a,b){return dir===0?a.x-b.x:dir===1?b.x-a.x:dir===2?a.y-b.y:b.y-a.y;});
      var slots=[];
      inLine.forEach(function(t){var last=slots[slots.length-1];
        if(last&&!last.merged&&last.v===t.v){
          last.merged=true;last.v=t.v*2;gain+=last.v;moved=true;
          moves.push({id:t.id,toX:last.x,toY:last.y,mergeInto:last.tile.id});
        }else{var idx=slots.length,tx,ty;
          if(dir===0){tx=idx;ty=line;}else if(dir===1){tx=3-idx;ty=line;}
          else if(dir===2){tx=line;ty=idx;}else{tx=line;ty=3-idx;}
          slots.push({tile:t,v:t.v,x:tx,y:ty,merged:false});
          moves.push({id:t.id,toX:tx,toY:ty,mergeInto:null});
          if(tx!==t.x||ty!==t.y)moved=true;}});
      slots.forEach(function(s){survivors.push({id:s.tile.id,v:s.v,x:s.x,y:s.y,merged:s.merged});});}
    return{moved:moved,gain:gain,moves:moves,tiles:survivors};}
  function G2048(rand){this.rand=rand||Math.random;this.reset();}
  G2048.prototype.reset=function(){this.grid=[[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    this.score=0;this.won=false;this.spawn();this.spawn();};
  G2048.prototype.spawn=function(){var free=[];
    for(var y=0;y<4;y++)for(var x=0;x<4;x++)if(!this.grid[y][x])free.push([x,y]);
    if(!free.length)return false;
    var p=free[Math.floor(this.rand()*free.length)];
    this.grid[p[1]][p[0]]=this.rand()<0.9?2:4;return true;};
  G2048.prototype.move=function(dir){
    var before=JSON.stringify(this.grid),gain=0,g=this.grid,line,r,j;
    for(var i=0;i<4;i++){line=[];
      for(j=0;j<4;j++)line.push(dir===0?g[i][j]:dir===1?g[i][3-j]:dir===2?g[j][i]:g[3-j][i]);
      r=slideRow(line);gain+=r.gain;
      for(j=0;j<4;j++){if(dir===0)g[i][j]=r.row[j];else if(dir===1)g[i][3-j]=r.row[j];
        else if(dir===2)g[j][i]=r.row[j];else g[3-j][i]=r.row[j];}}
    if(JSON.stringify(g)===before)return false;
    this.score+=gain;
    if(g.some(function(row){return row.some(function(v){return v>=2048;});}))this.won=true;
    this.spawn();return true;};
  G2048.prototype.over=function(){
    for(var y=0;y<4;y++)for(var x=0;x<4;x++){
      if(!this.grid[y][x])return false;
      if(x<3&&this.grid[y][x]===this.grid[y][x+1])return false;
      if(y<3&&this.grid[y][x]===this.grid[y+1][x])return false;}
    return true;};

  function MemoryGame(pairs,rand){this.pairs=pairs||8;this.rand=rand||Math.random;this.reset();}
  MemoryGame.prototype.reset=function(){var vals=[];
    for(var i=0;i<this.pairs;i++)vals.push(i,i);
    for(var j=vals.length-1;j>0;j--){var k=Math.floor(this.rand()*(j+1)),t=vals[j];vals[j]=vals[k];vals[k]=t;}
    this.cards=vals.map(function(v){return{v:v,up:false,done:false};});
    this.first=-1;this.moves=0;this.matched=0;this.lock=false;};
  MemoryGame.prototype.flip=function(i){var c=this.cards[i];
    if(this.lock||!c||c.up||c.done)return"ignore";
    c.up=true;
    if(this.first===-1){this.first=i;return"first";}
    this.moves++;var a=this.cards[this.first];this.first=-1;
    if(a.v===c.v){a.done=c.done=true;this.matched++;
      return this.matched===this.pairs?"win":"match";}
    this.lock=true;this.pendingPair=[a,c];return"miss";};
  MemoryGame.prototype.resolveMiss=function(){
    if(this.pendingPair)this.pendingPair.forEach(function(c){c.up=false;});
    this.pendingPair=null;this.lock=false;};

  /* 手感纯逻辑（可单测）：滑动方向 / 2048 撤销快照 / 翻牌难度 / 快捷键映射 */
  function swipeDir(dx,dy){var ax=Math.abs(dx),ay=Math.abs(dy);
    if(Math.max(ax,ay)<20)return null; /* 阈值 24→20px：短滑也响应，仍高于误触 */
    return ax>ay?(dx>0?"right":"left"):(dy>0?"down":"up");}
  function clone2048(tiles,score,won){
    return{tiles:tiles.map(function(t){return{id:t.id,v:t.v,x:t.x,y:t.y};}),
      score:score,won:!!won};}
  var MEMORY_LEVELS=[6,8,10];
  function memoryBestKey(pairs){ /* 8 对沿用旧键，老最高分不丢 */
    return pairs===8?"star-memory-best":"star-memory-best-"+pairs;}
  function gameKeyAction(active,key){var k=String(key).toLowerCase();
    if(active==="snake"){
      if(k===" "||k==="p")return"toggle-snake";
      if(k==="r")return"restart-snake";}
    if(active==="2048"){
      if(k==="z"||k==="u")return"undo-2048";
      if(k==="r")return"restart-2048";}
    if(active==="memory"&&k==="r")return"restart-memory";
    return null;}

  var api={SnakeGame:SnakeGame,G2048:G2048,MemoryGame:MemoryGame,slideRow:slideRow,
    plan2048:plan2048,swipeDir:swipeDir,clone2048:clone2048,
    MEMORY_LEVELS:MEMORY_LEVELS,memoryBestKey:memoryBestKey,gameKeyAction:gameKeyAction,
    SNAKE_SPEEDS:SNAKE_SPEEDS,snakeInterval:snakeInterval};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  global.StarGames=api;
  if(typeof document==="undefined")return;

  function $(id){return document.getElementById(id);}
  var reduced=window.matchMedia&&window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function best(key,val){try{var cur=parseInt(localStorage.getItem(key)||"0",10)||0;
    if(val!==undefined&&val>cur){localStorage.setItem(key,String(val));return val;}
    return cur;}catch(e){return val||0;}}
  function pop(el){if(!el||reduced)return;
    el.classList.remove("score-pop");void el.offsetWidth;el.classList.add("score-pop");}
  var tabs=document.querySelectorAll("[data-game-tab]"),
      panels=document.querySelectorAll("[data-game-panel]"),active="snake";
  function show(name){active=name;
    tabs.forEach(function(t){var on=t.dataset.gameTab===name;
      t.setAttribute("aria-selected",on?"true":"false");
      t.tabIndex=on?0:-1;}); /* tab 模式：只有选中项进 Tab 序，方向键切换 */
    panels.forEach(function(p){p.hidden=p.dataset.gamePanel!==name;});
    if(name!=="snake")stopSnake();}
  tabs.forEach(function(t,i){
    t.addEventListener("click",function(){show(t.dataset.gameTab);});
    t.addEventListener("keydown",function(e){
      var j=null;
      if(e.key==="ArrowRight")j=(i+1)%tabs.length;
      else if(e.key==="ArrowLeft")j=(i-1+tabs.length)%tabs.length;
      else if(e.key==="Home")j=0;
      else if(e.key==="End")j=tabs.length-1;
      if(j===null)return;
      e.preventDefault();e.stopPropagation(); /* 别让全局方向键顺手操控游戏 */
      show(tabs[j].dataset.gameTab);tabs[j].focus();});});
  var hash=(location.hash||"").slice(1);
  if(["snake","2048","memory"].indexOf(hash)>=0)show(hash);
  function swipe(el,cb){var sx=0,sy=0;
    el.addEventListener("touchstart",function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
    el.addEventListener("touchmove",function(e){e.preventDefault();},{passive:false});
    el.addEventListener("touchend",function(e){
      var d=swipeDir(e.changedTouches[0].clientX-sx,e.changedTouches[0].clientY-sy);
      if(d)cb(d);},{passive:true});}

  /* 贪吃蛇：步进与渲染分离，rAF 插值 */
  var snake=new SnakeGame(16),cv=$("snake-canvas"),ctx=cv&&cv.getContext("2d");
  var rafId=null,running=false,prevSnake=null,lastStepAt=0,deathAt=0,particles=[];
  var snakeSpeed="normal";
  try{var sv=localStorage.getItem("star-snake-speed");
    if(sv&&Object.prototype.hasOwnProperty.call(SNAKE_SPEEDS,sv))snakeSpeed=sv;}catch(e){}
  function snapshot(){prevSnake=snake.snake.map(function(p){return{x:p.x,y:p.y};});}
  snapshot();
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath();}
  function drawSnake(t,now){if(!ctx)return;
    var s=cv.width/snake.size,x,y;
    ctx.fillStyle="#0a101f";ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle="#121d33";
    for(y=0;y<snake.size;y++)for(x=0;x<snake.size;x++)
      if((x+y)%2===0)ctx.fillRect(x*s,y*s,s,s);
    ctx.fillStyle="#7f1d1d";
    snake.obstacles.forEach(function(o){
      roundRect(o.x*s+1.5,o.y*s+1.5,s-3,s-3,3);ctx.fill();
      ctx.fillStyle="#fca5a5";ctx.fillRect(o.x*s+s*0.32,o.y*s+s*0.32,s*0.36,s*0.36);
      ctx.fillStyle="#7f1d1d";});
    if(snake.food){
      var pulse=reduced?1:1+Math.sin(now/170)*0.16,fs=(s-8)*pulse,
          fx=snake.food.x*s+s/2,fy=snake.food.y*s+s/2;
      ctx.save();ctx.shadowColor="#fbbf24";ctx.shadowBlur=reduced?0:10;
      ctx.fillStyle="#fbbf24";ctx.beginPath();ctx.arc(fx,fy,fs/2,0,Math.PI*2);ctx.fill();
      ctx.restore();ctx.fillStyle="#fff7d6";
      ctx.beginPath();ctx.arc(fx-fs/6,fy-fs/6,fs/7,0,Math.PI*2);ctx.fill();}
    if(snake.bonus){var bx=snake.bonus.x*s+s/2,by=snake.bonus.y*s+s/2;
      ctx.save();ctx.shadowColor="#f59e0b";ctx.shadowBlur=reduced?0:14;
      ctx.fillStyle="#f59e0b";ctx.beginPath();
      ctx.arc(bx,by,s*0.34,0,Math.PI*2);ctx.fill();ctx.restore();
      ctx.strokeStyle="#fff7d6";ctx.lineWidth=2;ctx.beginPath();
      ctx.arc(bx,by,s*0.42,-Math.PI/2,-Math.PI/2+Math.PI*2*(snake.bonusLeft/40));ctx.stroke();
      ctx.fillStyle="#451a03";ctx.font="bold "+Math.round(s*0.42)+"px sans-serif";
      ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText("★",bx,by+1);}
    var dead=!snake.alive,deathT=dead&&deathAt?Math.min(1,(now-deathAt)/550):0;
    for(var i=snake.snake.length-1;i>=0;i--){
      var cur=snake.snake[i],prev=prevSnake[Math.min(i,prevSnake.length-1)]||cur;
      if(Math.abs(cur.x-prev.x)>1||Math.abs(cur.y-prev.y)>1)prev=cur; /* 穿墙瞬间出现，不横扫棋盘 */
      var ix=prev.x+(cur.x-prev.x)*t,iy=prev.y+(cur.y-prev.y)*t;
      var pad=1.5+(dead?deathT*0.45:0)*s*0.5;
      ctx.globalAlpha=dead?1-deathT*0.55:1;
      ctx.fillStyle=dead?(i===0?"#f87171":"#b91c1c"):(i===0?"#bae6fd":"#38bdf8");
      roundRect(ix*s+pad,iy*s+pad,s-pad*2,s-pad*2,Math.max(2,s*0.28));ctx.fill();
      if(i===0&&!dead){ctx.fillStyle="#04121f";
        var ex=ix*s+s/2,ey=iy*s+s/2,o=s*0.16,d=snake.dir;
        ctx.beginPath();
        ctx.arc(ex+d.x*o-d.y*o,ey+d.y*o-d.x*o,s*0.07,0,Math.PI*2);
        ctx.arc(ex+d.x*o+d.y*o,ey+d.y*o+d.x*o,s*0.07,0,Math.PI*2);ctx.fill();}}
    ctx.globalAlpha=1;
    particles=particles.filter(function(p){return now-p.born<420;});
    particles.forEach(function(p){var k=(now-p.born)/420;
      ctx.globalAlpha=1-k;ctx.fillStyle="#fbbf24";ctx.beginPath();
      ctx.arc((p.x+0.5+p.vx*k)*s,(p.y+0.5+p.vy*k)*s,Math.max(1,s*0.09*(1-k)),0,Math.PI*2);ctx.fill();});
    ctx.globalAlpha=1;}
  function snakeHud(msg){$("snake-score").textContent=snake.score;
    $("snake-best").textContent=best("star-snake-best",snake.score);
    var lenEl=$("snake-length");if(lenEl)lenEl.textContent=snake.snake.length;
    if(msg)$("snake-status").textContent=msg;}
  function stopSnake(){running=false;if(rafId){cancelAnimationFrame(rafId);rafId=null;}}
  function frame(now){if(!running)return;
    var stepMs=snakeInterval(snake.score,snakeSpeed);if(!lastStepAt)lastStepAt=now;
    var guard=0;
    while(now-lastStepAt>=stepMs&&guard++<4){
      snapshot();
      var foodBefore=snake.food&&{x:snake.food.x,y:snake.food.y};
      if(!snake.step()){deathAt=now;running=false;rafId=null;
        snakeHud((snake.deathReason==="obstacle"?"撞到障碍砖了":"撞到自己了")+
          "，游戏结束。得分 "+snake.score+"，点开始再来。");
        if(!reduced&&cv){cv.classList.remove("shake");void cv.offsetWidth;cv.classList.add("shake");}
        (function deathFrame(n){drawSnake(1,n);
          if(n-deathAt<600)requestAnimationFrame(deathFrame);})(now);
        return;}
      lastStepAt+=stepMs;
      if(snake.ate){snakeHud(snake.ateBonus?"金苹果 +50！":"");pop($("snake-score"));
        if(foodBefore&&!reduced)for(var i=0;i<10;i++){
          var a=Math.random()*Math.PI*2,v=0.5+Math.random()*1.1;
          particles.push({x:foodBefore.x,y:foodBefore.y,
            vx:Math.cos(a)*v,vy:Math.sin(a)*v,born:now});}}
      stepMs=snakeInterval(snake.score,snakeSpeed);}
    if(now-lastStepAt>stepMs)lastStepAt=now;
    drawSnake(reduced?1:Math.min(1,(now-lastStepAt)/stepMs),now);
    rafId=requestAnimationFrame(frame);}
  function startSnake(){if(running)return;
    if(!snake.alive){snake.reset();snapshot();deathAt=0;particles=[];}
    running=true;lastStepAt=0;
    var pb=$("snake-pause");if(pb)pb.textContent="暂停";
    snakeHud("进行中，方向键 / WASD / 滑动控制，空格暂停，R 重开。");
    rafId=requestAnimationFrame(frame);}
  function toggleSnake(){
    if(running){stopSnake();drawSnake(1,performance.now());
      var pb=$("snake-pause");if(pb)pb.textContent="继续";
      snakeHud("已暂停。空格 / 点继续接着玩。");}
    else startSnake();}
  function restartSnake(){stopSnake();snake.reset();snapshot();
    deathAt=0;particles=[];drawSnake(1,performance.now());startSnake();}
  function snakeDir(name){
    snake.setDir(name==="left"?-1:name==="right"?1:0,name==="up"?-1:name==="down"?1:0);
    if(!running&&snake.alive&&active==="snake")startSnake();}
  if(cv){drawSnake(1,performance.now());
    snakeHud("点开始。方向键 / WASD / 滑动 / 按钮控制。");
    $("snake-start").addEventListener("click",startSnake);
    $("snake-pause").addEventListener("click",toggleSnake);
    var rb=$("snake-restart");
    if(rb)rb.addEventListener("click",restartSnake);
    var spd=$("snake-speed");
    if(spd){spd.value=snakeSpeed;
      spd.addEventListener("change",function(){
        if(Object.prototype.hasOwnProperty.call(SNAKE_SPEEDS,spd.value)){
          snakeSpeed=spd.value;
          try{localStorage.setItem("star-snake-speed",snakeSpeed);}catch(e){}
          lastStepAt=0; /* 换档立即生效，不等旧间隔走完 */}});}
    var modeEl=$("snake-mode"),snakeMode="open";
    try{if(localStorage.getItem("star-snake-mode")==="obstacles")snakeMode="obstacles";}catch(e){}
    function applyMode(){snake.setObstacles(snakeMode==="obstacles");
      if(snake.food&&snake.obstacles.some(function(o){
        return o.x===snake.food.x&&o.y===snake.food.y;}))snake.placeFood();}
    applyMode();drawSnake(1,performance.now());
    if(modeEl){modeEl.value=snakeMode;
      modeEl.addEventListener("change",function(){
        snakeMode=modeEl.value==="obstacles"?"obstacles":"open";
        try{localStorage.setItem("star-snake-mode",snakeMode);}catch(e){}
        stopSnake();snake.reset();applyMode();snapshot();deathAt=0;particles=[];
        drawSnake(1,performance.now());
        snakeHud(snakeMode==="obstacles"?"障碍模式：撞砖也结束。点开始。":"无障碍：只有撞自己才结束。点开始。");});}
    document.querySelectorAll("[data-snake-dir]").forEach(function(b){
      b.addEventListener("click",function(){snakeDir(b.dataset.snakeDir);});});
    swipe(cv,snakeDir);
    document.addEventListener("visibilitychange",function(){
      if(document.hidden&&running){stopSnake();snakeHud("已暂停（切到后台）。点开始继续。");}});}

  /* 2048：方块 transform 滑动/合并/新生，队列防乱序 */
  var board=$("g2048-board"),tiles=[],tileSeq=0,score2048=0,won2048=false;
  var animating=false,moveQueue=[],undoState=null; /* 只存一步：走错能回头，不能无限悔棋 */
  function syncUndo(){var b=$("g2048-undo");
    if(b)b.disabled=!undoState||animating;}
  function placeTile(d,x,y){
    d.style.transform="translate(calc("+x+" * (100% + 8px)), calc("+y+" * (100% + 8px)))";}
  function spawnTile(popIn){
    var occ={};tiles.forEach(function(t){occ[t.x+","+t.y]=1;});
    var free=[];for(var y=0;y<4;y++)for(var x=0;x<4;x++)
      if(!occ[x+","+y])free.push({x:x,y:y});
    if(!free.length)return null;
    var p=free[Math.floor(Math.random()*free.length)];
    var t={id:++tileSeq,v:Math.random()<0.9?2:4,x:p.x,y:p.y};
    tiles.push(t);
    if(board){var d=document.createElement("div");
      d.className="g2048-tile v"+Math.min(t.v,2048);d.textContent=t.v;d.dataset.id=t.id;
      placeTile(d,t.x,t.y);
      if(popIn&&!reduced)d.classList.add("tile-new");
      board.appendChild(d);}
    return t;}
  function over2048(){if(tiles.length<16)return false;
    var g={};tiles.forEach(function(t){g[t.x+","+t.y]=t.v;});
    for(var y=0;y<4;y++)for(var x=0;x<4;x++){
      if(x<3&&g[x+","+y]===g[(x+1)+","+y])return false;
      if(y<3&&g[x+","+y]===g[x+","+(y+1)])return false;}
    return true;}
  function hud2048(msg){syncUndo();$("g2048-score").textContent=score2048;
    $("g2048-best").textContent=best("star-2048-best",score2048);
    var maxEl=$("g2048-max");
    if(maxEl)maxEl.textContent=tiles.reduce(function(m,t){return Math.max(m,t.v);},0);
    $("g2048-status").textContent=msg||(over2048()?"没路了，游戏结束。点新局再来。":
      won2048?"到 2048 了，还能继续冲。":"方向键 / 滑动合并相同数字。");}
  function reset2048(){tiles=[];score2048=0;won2048=false;moveQueue=[];animating=false;
    undoState=null;
    if(board){board.innerHTML="";
      for(var i=0;i<16;i++){var c=document.createElement("div");
        c.className="g2048-cell";board.appendChild(c);}}
    spawnTile(false);spawnTile(false);hud2048();}
  function processQueue(){if(animating||!moveQueue.length)return;
    doMove2048(moveQueue.shift());}
  function doMove2048(dir){
    var plan=plan2048(tiles,dir);
    if(!plan.moved){processQueue();return;}
    undoState=clone2048(tiles,score2048,won2048); /* 动画前存一步，撤销回到这张盘 */
    animating=true;syncUndo();
    var els={};
    board.querySelectorAll(".g2048-tile").forEach(function(d){els[d.dataset.id]=d;});
    plan.moves.forEach(function(m){var d=els[m.id];
      if(d){d.style.zIndex=m.mergeInto?2:3;placeTile(d,m.toX,m.toY);}});
    var finish=function(){
      tiles=plan.tiles.map(function(t){return{id:t.id,v:t.v,x:t.x,y:t.y};});
      score2048+=plan.gain;
      if(tiles.some(function(t){return t.v>=2048;}))won2048=true;
      plan.moves.forEach(function(m){if(m.mergeInto&&els[m.id])els[m.id].remove();});
      plan.tiles.forEach(function(t){var d=els[t.id];if(!d)return;
        if(t.merged){d.className="g2048-tile v"+Math.min(t.v,2048);d.textContent=t.v;
          if(!reduced)d.classList.add("tile-merged");}});
      spawnTile(true);if(plan.gain)pop($("g2048-score"));
      animating=false;hud2048();processQueue();};
    if(reduced)finish();else setTimeout(finish,150);}
  function move2048(dir){if(moveQueue.length<4)moveQueue.push(dir);processQueue();}
  function undo2048(){if(animating||!undoState)return;
    tiles=undoState.tiles;score2048=undoState.score;won2048=undoState.won;
    undoState=null;moveQueue=[];
    if(board){board.innerHTML="";
      for(var i=0;i<16;i++){var c=document.createElement("div");
        c.className="g2048-cell";board.appendChild(c);}
      tiles.forEach(function(t){var d=document.createElement("div");
        d.className="g2048-tile v"+Math.min(t.v,2048);d.textContent=t.v;
        d.dataset.id=t.id;placeTile(d,t.x,t.y);board.appendChild(d);});}
    hud2048("已撤销一步。");}
  if(board){reset2048();
    $("g2048-new").addEventListener("click",reset2048);
    var ub=$("g2048-undo");
    if(ub)ub.addEventListener("click",undo2048);
    swipe(board,function(d){move2048({left:0,right:1,up:2,down:3}[d]);});}

  /* 记忆翻牌：持久 DOM + 3D 翻转 */
  var ICONS=["★","◆","▲","●","■","✦","☾","⚡","♥","♣"];
  var mem=new MemoryGame(8),memBoard=$("memory-board"),memStart=0,cardEls=[];
  function buildMem(){if(!memBoard)return;
    memBoard.innerHTML="";cardEls=[];
    memBoard.dataset.pairs=mem.pairs;
    mem.cards.forEach(function(c,i){
      var b=document.createElement("button");
      b.type="button";b.className="memory-card";
      b.innerHTML='<span class="memory-inner"><span class="memory-face memory-front">?</span>'+
        '<span class="memory-face memory-back">'+ICONS[c.v]+'</span></span>';
      b.setAttribute("aria-label","第 "+(i+1)+" 张牌，未翻开");
      b.addEventListener("click",function(){flipCard(i);});
      memBoard.appendChild(b);cardEls.push(b);});
    syncMem("翻两张一样的图案配对，共 "+mem.pairs+" 对。");}
  function syncMem(msg){
    mem.cards.forEach(function(c,i){var b=cardEls[i];if(!b)return;
      b.classList.toggle("up",c.up||c.done);
      b.classList.toggle("done",c.done);
      b.disabled=c.done;
      b.setAttribute("aria-label",(c.up||c.done)?("已翻开 "+ICONS[c.v]):
        ("第 "+(i+1)+" 张牌，未翻开"));});
    $("memory-moves").textContent=mem.moves;
    $("memory-best").textContent=best(memoryBestKey(mem.pairs))||"—";
    var pairEl=$("memory-pairs");
    if(pairEl)pairEl.textContent=mem.matched+" / "+mem.pairs;
    if(msg)$("memory-status").textContent=msg;}
  function flipCard(i){
    if(!memStart)memStart=Date.now();
    var firstIdx=mem.first,r=mem.flip(i);
    if(r==="ignore")return;
    if(r==="miss"){syncMem("不一样，记住位置。");
      [firstIdx,i].forEach(function(k){if(cardEls[k])cardEls[k].classList.add("miss");});
      setTimeout(function(){mem.resolveMiss();
        [firstIdx,i].forEach(function(k){if(cardEls[k])cardEls[k].classList.remove("miss");});
        syncMem();},reduced?60:780);
    }else if(r==="match"||r==="win"){
      syncMem(r==="win"?undefined:"配对成功！");
      [firstIdx,i].forEach(function(k){
        if(cardEls[k]&&!reduced){cardEls[k].classList.remove("matched-pop");
          void cardEls[k].offsetWidth;cardEls[k].classList.add("matched-pop");}});
      pop($("memory-moves"));
      if(r==="win"){
        var sec=Math.round((Date.now()-memStart)/1000),
            key=memoryBestKey(mem.pairs),prev=best(key);
        if(!prev||mem.moves<prev){
          try{localStorage.setItem(key,String(mem.moves));}catch(e){}}
        syncMem("全配对！"+mem.moves+" 步，用时 "+sec+" 秒。");
        cardEls.forEach(function(b,k){
          if(!reduced)setTimeout(function(){b.classList.add("matched-pop");},k*45);});}
    }else syncMem();}
  function restartMem(){mem.reset();memStart=0;buildMem();}
  if(memBoard){buildMem();
    $("memory-new").addEventListener("click",restartMem);
    var lvl=$("memory-level");
    if(lvl)lvl.addEventListener("change",function(){
      var p=parseInt(lvl.value,10);
      if(MEMORY_LEVELS.indexOf(p)<0)p=8;
      mem=new MemoryGame(p);memStart=0;buildMem();});}

  document.addEventListener("keydown",function(e){
    var t=e.target;
    if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||
      t.tagName==="SELECT"||t.isContentEditable))return; /* 输入时不抢键 */
    var k=e.key.toLowerCase();
    if((e.ctrlKey||e.metaKey)&&k==="z"&&active==="2048"){
      e.preventDefault();undo2048();return;}
    if(e.ctrlKey||e.metaKey||e.altKey)return;
    var dirs={arrowleft:"left",a:"left",arrowright:"right",d:"right",
      arrowup:"up",w:"up",arrowdown:"down",s:"down"};
    if(dirs[k]){
      if(active==="snake"){e.preventDefault();snakeDir(dirs[k]);}
      else if(active==="2048"){e.preventDefault();
        move2048({left:0,right:1,up:2,down:3}[dirs[k]]);}
      return;}
    /* 空格落在按钮上时让按钮自己响应，避免暂停+点击双触发 */
    if(e.key===" "&&t&&t.tagName==="BUTTON")return;
    var act=gameKeyAction(active,e.key);
    if(!act)return;
    e.preventDefault();
    if(act==="toggle-snake")toggleSnake();
    else if(act==="restart-snake")restartSnake();
    else if(act==="undo-2048")undo2048();
    else if(act==="restart-2048")reset2048();
    else if(act==="restart-memory")restartMem();});
})(typeof window!=="undefined"?window:globalThis);
