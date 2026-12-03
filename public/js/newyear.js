/* ULmovi New Year experience. No external libraries or media files required. */
(function () {
    'use strict';
    var SESSION_KEY = 'ulmovi:newyear-experience:dismissed:v1';
    var palette = ['#ffdc76','#ff6678','#72d8ff','#b995ff','#ff9b55','#8de6a6','#f6a6d5'];
    var notes = { C5:523.25, D5:587.33, E5:659.25, F5:698.46, G5:783.99 };
    var melody = [
        ['E5',0,.22],['E5',.25,.22],['E5',.5,.48],['E5',1,.22],['E5',1.25,.22],['E5',1.5,.48],
        ['E5',2,.22],['G5',2.25,.22],['C5',2.5,.28],['D5',2.82,.18],['E5',3,.7],
        ['F5',4,.22],['F5',4.25,.22],['F5',4.5,.22],['F5',4.75,.22],['F5',5,.22],
        ['E5',5.25,.22],['E5',5.5,.22],['E5',5.75,.18],['E5',6,.2],['D5',6.25,.2],
        ['D5',6.5,.2],['E5',6.75,.22],['D5',7,.22],['G5',7.25,.72]
    ];

    function init() {
        var path = window.location.pathname || '/';
        var isHome = path === '/' || path.endsWith('/index.html') || path.endsWith('/');
        if (!isHome || !document.querySelector('.navbar') || !document.getElementById('moviesGrid')) return;
        try {
            if (window.sessionStorage.getItem(SESSION_KEY) === '1') return;
            window.sessionStorage.setItem(SESSION_KEY, '1');
        } catch (error) { /* session storage may be disabled */ }

        var overlay = document.createElement('section');
        overlay.className = 'ulmovi-newyear';
        overlay.id = 'ulmoviNewYearExperience';
        overlay.setAttribute('role','dialog');
        overlay.setAttribute('aria-modal','true');
        overlay.setAttribute('aria-labelledby','ulmoviNewYearTitle');
        overlay.setAttribute('aria-describedby','ulmoviNewYearDescription');
        overlay.setAttribute('tabindex','-1');
        overlay.innerHTML = [
            '<div class="ulmovi-newyear__sky" aria-hidden="true"></div>',
            '<canvas class="ulmovi-newyear__canvas" aria-hidden="true"></canvas>',
            '<div class="ulmovi-newyear__moon" aria-hidden="true"></div>',
            '<div class="ulmovi-newyear__vignette" aria-hidden="true"></div>',
            '<div class="ulmovi-newyear__shell">',
              '<header class="ulmovi-newyear__header">',
                '<div><a class="ulmovi-newyear__brand" href="index.html" aria-label="ULmovi bosh sahifa">UL<span>movi</span></a><span class="ulmovi-newyear__event">NEW YEAR EXPERIENCE</span></div>',
                '<div class="ulmovi-newyear__controls">',
                  '<button class="ulmovi-newyear__control ulmovi-newyear__music" type="button" data-uny-music aria-pressed="false" aria-label="Jingle Bells musiqasini yoqish">♫ Jingle Bells</button>',
                  '<button class="ulmovi-newyear__control" type="button" data-uny-dismiss>O‘tkazib yuborish ×</button>',
                '</div>',
              '</header>',
              '<main class="ulmovi-newyear__scene">',
                '<div class="ulmovi-newyear__copy">',
                  '<p class="ulmovi-newyear__eyebrow">ULmovi bayramni taqdim etadi</p>',
                  '<h1 class="ulmovi-newyear__title" id="ulmoviNewYearTitle">Yangi yil <span>mo‘jizasi</span></h1>',
                  '<p class="ulmovi-newyear__description" id="ulmoviNewYearDescription">Qishning sokin sehrini, porlagan chiroqlarni va unutilmas kino kechalarini his eting.</p>',
                '</div>',
                '<div class="ulmovi-newyear__tree-stage" aria-hidden="true">',
                  '<div class="ulmovi-newyear__tree-halo"></div>',
                  '<div class="ulmovi-newyear__tree-wrap"><span class="ulmovi-newyear__star">✦</span><div class="ulmovi-newyear__tree" data-uny-tree></div></div>',
                  '<div class="ulmovi-newyear__ground"></div>',
                '</div>',
              '</main>',
              '<footer class="ulmovi-newyear__footer">',
                '<p class="ulmovi-newyear__footer-note">Yorqin lahzalar, iliq xotiralar · ULmovi</p>',
                '<button class="ulmovi-newyear__enter" type="button" data-uny-dismiss>Kinolar olamiga kirish <span aria-hidden="true">→</span></button>',
              '</footer>',
            '</div>'
        ].join('');
        document.body.append(overlay);

        var oldOverflow = document.body.style.overflow;
        var oldFocus = document.activeElement;
        document.body.style.overflow = 'hidden';
        var dismissButtons = Array.prototype.slice.call(overlay.querySelectorAll('[data-uny-dismiss]'));
        var musicButton = overlay.querySelector('[data-uny-music]');
        var tree = overlay.querySelector('[data-uny-tree]');
        var reducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
        buildTree(tree);
        var stopSky = startSky(overlay.querySelector('canvas'), reducedMotion);
        var music = createMusic(musicButton);

        function close() {
            if (!overlay.isConnected) return;
            music.stop();
            stopSky();
            window.removeEventListener('keydown', onKeydown);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            document.body.style.overflow = oldOverflow;
            overlay.classList.add('is-closing');
            window.setTimeout(function () { overlay.remove(); }, 700);
            if (oldFocus && typeof oldFocus.focus === 'function') oldFocus.focus();
        }
        function onVisibilityChange() {
            if (document.hidden) music.stop();
        }
        function onKeydown(event) {
            if (event.key === 'Escape') {
                event.preventDefault();
                close();
                return;
            }
            if (event.key !== 'Tab') return;
            var focusables = Array.prototype.slice.call(overlay.querySelectorAll('button:not([disabled]),a[href]'));
            if (!focusables.length) return;
            var first = focusables[0];
            var last = focusables[focusables.length - 1];
            if (event.shiftKey && document.activeElement === first) {
                event.preventDefault(); last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault(); first.focus();
            }
        }
        dismissButtons.forEach(function (button) { button.addEventListener('click', close); });
        musicButton.addEventListener('click', function () { music.toggle(); });
        window.addEventListener('keydown', onKeydown);
        document.addEventListener('visibilitychange', onVisibilityChange);
        window.setTimeout(function () {
            if (overlay.isConnected) musicButton.focus({ preventScroll:true });
        }, 100);
    }

    function hash(row, col) {
        var value = Math.sin(row * 127.1 + col * 311.7) * 43758.5453;
        return value - Math.floor(value);
    }

    function buildTree(container) {
        var height = 29;
        var width = 63;
        var center = Math.floor(width / 2);
        var bulbs = new Map();
        for (var row = 3; row < 26; row += 1) {
            var half = Math.floor(2 + row / 25 * 26);
            for (var col = center - half + 2; col <= center + half - 2; col += 1) {
                if (hash(row + 8, col + 19) < .075) {
                    var colorIndex = Math.floor(hash(row + 41, col + 7) * palette.length);
                    var symbolIndex = Math.floor(hash(row + 4, col + 71) * 4);
                    bulbs.set(row + ':' + col, {
                        symbol: ['o','*','+','.'][symbolIndex],
                        color: palette[colorIndex],
                        delay: Math.floor(hash(row + 23, col + 3) * 1700)
                    });
                }
            }
        }
        for (var y = 0; y < height; y += 1) {
            var line = document.createElement('div');
            line.className = 'ulmovi-newyear__tree-line';
            line.style.setProperty('--uny-line-delay', String(y * 74) + 'ms');
            var plain = '';
            function flush() {
                if (plain) {
                    line.append(document.createTextNode(plain));
                    plain = '';
                }
            }
            for (var x = 0; x < width; x += 1) {
                var dx = x - center;
                var character = ' ';
                if (y <= 25) {
                    var reach = Math.floor(2 + y / 25 * 26);
                    var distance = Math.abs(dx);
                    if (distance <= reach) {
                        var edge = reach - distance;
                        var texture = hash(y + 2, x + 11);
                        if (edge < 1.15) character = dx < 0 ? '/' : '\\';
                        else if (y > 3 && y % 6 === 0 && distance > reach * .55) character = dx < 0 ? '/' : '\\';
                        else if (texture < .13) character = '*';
                        else if (texture < .27) character = '.';
                        else if (texture < .43) character = ',';
                        else if (texture < .60) character = ':';
                        else if (texture < .77) character = "'";
                        else if (texture < .90) character = '|';
                        else character = ';';
                    }
                } else if (Math.abs(dx) <= (y === 26 ? 3 : 2)) {
                    character = y === 26 ? '|' : (dx === 0 ? '|' : ':');
                }
                var bulb = bulbs.get(y + ':' + x);
                if (bulb && character !== ' ') {
                    flush();
                    var span = document.createElement('span');
                    span.className = 'ulmovi-newyear__bulb';
                    span.textContent = bulb.symbol;
                    span.style.setProperty('--uny-bulb', bulb.color);
                    span.style.setProperty('--uny-bulb-delay', String(bulb.delay) + 'ms');
                    line.append(span);
                } else {
                    plain += character;
                }
            }
            flush();
            container.append(line);
        }
    }

    function startSky(canvas, reducedMotion) {
        var ctx = canvas.getContext('2d', { alpha:true });
        if (!ctx) return function () {};
        var width = 0, height = 0, frame = 0, active = true, raf = 0;
        var ratio = Math.min(window.devicePixelRatio || 1, 1.6);
        var stars = Array.from({ length:105 }, function () {
            return { x:Math.random(), y:Math.random() * .72, radius:.35 + Math.random() * 1.35, phase:Math.random() * Math.PI * 2, speed:.008 + Math.random() * .018 };
        });
        var flakes = Array.from({ length:window.innerWidth < 600 ? 54 : 105 }, function () {
            return { x:Math.random(), y:Math.random(), radius:.55 + Math.random() * 1.9, speed:.0008 + Math.random() * .0021, drift:(Math.random() - .5) * .0007, alpha:.28 + Math.random() * .58 };
        });
        var shooting = null;
        var nextShooting = 650 + Math.random() * 800;
        function resize() {
            width = window.innerWidth; height = window.innerHeight;
            canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        }
        function render() {
            if (!active) return;
            frame += 1;
            ctx.clearRect(0, 0, width, height);
            stars.forEach(function (star) {
                var twinkle = reducedMotion ? .7 : .35 + (Math.sin(frame * star.speed + star.phase) + 1) * .28;
                ctx.beginPath(); ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(255,242,210,' + twinkle + ')'; ctx.fill();
            });
            flakes.forEach(function (flake) {
                if (!reducedMotion) {
                    flake.y += flake.speed;
                    flake.x += flake.drift + Math.sin(frame * .012 + flake.y * 8) * .00012;
                    if (flake.y > 1.02) { flake.y = -.02; flake.x = Math.random(); }
                    if (flake.x < -.02) flake.x = 1.02;
                    if (flake.x > 1.02) flake.x = -.02;
                }
                ctx.beginPath(); ctx.arc(flake.x * width, flake.y * height, flake.radius, 0, Math.PI * 2);
                ctx.fillStyle = 'rgba(229,241,255,' + flake.alpha + ')'; ctx.fill();
            });
            if (!reducedMotion) {
                if (!shooting) {
                    nextShooting -= 1;
                    if (nextShooting <= 0) shooting = { x:Math.random() * width * .82 + width * .08, y:Math.random() * height * .38, life:0 };
                } else {
                    var gradient = ctx.createLinearGradient(shooting.x, shooting.y, shooting.x - 105, shooting.y + 48);
                    gradient.addColorStop(0, 'rgba(255,248,220,.9)'); gradient.addColorStop(1, 'rgba(255,218,150,0)');
                    ctx.strokeStyle = gradient; ctx.lineWidth = 1.7; ctx.beginPath();
                    ctx.moveTo(shooting.x, shooting.y); ctx.lineTo(shooting.x - 105, shooting.y + 48); ctx.stroke();
                    shooting.x += 7; shooting.y += 3.2; shooting.life += 1;
                    if (shooting.life > 30) { shooting = null; nextShooting = 700 + Math.random() * 900; }
                }
            }
            if (!reducedMotion) raf = window.requestAnimationFrame(render);
        }
        resize(); window.addEventListener('resize', resize); render();
        return function () {
            active = false;
            if (raf) window.cancelAnimationFrame(raf);
            window.removeEventListener('resize', resize);
        };
    }

    function createMusic(button) {
        var audio = null, master = null, loopTimer = 0, playing = false;
        function ensureAudio() {
            if (audio) return true;
            var AudioClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioClass) return false;
            audio = new AudioClass();
            master = audio.createGain();
            master.gain.value = .0001;
            master.connect(audio.destination);
            return true;
        }
        function tone(frequency, start, duration, volume) {
            var oscillator = audio.createOscillator();
            var envelope = audio.createGain();
            oscillator.type = 'sine';
            oscillator.frequency.setValueAtTime(frequency, start);
            envelope.gain.setValueAtTime(.0001, start);
            envelope.gain.exponentialRampToValueAtTime(volume, start + .018);
            envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
            oscillator.connect(envelope); envelope.connect(master);
            oscillator.start(start); oscillator.stop(start + duration + .04);
        }
        function schedule() {
            if (!playing || !audio) return;
            var start = audio.currentTime + .08;
            melody.forEach(function (item) {
                tone(notes[item[0]], start + item[1], item[2], .72);
                tone(notes[item[0]] * 2, start + item[1], item[2] * .72, .11);
            });
            loopTimer = window.setTimeout(schedule, 8200);
        }
        async function start() {
            if (!ensureAudio()) {
                button.textContent = 'Audio mavjud emas';
                return;
            }
            try {
                await audio.resume();
                playing = true;
                master.gain.setTargetAtTime(.24, audio.currentTime, .08);
                button.setAttribute('aria-pressed','true');
                button.setAttribute('aria-label','Jingle Bells musiqasini o‘chirish');
                button.textContent = '♫ Jingle Bells · ON';
                schedule();
            } catch (error) { playing = false; }
        }
        function stop() {
            playing = false;
            window.clearTimeout(loopTimer);
            if (audio && master) master.gain.setTargetAtTime(.0001, audio.currentTime, .035);
            button.setAttribute('aria-pressed','false');
            button.setAttribute('aria-label','Jingle Bells musiqasini yoqish');
            button.textContent = '♫ Jingle Bells';
        }
        return { toggle:function () { if (playing) stop(); else start(); }, stop:stop };
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once:true });
    else init();
})();
