"use strict";
/* Star 小游戏：纯本地零联网。逻辑与 UI 分离，逻辑可 Node 单测。 */
(function (global) {
  // ---------- 纯逻辑 ----------
  function SnakeGame(size, rand) {
    this.size = size || 16; this.rand = rand || Math.random;
    this.reset();
  }
  SnakeGame.prototype.reset = function () {
    var c = Math.floor(this.size / 2);
    this.snake = [{x:c,y:c},{x:c-1,y:c},{x:c-2,y:c}];
    this.dir = {x:1,y:0}; this.pending = null; this.score = 0; this.alive = true;
    this.placeFood();
  };
  SnakeGame.prototype.placeFood = function () {
    var free = [];
    for (var y=0;y<this.size;y++) for (var x=0;x<this.size;x++)
      if (!this.snake.some(function(s){return s.x===x&&s.y===y;})) free.push({x:x,y:y});
    this.food = free.length ? free[Math.floor(this.rand()*free.length)] : null;
  };
  SnakeGame.prototype.setDir = function (x,y) {
    if (this.dir.x === -x && this.dir.y === -y) return;
    this.pending = {x:x,y:y};
  };
  SnakeGame.prototype.step = function () {
    if (!this.alive) return false;
    if (this.pending) { this.dir = this.pending; this.pending = null; }
    var head = {x:this.snake[0].x+this.dir.x, y:this.snake[0].y+this.dir.y};
    if (head.x<0||head.y<0||head.x>=this.size||head.y>=this.size) { this.alive=false; return false; }
    var eating = this.food && head.x===this.food.x && head.y===this.food.y;
    var body = eating ? this.snake : this.snake.slice(0,-1);
    if (body.some(function(s){return s.x===head.x&&s.y===head.y;})) { this.alive=false; return false; }
    this.snake.unshift(head);
    if (eating) { this.score += 10; this.placeFood(); } else this.snake.pop();
    return true;
  };
  SnakeGame.prototype.interval = function () { return Math.max(70, 180 - this.score); };

  function slideRow(row) {
    var vals = row.filter(function(v){return v!==0;}), out=[], gain=0;
    for (var i=0;i<vals.length;i++) {
      if (vals[i]===vals[i+1]) { out.push(vals[i]*2); gain+=vals[i]*2; i++; }
      else out.push(vals[i]);
    }
    while (out.length<row.length) out.push(0);
    return {row:out, gain:gain};
  }
  function G2048(rand) { this.rand = rand || Math.random; this.reset(); }
  G2048.prototype.reset = function () {
    this.grid = [[0,0,0,0],[0,0,0,0],[0,0,0,0],[0,0,0,0]];
    this.score = 0; this.won = false; this.spawn(); this.spawn();
  };
  G2048.prototype.spawn = function () {
    var free=[];
    for (var y=0;y<4;y++) for (var x=0;x<4;x++) if(!this.grid[y][x]) free.push([x,y]);
    if (!free.length) return false;
    var p = free[Math.floor(this.rand()*free.length)];
    this.grid[p[1]][p[0]] = this.rand()<0.9 ? 2 : 4;
    return true;
  };
  G2048.prototype.move = function (dir) { // 0左 1右 2上 3下
    var before = JSON.stringify(this.grid), gain = 0, g = this.grid, y, x, line, r;
    for (var i=0;i<4;i++) {
      line = [];
      for (var j=0;j<4;j++) {
        if (dir===0) line.push(g[i][j]);
        else if (dir===1) line.push(g[i][3-j]);
        else if (dir===2) line.push(g[j][i]);
        else line.push(g[3-j][i]);
      }
      r = slideRow(line); gain += r.gain;
      for (j=0;j<4;j++) {
        if (dir===0) g[i][j]=r.row[j];
        else if (dir===1) g[i][3-j]=r.row[j];
        else if (dir===2) g[j][i]=r.row[j];
        else g[3-j][i]=r.row[j];
      }
    }
    if (JSON.stringify(g)===before) return false;
    this.score += gain;
    if (g.some(function(row){return row.some(function(v){return v>=2048;});})) this.won = true;
    this.spawn();
    return true;
  };
  G2048.prototype.over = function () {
    for (var y=0;y<4;y++) for (var x=0;x<4;x++) {
      if (!this.grid[y][x]) return false;
      if (x<3 && this.grid[y][x]===this.grid[y][x+1]) return false;
      if (y<3 && this.grid[y][x]===this.grid[y+1][x]) return false;
    }
    return true;
  };

  function MemoryGame(pairs, rand) {
    this.pairs = pairs || 8; this.rand = rand || Math.random; this.reset();
  }
  MemoryGame.prototype.reset = function () {
    var vals=[]; for (var i=0;i<this.pairs;i++) vals.push(i,i);
    for (var j=vals.length-1;j>0;j--) { var k=Math.floor(this.rand()*(j+1)); var t=vals[j]; vals[j]=vals[k]; vals[k]=t; }
    this.cards = vals.map(function(v){return {v:v, up:false, done:false};});
    this.first = -1; this.moves = 0; this.matched = 0; this.lock = false;
  };
  MemoryGame.prototype.flip = function (i) {
    var c = this.cards[i];
    if (this.lock || !c || c.up || c.done) return "ignore";
    c.up = true;
    if (this.first === -1) { this.first = i; return "first"; }
    this.moves++;
    var a = this.cards[this.first]; this.first = -1;
    if (a.v === c.v) { a.done = c.done = true; this.matched++; return this.matched===this.pairs ? "win" : "match"; }
    this.lock = true; this.pendingPair = [a,c];
    return "miss";
  };
  MemoryGame.prototype.resolveMiss = function () {
    if (this.pendingPair) this.pendingPair.forEach(function(c){c.up=false;});
    this.pendingPair = null; this.lock = false;
  };

  var api = { SnakeGame:SnakeGame, G2048:G2048, MemoryGame:MemoryGame, slideRow:slideRow };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.StarGames = api;
  if (typeof document === "undefined") return;

  // ---------- UI ----------
  function $(id){return document.getElementById(id);}
  function best(key, val) {
    try {
      var cur = parseInt(localStorage.getItem(key)||"0",10)||0;
      if (val!==undefined && val>cur) { localStorage.setItem(key,String(val)); return val; }
      return cur;
    } catch(e){ return val||0; }
  }
  var tabs = document.querySelectorAll("[data-game-tab]");
  var panels = document.querySelectorAll("[data-game-panel]");
  var active = "snake";
  function show(name) {
    active = name;
    tabs.forEach(function(t){ t.setAttribute("aria-selected", t.dataset.gameTab===name ? "true":"false"); });
    panels.forEach(function(p){ p.hidden = p.dataset.gamePanel!==name; });
    if (name!=="snake") stopSnake();
  }
  tabs.forEach(function(t){ t.addEventListener("click", function(){ show(t.dataset.gameTab); }); });
  var hash = (location.hash||"").slice(1);
  if (["snake","2048","memory"].indexOf(hash)>=0) show(hash);

  function swipe(el, cb) {
    var sx=0, sy=0;
    el.addEventListener("touchstart", function(e){ sx=e.touches[0].clientX; sy=e.touches[0].clientY; }, {passive:true});
    el.addEventListener("touchmove", function(e){ e.preventDefault(); }, {passive:false});
    el.addEventListener("touchend", function(e){
      var dx=e.changedTouches[0].clientX-sx, dy=e.changedTouches[0].clientY-sy;
      if (Math.max(Math.abs(dx),Math.abs(dy))<24) return;
      cb(Math.abs(dx)>Math.abs(dy) ? (dx>0?"right":"left") : (dy>0?"down":"up"));
    }, {passive:true});
  }

  // 贪吃蛇
  var snake = new SnakeGame(16), timer=null, cv=$("snake-canvas"), ctx=cv&&cv.getContext("2d");
  function drawSnake() {
    if (!ctx) return;
    var s=cv.width/snake.size;
    ctx.fillStyle="#0a101f"; ctx.fillRect(0,0,cv.width,cv.height);
    ctx.fillStyle="#16223d";
    for (var y=0;y<snake.size;y++) for (var x=0;x<snake.size;x++)
      if ((x+y)%2===0) ctx.fillRect(x*s,y*s,s,s);
    if (snake.food){ ctx.fillStyle="#fbbf24"; ctx.fillRect(snake.food.x*s+3,snake.food.y*s+3,s-6,s-6); }
    snake.snake.forEach(function(p,i){
      ctx.fillStyle = i===0 ? "#7dd3fc" : "#38bdf8";
      ctx.fillRect(p.x*s+1,p.y*s+1,s-2,s-2);
    });
  }
  function snakeHud(msg){
    $("snake-score").textContent = snake.score;
    $("snake-best").textContent = best("star-snake-best", snake.score);
    if (msg) $("snake-status").textContent = msg;
  }
  function stopSnake(){ if(timer){clearTimeout(timer);timer=null;} }
  function tickSnake(){
    if (!snake.step()) { stopSnake(); snakeHud("撞了，游戏结束。得分 "+snake.score+"，点开始再来。"); drawSnake(); return; }
    drawSnake(); snakeHud();
    timer=setTimeout(tickSnake, snake.interval());
  }
  function startSnake(){
    stopSnake();
    if (!snake.alive) snake.reset();
    drawSnake(); snakeHud("进行中，方向键 / WASD / 滑动控制。");
    timer=setTimeout(tickSnake, snake.interval());
  }
  if (cv) {
    drawSnake(); snakeHud("点开始。方向键 / WASD / 滑动 / 按钮控制。");
    $("snake-start").addEventListener("click", startSnake);
    $("snake-pause").addEventListener("click", function(){ stopSnake(); snakeHud("已暂停。"); });
    document.querySelectorAll("[data-snake-dir]").forEach(function(b){
      b.addEventListener("click", function(){
        var d=b.dataset.snakeDir;
        snake.setDir(d==="left"?-1:d==="right"?1:0, d==="up"?-1:d==="down"?1:0);
        if (!timer && snake.alive) startSnake();
      });
    });
    swipe(cv, function(d){ snake.setDir(d==="left"?-1:d==="right"?1:0, d==="up"?-1:d==="down"?1:0); });
    document.addEventListener("visibilitychange", function(){ if(document.hidden) stopSnake(); });
  }

  // 2048
  var g2048 = new G2048(), board=$("g2048-board");
  function draw2048(msg){
    if (!board) return;
    board.innerHTML="";
    g2048.grid.forEach(function(row){ row.forEach(function(v){
      var d=document.createElement("div");
      d.className="g2048-cell"+(v?" v"+Math.min(v,2048):"");
      d.textContent=v||"";
      board.appendChild(d);
    });});
    $("g2048-score").textContent=g2048.score;
    $("g2048-best").textContent=best("star-2048-best", g2048.score);
    $("g2048-status").textContent = msg || (g2048.over() ? "没路了，游戏结束。点新局再来。" :
      g2048.won ? "到 2048 了，还能继续冲。" : "方向键 / 滑动合并相同数字。");
  }
  function move2048(dir){ if(g2048.move(dir)) draw2048(); }
  if (board) {
    draw2048();
    $("g2048-new").addEventListener("click", function(){ g2048.reset(); draw2048(); });
    swipe(board, function(d){ move2048({left:0,right:1,up:2,down:3}[d]); });
  }

  // 记忆翻牌
  var ICONS=["★","◆","▲","●","■","✦","☾","⚡"];
  var mem = new MemoryGame(8), memBoard=$("memory-board"), memTimer=null, memStart=0;
  function drawMem(msg){
    if (!memBoard) return;
    memBoard.innerHTML="";
    mem.cards.forEach(function(c,i){
      var b=document.createElement("button");
      b.type="button"; b.className="memory-card"+(c.done?" done":c.up?" up":"");
      b.textContent=(c.up||c.done)?ICONS[c.v]:"?";
      b.setAttribute("aria-label", (c.up||c.done)?("已翻开 "+ICONS[c.v]):("第 "+(i+1)+" 张牌，未翻开"));
      b.disabled=c.done;
      b.addEventListener("click", function(){
        if (!memStart) memStart=Date.now();
        var r=mem.flip(i);
        if (r==="miss") { drawMem("不一样，记住位置。"); setTimeout(function(){mem.resolveMiss();drawMem();},650); }
        else if (r==="win") {
          var sec=Math.round((Date.now()-memStart)/1000);
          var prev=best("star-memory-best");
          if (!prev || mem.moves<prev) { try{localStorage.setItem("star-memory-best",String(mem.moves));}catch(e){} prev=mem.moves; }
          drawMem("全配对！"+mem.moves+" 步，用时 "+sec+" 秒。");
        }
        else drawMem();
      });
      memBoard.appendChild(b);
    });
    $("memory-moves").textContent=mem.moves;
    $("memory-best").textContent=best("star-memory-best")||"—";
    if (msg) $("memory-status").textContent=msg;
    else if (mem.matched<mem.pairs) $("memory-status").textContent="翻两张一样的图案配对，共 8 对。";
  }
  if (memBoard) {
    drawMem();
    $("memory-new").addEventListener("click", function(){ mem.reset(); memStart=0; drawMem(); });
  }

  document.addEventListener("keydown", function(e){
    var k=e.key.toLowerCase();
    var dirs={arrowleft:"left",a:"left",arrowright:"right",d:"right",arrowup:"up",w:"up",arrowdown:"down",s:"down"};
    if (!dirs[k]) return;
    if (active==="snake") { e.preventDefault(); var d=dirs[k];
      snake.setDir(d==="left"?-1:d==="right"?1:0, d==="up"?-1:d==="down"?1:0);
      if (!timer && snake.alive) startSnake();
    } else if (active==="2048") { e.preventDefault(); move2048({left:0,right:1,up:2,down:3}[dirs[k]]); }
  });
})(typeof window!=="undefined"?window:globalThis);
