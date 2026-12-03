/* ULmovi New Year Canvas experience, adapted from owner-provided ASCII tree HTML. */
(function () {
'use strict';
var SESSION_KEY = 'ulmovi:newyear-experience:dismissed:v3';
var palette = ['#ff477e','#ffd65a','#62eaff','#d99aff','#fff5cf','#ff8f54','#9dffad','#ff6bd6','#91a8ff'];
var rand = function(min,max){return min+Math.random()*(max-min);};
var hash = function(x,y,salt){
    salt = salt || 0;
    var n = Math.imul(x+374761393,668265263)^Math.imul(y+salt+1442695041,2246822519);
    n = Math.imul(n^(n>>>13),3266489917);
    return ((n^(n>>>16))>>>0)/4294967295;
};
function isNewYearSeason(date){
    var month,day;
    try{
        var parts=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Tashkent',month:'numeric',day:'numeric'}).formatToParts(date);
        parts.forEach(function(part){
            if(part.type==='month')month=Number(part.value);
            if(part.type==='day')day=Number(part.value);
        });
    }catch(_){
        month=date.getMonth()+1;day=date.getDate();
    }
    return (month===12&&day>=1)||(month===1&&day<=5);
}
function init(){
    var path=window.location.pathname||'/';
    var isHome=path==='/'||path.endsWith('/index.html')||path.endsWith('/');
    if(!isHome||!document.querySelector('.navbar')||!document.getElementById('moviesGrid'))return;
    if(!isNewYearSeason(new Date()))return;
    try{if(window.sessionStorage.getItem(SESSION_KEY)==='1')return;window.sessionStorage.setItem(SESSION_KEY,'1');}catch(_){}
    var overlay=document.createElement('section');
    overlay.className='ulmovi-newyear';overlay.id='ulmoviNewYearExperience';
    overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');
    overlay.setAttribute('aria-label','ULmovi Yangi yil bayrami');overlay.setAttribute('tabindex','-1');
    overlay.innerHTML=[
        '<canvas class="ulmovi-newyear__canvas" data-uny-scene aria-label="Rangli chiroqlari porlaydigan ASCII archa"></canvas>',
        '<header class="ulmovi-newyear__topbar"><a class="ulmovi-newyear__brand" href="index.html" aria-label="ULmovi bosh sahifa">UL<span>movi</span></a><button class="ulmovi-newyear__skip" type="button" data-uny-dismiss>O‘TKAZIB YUBORISH ×</button></header>',
        '<div class="ulmovi-newyear__caption" aria-hidden="true">✦ YANGI YIL MUBORAK ✦</div>',
        '<div class="ulmovi-newyear__hint" aria-hidden="true">BOSING — ARCHANI QAYTA CHIZISH</div>',
        '<button class="ulmovi-newyear__music" data-uny-music type="button" aria-pressed="false" aria-label="Jingle Bells musiqasini yoqish"><span class="ulmovi-newyear__music-icon" aria-hidden="true">♫</span><span data-uny-music-label>JINGLE BELLS</span></button>'
    ].join('');
    document.body.append(overlay);
    var canvas=overlay.querySelector('[data-uny-scene]');
    var ctx=canvas.getContext('2d',{alpha:false});
    var musicButton=overlay.querySelector('[data-uny-music]');
    var musicLabel=overlay.querySelector('[data-uny-music-label]');
    var dismissButton=overlay.querySelector('[data-uny-dismiss]');
    var hint=overlay.querySelector('.ulmovi-newyear__hint');
    var reduceMotion=Boolean(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    if(!ctx){overlay.remove();return;}
    var oldOverflow=document.body.style.overflow,oldFocus=document.activeElement;
    document.body.style.overflow='hidden';
    var W=0,H=0,dpr=1,font=10,cw=6.2,lineH=13,rows=34,centerX=0,topY=0,maxR=20,foliageEnd=28;
    var started=performance.now(),last=0,flakes=[],stars=[],bulbs=[],cells=[],shootingStar=null,nextShooting=0,rafId=0,active=true;
    var audioContext=null,masterGain=null,musicTimer=null,nextLoopAt=0,musicPlaying=false,musicStartPromise=null,seasonTimer=0;
    var tempo=116,beat=60/tempo,loopBeats=32;
    var noteHz={A3:220,B3:246.94,C4:261.63,D4:293.66,E4:329.63,F4:349.23,G4:392,A4:440,B4:493.88,C5:523.25,D5:587.33,E5:659.25,F5:698.46,G5:783.99};
    var melody=[
        ['E5',1],['E5',1],['E5',2],['E5',1],['E5',1],['E5',2],
        ['E5',1],['G5',1],['C5',1],['D5',1],['E5',3],[null,1],
        ['F5',1],['F5',1],['F5',1],['F5',1],['F5',1],['E5',1],
        ['E5',1],['E5',1],['E5',1],['D5',1],['D5',1],['E5',1],['D5',2],['G4',2]
    ];
    var chords=[
        {notes:['C4','E4','G4'],arp:['C4','G4','E4','G4']},
        {notes:['C4','E4','G4'],arp:['C4','G4','E4','G4']},
        {notes:['C4','E4','G4'],arp:['C4','G4','E4','G4']},
        {notes:['G4','B4','D5'],arp:['G4','D5','B4','D5']},
        {notes:['F4','A4','C5'],arp:['F4','C5','A4','C5']},
        {notes:['F4','A4','C5'],arp:['F4','C5','A4','C5']},
        {notes:['G4','B4','D5'],arp:['G4','D5','B4','D5']},
        {notes:['C4','E4','G4'],arp:['C4','G4','E4','G4']}
    ];
    function resize(){
        dpr=Math.min(window.devicePixelRatio||1,2);W=window.innerWidth;H=window.innerHeight;
        canvas.width=Math.floor(W*dpr);canvas.height=Math.floor(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
        font=Math.max(7.2,Math.min(13.5,W*.022));cw=font*.62;lineH=font*1.24;
        var availableRows=Math.floor((H-125)/lineH);rows=Math.max(23,Math.min(42,availableRows));
        centerX=W/2;maxR=Math.min(Math.floor((W/cw)*.455),Math.floor((rows-5)*.94));maxR=Math.max(13,maxR);
        foliageEnd=rows-6;var treeHeight=rows*lineH;topY=Math.max(62,(H-treeHeight)/2+6);
        makeTree();makeWeather();started=performance.now();
        if(reduceMotion){drawBackground(started);drawTree(started,rows);drawSnow(0,started);}
    }
    function radiusAt(row){
        var foliageRows=foliageEnd-2,t=Math.max(0,Math.min(.9999,(row-2)/Math.max(1,foliageRows-1)));
        var tiers=7,tierPos=t*tiers,tier=Math.min(tiers-1,Math.floor(tierPos)),local=tierPos-tier;
        var tierMax=maxR*Math.pow((tier+1)/tiers,.92),tierMin=tier===0?.6:maxR*Math.pow(tier/tiers,.92)*.57;
        return tierMin+(tierMax-tierMin)*Math.pow(local,.78)+Math.sin(row*1.73)*.52+Math.sin(row*.61)*.38;
    }
    function makeTree(){
        cells=[];bulbs=[];
        var glyphs=['.',',',"'",String.fromCharCode(96),':',';','*','+','x','X','^','Y','&'];
        for(var y=0;y<rows;y++){
            var row=[];
            for(var x=-maxR-3;x<=maxR+3;x++){
                var cell=null;
                if(y===0&&x===0)cell={ch:'✦',kind:'star'};
                else if(y===1&&Math.abs(x)<=1)cell={ch:x===0?'|':'.',kind:'top'};
                else if(y>=2&&y<=foliageEnd){
                    var radius=radiusAt(y),ax=Math.abs(x),edge=radius-ax;
                    if(edge>=-.12){
                        var n=hash(x+120,y+300,3),ch;
                        if(edge<.75)ch=["'",'.',',',String.fromCharCode(96)][Math.floor(n*4)];
                        else if(edge<2)ch=['^','*','+','x'][Math.floor(n*4)];
                        else ch=glyphs[Math.floor(n*glyphs.length)];
                        if(!(edge>2.5&&n<.035)){
                            var shade='leaf',sideShade=x<0?.74:1,branchShade=.72+.28*hash(x+900,y,9);
                            if(edge<1.2)shade='tip';else if(hash(x,y,15)<.17)shade='deep';
                            cell={ch:ch,kind:shade,opacity:Math.min(1,sideShade*branchShade)};
                        }
                    }
                    if(x===0&&y>3&&y<foliageEnd-1&&hash(x,y,71)>.24)cell={ch:'|',kind:'bark'};
                    var tierRow=Math.floor(((y-2)/Math.max(1,foliageEnd-2))*7),tierStart=2+Math.round(tierRow*(foliageEnd-2)/7);
                    var branchDX=Math.floor((y-tierStart)*.77)+2;
                    if(y>=tierStart&&y<=tierStart+3&&Math.abs(x)===branchDX&&branchDX<radius-1)cell={ch:x<0?'/':'\\',kind:'branch'};
                    if(cell&&ax>2&&edge>.8&&edge<radius*.82&&hash(x+70,y+20,101)>.875){
                        var id=bulbs.length,color=palette[Math.floor(hash(x,y,202)*palette.length)];
                        bulbs.push({x:x,y:y,color:color,phase:hash(x,y,303)*Math.PI*2,speed:1.1+hash(x,y,404)*1.7});
                        cell={ch:'●',kind:'bulb',bulb:id};
                    }
                }else if(y>foliageEnd&&y<rows-1){
                    if(Math.abs(x)<=2){var bark=['|','!','|','l'][Math.floor(hash(x,y,5)*4)];cell={ch:bark,kind:'bark'};}
                }else if(y===rows-1&&Math.abs(x)<=5&&hash(x,y,1)>.24)cell={ch:'_',kind:'snowGround'};
                row.push({x:x,y:y,cell:cell});
            }
            cells.push(row);
        }
    }
    function makeWeather(){
        flakes=Array.from({length:Math.min(95,Math.floor(W/5))},function(){return{x:rand(0,W),y:rand(0,H),speed:rand(12,38),drift:rand(-9,9),size:rand(7,13),phase:rand(0,7)};});
        stars=Array.from({length:Math.min(145,Math.floor(W/4.5))},function(_,i){
            var large=i<13;
            return{x:rand(0,W),y:rand(0,H*.48),r:large?rand(1.7,2.8):rand(.45,1.35),phase:rand(0,Math.PI*2),speed:rand(.65,1.65),glyph:large?(Math.random()>.5?'✦':'✧'):(Math.random()>.68?'·':'*'),color:Math.random()>.72?'#ffe7b0':'#d9efff',large:large};
        });
        shootingStar=null;nextShooting=performance.now()+rand(1800,4200);
    }
    function drawBackground(t){
        var bg=ctx.createLinearGradient(0,0,0,H);bg.addColorStop(0,'#020512');bg.addColorStop(.38,'#081329');bg.addColorStop(.72,'#10252d');bg.addColorStop(1,'#101c24');
        ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
        var nebulae=[[W*.17,H*.18,Math.min(W,H)*.38,'rgba(67,83,173,.16)'],[W*.82,H*.22,Math.min(W,H)*.34,'rgba(127,65,153,.13)'],[W*.53,H*.05,Math.min(W,H)*.42,'rgba(48,119,143,.12)']];
        nebulae.forEach(function(n){var g=ctx.createRadialGradient(n[0],n[1],1,n[0],n[1],n[2]);g.addColorStop(0,n[3]);g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.fillRect(n[0]-n[2],n[1]-n[2],n[2]*2,n[2]*2);});
        var halo=ctx.createRadialGradient(centerX,topY+rows*lineH*.55,4,centerX,topY+rows*lineH*.55,Math.min(W,H)*.68);
        halo.addColorStop(0,'rgba(23,104,65,.22)');halo.addColorStop(.62,'rgba(15,60,53,.08)');halo.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=halo;ctx.fillRect(0,0,W,H);
        var mx=W*.84,my=H*.16,mr=Math.max(13,Math.min(24,W*.026)),moonGlow=ctx.createRadialGradient(mx,my,2,mx,my,mr*4.5);
        moonGlow.addColorStop(0,'rgba(190,218,255,.20)');moonGlow.addColorStop(1,'rgba(140,180,255,0)');
        ctx.fillStyle=moonGlow;ctx.fillRect(mx-mr*4.5,my-mr*4.5,mr*9,mr*9);
        ctx.font=(mr*2.15)+'px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='#b9d9ff';ctx.shadowBlur=23;ctx.fillStyle='rgba(230,240,255,.88)';ctx.fillText('☾',mx,my);ctx.shadowBlur=0;
        stars.forEach(function(s){
            var twinkle=.28+.72*(.5+.5*Math.sin(t*.001*s.speed+s.phase));
            ctx.globalAlpha=twinkle;ctx.font=(s.large?13+s.r*2:7+s.r*2)+'px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';
            ctx.fillStyle=s.color;ctx.shadowColor=s.large?s.color:'#b9d9ff';ctx.shadowBlur=s.large?7+14*twinkle:2+4*twinkle;ctx.fillText(s.glyph,s.x,s.y);
            if(s.large&&twinkle>.78){ctx.strokeStyle='rgba(255,244,210,'+(.25*twinkle)+')';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(s.x-8,s.y);ctx.lineTo(s.x+8,s.y);ctx.moveTo(s.x,s.y-8);ctx.lineTo(s.x,s.y+8);ctx.stroke();}
        });
        ctx.globalAlpha=1;ctx.shadowBlur=0;
        var vignette=ctx.createRadialGradient(W*.5,H*.47,Math.min(W,H)*.22,W*.5,H*.47,Math.max(W,H)*.76);
        vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(.72,'rgba(0,0,0,.12)');vignette.addColorStop(1,'rgba(0,0,0,.55)');ctx.fillStyle=vignette;ctx.fillRect(0,0,W,H);
        if(!shootingStar&&t>nextShooting){shootingStar={x:rand(W*.12,W*.72),y:rand(H*.04,H*.25),vx:rand(330,470),vy:rand(110,180),life:0,duration:1.05};nextShooting=t+rand(5200,9000);}
        if(shootingStar){
            var q=shootingStar;q.life+=.016;var progress=Math.min(1,q.life/q.duration),sx=q.x+q.vx*q.life,sy=q.y+q.vy*q.life;
            var tail=ctx.createLinearGradient(sx-q.vx*.17,sy-q.vy*.17,sx,sy);tail.addColorStop(0,'rgba(160,205,255,0)');tail.addColorStop(1,'rgba(255,250,220,.95)');
            ctx.strokeStyle=tail;ctx.lineWidth=2.2;ctx.shadowColor='#d8edff';ctx.shadowBlur=13;ctx.beginPath();ctx.moveTo(sx-q.vx*.17,sy-q.vy*.17);ctx.lineTo(sx,sy);ctx.stroke();
            ctx.fillStyle='#fff9df';ctx.beginPath();ctx.arc(sx,sy,2.2,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
            if(progress>=1||sx>W+30||sy>H*.52)shootingStar=null;
        }
    }
    function drawTree(t,reveal){
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+font+'px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        var showRows=Math.min(rows,reveal);
        for(var y=0;y<showRows;y++){
            var rowFade=Math.max(0,Math.min(1,reveal-y)),alpha=Math.min(1,rowFade*1.8);
            cells[y].forEach(function(item){
                var x=item.x,cell=item.cell;if(!cell||cell.ch===' ')return;
                var px=centerX+x*cw,py=topY+y*lineH;
                ctx.globalAlpha=alpha*(cell.opacity===undefined?1:cell.opacity);ctx.shadowBlur=0;
                var color='#37a96c';
                if(cell.kind==='leaf')color=x<0?'#17643f':'#26975a';if(cell.kind==='deep')color='#10452f';if(cell.kind==='tip')color='#65c985';
                if(cell.kind==='branch')color='#8bba83';if(cell.kind==='bark')color='#a8794d';if(cell.kind==='top')color='#b5dfbf';if(cell.kind==='snowGround')color='#b4c8c5';
                if(cell.kind==='star'){var pulse=.78+.22*(.5+.5*Math.sin(t*.0035));color='#fffbe5';ctx.globalAlpha=alpha*pulse;ctx.font='bold '+(font*1.9)+'px Georgia, serif';ctx.shadowColor='#fff0a0';ctx.shadowBlur=24+24*pulse;}
                if(cell.kind==='bulb'){
                    var b=bulbs[cell.bulb],bpulse=.12+.88*(.5+.5*Math.sin(t*.0032*b.speed+b.phase));color=b.color;
                    var glowRadius=10+17*bpulse,bulbGlow=ctx.createRadialGradient(px,py,0,px,py,glowRadius);
                    bulbGlow.addColorStop(0,b.color+'ee');bulbGlow.addColorStop(.22,b.color+'88');bulbGlow.addColorStop(.58,b.color+'22');bulbGlow.addColorStop(1,b.color+'00');
                    ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=alpha*(.68+.55*bpulse);ctx.fillStyle=bulbGlow;ctx.fillRect(px-glowRadius,py-glowRadius,glowRadius*2,glowRadius*2);ctx.restore();
                    ctx.globalAlpha=alpha*(.82+.18*bpulse);ctx.shadowColor=b.color;ctx.shadowBlur=16+30*bpulse;
                }
                if(cell.kind==='bark')ctx.shadowColor='#80502e';ctx.fillStyle=color;ctx.fillText(cell.ch,px,py);
                if(cell.kind==='bulb'){
                    var sparkle=.5+.5*Math.sin(t*.0032*b.speed+b.phase);
                    if(sparkle>.91){ctx.save();ctx.globalAlpha=alpha*(sparkle-.78)*2.4;ctx.strokeStyle='#fffbe8';ctx.lineWidth=.8;ctx.shadowColor=b.color;ctx.shadowBlur=9;ctx.beginPath();ctx.moveTo(px-4,py);ctx.lineTo(px+4,py);ctx.moveTo(px,py-4);ctx.lineTo(px,py+4);ctx.stroke();ctx.restore();}
                }
            });
        }
        ctx.globalAlpha=1;ctx.shadowBlur=0;drawTopStar(t,reveal);
        if(reveal>=rows){
            var groundY=topY+(rows-1)*lineH+8,gr=ctx.createRadialGradient(centerX,groundY,2,centerX,groundY,maxR*cw*1.35);
            gr.addColorStop(0,'rgba(194,220,212,.24)');gr.addColorStop(1,'rgba(194,220,212,0)');ctx.fillStyle=gr;ctx.fillRect(centerX-maxR*cw*1.4,groundY-18,maxR*cw*2.8,40);
        }
    }
    function drawTopStar(t,reveal){
        var starReveal=Math.max(0,Math.min(1,reveal));if(starReveal<=0)return;
        var x=centerX,y=topY,pulse=.72+.28*(.5+.5*Math.sin(t*.0032)),radius=Math.max(22,font*4.6);
        ctx.save();ctx.globalCompositeOperation='lighter';ctx.globalAlpha=starReveal;
        var halo=ctx.createRadialGradient(x,y,0,x,y,radius*(2.7+.25*pulse));
        halo.addColorStop(0,'rgba(255,255,224,'+(.62*pulse)+')');halo.addColorStop(.16,'rgba(255,221,105,'+(.34*pulse)+')');halo.addColorStop(.43,'rgba(255,183,67,'+(.13*pulse)+')');halo.addColorStop(1,'rgba(255,174,55,0)');
        ctx.fillStyle=halo;ctx.fillRect(x-radius*3,y-radius*3,radius*6,radius*6);ctx.lineCap='round';
        for(var i=0;i<4;i++){
            var a=i*Math.PI/2+Math.PI/4,inner=radius*.36,outer=radius*(1.05+.35*pulse);
            var grad=ctx.createLinearGradient(x+Math.cos(a)*inner,y+Math.sin(a)*inner,x+Math.cos(a)*outer,y+Math.sin(a)*outer);
            grad.addColorStop(0,'rgba(255,255,235,.85)');grad.addColorStop(1,'rgba(255,220,125,0)');
            ctx.strokeStyle=grad;ctx.lineWidth=i%2===0?2.2:1.2;ctx.shadowColor='#ffe58a';ctx.shadowBlur=17+17*pulse;
            ctx.beginPath();ctx.moveTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner);ctx.lineTo(x+Math.cos(a)*outer,y+Math.sin(a)*outer);ctx.stroke();
        }
        ctx.save();ctx.translate(x,y);ctx.rotate(Math.sin(t*.00055)*.075);
        var spikes=8,outerR=font*(1.95+.16*pulse),innerR=outerR*.34;ctx.beginPath();
        for(var j=0;j<spikes*2;j++){var angle=-Math.PI/2+j*Math.PI/spikes,r=j%2===0?outerR:innerR,px=Math.cos(angle)*r,py=Math.sin(angle)*r;if(j===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);}
        ctx.closePath();ctx.fillStyle='#fffde8';ctx.shadowColor='#ffe16a';ctx.shadowBlur=26+26*pulse;ctx.fill();
        ctx.beginPath();ctx.arc(0,0,font*.36,0,Math.PI*2);ctx.fillStyle='#fff';ctx.shadowColor='#fff';ctx.shadowBlur=20;ctx.fill();ctx.restore();
        for(var k=0;k<4;k++){
            var sa=t*.00032+k*Math.PI/2,d=radius*(1.65+.16*Math.sin(t*.0015+k)),sx=x+Math.cos(sa)*d,sy=y+Math.sin(sa)*d*.72,tw=.25+.75*(.5+.5*Math.sin(t*.004+k*1.7));
            ctx.globalAlpha=starReveal*tw;ctx.fillStyle='#fff4bd';ctx.shadowColor='#ffe58a';ctx.shadowBlur=12;ctx.font=(font*1.1)+'px Georgia, serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(k%2?'✧':'·',sx,sy);
        }
        ctx.restore();
    }
    function drawSnow(dt,t){
        ctx.textAlign='center';ctx.textBaseline='middle';
        flakes.forEach(function(f){
            f.y+=f.speed*dt;f.x+=(f.drift+Math.sin(t*.0007+f.phase)*4)*dt;
            if(f.y>H+15){f.y=-12;f.x=rand(0,W);}if(f.x<-12)f.x=W+10;if(f.x>W+12)f.x=-10;
            ctx.font=f.size+'px ui-monospace, monospace';ctx.fillStyle='rgba(222,240,246,'+(.25+.5*(.5+.5*Math.sin(t*.001+f.phase)))+')';
            ctx.shadowColor='rgba(180,220,245,.7)';ctx.shadowBlur=5;ctx.fillText(Math.sin(f.phase)>.2?'.':'*',f.x,f.y);
        });
        ctx.shadowBlur=0;
    }
    function synthNote(frequency,when,duration,volume,wave,shimmer){
        if(!audioContext||!masterGain)return;
        var osc=audioContext.createOscillator(),env=audioContext.createGain();osc.type=wave||'sine';osc.frequency.setValueAtTime(frequency,when);
        env.gain.setValueAtTime(.0001,when);env.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),when+.025);
        env.gain.exponentialRampToValueAtTime(Math.max(.0001,volume*.34),when+Math.min(.19,duration*.42));env.gain.exponentialRampToValueAtTime(.0001,when+duration);
        osc.connect(env);env.connect(masterGain);osc.start(when);osc.stop(when+duration+.035);
        if(shimmer){
            var overtone=audioContext.createOscillator(),overtoneEnv=audioContext.createGain();overtone.type='sine';overtone.frequency.setValueAtTime(frequency*2.01,when);
            overtoneEnv.gain.setValueAtTime(.0001,when);overtoneEnv.gain.exponentialRampToValueAtTime(Math.max(.0001,volume*.20),when+.018);
            overtoneEnv.gain.exponentialRampToValueAtTime(.0001,when+duration*.72);overtone.connect(overtoneEnv).connect(masterGain);overtone.start(when);overtone.stop(when+duration*.72+.03);
        }
    }
    function scheduleMusicLoop(startAt){
        var cursor=0;
        melody.forEach(function(item){var name=item[0],beats=item[1],duration=beats*beat;if(name)synthNote(noteHz[name],startAt+cursor*beat,Math.max(.12,duration*.9),.075,'sine',true);cursor+=beats;});
        chords.forEach(function(chord,bar){var at=startAt+bar*4*beat;chord.notes.forEach(function(name,index){synthNote(noteHz[name]/2,at,3.7*beat,index===0?.022:.016,'triangle',false);});chord.arp.forEach(function(name,step){synthNote(noteHz[name]/2,at+step*beat,.46*beat,.014,'sine',false);});});
        nextLoopAt=startAt+loopBeats*beat;
    }
    function startMusic(){
        if(musicPlaying)return Promise.resolve(true);
        if(musicStartPromise)return musicStartPromise;
        musicStartPromise=(async function(){
            var AudioContextClass=window.AudioContext||window.webkitAudioContext;
            if(!AudioContextClass)return false;
            if(!audioContext){audioContext=new AudioContextClass();masterGain=audioContext.createGain();masterGain.gain.value=.0001;masterGain.connect(audioContext.destination);}
            try{
                if(audioContext.state!=='running'){
                    await Promise.race([
                        audioContext.resume(),
                        new Promise(function(resolve){window.setTimeout(resolve,850);})
                    ]);
                }
            }catch(_){return false;}
            if(audioContext.state!=='running')return false;
            var now=audioContext.currentTime;masterGain.gain.cancelScheduledValues(now);masterGain.gain.setTargetAtTime(.82,now,.18);
            musicPlaying=true;musicButton.setAttribute('aria-pressed','true');musicButton.setAttribute('aria-label','Jingle Bells musiqasini o‘chirish');musicLabel.textContent='♫ JINGLE BELLS';
            nextLoopAt=audioContext.currentTime+.12;scheduleMusicLoop(nextLoopAt);window.clearInterval(musicTimer);
            musicTimer=window.setInterval(function(){if(!musicPlaying||!audioContext||!active)return;while(nextLoopAt<audioContext.currentTime+1.1)scheduleMusicLoop(nextLoopAt);},220);
            return true;
        })();
        var attempt=musicStartPromise;
        attempt.then(function(){if(musicStartPromise===attempt)musicStartPromise=null;},function(){if(musicStartPromise===attempt)musicStartPromise=null;});
        return attempt;
    }
    function showMusicPrompt(){
        if(!active||musicPlaying)return;
        var AudioContextClass=window.AudioContext||window.webkitAudioContext;
        if(!AudioContextClass){musicLabel.textContent='AUDIO YO‘Q';return;}
        musicLabel.textContent='BIR MARTA BOSING';
        musicButton.setAttribute('aria-label','Jingle Bells musiqasini boshlash uchun ekranga bir marta bosing');
        if(hint)hint.textContent='MUSIQA UCHUN EKRANGA BIR MARTA BOSING';
    }
    function attemptAutomaticMusic(){
        startMusic().then(function(started){if(!started)showMusicPrompt();}).catch(function(){showMusicPrompt();});
    }
    function stopMusic(){
        musicPlaying=false;window.clearInterval(musicTimer);musicTimer=null;
        if(audioContext&&masterGain&&audioContext.state!=='closed'){var now=audioContext.currentTime;masterGain.gain.cancelScheduledValues(now);masterGain.gain.setTargetAtTime(.0001,now,.10);}
        musicButton.setAttribute('aria-pressed','false');musicButton.setAttribute('aria-label','Jingle Bells musiqasini yoqish');musicLabel.textContent='JINGLE BELLS';
    }
    function animate(now){
        if(!active||reduceMotion)return;
        var dt=Math.min(.04,(now-last)/1000||.016);last=now;drawBackground(now);
        var elapsed=now-started,reveal=Math.min(rows,elapsed/105);drawTree(now,reveal);drawSnow(dt,now);
        rafId=window.requestAnimationFrame(animate);
    }
    function restart(){if(reduceMotion||!active)return;started=performance.now();shootingStar=null;nextShooting=started+rand(1200,2600);}
    function onVisibilityChange(){if(document.hidden&&musicPlaying)stopMusic();}
    function close(){
        if(!active)return;active=false;stopMusic();if(rafId)window.cancelAnimationFrame(rafId);
        window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',onVisibilityChange);window.removeEventListener('keydown',onKeydown);
        if(seasonTimer)window.clearInterval(seasonTimer);
        document.body.style.overflow=oldOverflow;overlay.classList.add('is-closing');window.setTimeout(function(){overlay.remove();},650);
        if(audioContext&&audioContext.state!=='closed')window.setTimeout(function(){audioContext.close().catch(function(){});},180);
        if(oldFocus&&typeof oldFocus.focus==='function')oldFocus.focus();
    }
    function onKeydown(event){
        if(event.key==='Escape'){event.preventDefault();close();return;}if(event.key!=='Tab')return;
        var focusables=[musicButton,dismissButton],first=focusables[0],lastButton=focusables[focusables.length-1];
        if(event.shiftKey&&document.activeElement===first){event.preventDefault();lastButton.focus();}
        else if(!event.shiftKey&&document.activeElement===lastButton){event.preventDefault();first.focus();}
    }
    canvas.addEventListener('pointerdown',restart);
    overlay.addEventListener('pointerdown',function(event){
        var target=event.target;
        if(musicPlaying||(target&&target.closest&&target.closest('[data-uny-dismiss],[data-uny-music],a')))return;
        startMusic().then(function(started){if(!started)showMusicPrompt();}).catch(function(){showMusicPrompt();});
    });
    musicButton.addEventListener('click',async function(){
        if(musicPlaying){stopMusic();return;}musicButton.disabled=true;
        try{var started=await startMusic();if(!started)showMusicPrompt();}
        catch(error){console.warn('ULmovi New Year audio could not start:',error);showMusicPrompt();}
        finally{musicButton.disabled=false;}
    });
    dismissButton.addEventListener('click',close);window.addEventListener('resize',resize);
    document.addEventListener('visibilitychange',onVisibilityChange);window.addEventListener('keydown',onKeydown);
    resize();if(!reduceMotion)rafId=window.requestAnimationFrame(animate);
    seasonTimer=window.setInterval(function(){if(active&&!isNewYearSeason(new Date()))close();},60000);
    window.setTimeout(attemptAutomaticMusic,0);
    window.setTimeout(function(){if(active)musicButton.focus({preventScroll:true});},100);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
