/* 은혜의 하핑 비서실 — 읽기 전용 요약 + 메모 */
(function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ============================================================
     0. 날짜 도우미
     ============================================================ */
  var WD = ['일', '월', '화', '수', '목', '금', '토'];
  function pad2(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayKey() { return ymd(new Date()); }
  function monthKey() { var d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function midnight(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function parseKey(k) {
    var p = String(k || '').split('-').map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1);
  }
  function fmtNum(n) { return (Math.round(Number(n) || 0)).toLocaleString('ko-KR'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ⛺ 캠핑 노트 — 라운지 말풍선·앱 카드·뷰어 헤더에 쓰이는 이름. 바꿀 때는 여기 한 곳만 고치세요. */
  var CAMP_APP = { emoji: '⛺', name: '캠핑 노트', url: 'camping.html?v=72' };
  function campLabel() { return CAMP_APP.emoji + ' ' + CAMP_APP.name; }
  $$('[data-camp-emoji]').forEach(function (el) { el.textContent = CAMP_APP.emoji; });
  $$('[data-camp-name]').forEach(function (el) { el.textContent = CAMP_APP.name; });

  /* ============================================================
     1. 탭 · 안드로이드 뒤로가기
     ============================================================ */
  /* 안쪽 탭에 들어가 있는 동안에는 history 칸을 딱 1층(가드)만
     밀어 둡니다. 뒤로가기를 누르면 그 가드가 한 번 빠지면서
     안쪽 탭 → 📍 맵처럼 한 단계씩 돌아오고, 앱이 바로 꺼지지 않습니다.
     시트·인앱 뷰어는 자기 칸을 그 위에 따로 밀어 두므로, 가드로 돌아오는 popstate는
     '위층이 닫힌 것'으로 보고 탭을 건드리지 않습니다.
     연속으로 다른 탭을 눌러도 가드는 1층만 유지되어 히스토리가 쌓이지 않습니다. */
  var TAB_CUR = 'map';
  var NAV_GUARD = false;
  /* 여행 탭 안쪽 층 — 상세(trDetail)·시트(trSheet)가 각각 history 칸을 하나씩 씁니다.
     뒤로가기 한 번이면 상세 → 목록, 한 번 더면 목록 → 📍 맵으로 돌아옵니다. */
  var TR_DETAIL_PUSHED = false;
  var TR_SHEET_PUSHED = false;

  function navGuardOn() {
    if (NAV_GUARD) return;
    try {
      history.pushState({ hapingGuard: 1 }, '', location.pathname + location.search + location.hash);
      NAV_GUARD = true;
    } catch (e) { NAV_GUARD = false; }
  }
  function navGuardOff() {
    if (!NAV_GUARD) return;
    NAV_GUARD = false;
    try { history.back(); } catch (e) {}
  }
  /* 🧭 v82: 8개 메뉴 탭 위치 —
     · 맵 탭: 헤더 → 겨울방학 배너 → 필터 바 → 빌라 → [메뉴 탭] → 요약 3칸 (빌라 바로 아래 #homeVilla 안으로)
     · 다른 탭: 헤더 바로 아래로 옮겨 어느 탭에서든 맨 위에서 갈아탈 수 있게 */
  function placeTabs(name) {
    var nav = document.querySelector('nav.tabs');
    var hd = document.querySelector('header.top');
    if (!nav || !hd) return;
    var home = document.getElementById('homeVilla');
    var villa = document.getElementById('villaWrap');
    if (name === 'map') {
      if (!home || !villa || villa.parentNode !== home) return;
      if (nav.parentNode !== home || nav.previousElementSibling !== villa) home.insertBefore(nav, villa.nextSibling);
    } else {
      if (nav.parentNode !== hd.parentNode || nav.previousElementSibling !== hd) hd.parentNode.insertBefore(nav, hd.nextSibling);
    }
  }
  function showTab(name) {
    TAB_CUR = name;
    $$('.tab').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.pane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + name); });
    placeTabs(name);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* 탭 버튼·바로가기로 이동 — 홈(map)이 아니면 가드를 켜고, 홈으로 오면 끕니다 */
  function goTab(name) {
    /* 여행 상세·시트를 연 채 다른 탭으로 가면 쌓아 둔 층을 함께 걷어냅니다 */
    if (name !== 'trip' && (TR_DETAIL_PUSHED || TR_SHEET_PUSHED)) trLeaveTripForTab(name === 'map');
    /* 문제집 상세를 연 채 다른 탭으로 가도 층을 걷고 목록으로 되돌립니다 */
    if (name !== 'workbook' && WB_DETAIL_PUSHED) wbLeaveForTab(name === 'map');
    /* 👗 윤봄 OOTD 달력·모달을 연 채 다른 탭으로 가도 입구로 되돌립니다 */
    if (name !== 'ootd' && (OT_CAL_PUSHED || OT_MODAL_PUSHED)) otLeaveForTab();
    showTab(name);
    if (name === 'map') navGuardOff();
    else navGuardOn();
  }
  $$('.tab').forEach(function (b) {
    b.addEventListener('click', function () { goTab(b.dataset.tab); });
  });
  $$('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { goTab(b.dataset.goto); });
  });

  var now = new Date();
  $('#todayLine').textContent = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' +
    WD[now.getDay()] + '요일 · 하핑이가 챙길게요';

  /* 1-a2. 🎄 겨울방학 디데이 배너 (12-21) — 오늘 날짜 기준 자동
     · 방학식 2026-12-24(목) · 개학식 2027-01-28(목) · 종업식 2027-02-12(금)
     · 화면 표시만 — 저장·전송 없음 */
  (function () {
    var el = $('#winterDday'); if (!el) return;
    function dayNum(y, m, d) { return Math.round(Date.UTC(y, m - 1, d) / 86400000); }
    var START = dayNum(2026, 12, 24), BACK = dayNum(2027, 1, 28), END = dayNum(2027, 2, 12);
    var TOTAL = BACK - START, WEEKDAYS = 0, i;
    for (i = 0; i < TOTAL; i++) {
      var wd = new Date((START + i) * 86400000).getUTCDay();
      if (wd >= 1 && wd <= 5) WEEKDAYS++;
    }
    var tn = new Date();
    var t = dayNum(tn.getFullYear(), tn.getMonth() + 1, tn.getDate());
    if (t > END) { el.hidden = true; return; }
    var icon, badge, isLong = false, title, hl;
    if (t < START) {
      var dd = START - t;
      icon = '❄️'; badge = 'D-' + dd; title = '겨울방학 D-' + dd + ' · 12월 24일(목) 방학식!'; hl = 'start';
    } else if (t === START) {
      icon = '❄️'; badge = 'D-DAY'; isLong = true;
      title = '오늘 방학식! 🎄 · 1월 28일(목) 개학식까지 ' + TOTAL + '일'; hl = 'back';
    } else if (t < BACK) {
      var n = t - START, d2 = BACK - t;
      icon = '❄️'; badge = 'D-' + d2; title = '겨울방학 ' + n + '일째 · 개학까지 D-' + d2; hl = 'back';
    } else if (t === BACK) {
      icon = '🎒'; badge = '개학'; isLong = true;
      title = '오늘 개학식! 🎒 · 종업식까지 D-' + (END - BACK); hl = 'end';
    } else if (t < END) {
      var d3 = END - t;
      icon = '🎒'; badge = 'D-' + d3; title = '종업식 D-' + d3 + ' · 2월 12일(금)'; hl = 'end';
    } else {
      icon = '🎓'; badge = '종업'; isLong = true;
      title = '오늘 종업식! 🎓 · 봄방학 시작'; hl = 'end';
    }
    var items = [
      ['start', '12월 24일(목) 방학식'],
      ['back', '1월 28일(목) 개학식'],
      ['end', '2월 12일(금) 종업식']
    ];
    var sub = items.map(function (it) {
      return it[0] === hl ? '<b>' + it[1] + '</b>' : it[1];
    }).join('<i>·</i>');
    el.hidden = false;
    el.innerHTML = '<div class="wdb-in">'
      + '<div class="wdb-period">방학기간 <b>2026.12.24(목)</b> – <b>2027.01.27(수)</b> · 방학 ' + TOTAL + '일 · 평일 ' + WEEKDAYS + '일</div>'
      + '<div class="wdb-main">'
      +   '<span class="wdb-ico" aria-hidden="true">' + icon + '</span>'
      +   '<div class="wdb-title">' + title + '</div>'
      +   '<span class="wdb-badge' + (isLong ? ' long' : '') + '">' + badge + '</span>'
      + '</div>'
      + '<div class="wdb-sub">' + sub + '</div>'
      + '<div class="wdb-cta" aria-hidden="true">슬기로운 겨울방학 열기<i>›</i></div>'
      + '</div>';
    /* ✨ v77: 배너 전체가 버튼 — 탭은 인앱 뷰어의 [data-app="vacation"] 이 열고,
       키보드 Enter·Space 는 여기서 클릭으로 넘깁니다 */
    el.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      el.click();
    });
  })();

  /* 1-b. 오피스 맵 말풍선 움직임 ON/OFF (이 폰에 기억) */
  (function () {
    var MOTION_LS = 'haping_office_motion_v1';
    var wrap = $('#mapWrap'), btn = $('#mapMotion');
    if (!wrap || !btn) return;
    var on = true;
    try { on = localStorage.getItem(MOTION_LS) !== 'off'; } catch (e) {}
    function paint() {
      wrap.classList.toggle('nomotion', !on);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lab = btn.querySelector('b');
      if (lab) lab.textContent = on ? 'ON' : 'OFF';
    }
    paint();
    btn.addEventListener('click', function () {
      on = !on;
      paint();
      try { localStorage.setItem(MOTION_LS, on ? 'on' : 'off'); } catch (e) {}
    });
  })();

  /* 1-c. 💬 말풍선 ON/OFF (기본 ON · 이 폰에 기억) */
  (function () {
    var BUBBLE_LS = 'haping_office_bubble_v1';
    var wrap = $('#mapWrap'), btn = $('#mapBubble');
    if (!wrap || !btn) return;
    var on = true;
    try { on = localStorage.getItem(BUBBLE_LS) !== 'off'; } catch (e) {}
    function paint() {
      wrap.classList.toggle('nobubble', !on);
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var lab = btn.querySelector('b');
      if (lab) lab.textContent = on ? 'ON' : 'OFF';
    }
    paint();
    btn.addEventListener('click', function () {
      on = !on;
      paint();
      try { localStorage.setItem(BUBBLE_LS, on ? 'on' : 'off'); } catch (e) {}
    });
  })();

  /* 1-d. 🏡 3층 유리 빌라 홈 (2026-12-27 v73) — 층 필터 · 이름 숨김 · 지시선
     · 배경 이미지(원본 1092×1213) 위에 투명 캡슐 태그와 얇은 초록 지시선을 겹칩니다.
     · 글씨(4종·4단계)나 화면 폭이 바뀌어도 캡슐 가장자리에 선이 딱 붙도록 실제 위치를 재서 다시 그립니다.
     · 아무 데이터도 저장·전송하지 않습니다 (이름 숨김 설정만 이 폰 localStorage). */
  (function () {
    var wrap = $('#villaWrap'), lines = $('#villaLines'), nameBtn = $('#villaNames');
    if (!wrap || !lines) return;
    var tags = $$('.vtag', wrap);
    var NAMES_LS = 'haping_office_villa_names_v1';
    var FLOORS = ['all', 'terrace', 'floor2', 'floor1'];
    var IW = 957, IH = 1056;   /* img/studio-villa-bg.webp 원본 픽셀 좌표계 (v82 도톰 빌라) */
    var SVGNS = 'http://www.w3.org/2000/svg';

    /* --- 층 선택 (전체 · 테라스 · 2층 · 1층) --- */
    function setFloor(f) {
      if (FLOORS.indexOf(f) < 0) f = 'all';
      wrap.setAttribute('data-floor', f);
      $$('.fchip').forEach(function (b) {
        var on = b.getAttribute('data-floor') === f;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    $$('.fchip').forEach(function (b) {
      b.addEventListener('click', function () { setFloor(b.getAttribute('data-floor')); });
    });
    setFloor('all');

    /* --- 이름 숨김 / 보기 (이 폰에 기억) --- */
    function paintNames(off) {
      wrap.classList.toggle('names-off', off);
      if (nameBtn) {
        nameBtn.textContent = off ? '이름 보기' : '이름 숨김';
        nameBtn.setAttribute('aria-pressed', off ? 'true' : 'false');
      }
    }
    var namesOff = false;
    try { namesOff = localStorage.getItem(NAMES_LS) === 'off'; } catch (e) {}
    paintNames(namesOff);
    if (nameBtn) nameBtn.addEventListener('click', function () {
      namesOff = !namesOff;
      paintNames(namesOff);
      try { localStorage.setItem(NAMES_LS, namesOff ? 'off' : 'on'); } catch (e) {}
    });

    /* --- 지시선: 캡슐 테두리 → 방 위 점 --- */
    var basePos = tags.map(function (t) {
      return { lp: parseFloat(t.style.left) || 50, tp: parseFloat(t.style.top) || 50 };
    });
    function layout() {
      var box = wrap.getBoundingClientRect();
      if (!box.width || !box.height) return;
      var sx = box.width / IW, sy = box.height / IH;
      /* 1) 캡슐이 빌라 밖으로 잘리지 않게 가장자리 여백 안으로 살짝 당김 (글씨 크게·좁은 폰 대비) */
      tags.forEach(function (t, i) {
        var b = basePos[i];
        var r0 = t.getBoundingClientRect();
        var hw0 = r0.width / 2, hh0 = r0.height / 2;
        var cx0 = box.width * b.lp / 100, cy0 = box.height * b.tp / 100;
        var mx = Math.min(Math.max(cx0, hw0 + 4), Math.max(hw0 + 4, box.width - hw0 - 4));
        var my = Math.min(Math.max(cy0, hh0 + 4), Math.max(hh0 + 4, box.height - hh0 - 4));
        t.style.left = (mx / box.width * 100).toFixed(2) + '%';
        t.style.top = (my / box.height * 100).toFixed(2) + '%';
      });
      lines.setAttribute('viewBox', '0 0 ' + box.width.toFixed(1) + ' ' + box.height.toFixed(1));
      lines.setAttribute('width', box.width.toFixed(1));
      lines.setAttribute('height', box.height.toFixed(1));
      while (lines.firstChild) lines.removeChild(lines.firstChild);
      var frag = document.createDocumentFragment();
      tags.forEach(function (t) {
        var dot = String(t.getAttribute('data-dot') || '').split(',');
        var dx = (Number(dot[0]) || 0) * sx, dy = (Number(dot[1]) || 0) * sy;
        var tr = t.getBoundingClientRect();
        var cx = tr.left - box.left + tr.width / 2, cy = tr.top - box.top + tr.height / 2;
        var hw = tr.width / 2 + 1, hh = tr.height / 2 + 1;
        var vx = dx - cx, vy = dy - cy, tt = 1;
        if (Math.abs(vx) > 1e-6) tt = Math.min(tt, hw / Math.abs(vx));
        if (Math.abs(vy) > 1e-6) tt = Math.min(tt, hh / Math.abs(vy));
        var ex = cx + vx * tt, ey = cy + vy * tt;
        var room = t.getAttribute('data-room') || 'all';
        var ln = document.createElementNS(SVGNS, 'line');
        ln.setAttribute('x1', ex.toFixed(1)); ln.setAttribute('y1', ey.toFixed(1));
        ln.setAttribute('x2', dx.toFixed(1)); ln.setAttribute('y2', dy.toFixed(1));
        ln.setAttribute('class', 'vline'); ln.setAttribute('data-room', room);
        frag.appendChild(ln);
        var c = document.createElementNS(SVGNS, 'circle');
        c.setAttribute('cx', dx.toFixed(1)); c.setAttribute('cy', dy.toFixed(1));
        c.setAttribute('r', '3.6');
        c.setAttribute('class', 'vdot'); c.setAttribute('data-room', room);
        frag.appendChild(c);
      });
      lines.appendChild(frag);
    }
    var layTimer = null;
    function relayout(delay) {
      if (layTimer) clearTimeout(layTimer);
      layTimer = setTimeout(function () { layTimer = null; layout(); }, delay || 0);
    }
    relayout(0);
    window.addEventListener('load', function () { relayout(60); });
    window.addEventListener('resize', function () { relayout(80); });
    window.addEventListener('orientationchange', function () { relayout(220); });
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { relayout(30); });
    }
    if (window.HapingFont && window.HapingFont.onChange) {
      window.HapingFont.onChange(function () { relayout(60); });
    }
    if (window.ResizeObserver) {
      try { new ResizeObserver(function () { relayout(40); }).observe(wrap); } catch (e) {}
    }
    /* 탭을 오갈 때 숨겨 있던 동안 폭이 0이라 못 그렸을 수 있어 다시 그립니다 */
    var hvShow = showTab;
    showTab = function (name) {
      hvShow(name);
      if (name === 'map') relayout(40);
    };
    placeTabs(TAB_CUR);   /* v82: 첫 화면(맵)에서 메뉴 탭을 빌라 아래로 */
  })();

  /* ============================================================
     2. 가족 앱 연결 (읽기 전용)
     ============================================================ */
  var FB = {
    apiKey: 'AIzaSyDKviQMHHcZiBCHKH_G8YqHWSEZj_NrE2o',
    authDomain: 'family-dashboard-782e7.firebaseapp.com',
    databaseURL: 'https://family-dashboard-782e7-default-rtdb.asia-southeast1.firebasedatabase.app',
    projectId: 'family-dashboard-782e7',
    storageBucket: 'family-dashboard-782e7.firebasestorage.app',
    messagingSenderId: '530235893435',
    appId: '1:530235893435:web:a5f2030bc6310f1933eb9e'
  };
  var FAMILY_ID = 'ourhome@family.local';
  var ROOT = 'homes/6013b071e038aa90';

  var db = null, auth = null, signedIn = false, initDone = false;
  var DATA = { state: null, academy: null };
  /* 🎁 기프티콘 부부 연동이 로그인 뒤에 실시간 수신을 붙일 수 있게 하는 연결고리 */
  var gfsBootHook = null;
  /* 📏 키 · 몸무게(v79) — 로그인 상태에 맞춰 실시간 수신을 붙이는 연결고리 */
  var grBootHook = null;
  /* 🗓️ 명성님 근무표(v85) — 로그인 상태에 맞춰 실시간 수신을 붙이는 연결고리 */
  var attBootHook = null;
  /* 🧳 준비물(v89) — 기본 준비물 목록 실시간 수신을 붙이는 연결고리 */
  var trPackBootHook = null;

  function setConn(kind, text) {
    var bar = $('#connBar');
    bar.className = 'conn' + (kind ? ' ' + kind : '');
    $('#connText').textContent = text;
  }

  function initFirebase() {
    if (!window.firebase) { setConn('err', '가족 앱에 연결하지 못했어요 (인터넷 확인)'); return; }
    try {
      firebase.initializeApp(FB);
      auth = firebase.auth();
      db = firebase.database();
      auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
      auth.onAuthStateChanged(function (u) {
        signedIn = !!u;
        initDone = true;
        loadAll();
      });
    } catch (e) {
      setConn('err', '가족 앱에 연결하지 못했어요');
    }
  }

  function loadAll() {
    if (!db) return;
    if (!signedIn) {
      setConn('warn', '가족 암호를 넣으면 요약이 채워져요');
      $('#authBox').hidden = false;
      renderUnconnected();
      loadMemosRemote(true);
      if (gfsBootHook) gfsBootHook();
      if (grBootHook) grBootHook();
      if (attBootHook) attBootHook();
      if (trPackBootHook) trPackBootHook();
      return;
    }
    $('#authBox').hidden = true;
    setConn('', '가족 앱과 맞추는 중이에요…');
    Promise.all([
      db.ref(ROOT + '/state').once('value'),
      db.ref(ROOT + '/academy/yunbom_schedule_v1').once('value')
    ]).then(function (res) {
      DATA.state = res[0].val();
      DATA.academy = res[1].val();
      var t = new Date();
      setConn('ok', '가족 앱과 맞췄어요 · ' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()));
      renderAll();
      loadMemosRemote(false);
      wbRemoteLoad();
      trRemoteLoad();
      krRemoteLoad();
      if (gfsBootHook) gfsBootHook();
      if (grBootHook) grBootHook();
      if (attBootHook) attBootHook();
      if (trPackBootHook) trPackBootHook();
      nnCampSync(true);
      nnBudgetSync(true);
    }).catch(function () {
      setConn('err', '가족 앱 기록을 읽지 못했어요 · 잠시 뒤 다시');
      renderUnconnected();
    });
  }

  /* ---------- 가족 암호로 연결 ---------- */
  var authForm = $('#authForm');
  if (authForm) {
    authForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = $('#authPw').value;
      var errEl = $('#authErr');
      errEl.hidden = true;
      if (!auth || !pw) return;
      var btn = authForm.querySelector('.authgo');
      btn.disabled = true; btn.textContent = '연결 중';
      auth.signInWithEmailAndPassword(FAMILY_ID, pw).then(function () {
        $('#authPw').value = '';
        btn.disabled = false; btn.textContent = '연결';
        toast('가족 앱과 연결했어요 🤍');
      }).catch(function (err) {
        var c = (err && err.code) || '';
        errEl.textContent = /wrong-password|invalid-credential|user-not-found|invalid-login/.test(c)
          ? '가족 암호가 맞지 않아요' : '연결하지 못했어요 · 다시 시도해 주세요';
        errEl.hidden = false;
        btn.disabled = false; btn.textContent = '연결';
      });
    });
  }

  /* ============================================================
     3. 요약 계산 (읽기만)
     ============================================================ */
  var POINTS_START = '2026-11-16';       /* 가족 앱과 같은 집계 시작일 */
  var KID_FALLBACK = { k1: '윤', k2: '봄' };

  function kidName(st, id) {
    var k = st && st.kids && st.kids[id];
    if (k && typeof k.name === 'string' && k.name.trim()) return k.name.trim();
    return KID_FALLBACK[id] || id;
  }
  function kidIds(st) {
    var ids = Object.keys((st && st.kids) || {});
    var order = ['k1', 'k2'];
    ids.sort(function (a, b) {
      var ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia < 0 ? 9 : ia) - (ib < 0 ? 9 : ib);
    });
    return ids.length ? ids : ['k1', 'k2'];
  }
  function isWB(it) { return !!it && (it.wb === true || /문제집/.test(it.text || '')); }
  function studyDoneToday(st, kid) {
    var list = ((st.kids || {})[kid] || {}).evening || [];
    return list.some(function (t) { return isWB(t) && t.done; });
  }
  function pointsDays(st, kid) {
    var start = midnight(parseKey(POINTS_START));
    var end = midnight(new Date());
    var n = 0, d = new Date(start), guard = 0;
    var tk = todayKey();
    while (d <= end && guard++ < 400) {
      var key = ymd(d);
      if (key === tk) { if (studyDoneToday(st, kid)) n++; }
      else {
        var rec = (st.days || {})[key];
        if (rec && rec[kid] === 'done') n++;
      }
      d.setDate(d.getDate() + 1);
    }
    return n;
  }
  function kidPoint(st, kid) {
    var sh = st.shop || {};
    var p = pointsDays(st, kid)
      + (Number((sh.bonus || {})[kid]) || 0)
      - (Number((sh.spent || {})[kid]) || 0);
    return p > 0 ? p : 0;
  }
  function brushMonthCount(st, kid) {
    var m = ((st.brush || {})[monthKey()] || {})[kid] || {};
    return Object.keys(m).filter(function (d) { return m[d] === 'O'; }).length;
  }
  function cleanMonthCount(st, kid) {
    var m = monthKey();
    return (st.clean || []).filter(function (e) {
      return String(e.date || '').slice(0, 7) === m && e.who === kid;
    }).length;
  }

  /* ---------- 학원 ---------- */
  function academyToday(ac) {
    if (!ac) return [];
    var dow = new Date().getDay();
    var tk = todayKey();
    var tts = {};
    (ac.timetables || []).forEach(function (t) { if (t && t.id) tts[t.id] = t; });
    var rows = [];
    (ac.academies || []).forEach(function (a) {
      if (!a || !Array.isArray(a.days)) return;
      var day = null;
      a.days.forEach(function (d) { if (day === null && Number(d.d) === dow && d.start) day = d; });
      if (!day) return;
      var t = a.ttId ? tts[a.ttId] : null;
      if (t) {
        if (t.start && tk < t.start) return;
        if (t.end && tk > t.end) return;
      }
      rows.push({ kid: a.kidId, name: a.name || '일정', start: day.start, end: day.end || '' });
    });
    rows.sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
    return rows;
  }
  function academyKidName(ac, id) {
    var k = (ac && ac.kids || []).filter(function (x) { return x && x.id === id; })[0];
    return (k && k.name) || KID_FALLBACK[id] || id;
  }

  /* ============================================================
     4. 그리기
     ============================================================ */
  function renderUnconnected() {
    $('#kidRows').innerHTML = '<p class="empty">가족 앱에 연결되면 윤·봄이 포인트와 치카·청소 기록이 여기에 보여요 🌸</p>';
    $('#acadRows').innerHTML = '<p class="empty">오늘 학원 일정은 학원 스케줄 앱에서 볼 수 있어요 🎒</p>';
    setSum('family', '오늘 기록은 앱에서');
    setSum('academy', '오늘 일정은 앱에서');
    paintBubbles();
  }

  function setSum(key, text) {
    var el = document.querySelector('[data-sum="' + key + '"]');
    if (el) el.textContent = text;
  }

  function renderKids(st) {
    if (!st) { $('#kidRows').innerHTML = '<p class="load">불러오는 중이에요…</p>'; return; }
    var ids = kidIds(st);
    var gift = (st.shop || {}).pendingGift || {};
    var html = ids.map(function (id) {
      var p = kidPoint(st, id);
      var bc = brushMonthCount(st, id);
      var cc = cleanMonthCount(st, id);
      var g = Number(gift[id]) || 0;
      return '' +
        '<div class="kidrow">' +
          '<div class="kidtop">' +
            '<span class="kidname">' + esc(kidName(st, id)) + '</span>' +
            (g > 0 ? '<span class="gift">🎁 선물 ' + g + 'P</span>' : '') +
            '<span class="ppoint">' + fmtNum(p) + '<small>P</small></span>' +
          '</div>' +
          '<div class="kidsub">' +
            '<span class="chip">🦷 치카 ' + bc + '번 · <b>' + fmtNum(bc * 100) + '원</b></span>' +
            '<span class="chip">🧽 치즈집 청소 ' + cc + '번 · <b>' + fmtNum(cc * 300) + '원</b></span>' +
          '</div>' +
        '</div>';
    }).join('');
    $('#kidRows').innerHTML = html;
  }

  function renderAcademy(ac) {
    var rows = academyToday(ac);
    if (!ac || !(ac.academies || []).length) {
      $('#acadRows').innerHTML = '<p class="empty">학원 스케줄이 아직 비어 있어요 · 앱에서 추가하면 여기에 보여요 🎒</p>';
      setSum('academy', '아직 비어 있어요');
      return;
    }
    if (!rows.length) {
      $('#acadRows').innerHTML = '<p class="empty">오늘은 학원 일정이 없어요 🍃</p>';
      setSum('academy', '오늘 일정 없음');
      return;
    }
    $('#acadRows').innerHTML = rows.map(function (r) {
      return '<div class="tlrow">' +
        '<span class="tltime">' + esc(r.start) + (r.end ? '–' + esc(r.end) : '') + '</span>' +
        '<span class="tlname">' + esc(r.name) + '</span>' +
        '<span class="tlkid' + (r.kid === 'k2' ? ' k2' : '') + '">' + esc(academyKidName(ac, r.kid)) + '</span>' +
        '</div>';
    }).join('');
    setSum('academy', '오늘 ' + rows.length + '개 일정');
  }

  /* ---------- 💬 라운지 말풍선 — 앱이 읽은 실제 상태를 짧게 ---------- */
  function bubSet(key, text) {
    var el = document.querySelector('[data-bub="' + key + '"]');
    if (!el || el.textContent === text) return;
    el.textContent = text;
    el.classList.remove('upd');
    void el.offsetWidth;
    el.classList.add('upd');
  }
  function bubFamily(st) {
    if (!st) return '오늘도 화이팅!';
    var ids = kidIds(st);
    if (!ids.length) return '오늘도 화이팅!';
    var text = ids.map(function (id) { return kidName(st, id) + ' ' + fmtNum(kidPoint(st, id)) + 'P'; }).join(' · ');
    return text.length > 20 ? '오늘도 화이팅!' : text;
  }
  function bubAcademy(ac) {
    if (!ac || !(ac.academies || []).length) return '아직 일정이 없어요';
    var rows = academyToday(ac);
    return rows.length ? '오늘 일정 ' + rows.length + '개' : '오늘 일정 없어요';
  }
  function bubBooks() {
    var doing = 0, done = 0;
    (books || []).forEach(function (b) {
      var st = (b && b.status) || 'doing';
      if (st === 'doing') doing++;
      else if (st === 'done') done++;
    });
    if (doing) return '진행 중 ' + doing + '권';
    if (done) return '다 읽었어요';
    return '아직 비어 있어요';
  }
  function bubTrip() {
    var today = todayKey(), next = null;
    (TRIPS || []).forEach(function (t) {
      if (!t || t.del || !t.start) return;
      var s = String(t.start);
      if (s >= today && (!next || s < String(next.start))) next = t;
    });
    if (next) {
      var dd = Math.round((parseKey(next.start) - midnight(new Date())) / 86400000);
      return dd === 0 ? '오늘 떠나요!' : '여행 D-' + dd;
    }
    var colored = Object.keys(KR || {}).filter(function (c) { return KR[c] && KR[c].col && !KR[c].del; }).length;
    if (colored) return '방문 지역 ' + colored + '곳';
    var n = (TRIPS || []).filter(function (t) { return t && !t.del; }).length;
    return n ? '여행 ' + n + '번' : '여행을 담아 볼까요';
  }
  /* 🎁 기프티콘 — 이 폰(localStorage) 보관함만 읽어요 */
  function bubGift() {
    var arr = [];
    try {
      var p = JSON.parse(localStorage.getItem('haping_gifticons_v1') || 'null');
      arr = Array.isArray(p) ? p : (p && Array.isArray(p.items) ? p.items : []);
    } catch (e) { arr = []; }
    var base = midnight(new Date()).getTime(), n = 0, soon = 0;
    arr.forEach(function (x) {
      if (!x || x.used === true) return;
      var has = /^\d{4}-\d{2}-\d{2}$/.test(String(x.exp || ''));
      var dd = has ? Math.round((midnight(parseKey(x.exp)).getTime() - base) / 86400000) : null;
      if (dd !== null && dd < 0) return;
      n++;
      if (dd !== null && dd <= 7) soon++;
    });
    return n ? (n + '장 · 임박 ' + soon + '장') : '보관함 열기';
  }
  function paintBubbles() {
    bubSet('family', bubFamily(DATA.state));
    /* 가계부는 mybudget@family.local 계정 소유(ledgers/…)라 비서실 로그인으로는 읽을 수 없어요(권한 없음). 숫자 대신 안내만 둡니다. */
    bubSet('budget', '예산은 앱에서');
    bubSet('academy', bubAcademy(DATA.academy));
    bubSet('workbook', bubBooks());
    bubSet('trip', bubTrip());
    bubSet('ootd', bubOotd());
    bubSet('gift', bubGift());
  }

  /* 라운지로 돌아오면 다시 읽어 말풍선을 최신으로 (읽기 전용 · 15초에 한 번만) */
  var BUB_AT = 0, BUB_BUSY = false;
  function bubbleRefresh(deep) {
    if (!signedIn || !db || BUB_BUSY) return;
    var nowMs = Date.now();
    if (nowMs - BUB_AT < 15000) return;
    BUB_AT = nowMs;
    BUB_BUSY = true;
    var jobs = [
      db.ref(ROOT + '/state').once('value'),
      db.ref(ROOT + '/academy/yunbom_schedule_v1').once('value')
    ];
    if (deep) {
      jobs.push(db.ref(WB_PATH).once('value'));
      jobs.push(db.ref(TR_PATH).once('value'));
      jobs.push(db.ref(KR_PATH).once('value'));
    }
    Promise.all(jobs).then(function (res) {
      DATA.state = res[0].val();
      DATA.academy = res[1].val();
      if (deep) {
        wbMergeRemote(res[2].val());
        wbSaveLocal();
        var all = res[3].val() || {};
        Object.keys(all).forEach(function (id) {
          var r = all[id];
          if (r && typeof r === 'object') { delete r.planB; delete r.pack; }
        });
        trMergeRemote(all);
        trSaveLocal();
        krMergeRemote(res[4].val());
        krSaveLocal();
        nnTripSync();
      }
      paintBubbles();
      nnCampSync();
      nnBudgetSync();
    }).catch(function () {}).then(function () { BUB_BUSY = false; });
  }

  function renderAll() {
    renderKids(DATA.state);
    renderAcademy(DATA.academy);
    if (DATA.state) {
      var ids = kidIds(DATA.state);
      setSum('family', ids.map(function (id) { return kidName(DATA.state, id) + ' ' + kidPoint(DATA.state, id) + 'P'; }).join(' · '));
    }
    paintBubbles();
  }

  /* ============================================================
     5. 정기 루틴
     ============================================================ */
  var ROUTINES = [
    { e: '☀️', c: 'i-yellow', t: '아침 종합 브리핑', w: '매일 07:15', s: { type: 'daily', at: '07:15' } },
    { e: '📚', c: 'i-green', t: '단꿈e 공구·쇼핑라이브 점검', w: '매주 월·목 10:15', s: { type: 'weekly', days: [1, 4], at: '10:15' } },
    { e: '🎬', c: 'i-blue', t: '네이버 오늘클립 주차 시작 알림', w: '매월 1·8·15·22일 10:05', s: { type: 'monthly', mds: [1, 8, 15, 22], at: '10:05' } },
    { e: '⛺', c: 'i-green', t: '황산공원 캠핑장 양산시민 우선예약 알림', w: '매월 1일 09:50', s: { type: 'monthly', mds: [1], at: '09:50' } },
    { e: '🍈', c: 'i-lav', t: '멜론 5,000캐시 소멸 방지', w: '2027년 1월 2일 10:30', s: { type: 'once', date: '2027-01-02', at: '10:30' } },
    { e: '🍈', c: 'i-lav', t: '멜론 스트리밍 라이트 해지', w: '2027년 5월 6일 10:30', s: { type: 'once', date: '2027-05-06', at: '10:30' } },
    { e: '✈️', c: 'i-blue', t: '진에어 1월 진마켓 4인 특가 점검', w: '2027년 1월 8일', s: { type: 'once', date: '2027-01-08', at: '09:30' } },
    { e: '⛺', c: 'i-pink', t: '황매산 숲속야영장 캠퍼하우스 추첨 예약', w: '2027년 2월 8일 08:50', s: { type: 'once', date: '2027-02-08', at: '08:50' } }
  ];

  function atTime(dateStr, at) {
    var p = String(at || '00:00').split(':').map(Number);
    var d = parseKey(dateStr);
    d.setHours(p[0] || 0, p[1] || 0, 0, 0);
    return d;
  }
  function nextRun(s) {
    var nowD = new Date();
    if (s.type === 'once') {
      var once = atTime(s.date, s.at);
      return { date: once, past: once < nowD };
    }
    if (s.type === 'daily') {
      var d1 = atTime(todayKey(), s.at);
      if (d1 <= nowD) d1.setDate(d1.getDate() + 1);
      return { date: d1, past: false };
    }
    if (s.type === 'weekly') {
      for (var i = 0; i < 8; i++) {
        var d2 = new Date(nowD.getTime());
        d2.setDate(d2.getDate() + i);
        var c = atTime(ymd(d2), s.at);
        if (s.days.indexOf(c.getDay()) > -1 && c > nowD) return { date: c, past: false };
      }
      return { date: null, past: false };
    }
    if (s.type === 'monthly') {
      for (var j = 0; j < 75; j++) {
        var d3 = new Date(nowD.getTime());
        d3.setDate(d3.getDate() + j);
        if (s.mds.indexOf(d3.getDate()) < 0) continue;
        var c3 = atTime(ymd(d3), s.at);
        if (c3 > nowD) return { date: c3, past: false };
      }
      return { date: null, past: false };
    }
    return { date: null, past: false };
  }
  function renderRoutines() {
    var html = ROUTINES.map(function (r) {
      var nx = nextRun(r.s);
      var txt = '', soon = false;
      if (nx.date) {
        var diff = Math.round((midnight(nx.date) - midnight(new Date())) / 86400000);
        if (nx.past) {
          txt = '지난 일정이에요';
        } else if (r.s.type === 'once') {
          txt = diff === 0 ? '오늘이에요!' : 'D-' + diff;
          soon = diff <= 7;
        } else {
          txt = '다음 ' + (nx.date.getMonth() + 1) + '/' + nx.date.getDate() + ' (' + WD[nx.date.getDay()] + ') ' +
            pad2(nx.date.getHours()) + ':' + pad2(nx.date.getMinutes());
          soon = diff <= 1;
        }
      }
      return '<div class="rcard">' +
        '<span class="rico ' + r.c + '">' + r.e + '</span>' +
        '<div class="rmain">' +
          '<div class="rtitle">' + esc(r.t) + '</div>' +
          '<div class="rwhen">' + esc(r.w) + '</div>' +
          (txt ? '<span class="rnext' + (soon ? ' soon' : '') + '">' + esc(txt) + '</span>' : '') +
        '</div>' +
      '</div>';
    }).join('');
    $('#routineList').innerHTML = html;
  }

  /* ============================================================
     6. 메모 (기기 저장 + 가족 앱 잎 경로 동기화)
     ============================================================ */
  var MEMO_LS = 'haping_office_memo_v1';
  var MEMO_PATH = ROOT + '/office_memo';
  var memos = [];

  function loadMemosLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(MEMO_LS) || '[]');
      if (Array.isArray(p)) {
        memos = p.filter(function (m) { return m && m.id && typeof m.text === 'string'; });
      }
    } catch (e) { memos = []; }
  }
  function saveMemosLocal() {
    try { localStorage.setItem(MEMO_LS, JSON.stringify(memos)); } catch (e) {}
  }
  function mergeMemos(remoteItems) {
    var map = {};
    memos.forEach(function (m) { map[m.id] = m; });
    (remoteItems || []).forEach(function (m) {
      if (!m || !m.id || typeof m.text !== 'string') return;
      var cur = map[m.id];
      if (!cur || (Number(m.u) || 0) > (Number(cur.u) || 0)) map[m.id] = m;
    });
    memos = Object.keys(map).map(function (k) { return map[k]; });
    memos.sort(function (a, b) { return (Number(b.u) || 0) - (Number(a.u) || 0); });
  }
  function pushMemos() {
    saveMemosLocal();
    if (!signedIn || !db) return;
    db.ref(MEMO_PATH).set({ v: 1, updatedAt: Date.now(), items: memos }).catch(function () {
      toast('메모를 가족 앱에 올리지 못했어요 · 이 폰에만 저장했어요');
    });
  }
  function loadMemosRemote(onlyIfLocalEmpty) {
    if (!signedIn || !db) { updateMemoHelp(); return; }
    db.ref(MEMO_PATH).once('value').then(function (snap) {
      var v = snap.val();
      var items = (v && Array.isArray(v.items)) ? v.items : [];
      if (onlyIfLocalEmpty && memos.length) { updateMemoHelp(); return; }
      if (!items.length) { updateMemoHelp(); return; }
      mergeMemos(items);
      saveMemosLocal();
      renderMemos();
      updateMemoHelp();
    }).catch(function () { updateMemoHelp(); });
  }
  function updateMemoHelp() {
    var el = $('#memoHelp');
    if (!el) return;
    el.textContent = (signedIn && db)
      ? '이 폰에 저장되고, 가족 앱 메모와도 맞춰져요'
      : '지금은 이 폰에만 저장돼요 (가족 앱 연결하면 함께 맞춰져요)';
  }
  function renderMemos() {
    var box = $('#memoList');
    if (!memos.length) { box.innerHTML = '<p class="empty">아직 메모가 없어요 · 생각날 때 한 줄 남겨 보세요 ✍️</p>'; return; }
    box.innerHTML = memos.map(function (m) {
      var d = new Date(Number(m.u) || Date.now());
      return '<div class="memoitem" data-id="' + esc(m.id) + '">' +
        '<div class="memotext">' + esc(m.text) +
          '<span class="memodate">' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' +
          pad2(d.getHours()) + ':' + pad2(d.getMinutes()) + '</span>' +
        '</div>' +
        '<button class="memodel" type="button" data-del="' + esc(m.id) + '" aria-label="메모 지우기">×</button>' +
      '</div>';
    }).join('');
  }
  var memoForm = $('#memoForm');
  if (memoForm) {
    memoForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var inp = $('#memoInput');
      var text = String(inp.value || '').trim();
      if (!text) return;
      memos.unshift({ id: 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: text, u: Date.now() });
      inp.value = '';
      renderMemos();
      pushMemos();
      toast('메모를 남겼어요 ✍️');
    });
  }
  var memoList = $('#memoList');
  if (memoList) {
    memoList.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-del]');
      if (!btn) return;
      var id = btn.getAttribute('data-del');
      memos = memos.filter(function (m) { return m.id !== id; });
      renderMemos();
      pushMemos();
      toast('메모를 지웠어요');
    });
  }

  /* ============================================================
     7. 문제집 기록장 (Firebase 잎 경로 office_workbooks 전용)
     ============================================================ */
  var WB_PATH = ROOT + '/office_workbooks';
  var WB_LS = 'haping_office_workbooks_v1';
  var WB_BASE_YEAR = 2026;                 /* 2026-11-29 기준: 윤 초5 · 봄 초2 */
  var WB_KIDS = [
    { id: 'k1', name: '윤', g0: 5 },
    { id: 'k2', name: '봄', g0: 2 }
  ];
  var books = [];
  var wbState = { kid: 'k1', grade: 'all', status: 'all' };
  var wbEditingId = null;
  var wbFormKid = 'k1';
  var wbFormStatus = 'doing';
  var wbFormStars = 0;
  var wbFormSubj = '';                     /* 폼에서 고른 과목 (''이면 이름에서 자동) */
  var wbFormSubjTouched = false;           /* 직접 고른 뒤에는 이름을 고쳐도 그대로 */
  var wbPhotoTarget = null;
  var WB_GRADE_MAX = 12;                   /* 1~6 초1~6 · 7~9 중1~3 · 10~12 고1~3 */

  /* --- 과목 (올해 누적 카드·카드 배지·폼 칩) --- */
  var WB_SUBJECTS = ['국어', '영어', '수학', '과학', '한자', '사회', '한국사', '전과목'];
  var WB_SUBJ_COLOR = {
    '국어': '#6FCF97', '영어': '#4FC3A1', '수학': '#7BC86C', '과학': '#56C596',
    '한자': '#E8836F', '사회': '#9AA7B4', '한국사': '#A78BFA', '전과목': '#5AA9E6', '기타': '#C9A27E'
  };

  /* --- 3월 1일 새학기 자동 진급 (초·중·고 모두) --- */
  function schoolYear(d) { return d.getMonth() >= 2 ? d.getFullYear() : d.getFullYear() - 1; }
  function kidGrade(kidId) {
    var k = WB_KIDS.filter(function (x) { return x.id === kidId; })[0];
    if (!k) return 1;
    return k.g0 + (schoolYear(new Date()) - WB_BASE_YEAR);
  }
  function gradeLabel(g) {
    g = Number(g) || 0;
    if (g < 1) return '미취학';
    if (g > WB_GRADE_MAX) return '졸업';
    if (g <= 6) return '초' + g;
    if (g <= 9) return '중' + (g - 6);
    return '고' + (g - 9);
  }
  /* 학년 칩은 지금 학년 ~ 고3 (이미 적어 둔 지난 학년은 남겨 둠) */
  function wbGradeMin(kidId) {
    var from = Math.min(Math.max(kidGrade(kidId), 1), WB_GRADE_MAX);
    books.forEach(function (b) {
      if (!b || b.kid !== kidId) return;
      var g = Number(b.grade);
      if (g >= 1 && g < from) from = g;
    });
    return from;
  }
  function wbGradesOf(kidId) {
    var out = [], from = wbGradeMin(kidId);
    for (var g = from; g <= WB_GRADE_MAX; g++) out.push(g);
    return out;
  }

  /* 이름에서 과목 추론 — 기존(과목 없이 저장된) 문제집도 카드·카드에 바로 보이게 */
  function wbInferSubj(name) {
    var n = String(name || '');
    if (!n.trim()) return '';
    var l = n.toLowerCase();
    if (/한국사|역사/.test(n)) return '한국사';
    if (/한자|급수/.test(n)) return '한자';
    if (/전과목|국수사과|단원평가|통합본/.test(n)) return '전과목';
    if (/국어|독해|문법|어휘|받아쓰기|글쓰기|비문학|빠작|속담|사자성어|어린이날|낱말|한문장/.test(n)) return '국어';
    if (/영어|리딩|영단어|파닉스|grammar|reading|word|리더스|천일문|능률|워마|해커스|브릭스|bricks/.test(l)) return '영어';
    if (/수학|연산|최상위|디딤돌|쎈|큐브|기적의 계산법|사고력|도형|응용|원리|소마셈|팩토|초등수학|일품|바빠|약수|배수|분수|소수|비례|길이|시간계산|문장제|나눗셈|문제해결/.test(n)) return '수학';
    if (/과학|오투|실험/.test(n)) return '과학';
    if (/사회|지리/.test(n)) return '사회';
    return '기타';
  }
  /* 저장된 과목 → 없으면 이름에서 추론 */
  function wbSubjOf(b) {
    if (!b) return '';
    var s = String(b.subj || '');
    if (WB_SUBJECTS.indexOf(s) >= 0 || s === '기타') return s;
    return wbInferSubj(b.name);
  }
  /* 올해 것인가 — 끝/시작 연도, 둘 다 없으면 적은 날 */
  function wbYearOf(b) {
    var Y = String(new Date().getFullYear());
    var e = String(b.end || '').slice(0, 4), s = String(b.start || '').slice(0, 4);
    if (e === Y || s === Y) return true;
    if (!e && !s) return String(new Date(Number(b.c) || Date.now()).getFullYear()) === Y;
    return false;
  }

  /* --- 이 책의 DNA (목적·난이도·구성·해설을 1~6칸으로) --- */
  var WB_DNA_ROWS = [
    { k: 'goal', n: '목적', sub: '(예습→내신)' },
    { k: 'lvl', n: '난이도', sub: '(기초→최상)' },
    { k: 'mix', n: '구성', sub: '(개념→문제)' },
    { k: 'expl', n: '해설', sub: '(간략→친절)' }
  ];
  function wbDot6(v) { v = Math.round(Number(v) || 0); return v < 0 ? 0 : (v > 6 ? 6 : v); }
  function wbDnaOf(b) {
    var d = (b && b.dna) || {};
    return { goal: wbDot6(d.goal), lvl: wbDot6(d.lvl), mix: wbDot6(d.mix), expl: wbDot6(d.expl) };
  }
  function wbDnaHas(b) { var d = wbDnaOf(b); return !!(d.goal || d.lvl || d.mix || d.expl); }
  /* 개념 vs 문제 (%) — 없으면 null */
  function wbRatioOf(b) {
    var r = (b && b.ratio) || {};
    if (r.c === '' || r.c == null) return null;
    var c = Number(r.c);
    if (isNaN(c)) return null;
    c = Math.max(0, Math.min(100, Math.round(c)));
    return { c: c, p: 100 - c };
  }
  function wbWhenOf(b) {
    var w = (b && b.when) || {};
    return { t: String(w.t || ''), s: String(w.s || '') };
  }
  function wbTagsOf(b) {
    var t = b && b.tags;
    if (typeof t === 'string') t = t.split(/[\s,]+/);
    if (!Array.isArray(t)) return [];
    return t.map(function (x) { return String(x || '').trim(); })
      .filter(function (x) { return !!x; })
      .map(function (x) { return x.charAt(0) === '#' ? x : '#' + x; })
      .slice(0, 8);
  }
  function wbQuoteOf(b) { return String((b && b.quote) || ''); }
  /* 진도 — 푼 쪽수 / 전체 쪽수 */
  function wbProgOf(b) {
    var p = (b && b.pages) || {};
    var cur = Math.max(0, Math.round(Number(p.cur) || 0));
    var total = Math.max(0, Math.round(Number(p.total) || 0));
    if (total > 0 && cur > total) cur = total;
    return { cur: cur, total: total, has: total > 0, pct: total > 0 ? Math.round(cur / total * 100) : 0 };
  }
  /* 출판사 — 이름으로 알아볼 수 있는 것만 (모르면 빈 값) */
  function wbPubOf(b) {
    var n = String((b && b.name) || '');
    if (!n) return '';
    if (/디딤돌|최상위/.test(n)) return '디딤돌';
    if (/쎈/.test(n)) return '신사고';
    if (/한끝|오투/.test(n)) return '비상교육';
    if (/바빠/.test(n)) return '이지스에듀';
    if (/뿌독|뿌리깊은/.test(n)) return '마더텅';
    if (/만점왕/.test(n)) return 'EBS';
    if (/키출판사|개념이 먼저다|문제읽기가|그림으로 개념|문해력 최상위/.test(n)) return '키출판사';
    return '';
  }

  /* --- 저장: 이 폰 + 전용 잎 경로만 --- */
  function wbValid(b) { return !!b && typeof b.id === 'string' && typeof b.name === 'string' && b.name.trim(); }
  function wbLoadLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(WB_LS) || '[]');
      if (Array.isArray(p)) books = p.filter(wbValid);
    } catch (e) { books = []; }
  }
  function wbSaveLocal() {
    try { localStorage.setItem(WB_LS, JSON.stringify(books)); }
    catch (e) { toast('이 폰 저장 공간이 부족해요 · 사진을 지우고 다시 해보세요'); }
  }
  function wbPush(book) {
    if (!signedIn || !db) { wbNote(); return; }
    db.ref(WB_PATH + '/' + book.id).set(book).catch(function () {
      toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function wbRemoveRemote(id) {
    if (!signedIn || !db) return;
    db.ref(WB_PATH + '/' + id).remove().catch(function () {});
  }
  function wbMergeRemote(obj) {
    var map = {};
    books.forEach(function (b) { map[b.id] = b; });
    Object.keys(obj || {}).forEach(function (id) {
      var r = obj[id];
      if (!wbValid(r)) return;
      r.id = id;
      var cur = map[id];
      if (!cur || (Number(r.u) || 0) > (Number(cur.u) || 0)) map[id] = r;
    });
    books = Object.keys(map).map(function (k) { return map[k]; });
    books.sort(function (a, b) { return (Number(b.c) || 0) - (Number(a.c) || 0); });
  }
  function wbRemoteLoad() {
    if (!signedIn || !db) { wbNote(); return; }
    db.ref(WB_PATH).once('value').then(function (snap) {
      wbMergeRemote(snap.val());
      wbSaveLocal();
      wbRender();
      wbNote();
      paintBubbles();
    }).catch(function () { wbNote(); });
  }
  function wbNote() {
    var el = $('#wbSaveNote');
    if (!el) return;
    el.textContent = (signedIn && db)
      ? '가족 앱과 함께 저장돼요'
      : '이 폰에 저장돼요 · 연결하면 함께 저장';
  }

  /* --- 날짜 표기 --- */
  function wbDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    return m ? { y: +m[1], md: m[2] + '.' + m[3] } : null;
  }
  function wbMeta(b) {
    var s = wbDate(b.start), e = wbDate(b.end);
    var out = '';
    if (s) out = s.y + '.' + s.md;
    if (!e) return out ? out + (b.status === 'done' ? '' : ' ~') : '';
    var tail = (s && e.y === s.y) ? e.md : e.y + '.' + e.md;
    if (b.status === 'done') return (out ? out + ' ~ ' : '') + tail;
    var dd = Math.round((parseKey(b.end) - midnight(new Date())) / 86400000);
    var tag = dd === 0 ? 'D-day' : (dd > 0 ? 'D-' + dd : 'D+' + Math.abs(dd));
    return (out ? out + ' ~ ' : '') + '목표 ' + tail +
      ' <span class="dd' + (dd < 0 ? ' late' : '') + '">(' + tag + ')</span>';
  }
  function wbStarsHtml(n) {
    var h = '';
    for (var i = 1; i <= 5; i++) h += '<span class="' + (i <= n ? '' : 'off') + '">★</span>';
    return h;
  }
  var WB_CAM_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l1.5-2h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.2"/></svg>';
  var WB_QUOTE_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="#3F7458" aria-hidden="true"><path d="M9.5 6C6.5 7.5 5 10 5 13.2c0 2.6 1.6 4.3 3.8 4.3 1.9 0 3.3-1.4 3.3-3.3 0-1.8-1.3-3.1-3-3.1-.3 0-.7 0-1 .1.3-1.3 1.4-2.5 3-3.4L9.5 6zm8 0c-3 1.5-4.5 4-4.5 7.2 0 2.6 1.6 4.3 3.8 4.3 1.9 0 3.3-1.4 3.3-3.3 0-1.8-1.3-3.1-3-3.1-.3 0-.7 0-1 .1.3-1.3 1.4-2.5 3-3.4L17.5 6z"/></svg>';

  /* --- 그리기 --- */
  function wbRenderKids() {
    $('#wbKids').innerHTML = WB_KIDS.map(function (k) {
      return '<button type="button" class="wbkid' + (wbState.kid === k.id ? ' on' : '') + '" data-wbkid="' + k.id + '">' +
        esc(k.name) + ' (' + gradeLabel(kidGrade(k.id)) + ')</button>';
    }).join('');
  }
  function wbRenderGrades() {
    var h = '<button type="button" class="wbgrade' + (wbState.grade === 'all' ? ' on' : '') + '" data-wbgrade="all">전체</button>';
    h += wbGradesOf(wbState.kid).map(function (g) {
      return '<button type="button" class="wbgrade' + (Number(wbState.grade) === g ? ' on' : '') + '" data-wbgrade="' + g + '">' + gradeLabel(g) + '</button>';
    }).join('');
    $('#wbGrades').innerHTML = h;
  }
  function wbRenderStatus() {
    $$('#wbStatus .wbchip').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-st') === wbState.status);
    });
  }
  /* --- 딥그린 올해 누적 요약 카드 --- */
  function wbRenderSummary() {
    var box = $('#wbSummary');
    if (!box) return;
    var counts = {}, total = 0;
    books.forEach(function (b) {
      if (!b || b.kid !== wbState.kid) return;
      var st = b.status || 'doing';
      if (st !== 'doing' && st !== 'done') return;   /* 살 예정만 빠짐 */
      if (!wbYearOf(b)) return;
      var s = wbSubjOf(b) || '기타';
      counts[s] = (counts[s] || 0) + 1;
      total++;
    });
    var names = WB_SUBJECTS.slice();
    if (counts['기타'] > 0) names.push('기타');       /* 기타는 있을 때만 — 합계 = 총 권수 */
    var cells = names.map(function (s) {
      var c = counts[s] || 0;
      return '<div class="wbsum-i"><i style="background:' + (WB_SUBJ_COLOR[s] || '#C9A27E') + '"></i>' +
        '<em>' + esc(s) + '</em><span>' + c + '권</span></div>';
    }).join('');
    box.innerHTML = '<div class="wbsum-h">' +
        '<span class="wbsum-t">올해 누적 문제집 (푸는 중 + 완료)</span>' +
        '<span class="wbsum-n"><b>' + total + '</b><span>권</span></span>' +
      '</div>' +
      '<div class="wbsum-g">' + cells + '</div>';
  }
  function wbSubjBadge(b) {
    var s = wbSubjOf(b);
    if (!s) return '';
    return '<span class="wbsubj" data-s="' + esc(s) + '">' + esc(s) + '</span>';
  }
  /* --- 표지: 내가 붙인 사진 → 이름으로 찾은 표지 순서 --- */
  function wbCoverOf(b) {
    if (!b) return null;
    if (b.photo) return { f: b.photo, t: '', own: true };
    if (typeof window.wbCoverMatch !== 'function') return null;
    try { return window.wbCoverMatch(b.name, b.grade) || null; } catch (e) { return null; }
  }
  function wbThumbHtml(b) {
    var cov = wbCoverOf(b);
    if (!cov) return '';
    return '<button type="button" class="wbthumb" data-wbthumb="' + esc(b.id) + '" aria-label="' + esc(b.name) + ' 표지 크게 보기">' +
      '<img src="' + esc(cov.f) + '" alt="' + esc(b.name) + ' 표지" loading="lazy"></button>';
  }
  function wbDnaBadge(b) {
    var d = wbDnaOf(b), r = wbRatioOf(b), parts = [];
    if (d.lvl) parts.push('난이도 ' + d.lvl);
    if (r) parts.push('개념 ' + r.c + ' : 문제 ' + r.p);
    if (!parts.length) return '<span class="wbdnadim">DNA 미입력</span>';
    return '<span class="wbdnabadge">' + esc(parts.join(' · ')) + '</span>';
  }
  function wbProgHtml(b) {
    var p = wbProgOf(b);
    if (!p.has) {
      return '<div class="wbprog"><div class="wbprog-h"><span class="wbprog-none">진도 미입력</span></div></div>';
    }
    return '<div class="wbprog">' +
      '<div class="wbprog-h"><span>' + p.cur + ' / ' + p.total + '쪽</span><b>' + p.pct + '%</b></div>' +
      '<div class="pbar' + (p.pct >= 100 ? ' done' : '') + '"><span style="width:' + p.pct + '%"></span></div>' +
    '</div>';
  }
  function wbCard(b) {
    var thumb = wbThumbHtml(b);
    var st = b.status || 'doing';
    if (st === 'wish') {
      return '<div class="wbcard wbwishcard" data-wbcard="' + esc(b.id) + '" role="button" tabindex="0">' +
        thumb +
        '<div class="wbmain">' +
          '<div class="wbnamerow"><span class="wbname">' + esc(b.name) + '</span>' + wbSubjBadge(b) + '<span class="wbtag">살 예정</span></div>' +
          '<div class="wbadv">' + wbDnaBadge(b) + '</div>' +
          '<div class="wbwishrow">' +
            (b.memo ? '<div class="wbmemo">' + esc(b.memo) + '</div>' : '<div class="wbmemo wbmemo-none">메모 없이 적어 둔 문제집이에요</div>') +
            '<button type="button" class="wbbegin" data-wbbegin="' + esc(b.id) + '">시작하기</button>' +
          '</div>' +
        '</div>' +
        '<button type="button" class="wbphoto' + (b.photo ? ' has' : '') + '" data-wbphoto="' + esc(b.id) + '" aria-label="문제집 사진">' + WB_CAM_SVG + '</button>' +
      '</div>';
    }
    var meta = wbMeta(b);
    var stars = (Number(b.stars) > 0) ? '<span class="wbstars">' + wbStarsHtml(Number(b.stars)) + '</span>' : '';
    var score = (b.score !== '' && b.score != null) ? '<span class="wbscore">' + esc(b.score) + '점</span>' : '';
    return '<div class="wbcard" data-wbcard="' + esc(b.id) + '" role="button" tabindex="0">' +
      thumb +
      '<div class="wbmain">' +
        '<div class="wbname">' + esc(b.name) + '</div>' +
        (meta ? '<div class="wbmeta">' + meta + '</div>' : '') +
        '<div class="wbadv">' + wbSubjBadge(b) +
          (st === 'done' ? '<span class="wbadv-st done">완독</span>' : '') +
          wbDnaBadge(b) + '</div>' +
        wbProgHtml(b) +
        ((stars || score) ? '<div class="wbrowstars">' + stars + score + '</div>' : '') +
        (b.memo ? '<div class="wbmemo">' + esc(b.memo) + '</div>' : '') +
      '</div>' +
      '<button type="button" class="wbphoto' + (b.photo ? ' has' : '') + '" data-wbphoto="' + esc(b.id) + '" aria-label="문제집 사진">' + WB_CAM_SVG + '</button>' +
    '</div>';
  }
  function wbRender() {
    if (wbState.grade !== 'all' && wbGradesOf(wbState.kid).indexOf(Number(wbState.grade)) < 0) wbState.grade = 'all';
    var list = books.filter(function (b) {
      if (b.kid !== wbState.kid) return false;
      if (wbState.status !== 'all' && (b.status || 'doing') !== wbState.status) return false;
      if (wbState.grade !== 'all' && Number(b.grade) !== Number(wbState.grade)) return false;
      return true;
    });
    wbRenderKids();
    wbRenderGrades();
    wbRenderStatus();
    wbRenderSummary();
    $('#wbList').innerHTML = list.length
      ? list.map(wbCard).join('')
      : '<p class="wbempty">' + (wbState.status === 'wish'
          ? '아직 \'살 예정\' 문제집이 없어요<br>사고 싶은 문제집을 가볍게 적어 두세요'
          : '아직 등록된 문제집이 없어요<br>아래 \'＋ 문제집 추가\'로 첫 권을 적어 보세요') + '</p>';
    if (WB_DETAIL_ID) wbRenderDetail();
  }

  /* --- 상세 화면 (카드를 누르면 열림 · 뒤로가기 한 번이면 목록) --- */
  var WB_DETAIL_ID = null;
  var WB_DETAIL_PUSHED = false;
  var WB_QUOTE_EDIT = false;
  function wbDotsHtml(v) {
    v = wbDot6(v);
    var h = '';
    for (var i = 1; i <= 6; i++) h += '<i class="' + (i <= v ? 'on' : '') + '"></i>';
    return h;
  }
  function wbDetailHtml(b) {
    var cov = wbCoverOf(b);
    var p = wbProgOf(b);
    var st = b.status || 'doing';
    var subj = wbSubjOf(b);
    var sd = wbDate(b.start);
    var pub = wbPubOf(b);
    var metaBits = [];
    if (pub) metaBits.push(pub);
    if (sd) metaBits.push(sd.y + '.' + sd.md + ' 시작');
    else if (st === 'wish') metaBits.push('아직 시작 전');
    var d = wbDnaOf(b), hasDna = wbDnaHas(b);
    var r = wbRatioOf(b), when = wbWhenOf(b), tags = wbTagsOf(b), quote = wbQuoteOf(b);
    var h = '';

    /* 책 정보 */
    h += '<section class="wbdbook">' +
      '<div class="wbdbookrow">' +
        (cov
          ? '<button type="button" class="wbdcover" id="wbDetailCover" aria-label="' + esc(b.name) + ' 표지 크게 보기"><img src="' + esc(cov.f) + '" alt="' + esc(b.name) + ' 표지"></button>'
          : '<div class="wbdcover nobook"></div>') +
        '<div class="wbdmain">' +
          '<h2 class="wbdname">' + esc(b.name) + '</h2>' +
          '<div class="wbdchips">' +
            (subj ? '<span class="wbdchip subj" data-s="' + esc(subj) + '">' + esc(subj) + '</span>' : '') +
            '<span class="wbdchip">' + esc(gradeLabel(Number(b.grade) || 1)) + '</span>' +
            (st === 'done' ? '<span class="wbdchip st done">완독</span>'
              : st === 'wish' ? '<span class="wbdchip st wish">살 예정</span>'
              : '<span class="wbdchip st">푸는 중</span>') +
          '</div>' +
          (metaBits.length ? '<div class="wbdmeta">' + esc(metaBits.join(' · ')) + '</div>' : '') +
        '</div>' +
      '</div>' +
      (st === 'wish' ? '' :
      '<div class="wbdprog">' +
        '<div class="wbdprog-h"><span class="l">진도율</span><span class="r">' +
          (p.has ? '<b>' + p.pct + '%</b><i>' + p.cur + ' / ' + p.total + '쪽</i>' : '<i class="none">진도 미입력</i>') +
        '</span></div>' +
        '<div class="wbdbar"><span style="width:' + (p.has ? p.pct : 0) + '%"></span></div>' +
      '</div>') +
    '</section>';

    /* 한줄평 */
    h += '<section class="wbdquote">' +
      '<div class="wbdhead">' +
        '<span class="wbdqlabel"><span class="q">' + WB_QUOTE_SVG + '</span>한줄평</span>' +
        '<button type="button" class="wbdqedit" id="wbQuoteEdit">' + (WB_QUOTE_EDIT ? '취소' : '고치기') + '</button>' +
      '</div>' +
      (WB_QUOTE_EDIT
        ? '<textarea class="wbdqinput" id="wbQuoteInput" rows="2" maxlength="90" placeholder="한줄평을 적어 보세요">' + esc(quote) + '</textarea>' +
          '<div class="wbdqbtns"><button type="button" class="wbdqsave" id="wbQuoteSave">저장</button></div>'
        : '<div class="wbdqbox' + (quote ? '' : ' none') + '">' +
          (quote ? esc(quote) : '아직 한줄평이 없어요 · 고치기를 눌러 적어 보세요') + '</div>') +
    '</section>';

    /* 이 책의 DNA */
    h += '<section class="wbddna">' +
      '<div class="wbdhead"><span class="wbdt">이 책의 DNA</span><span class="wbdnote">' +
        (hasDna ? '6칸 중 채운 정도' : '아직 비어 있어요') + '</span></div>' +
      WB_DNA_ROWS.map(function (row) {
        return '<div class="wbdrow"><span class="wbdlabel">' + row.n + ' <em>' + row.sub + '</em></span>' +
          '<span class="wbdots">' + wbDotsHtml(d[row.k]) + '</span></div>';
      }).join('') +
    '</section>';

    /* 개념 vs 문제 · 사용 시기 */
    h += '<div class="wbd2">' +
      '<section class="wbdmini">' +
        '<div class="wbdmlabel">개념 vs 문제</div>' +
        (r
          ? '<div class="wbdratio"><span class="c" style="width:' + r.c + '%"></span><span class="p" style="width:' + r.p + '%"></span></div>' +
            '<div class="wbdleg"><span class="c">개념 ' + r.c + '%</span><span class="p">문제 ' + r.p + '%</span></div>'
          : '<div class="wbdnone">미입력</div>') +
      '</section>' +
      '<section class="wbdmini">' +
        '<div class="wbdmlabel">사용 시기</div>' +
        ((when.t || when.s)
          ? (when.t ? '<div class="wbdwhenb">' + esc(when.t) + '</div>' : '') +
            (when.s ? '<div class="wbdwhens">' + esc(when.s) + '</div>' : '')
          : '<div class="wbdnone">미입력</div>') +
      '</section>' +
    '</div>';

    /* 핵심 태그 */
    h += '<section class="wbdtags">' +
      '<div class="wbdmlabel">핵심 태그</div>' +
      (tags.length
        ? '<div class="wbdtaglist">' + tags.map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>'
        : '<div class="wbdnone">아직 태그가 없어요</div>') +
    '</section>';

    h += '<button type="button" class="wbdcta" id="wbDetailProg">' + (st === 'wish' ? '오늘부터 풀기 · 쪽수 기록' : '오늘 푼 쪽수 기록') + '</button>';
    return h;
  }
  function wbRenderDetail() {
    var body = $('#wbDetailBody');
    if (!body || !WB_DETAIL_ID) return;
    var b = wbBook(WB_DETAIL_ID);
    if (!b) { wbBackToList(true); return; }
    body.innerHTML = wbDetailHtml(b);
  }
  function wbOpenDetail(id) {
    var b = wbBook(id);
    if (!b) return;
    WB_DETAIL_ID = id;
    WB_QUOTE_EDIT = false;
    $('#wbListView').hidden = true;
    $('#wbDetailView').hidden = false;
    wbRenderDetail();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!WB_DETAIL_PUSHED) {
      try {
        history.pushState({ wbDetail: id }, '', location.pathname + location.search + location.hash);
        WB_DETAIL_PUSHED = true;
      } catch (e) { WB_DETAIL_PUSHED = false; }
    }
  }
  function wbBackToList(fromPop) {
    var drop = WB_DETAIL_PUSHED ? 1 : 0;
    WB_DETAIL_PUSHED = false;
    WB_DETAIL_ID = null;
    WB_QUOTE_EDIT = false;
    var dv = $('#wbDetailView'), lv = $('#wbListView');
    if (dv) dv.hidden = true;
    if (lv) lv.hidden = false;
    if (fromPop !== true && drop) { try { history.go(-drop); } catch (e) {} }
  }
  /* 상세를 열어 둔 채 다른 탭으로 — 쌓아 둔 층을 한 번에 걷고 목록으로 되돌려 둡니다 */
  function wbLeaveForTab(toMap) {
    var n = 0;
    if (WB_DETAIL_PUSHED) { WB_DETAIL_PUSHED = false; n++; }
    WB_DETAIL_ID = null;
    WB_QUOTE_EDIT = false;
    var dv = $('#wbDetailView'), lv = $('#wbListView');
    if (dv) dv.hidden = true;
    if (lv) lv.hidden = false;
    if (toMap && NAV_GUARD) { NAV_GUARD = false; n++; }
    if (n) { try { history.go(-n); } catch (e) {} }
  }

  /* --- 추가·수정 시트 --- */
  function wbStarsEdit() {
    $('#wbFormStars').innerHTML = [1, 2, 3, 4, 5].map(function (i) {
      return '<button type="button" class="wbstar' + (i <= wbFormStars ? ' on' : '') + '" data-star="' + i + '" aria-label="별 ' + i + '개">★</button>';
    }).join('');
  }
  function wbEndLabel() {
    $('#wbEndLabel').textContent = wbFormStatus === 'done' ? '끝난 날' : '목표 기한';
  }
  /* 과목 칩 — 이름을 치면 아직 안 골랐을 때만 자동 추론으로 강조 */
  function wbRenderSubjChips() {
    var box = $('#wbFormSubj');
    if (!box) return;
    var inferred = wbInferSubj($('#wbName') ? $('#wbName').value : '');
    var sel = wbFormSubj || inferred;
    var list = WB_SUBJECTS.slice();
    var anyEtc = books.some(function (b) { return !!b && wbSubjOf(b) === '기타'; });
    if (anyEtc || sel === '기타') list.push('기타');
    box.innerHTML = list.map(function (s) {
      return '<button type="button" class="wbsubjchip' + (sel === s ? ' on' : '') + '" data-subj="' + esc(s) + '">' +
        '<i style="background:' + (WB_SUBJ_COLOR[s] || '#C9A27E') + '"></i>' + esc(s) + '</button>';
    }).join('');
  }
  /* 살 예정은 이름·학년·메모만 — 날짜·별표·점수는 숨김 */
  function wbFormFields() {
    var wish = wbFormStatus === 'wish';
    ['#wbFieldStart', '#wbFieldEnd', '#wbFieldStars', '#wbFieldScore', '#wbFieldPages'].forEach(function (s) {
      var el = $(s);
      if (el) el.hidden = wish;
    });
    var lb = $('#wbMemoLabel');
    if (lb) lb.textContent = wish ? '한 줄 메모' : '부족한 점 메모';
    var ta = $('#wbMemo');
    if (ta) ta.placeholder = wish ? '예) 카페에서 추천 많음 · 다음 달에 사기' : '예) 분수의 곱셈 서술형 한 번 더';
  }
  /* 이름을 치면 어떤 표지를 붙일지 미리 보여 줍니다 */
  function wbCoverHintUpdate() {
    var box = $('#wbCoverHint');
    if (!box) return;
    var name = $('#wbName') ? $('#wbName').value : '';
    var g = $('#wbGrade') ? (Number($('#wbGrade').value) || 0) : 0;
    var cov = (name && String(name).trim() && typeof window.wbCoverMatch === 'function')
      ? window.wbCoverMatch(name, g) : null;
    if (cov) {
      var im = $('#wbCoverHintImg'), tx = $('#wbCoverHintTxt');
      if (im) im.src = cov.f;
      if (tx) tx.textContent = cov.t;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }
  function wbGradeSelect(kidId, g) {
    var list = wbGradesOf(kidId);
    var v = Number(g) || kidGrade(kidId);
    if (list.indexOf(v) < 0) { list = list.concat([v]); list.sort(function (a, b) { return a - b; }); }
    $('#wbGrade').innerHTML = list.map(function (x) {
      return '<option value="' + x + '">' + gradeLabel(x) + '</option>';
    }).join('');
    $('#wbGrade').value = String(v);
  }
  function wbOpenSheet(book) {
    wbEditingId = book ? book.id : null;
    wbFormKid = book ? (book.kid || wbState.kid) : wbState.kid;
    wbFormStatus = book ? (book.status || 'doing') : 'doing';
    wbFormStars = book ? (Number(book.stars) || 0) : 0;
    $('#wbFormTitle').textContent = book ? '문제집 수정' : '문제집 추가';
    $('#wbName').value = book ? book.name : '';
    $('#wbStart').value = book ? (book.start || todayKey()) : todayKey();
    $('#wbEnd').value = book ? (book.end || '') : '';
    $('#wbScore').value = (book && book.score !== '' && book.score != null) ? book.score : '';
    $('#wbMemo').value = book ? (book.memo || '') : '';
    $('#wbQuote').value = book ? wbQuoteOf(book) : '';
    $('#wbWhenT').value = book ? wbWhenOf(book).t : '';
    $('#wbWhenS').value = book ? wbWhenOf(book).s : '';
    $('#wbTags').value = book ? wbTagsOf(book).join(' ') : '';
    var rr = book ? wbRatioOf(book) : null;
    $('#wbRatio').value = String(rr ? rr.c : 50);
    wbRatioTouched = !!rr;
    wbPaintRatio();
    wbFormDna = book ? wbDnaOf(book) : { goal: 0, lvl: 0, mix: 0, expl: 0 };
    wbRenderDnaEdit();
    var pg = wbProgOf(book);
    $('#wbPagesCur').value = pg.cur ? String(pg.cur) : '';
    $('#wbPagesTot').value = pg.total ? String(pg.total) : '';
    $$('#wbFormKids .wbsegbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-kid') === wbFormKid); });
    $$('#wbFormStatus .wbsegbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-st') === wbFormStatus); });
    var g = book && book.grade ? Number(book.grade) : kidGrade(wbFormKid);
    wbGradeSelect(wbFormKid, g);
    var savedSubj = book ? String(book.subj || '') : '';
    wbFormSubj = (WB_SUBJECTS.indexOf(savedSubj) >= 0 || savedSubj === '기타') ? savedSubj : '';
    wbFormSubjTouched = !!wbFormSubj;
    wbRenderSubjChips();
    wbStarsEdit();
    wbEndLabel();
    wbFormFields();
    wbCoverHintUpdate();
    $('#wbDelete').hidden = !book;
    $('#wbSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#wbName').focus(); }, 60);
  }
  function wbCloseSheet() {
    wbEditingId = null;
    $('#wbSheet').hidden = true;
    document.body.style.overflow = '';
  }

  /* --- DNA · 개념/문제 편집 --- */
  var wbFormDna = { goal: 0, lvl: 0, mix: 0, expl: 0 };
  var wbRatioTouched = false;
  function wbRenderDnaEdit() {
    var box = $('#wbFormDna');
    if (!box) return;
    box.innerHTML = WB_DNA_ROWS.map(function (row) {
      var v = wbFormDna[row.k] || 0;
      var dots = '';
      for (var i = 1; i <= 6; i++) {
        dots += '<button type="button" class="wbdotbtn' + (i <= v ? ' on' : '') + '" data-dk="' + row.k + '" data-dv="' + i +
          '" aria-label="' + row.n + ' ' + i + '" aria-pressed="' + (i <= v ? 'true' : 'false') + '">' + i + '</button>';
      }
      return '<div class="wbdnaerow"><span class="wbdnaelabel">' + row.n + ' <em>' + row.sub + '</em></span>' +
        '<span class="wbdnaedots">' + dots + '</span></div>';
    }).join('');
  }
  function wbPaintRatio() {
    var el = $('#wbRatio');
    if (!el) return;
    var c = Math.round(Number(el.value) || 0);
    if ($('#wbRatioC')) $('#wbRatioC').textContent = '개념 ' + c + '%';
    if ($('#wbRatioP')) $('#wbRatioP').textContent = '문제 ' + (100 - c) + '%';
  }

  /* --- 사진 (720px JPEG로 줄여서 1장) --- */
  function wbShrink(file, cb) {
    var fr = new FileReader();
    fr.onload = function () {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth, h = img.naturalHeight, max = 720;
        if (w > max || h > max) {
          var r = Math.min(max / w, max / h);
          w = Math.round(w * r); h = Math.round(h * r);
        }
        var cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        var cx = cv.getContext('2d');
        cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, w, h);
        cx.drawImage(img, 0, 0, w, h);
        try { cb(cv.toDataURL('image/jpeg', 0.72)); } catch (e) { cb(null); }
      };
      img.onerror = function () { cb(null); };
      img.src = fr.result;
    };
    fr.onerror = function () { cb(null); };
    fr.readAsDataURL(file);
  }

  /* --- 이벤트 --- */
  function wbBook(id) {
    return books.filter(function (b) { return b.id === id; })[0] || null;
  }
  function wbBind() {
    var kids = $('#wbKids');
    if (kids) kids.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wbkid]');
      if (!b) return;
      wbState.kid = b.getAttribute('data-wbkid');
      wbRender();
    });
    var grades = $('#wbGrades');
    if (grades) grades.addEventListener('click', function (e) {
      var b = e.target.closest('[data-wbgrade]');
      if (!b) return;
      wbState.grade = b.getAttribute('data-wbgrade');
      wbRender();
    });
    var st = $('#wbStatus');
    if (st) st.addEventListener('click', function (e) {
      var b = e.target.closest('[data-st]');
      if (!b) return;
      wbState.status = b.getAttribute('data-st');
      wbRender();
    });
    var list = $('#wbList');
    if (list) list.addEventListener('click', function (e) {
      var th = e.target.closest('[data-wbthumb]');
      if (th) {
        var tb = wbBook(th.getAttribute('data-wbthumb'));
        if (!tb) return;
        wbOpenCover(tb.id);
        return;
      }
      var ph = e.target.closest('[data-wbphoto]');
      if (ph) {
        var pb = wbBook(ph.getAttribute('data-wbphoto'));
        if (!pb) return;
        if (pb.photo) wbOpenPhoto(pb.id); else wbPickPhoto(pb.id);
        return;
      }
      var bg = e.target.closest('[data-wbbegin]');
      if (bg) {
        var bb = wbBook(bg.getAttribute('data-wbbegin'));
        if (!bb) return;
        bb.status = 'doing';
        bb.start = todayKey();
        bb.end = '';
        bb.stars = 0;
        bb.u = Date.now();
        wbSaveLocal();
        wbPush(bb);
        wbRender();
        toast(bb.name + ' · 오늘부터 푸는 중이에요 📚');
        return;
      }
      var card = e.target.closest('[data-wbcard]');
      if (!card) return;
      var bk = wbBook(card.getAttribute('data-wbcard'));
      if (bk) wbOpenDetail(bk.id);
    });
    if (list) list.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-wbcard]');
      if (!card) return;
      e.preventDefault();
      var bk = wbBook(card.getAttribute('data-wbcard'));
      if (bk) wbOpenDetail(bk.id);
    });
    var add = $('#wbAdd');
    if (add) add.addEventListener('click', function () { wbOpenSheet(null); });

    /* --- 상세: 뒤로가기 · 정보 수정 · 한줄평 고치기 · 쪽수 기록 --- */
    var dback = $('#wbDetailBack');
    if (dback) dback.addEventListener('click', function () { wbBackToList(); });
    var dedit = $('#wbDetailEdit');
    if (dedit) dedit.addEventListener('click', function () {
      var b = WB_DETAIL_ID ? wbBook(WB_DETAIL_ID) : null;
      if (b) wbOpenSheet(b);
    });
    var dbody = $('#wbDetailBody');
    if (dbody) dbody.addEventListener('click', function (e) {
      if (e.target.closest('#wbDetailCover')) {
        if (WB_DETAIL_ID) wbOpenCover(WB_DETAIL_ID);
        return;
      }
      if (e.target.closest('#wbQuoteEdit')) {
        WB_QUOTE_EDIT = !WB_QUOTE_EDIT;
        wbRenderDetail();
        if (WB_QUOTE_EDIT) setTimeout(function () { var q = $('#wbQuoteInput'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } }, 50);
        return;
      }
      if (e.target.closest('#wbQuoteSave')) {
        var b = WB_DETAIL_ID ? wbBook(WB_DETAIL_ID) : null;
        if (!b) return;
        var qv = $('#wbQuoteInput') ? String($('#wbQuoteInput').value || '').trim() : '';
        b.quote = qv;
        b.u = Date.now();
        wbSaveLocal(); wbPush(b);
        WB_QUOTE_EDIT = false;
        wbRender();
        toast(qv ? '한줄평을 남겼어요 ✍️' : '한줄평을 지웠어요');
        return;
      }
      if (e.target.closest('#wbDetailProg')) {
        if (WB_DETAIL_ID) wbOpenProgress(WB_DETAIL_ID);
        return;
      }
    });
    $$('[data-wbclose]').forEach(function (el) { el.addEventListener('click', wbCloseSheet); });

    var nm = $('#wbName');
    if (nm) nm.addEventListener('input', function () {
      if (!wbFormSubjTouched) wbFormSubj = '';
      wbRenderSubjChips();
      wbCoverHintUpdate();
    });
    var subjBox = $('#wbFormSubj');
    if (subjBox) subjBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-subj]');
      if (!b) return;
      wbFormSubj = b.getAttribute('data-subj');
      wbFormSubjTouched = true;
      wbRenderSubjChips();
    });
    var gsel = $('#wbGrade');
    if (gsel) gsel.addEventListener('change', wbCoverHintUpdate);

    /* DNA 칸 — 같은 숫자를 다시 누르면 비움 */
    var dnaBox = $('#wbFormDna');
    if (dnaBox) dnaBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dk]');
      if (!b) return;
      var k = b.getAttribute('data-dk'), v = Number(b.getAttribute('data-dv')) || 0;
      wbFormDna[k] = (wbFormDna[k] === v) ? 0 : v;
      wbRenderDnaEdit();
    });
    var ratioEl = $('#wbRatio');
    if (ratioEl) ratioEl.addEventListener('input', function () {
      wbRatioTouched = true;
      wbPaintRatio();
    });

    var fk = $('#wbFormKids');
    if (fk) fk.addEventListener('click', function (e) {
      var b = e.target.closest('[data-kid]');
      if (!b) return;
      wbFormKid = b.getAttribute('data-kid');
      $$('#wbFormKids .wbsegbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
      if (!wbEditingId) {
        wbGradeSelect(wbFormKid, kidGrade(wbFormKid));
      } else {
        var gv = Number($('#wbGrade').value) || kidGrade(wbFormKid);
        if (wbGradesOf(wbFormKid).indexOf(gv) < 0) gv = kidGrade(wbFormKid);
        wbGradeSelect(wbFormKid, gv);
      }
      wbCoverHintUpdate();
    });
    var fs = $('#wbFormStatus');
    if (fs) fs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-st]');
      if (!b) return;
      wbFormStatus = b.getAttribute('data-st');
      $$('#wbFormStatus .wbsegbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
      wbEndLabel();
      wbFormFields();
    });
    var fstars = $('#wbFormStars');
    if (fstars) fstars.addEventListener('click', function (e) {
      var b = e.target.closest('[data-star]');
      if (!b) return;
      var v = Number(b.getAttribute('data-star'));
      wbFormStars = (wbFormStars === v) ? 0 : v;
      wbStarsEdit();
    });

    var form = $('#wbForm');
    if (form) form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = String($('#wbName').value || '').trim();
      if (!name) { toast('문제집 이름을 적어 주세요'); $('#wbName').focus(); return; }
      var id = wbEditingId;
      var old = id ? wbBook(id) : null;
      var now = Date.now();
      var wish = wbFormStatus === 'wish';
      var dnaAny = !!(wbFormDna.goal || wbFormDna.lvl || wbFormDna.mix || wbFormDna.expl);
      var rc = Math.round(Number($('#wbRatio').value) || 0);
      var tagList = String($('#wbTags').value || '').split(/[\s,]+/)
        .map(function (x) { return x.trim(); })
        .filter(function (x) { return !!x; })
        .map(function (x) { return x.charAt(0) === '#' ? x : '#' + x; })
        .slice(0, 8);
      var pCur = Math.max(0, Math.round(Number($('#wbPagesCur').value) || 0));
      var pTot = Math.max(0, Math.round(Number($('#wbPagesTot').value) || 0));
      var wt = String($('#wbWhenT').value || '').trim();
      var ws = String($('#wbWhenS').value || '').trim();
      var book = {
        id: id || ('w' + now.toString(36) + Math.random().toString(36).slice(2, 5)),
        kid: wbFormKid,
        grade: Number($('#wbGrade').value) || kidGrade(wbFormKid),
        name: name,
        subj: wbFormSubj || wbInferSubj(name),
        start: wish ? '' : ($('#wbStart').value || todayKey()),
        status: wbFormStatus,
        end: wish ? '' : ($('#wbEnd').value || (wbFormStatus === 'done' ? todayKey() : '')),
        stars: wish ? 0 : (wbFormStars || 0),
        score: wish ? '' : String($('#wbScore').value || '').trim(),
        memo: String($('#wbMemo').value || '').trim(),
        dna: dnaAny ? { goal: wbFormDna.goal, lvl: wbFormDna.lvl, mix: wbFormDna.mix, expl: wbFormDna.expl } : null,
        ratio: wbRatioTouched ? { c: rc, p: 100 - rc } : null,
        when: (wt || ws) ? { t: wt, s: ws } : null,
        tags: tagList,
        quote: String($('#wbQuote').value || '').trim(),
        pages: wish ? { cur: 0, total: 0 } : { cur: pCur, total: pTot },
        photo: old ? (old.photo || '') : '',
        c: old ? (Number(old.c) || now) : now,
        u: now
      };
      if (old) books = books.map(function (b) { return b.id === book.id ? book : b; });
      else books.unshift(book);
      books.sort(function (a, b) { return (Number(b.c) || 0) - (Number(a.c) || 0); });
      wbSaveLocal();
      wbPush(book);
      wbState.kid = book.kid;
      wbRender();
      wbCloseSheet();
      toast(wish
        ? (old ? '살 예정 문제집을 고쳤어요' : '살 예정으로 적어 뒀어요 📝')
        : (old ? '문제집 기록을 고쳤어요' : '문제집을 적었어요 📚'));
    });

    var del = $('#wbDelete');
    if (del) del.addEventListener('click', function () {
      if (!wbEditingId) return;
      var bk = wbBook(wbEditingId);
      if (!bk) return;
      if (!window.confirm('"' + bk.name + '" 기록을 지울까요?')) return;
      books = books.filter(function (b) { return b.id !== bk.id; });
      wbSaveLocal();
      wbRemoveRemote(bk.id);
      if (WB_DETAIL_ID === bk.id) wbBackToList();
      wbRender();
      wbCloseSheet();
      toast('기록을 지웠어요');
    });

    var fi = $('#wbPhotoInput');
    if (fi) fi.addEventListener('change', function () {
      var file = fi.files && fi.files[0];
      var id = wbPhotoTarget;
      fi.value = '';
      if (!file || !id) return;
      wbShrink(file, function (data) {
        var bk = wbBook(id);
        if (!bk) return;
        if (!data) { toast('사진을 읽지 못했어요'); return; }
        bk.photo = data; bk.u = Date.now();
        wbSaveLocal(); wbPush(bk); wbRender();
        toast('사진을 붙였어요 📷');
        if (!$('#wbView').hidden) wbOpenPhoto(id);
      });
    });

    $$('[data-wbviewclose]').forEach(function (el) { el.addEventListener('click', function () {
      $('#wbView').hidden = true;
    }); });
    var vc = $('#wbViewChange');
    if (vc) vc.addEventListener('click', function () {
      var id = $('#wbView').getAttribute('data-id');
      $('#wbView').hidden = true;
      if (id) wbPickPhoto(id);
    });
    var vd = $('#wbViewDel');
    if (vd) vd.addEventListener('click', function () {
      var id = $('#wbView').getAttribute('data-id');
      var bk = id ? wbBook(id) : null;
      if (!bk) return;
      bk.photo = ''; bk.u = Date.now();
      wbSaveLocal(); wbPush(bk);
      $('#wbView').hidden = true;
      wbRender();
      toast('사진을 지웠어요');
    });

    /* --- 오늘 푼 쪽수 기록 시트 --- */
    $$('[data-wbpclose]').forEach(function (el) { el.addEventListener('click', wbCloseProgress); });
    var pmode = $('#wbProgMode');
    if (pmode) pmode.addEventListener('click', function (e) {
      var b = e.target.closest('[data-pm]');
      if (!b) return;
      wbProgMode = b.getAttribute('data-pm');
      $$('#wbProgMode .wbsegbtn').forEach(function (x) { x.classList.toggle('on', x === b); });
      wbProgPaint();
    });
    ['#wbProgVal', '#wbProgTotal'].forEach(function (s) {
      var el = $(s);
      if (el) el.addEventListener('input', wbProgPaint);
    });
    var psave = $('#wbProgSave');
    if (psave) psave.addEventListener('click', wbSaveProgress);

    /* 안드로이드 뒤로가기 — 상세면 목록으로 한 단계 */
    window.addEventListener('popstate', function (e) {
      var stt = e.state || history.state;
      if (WB_DETAIL_PUSHED && !(stt && stt.wbDetail)) wbBackToList(true);
    });
  }
  /* --- 진도 기록 --- */
  var wbProgId = null, wbProgMode = 'add';
  function wbOpenProgress(id) {
    var b = wbBook(id);
    if (!b) return;
    wbProgId = id;
    wbProgMode = 'add';
    var p = wbProgOf(b);
    $('#wbProgBook').textContent = b.name + (p.has ? ' · ' + p.cur + ' / ' + p.total + '쪽' : ' · 진도 미입력');
    $('#wbProgVal').value = '';
    $('#wbProgTotal').value = p.total ? String(p.total) : '';
    $('#wbProgDone').checked = false;
    $('#wbProgDoneRow').hidden = true;
    $$('#wbProgMode .wbsegbtn').forEach(function (x) { x.classList.toggle('on', x.getAttribute('data-pm') === 'add'); });
    wbProgPaint();
    $('#wbProgSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#wbProgVal').focus(); }, 60);
  }
  function wbCloseProgress() {
    wbProgId = null;
    var sh = $('#wbProgSheet');
    if (sh) sh.hidden = true;
    document.body.style.overflow = '';
  }
  function wbProgDraft() {
    var b = wbBook(wbProgId);
    var p = wbProgOf(b);
    var total = Math.max(0, Math.round(Number($('#wbProgTotal').value) || 0));
    var val = Math.max(0, Math.round(Number($('#wbProgVal').value) || 0));
    var cur = wbProgMode === 'set' ? val : p.cur + val;
    if (total > 0 && cur > total) cur = total;
    return { cur: cur, total: total, base: p.cur, pct: total > 0 ? Math.round(cur / total * 100) : 0 };
  }
  function wbProgPaint() {
    var lab = $('#wbProgValLabel');
    if (lab) lab.textContent = wbProgMode === 'set' ? '지금까지 푼 쪽수' : '오늘 푼 쪽수';
    var b = wbBook(wbProgId);
    var p = wbProgOf(b);
    var d = wbProgDraft();
    var prev = $('#wbProgPrev');
    if (prev) {
      if (!d.total) {
        prev.innerHTML = '<span class="none">전체 쪽수를 적으면 진도율이 채워져요</span>';
      } else {
        prev.innerHTML = '<span class="now">' + (p.has ? p.cur + ' / ' + p.total + '쪽 · ' + p.pct + '%' : '아직 미입력') +
          '</span><span class="arw">→</span><b>' + d.cur + ' / ' + d.total + '쪽 · ' + d.pct + '%</b>';
      }
    }
    var done = d.total > 0 && d.cur >= d.total;
    var row = $('#wbProgDoneRow');
    if (row) row.hidden = !done;
    var chk = $('#wbProgDone');
    if (chk) { if (done) chk.checked = true; else chk.checked = false; }
  }
  function wbSaveProgress() {
    var b = wbBook(wbProgId);
    if (!b) return;
    var d = wbProgDraft();
    if (!d.total) { toast('전체 쪽수를 적어 주세요'); if ($('#wbProgTotal')) $('#wbProgTotal').focus(); return; }
    b.pages = { cur: d.cur, total: d.total };
    if ((b.status || 'doing') === 'wish') { b.status = 'doing'; b.start = b.start || todayKey(); }
    var row = $('#wbProgDoneRow');
    if (row && !row.hidden && $('#wbProgDone').checked) { b.status = 'done'; b.end = todayKey(); }
    b.u = Date.now();
    wbSaveLocal(); wbPush(b);
    wbRender();
    wbCloseProgress();
    toast(d.cur >= d.total ? (b.name + ' 완독! 🎉') : (b.name + ' · ' + d.cur + '쪽까지 기록했어요 📚'));
  }
  function wbPickPhoto(id) {
    wbPhotoTarget = id;
    var fi = $('#wbPhotoInput');
    if (fi) fi.click();
  }
  function wbOpenPhoto(id) {
    var bk = wbBook(id);
    if (!bk || !bk.photo) return;
    var im = $('#wbViewImg');
    im.onerror = null;
    im.src = bk.photo;
    $('#wbView').setAttribute('data-id', id);
    $('#wbView').setAttribute('data-cover', '');
    var cap = $('#wbViewCap');
    if (cap) { cap.textContent = ''; cap.hidden = true; }
    var ch = $('#wbViewChange');
    if (ch) ch.textContent = '사진 바꾸기';
    var dl = $('#wbViewDel');
    if (dl) dl.hidden = false;
    $('#wbView').hidden = false;
  }
  /* 이름으로 찾은 표지 크게 보기 — 아래에 실제 책 이름을 함께 보여 줍니다 */
  function wbOpenCover(id) {
    var bk = wbBook(id);
    if (!bk) return;
    if (bk.photo) { wbOpenPhoto(id); return; }
    var cov = wbCoverOf(bk);
    if (!cov) return;
    var im = $('#wbViewImg');
    im.onerror = function () { im.onerror = null; im.src = cov.f; };
    im.src = cov.big || cov.f;
    $('#wbView').setAttribute('data-id', id);
    $('#wbView').setAttribute('data-cover', '1');
    var cap = $('#wbViewCap');
    if (cap) {
      cap.textContent = cov.t ? ('표지 · ' + cov.t) : '';
      cap.hidden = !cov.t;
    }
    var ch = $('#wbViewChange');
    if (ch) ch.textContent = '내 사진 넣기';
    var dl = $('#wbViewDel');
    if (dl) dl.hidden = true;
    $('#wbView').hidden = false;
  }

  /* ============================================================
     8. 토스트 & 시작
     ============================================================ */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }

  var refreshBtn = $('#refreshBtn');
  if (refreshBtn) refreshBtn.addEventListener('click', function () {
    if (!signedIn) { $('#authBox').hidden = false; toast('가족 암호를 넣으면 요약이 채워져요'); return; }
    loadAll();
    toast('새로 맞추는 중이에요');
  });

  loadMemosLocal();
  renderMemos();
  renderRoutines();
  renderUnconnected();
  wbLoadLocal();
  wbBind();
  wbRender();
  wbNote();
  initFirebase();
  updateMemoHelp();


  /* ============================================================
     9. ✈️ 우리집 여행 (Firebase 잎 경로 office_trips 전용)
     ============================================================ */
  var TR_PATH = ROOT + '/office_trips';
  var TR_LS = 'haping_office_trips_v1';
  var TR_SEED_FLAG = 'haping_office_trips_seeded_v1';
  var TRIPS = [];
  var TRV = { id: null, day: 0, view: 'time', f: 'all' };
  var TR_EX_LS = 'haping_office_trips_ex_v1';
  var TR_EX = {};            /* 여행 id → { planB:{text,u}, pack:{ id:{n,d,c,u,x} } } — office_trips/<id>/planB·pack 잎과 같은 모양 */
  var TR_PLAN_T = null, TR_PLAN_SAVED = false;
  var TR_COLORS = ['#E08C9B', '#7FA3C9', '#8DAA7B', '#D9B168', '#A18BBE', '#7FB79A', '#D39B7A'];
  /* 지도 타일 — Esri World Light Gray Base(지명·도로명·일본어 라벨이 전혀 없는 초미니멀 라이트 타일,
     키 없이 무료). CartoDB Positron No Labels는 API 키를 요구해 2026-12 대체했고,
     타일이 연달아 실패하면 기존 OSM 타일로 조용히 바꿔요. 네이티브 타일은 z13까지라 그 위는 확대해서 보여 줌 */
  var TR_TILE = 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}';
  var TR_TILE_ATTR = 'Tiles &copy; Esri';
  var TR_TILE_OSM = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  var TR_TILE_OSM_ATTR = '© OpenStreetMap contributors';
  /* 주요 도시 이름 — 지명 없는 타일 위에 은은하게 얹어 어느 지역인지 알 수 있게 (공개 지명 좌표) */
  var TR_CITIES = [
    { n: '서울', lat: 37.5665, lng: 126.9780 }, { n: '부산', lat: 35.1796, lng: 129.0756 },
    { n: '대구', lat: 35.8714, lng: 128.6014 }, { n: '인천', lat: 37.4563, lng: 126.7052 },
    { n: '광주', lat: 35.1595, lng: 126.8526 }, { n: '대전', lat: 36.3504, lng: 127.3845 },
    { n: '울산', lat: 35.5384, lng: 129.3114 }, { n: '세종', lat: 36.4800, lng: 127.2890 },
    { n: '수원', lat: 37.2636, lng: 127.0286 }, { n: '춘천', lat: 37.8813, lng: 127.7300 },
    { n: '강릉', lat: 37.7519, lng: 128.8761 }, { n: '청주', lat: 36.6424, lng: 127.4890 },
    { n: '전주', lat: 35.8242, lng: 127.1480 }, { n: '목포', lat: 34.8118, lng: 126.3922 },
    { n: '여수', lat: 34.7604, lng: 127.6622 }, { n: '순천', lat: 34.9506, lng: 127.4872 },
    { n: '안동', lat: 36.5684, lng: 128.7294 }, { n: '포항', lat: 36.0190, lng: 129.3435 },
    { n: '경주', lat: 35.8562, lng: 129.2247 }, { n: '창원', lat: 35.2281, lng: 128.6811 },
    { n: '진주', lat: 35.1800, lng: 128.1076 }, { n: '통영', lat: 34.8544, lng: 128.4330 },
    { n: '거제', lat: 34.8806, lng: 128.6211 }, { n: '밀양', lat: 35.5038, lng: 128.7463 },
    { n: '양산', lat: 35.3350, lng: 129.0370 }, { n: '김해', lat: 35.2285, lng: 128.8894 },
    { n: '제주', lat: 33.4996, lng: 126.5312 }, { n: '원주', lat: 37.3422, lng: 127.9202 },
    { n: '천안', lat: 36.8151, lng: 127.1139 }, { n: '구미', lat: 36.1195, lng: 128.3446 }
  ];
  var trMainMap = null, trLayer = null, trPinMarks = {}, trFocusPin = null, trEditId = null, trPlaceEdit = null;
  var trPinList = [], trCityLayer = null, trCityItems = [];
  var trPinMap = null, trPinMarker = null, trPinPos = null, trPlaceDayIdx = 0;
  var trCostEdit = null, trExtraEdit = null;   /* 금액·지출 시트에서 고치는 중인 항목 */

  /* 우리집(경남 양산시 동면) — 좌표가 비어 있는 옛 기록도 핀·거리가 되게 이름으로 보강해요 */
  var TR_HOME = { lat: 35.3318, lng: 129.0273 };
  var TR_GEO_NAME = {
    '우리집': TR_HOME, '집': TR_HOME,
    '숭문대': { lat: 35.830585, lng: 129.212798 },
    '경주 교촌마을': { lat: 35.830165, lng: 129.214331 },
    '교촌마을': { lat: 35.830165, lng: 129.214331 },
    '경주교촌마을': { lat: 35.830165, lng: 129.214331 }
  };
  var TR_GEO_MAP = {};
  function trGeoKey(n) { return String(n || '').replace(/\s+/g, '').trim(); }
  Object.keys(TR_GEO_NAME).forEach(function (k) { TR_GEO_MAP[trGeoKey(k)] = TR_GEO_NAME[k]; });
  function trPosOf(it) {
    if (!it) return null;
    if (typeof it.lat === 'number' && typeof it.lng === 'number') return { lat: it.lat, lng: it.lng };
    var g = TR_GEO_MAP[trGeoKey(it.n)];
    return g ? { lat: g.lat, lng: g.lng } : null;
  }
  function trAddTiles(map, labelsOk) {
    if (!window.L) return null;
    if (labelsOk) return L.tileLayer(TR_TILE_OSM, { maxZoom: 19, attribution: TR_TILE_OSM_ATTR }).addTo(map);
    var layer = L.tileLayer(TR_TILE, { maxZoom: 19, maxNativeZoom: 13, attribution: TR_TILE_ATTR }).addTo(map);
    var errs = 0, ok = false, swapped = false;
    layer.on('tileload', function () { ok = true; });
    layer.on('tileerror', function () {
      errs++;
      if (swapped || ok || errs < 4) return;
      swapped = true;
      try { map.removeLayer(layer); } catch (e) {}
      L.tileLayer(TR_TILE_OSM, { maxZoom: 19, attribution: TR_TILE_OSM_ATTR }).addTo(map);
    });
    return layer;
  }
  function trAddCities(map) {
    if (!window.L || !map || trCityLayer) return;
    if (!map.getPane('trCityPane')) {
      map.createPane('trCityPane');
      map.getPane('trCityPane').style.zIndex = 350;
      map.getPane('trCityPane').style.pointerEvents = 'none';
    }
    trCityLayer = L.layerGroup().addTo(map);
    trCityItems = TR_CITIES.map(function (c) {
      var mk = L.marker([c.lat, c.lng], {
        pane: 'trCityPane', interactive: false, keyboard: false,
        icon: L.divIcon({ className: 'trcity-wrap', html: '<span class="trcity">' + esc(c.n) + '</span>', iconSize: [0, 0], iconAnchor: [0, 0] })
      }).addTo(trCityLayer);
      return { n: c.n, lat: c.lat, lng: c.lng, mk: mk };
    });
  }
  function trInkFor(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length !== 6) return '#5E4635';
    var c = [0, 2, 4].map(function (i) {
      var v = Math.round(parseInt(h.slice(i, i + 2), 16) * 0.68 + 20);
      v = Math.max(0, Math.min(255, v)).toString(16);
      return v.length < 2 ? '0' + v : v;
    });
    return '#' + c.join('');
  }
  function trPinIcon(p, dir) {
    return L.divIcon({
      className: 'trpin-wrap trpin-' + dir,
      html: '<div class="trmk"><i class="trmk-num" style="background:' + p.col + '">' + p.num + '</i>' +
        '<b class="trmk-lb" style="color:' + trInkFor(p.col) + ';border-color:' + p.col + '">' + esc(p.lbl) + '</b></div>',
      iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -16]
    });
  }

  function trWon(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function trDateLabel(dk) {
    var d = parseKey(dk);
    return (d.getMonth() + 1) + '.' + pad2(d.getDate()) + '(' + WD[d.getDay()] + ')';
  }
  function trDayCount(trip) {
    var a = parseKey(trip.start), b = parseKey(trip.end || trip.start);
    var n = Math.round((b - a) / 86400000) + 1;
    return n > 0 ? n : 1;
  }
  function trRangeText(trip) {
    var a = parseKey(trip.start), b = parseKey(trip.end || trip.start);
    var ay = a.getFullYear(), by = b.getFullYear();
    var head = ay + '.' + (a.getMonth() + 1) + '.' + pad2(a.getDate());
    var tail = (ay === by ? (b.getMonth() + 1) + '.' + pad2(b.getDate()) : by + '.' + (b.getMonth() + 1) + '.' + pad2(b.getDate()));
    return head + ' – ' + tail;
  }
  function trNightsText(trip) {
    var n = trDayCount(trip);
    return n <= 1 ? '당일치기' : (n - 1) + '박 ' + n + '일';
  }
  function trPlaceCount(trip) {
    var n = 0;
    (trip.days || []).forEach(function (d) {
      (d.items || []).forEach(function (it) { if (it.k !== 'memo') n++; });
    });
    return n;
  }
  function trIsPast(trip) {
    return String(trip.end || trip.start) < todayKey();
  }
  function trFind(id) {
    for (var i = 0; i < TRIPS.length; i++) if (TRIPS[i].id === id) return TRIPS[i];
    return null;
  }
  function trLive() {
    return TRIPS.filter(function (t) { return !t.del; });
  }
  function trEnsureDays(trip) {
    if (!Array.isArray(trip.days)) trip.days = [];
    var a = parseKey(trip.start), b = parseKey(trip.end || trip.start);
    if (b < a) { trip.end = trip.start; b = a; }
    var have = {};
    trip.days.forEach(function (d) { have[d.d] = d; if (!Array.isArray(d.items)) d.items = []; });
    var d = new Date(a.getTime()), guard = 0;
    while (d <= b && guard++ < 60) {
      var k = ymd(d);
      if (!have[k]) trip.days.push({ d: k, items: [] });
      d.setDate(d.getDate() + 1);
    }
    trip.days.sort(function (x, y) { return String(x.d).localeCompare(String(y.d)); });
  }
  function trDay(trip, idx) {
    trEnsureDays(trip);
    return trip.days[Math.min(Math.max(idx, 0), trip.days.length - 1)] || null;
  }

  /* ---------- 💰 여행 예산 · 지출 (해당 여행 잎 안에만: budget · items[].cost · days[].costs) ----------
     기존 일정·장소·메모·좌표는 그대로 두고 금액 칸만 얹습니다.
     budget: 총 예산(원, 0/없음이면 미설정) · item.cost·item.cm: 일정 줄 금액·메모
     day.costs: [{ id, n, cost, m, u }] — 일정에 없던 추가 지출 */
  function trBudgetOf(trip) { var n = Math.round(Number(trip && trip.budget) || 0); return n > 0 ? n : 0; }
  function trCostOf(it) { var n = Math.round(Number(it && it.cost) || 0); return n > 0 ? n : 0; }
  function trDayCosts(day) {
    if (!day || !Array.isArray(day.costs)) return [];
    return day.costs.filter(function (x) { return x && typeof x === 'object'; });
  }
  function trDaySpent(day) {
    var sum = 0;
    ((day && day.items) || []).forEach(function (it) { sum += trCostOf(it); });
    trDayCosts(day).forEach(function (x) { var c = Math.round(Number(x.cost) || 0); if (c > 0) sum += c; });
    return sum;
  }
  function trSpentOf(trip) {
    var sum = 0;
    ((trip && trip.days) || []).forEach(function (d) { sum += trDaySpent(d); });
    return sum;
  }
  function trWonText(v) { return trWon(Math.round(Math.abs(Number(v) || 0))) + '원'; }
  function trDigits(s) { return String(s == null ? '' : s).replace(/[^\d]/g, '').slice(0, 10); }
  function trNumOf(s) { return Math.round(Number(trDigits(s)) || 0); }

  /* ---------- 저장 ---------- */
  function trValid(t) { return !!t && typeof t.id === 'string' && typeof t.title === 'string'; }
  function trLoadLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(TR_LS) || '[]');
      if (Array.isArray(p)) TRIPS = p.filter(trValid);
    } catch (e) { TRIPS = []; }
    trInjectSeed();
  }
  function trInjectSeed() {
    var seed = window.HAPING_TRIPS_SEED || [];
    var have = {};
    TRIPS.forEach(function (t) { have[t.id] = t; });
    var added = 0;
    seed.forEach(function (s, i) {
      var t = JSON.parse(JSON.stringify(s));
      t.u = 0; t.c = 0; t.seed = true;
      t.days = t.days || [];
      t.days.forEach(function (d) { (d.items || []).forEach(function (it, j) { it.id = it.id || ('p' + (j + 1)); }); });
      trEnsureDays(t);
      var cur = have[s.id];
      if (cur) {
        /* 시드 내용을 고쳐 다시 배포했을 때 — 앱에서 손대지 않은 시드 여행만 새 내용으로 바꿔요 */
        if (!(Number(s.rev) || 0) || (Number(cur.rev) || 0) >= (Number(s.rev) || 0)) return;
        if (Number(cur.u) > 0) return;
        TRIPS[TRIPS.indexOf(cur)] = t;
        added++;
        return;
      }
      TRIPS.push(t);
      added++;
    });
    if (added) trSaveLocal();
  }
  function trSaveLocal() {
    try { localStorage.setItem(TR_LS, JSON.stringify(TRIPS)); } catch (e) { toast('이 폰 저장 공간이 부족해요'); }
  }
  function trPush(trip) {
    trSaveLocal();
    if (!signedIn || !db) { trNote(); return; }
    /* 플랜B·준비물·준비 할 일은 planB·pack·prep 잎으로 따로 쓰니, 여행 본문만 update로 올려요 */
    var core = {};
    Object.keys(trip).forEach(function (k) {
      if (k === 'planB' || k === 'pack' || k === 'prep') return;
      core[k] = trip[k];
    });
    db.ref(TR_PATH + '/' + trip.id).update(core).catch(function () {
      toast('여행 기록을 가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function trRemoveRemote(id, tomb) {
    if (!signedIn || !db) return;
    db.ref(TR_PATH + '/' + id).set(tomb).catch(function () {
      db.ref(TR_PATH + '/' + id).remove().catch(function () {});
    });
  }
  function trMergeRemote(obj) {
    var map = {};
    TRIPS.forEach(function (t) { map[t.id] = t; });
    Object.keys(obj || {}).forEach(function (id) {
      var r = obj[id];
      if (!r || typeof r !== 'object') return;
      r.id = id;
      if (r.del) {
        var cur0 = map[id];
        if (!cur0 || (Number(r.u) || 0) >= (Number(cur0.u) || 0)) map[id] = { id: id, title: r.title || '', del: true, u: Number(r.u) || 0, days: [] };
        return;
      }
      if (!trValid(r)) return;
      var cur = map[id];
      if (!cur || (Number(r.u) || 0) > (Number(cur.u) || 0)) map[id] = r;
    });
    TRIPS = Object.keys(map).map(function (k) { return map[k]; });
    TRIPS.forEach(function (t) { if (!t.del) { t.days = t.days || []; trEnsureDays(t); } });
  }
  function trRemoteLoad() {
    if (!signedIn || !db) { trNote(); return; }
    db.ref(TR_PATH).once('value').then(function (snap) {
      var all = snap.val() || {};
      /* planB·pack은 잎으로만 읽어 따로 두고, 여행 본문 머지에는 넘기지 않아요 */
      Object.keys(all).forEach(function (id) {
        var r = all[id];
        if (!r || typeof r !== 'object') return;
        if (typeof r.planB !== 'undefined' || typeof r.pack !== 'undefined' || typeof r.prep !== 'undefined') {
          trExMergeRemote(id, r.planB, r.pack, r.prep);
          delete r.planB;
          delete r.pack;
          delete r.prep;
        }
      });
      trMergeRemote(all);
      Object.keys(TR_EX).forEach(function (id) {
        var t = trFind(id);
        if (!t || t.del) delete TR_EX[id];
      });
      trExSaveLocal();
      trSaveLocal();
      trRenderList();
      if (TRV.id) trOpenTrip(TRV.id, true);
      trNote();
      paintBubbles();
      trSeedPushOnce(all);
      nnTripSync();
    }).catch(function () { trNote(); });
  }
  function trSeedPushOnce(remote) {
    if (!signedIn || !db) return;
    if (localStorage.getItem(TR_SEED_FLAG) === '1') return;
    var remoteIds = remote || {};
    var todo = TRIPS.filter(function (t) { return !t.del && !remoteIds[t.id]; });
    if (!todo.length) { try { localStorage.setItem(TR_SEED_FLAG, '1'); } catch (e) {} return; }
    var left = todo.length;
    todo.forEach(function (t) {
      db.ref(TR_PATH + '/' + t.id).set(t).catch(function () {}).then(function () {
        if (--left === 0) { try { localStorage.setItem(TR_SEED_FLAG, '1'); } catch (e) {} }
      });
    });
  }
  function trNote() {
    var el = $('#tripNote');
    if (!el) return;
    el.textContent = (signedIn && db) ? '가족 앱과 함께 저장돼요' : '이 폰에 저장돼요 · 가족 앱 연결하면 함께 저장';
    var n = trLive().length;
    setSum('trip', '지난 여행 ' + n + '번 · 지도와 타임라인');
  }

  /* ---------- 🎒 플랜B · 준비물 (office_trips/<id>/planB · pack 잎 경로만) ---------- */
  var TR_PACK_DEFAULT = [
    '칫솔·치약', '여벌옷 (아이들 2벌씩)', '수영복·수영모', '세면도구 (샴푸·비누)',
    '상비약 (해열제·밴드·멀미약)', '보조배터리', '충전기·케이블', '선크림·모자',
    '우산·우비', '물티슈·손소독', '간식·물', '비닐봉지·지퍼백'
  ];
  /* 🧳 v89: 기본 준비물 목록은 은혜님이 직접 고쳐 저장 — 별도 잎 경로 office_pack_default (office_trips 안은 건드리지 않아요) */
  var TR_PACK_DEF_PATH = ROOT + '/office_pack_default';
  var TR_PACK_DEF_LS = 'haping_office_pack_default_v1';
  var TR_PACK_DEFS = null;        /* 저장된 목록 (문자열 배열) · 없으면 TR_PACK_DEFAULT */
  var TR_PACK_DEF_U = 0;
  var TR_PACK_DEF_REF = null;
  var trPackEditId = null;        /* ✏️ 이름을 고치는 중인 준비물 id */
  var trPackDefOpen = false;      /* 기본 편집 시트가 열려 있는지 */

  function trPackDefNorm(v) {
    var list = null;
    if (Array.isArray(v)) list = v;
    else if (v && typeof v === 'object' && Array.isArray(v.list)) list = v.list;
    if (!list) return null;
    var out = [];
    list.forEach(function (x) {
      var n = String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
      if (n) out.push(n.slice(0, 40));
    });
    return out.length ? out : null;
  }
  function trPackDefs() {
    return (Array.isArray(TR_PACK_DEFS) && TR_PACK_DEFS.length) ? TR_PACK_DEFS : TR_PACK_DEFAULT.slice();
  }
  function trPackDefLoadLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(TR_PACK_DEF_LS) || 'null');
      if (!p) return;
      var l = trPackDefNorm(p);
      if (l) { TR_PACK_DEFS = l; TR_PACK_DEF_U = Number(p && p.u) || 0; }
    } catch (e) {}
  }
  function trPackDefSaveLocal() {
    try {
      if (TR_PACK_DEFS && TR_PACK_DEFS.length) localStorage.setItem(TR_PACK_DEF_LS, JSON.stringify({ list: TR_PACK_DEFS, u: TR_PACK_DEF_U }));
      else localStorage.removeItem(TR_PACK_DEF_LS);
    } catch (e) {}
  }
  function trPackDefPush(list, u) {
    TR_PACK_DEFS = list.slice();
    TR_PACK_DEF_U = Number(u) || Date.now();
    trPackDefSaveLocal();
    if (!signedIn || !db) return;
    try {
      db.ref(TR_PACK_DEF_PATH).set({ list: TR_PACK_DEFS, u: TR_PACK_DEF_U }).catch(function () {
        toast('기본 준비물을 가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
      });
    } catch (e) {}
  }
  /* 다른 폰에서 바뀐 기본 목록도 바로 반영 (on value) — 서버에 아직 없으면 이 폰 목록을 올려요 */
  function trPackDefAttach() {
    if (TR_PACK_DEF_REF || !signedIn || !db) return;
    try {
      TR_PACK_DEF_REF = db.ref(TR_PACK_DEF_PATH);
      TR_PACK_DEF_REF.on('value', function (snap) {
        var v = snap.val();
        if (v == null) {
          if (TR_PACK_DEFS && TR_PACK_DEFS.length) trPackDefPush(TR_PACK_DEFS, TR_PACK_DEF_U || Date.now());
          return;
        }
        var list = trPackDefNorm(v);
        if (!list) return;
        var ru = (v && typeof v === 'object' && !Array.isArray(v)) ? (Number(v.u) || 0) : 0;
        if (TR_PACK_DEFS && TR_PACK_DEF_U > ru && ru > 0) { trPackDefPush(TR_PACK_DEFS, TR_PACK_DEF_U); return; }
        TR_PACK_DEFS = list;
        TR_PACK_DEF_U = ru;
        trPackDefSaveLocal();
        if (TRV.id && TRV.view === 'pack' && trPackDefOpen === false) trRenderPack();
      }, function () {});
    } catch (e) { TR_PACK_DEF_REF = null; }
  }
  trPackBootHook = trPackDefAttach;

  function trExBlank() { return { planB: { text: '', u: 0 }, pack: {} }; }
  function trExOf(id) {
    if (!TR_EX[id] || typeof TR_EX[id] !== 'object' || Array.isArray(TR_EX[id])) TR_EX[id] = trExBlank();
    var ex = TR_EX[id];
    if (!ex.planB || typeof ex.planB !== 'object' || Array.isArray(ex.planB)) ex.planB = { text: '', u: 0 };
    if (typeof ex.planB.text !== 'string') ex.planB.text = '';
    ex.planB.u = Number(ex.planB.u) || 0;
    if (!ex.pack || typeof ex.pack !== 'object' || Array.isArray(ex.pack)) ex.pack = {};
    return ex;
  }
  function trExLoadLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(TR_EX_LS) || '{}');
      if (p && typeof p === 'object' && !Array.isArray(p)) TR_EX = p;
    } catch (e) { TR_EX = {}; }
    Object.keys(TR_EX).forEach(trExOf);
  }
  function trExSaveLocal() {
    try { localStorage.setItem(TR_EX_LS, JSON.stringify(TR_EX)); } catch (e) {}
  }
  function trExMergeRemote(id, rPlan, rPack, rPrep) {
    var ex = trExOf(id);
    if (rPlan && typeof rPlan === 'object' && typeof rPlan.text === 'string') {
      var ru = Number(rPlan.u) || 0;
      if (ru >= (Number(ex.planB.u) || 0)) ex.planB = { text: rPlan.text, u: ru };
    }
    if (rPack && typeof rPack === 'object') {
      Object.keys(rPack).forEach(function (k) {
        var it = rPack[k];
        if (!it || typeof it !== 'object' || typeof it.n !== 'string') return;
        var u = Number(it.u) || Number(it.c) || 0;
        var cur = ex.pack[k];
        if (cur && (Number(cur.u) || Number(cur.c) || 0) > u) return;
        ex.pack[k] = { n: it.n, d: it.d ? 1 : 0, c: Number(it.c) || u, u: u, x: it.x ? 1 : 0 };
      });
    }
    if (rPrep && typeof rPrep === 'object' && rPrep.items && typeof rPrep.items === 'object') {
      var rp = trPrepOf(id);
      Object.keys(rPrep.items).forEach(function (k) {
        var it = rPrep.items[k];
        if (!it || typeof it !== 'object' || typeof it.n !== 'string') return;
        var u = Number(it.u) || Number(it.c) || 0;
        var cur = rp.items[k];
        if (cur && (Number(cur.u) || 0) > u) return;
        rp.items[k] = { n: it.n, s: trPrepStage(it.s).k, d: it.d ? 1 : 0, c: Number(it.c) || u, u: u, x: it.x ? 1 : 0 };
      });
      rp.u = Math.max(Number(rp.u) || 0, Number(rPrep.u) || 0);
    }
  }
  function trPlanItems(id) {
    var ex = trExOf(id), rows = [];
    Object.keys(ex.pack).forEach(function (k) {
      var it = ex.pack[k];
      if (!it || typeof it !== 'object' || it.x) return;
      rows.push({ id: k, n: String(it.n || ''), d: it.d ? 1 : 0, c: Number(it.c) || 0 });
    });
    rows.sort(function (a, b) { return (a.c - b.c) || String(a.n).localeCompare(String(b.n)); });
    return rows;
  }
  function trPlanNote() {
    var el = $('#planBSaveNote');
    if (!el) return;
    var where = (signedIn && db) ? '가족 앱에 함께 저장' : '이 폰에 저장 · 가족 앱 연결하면 함께 저장';
    el.textContent = TR_PLAN_SAVED ? '✓ ' + where : where;
  }
  function trPlanSaveNow(loud) {
    var t = trFind(TRV.id);
    if (!t) return;
    var ta = $('#planBText');
    if (!ta) return;
    var ex = trExOf(t.id);
    var text = String(ta.value || '').replace(/\s+$/, '');
    ex.planB.text = text;
    ex.planB.u = Date.now();
    trExSaveLocal();
    TR_PLAN_SAVED = true;
    trPlanNote();
    if (!signedIn || !db) {
      if (loud) toast('이 폰에 저장했어요');
      return;
    }
    db.ref(TR_PATH + '/' + t.id + '/planB').set({ text: ex.planB.text, u: ex.planB.u }).then(function () {
      if (loud) toast('플랜B를 저장했어요 🌧️');
    }).catch(function () {
      toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function trPackPush(id) {
    var ex = trExOf(id);
    trExSaveLocal();
    if (!signedIn || !db) return;
    var out = {};
    Object.keys(ex.pack).forEach(function (k) {
      var it = ex.pack[k];
      if (!it || typeof it !== 'object') return;
      out[k] = { n: String(it.n || ''), d: it.d ? 1 : 0, c: Number(it.c) || 0, u: Number(it.u) || Number(it.c) || 0 };
      if (it.x) out[k].x = 1;
    });
    db.ref(TR_PATH + '/' + id + '/pack').set(out).catch(function () {
      toast('준비물을 가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function trPackAdd(id, name) {
    var nm = String(name || '').replace(/\s+/g, ' ').trim();
    if (!nm) return false;
    var ex = trExOf(id);
    var lower = nm.toLowerCase(), dup = false;
    Object.keys(ex.pack).forEach(function (k) {
      var it = ex.pack[k];
      if (it && !it.x && String(it.n || '').toLowerCase() === lower) dup = true;
    });
    if (dup) { toast('이미 있는 준비물이에요'); return false; }
    var now = Date.now();
    var nid = 'i' + now.toString(36) + Math.random().toString(36).slice(2, 4);
    ex.pack[nid] = { n: nm.slice(0, 40), d: 0, c: now, u: now };
    trPackPush(id);
    return true;
  }
  function trPackToggle(id, itemId) {
    var ex = trExOf(id);
    var it = ex.pack[itemId];
    if (!it || it.x) return;
    it.d = it.d ? 0 : 1;
    it.u = Date.now();
    trPackPush(id);
  }
  function trPackDel(id, itemId) {
    var ex = trExOf(id);
    var it = ex.pack[itemId];
    if (!it) return;
    if (!window.confirm('"' + it.n + '" 준비물을 지울까요?')) return;
    ex.pack[itemId] = { n: String(it.n || ''), d: it.d ? 1 : 0, c: Number(it.c) || Date.now(), u: Date.now(), x: 1 };
    trPackPush(id);
    trRenderPack();
  }
  function trPackFillDefault() {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id);
    var have = {};
    Object.keys(ex.pack).forEach(function (k) { var it = ex.pack[k]; if (it && !it.x) have[String(it.n || '').toLowerCase()] = 1; });
    var now = Date.now(), n = 0;
    trPackDefs().forEach(function (name, i) {
      if (have[name.toLowerCase()]) return;
      var nid = 'd' + now.toString(36) + pad2(i);
      ex.pack[nid] = { n: name, d: 0, c: now + i, u: now + i };
      n++;
    });
    if (!n) { toast('기본 준비물은 이미 다 있어요'); trRenderPack(); return; }
    trPackPush(t.id);
    trRenderPack();
    toast('기본 준비물 ' + n + '개를 채웠어요 ✨');
  }
  /* 🧳 준비물 탭 상단 숫자 — 미체크/전체 (예: 8/12) · 항목이 없으면 숨김 */
  function trUpdatePackTab() {
    var el = $('#packTabCnt');
    if (!el) return;
    var rows = TRV.id ? trPlanItems(TRV.id) : [];
    if (!rows.length) { el.textContent = ''; el.hidden = true; return; }
    var done = rows.filter(function (r) { return r.d; }).length;
    el.textContent = (rows.length - done) + '/' + rows.length;
    el.hidden = false;
  }
  function trPackReset() {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id), n = 0;
    Object.keys(ex.pack).forEach(function (k) {
      var it = ex.pack[k];
      if (it && typeof it === 'object' && !it.x && it.d) n++;
    });
    if (!n) { toast('체크된 준비물이 없어요'); return; }
    if (!window.confirm('체크한 준비물 ' + n + '개를 모두 풀까요?')) return;
    var now = Date.now();
    Object.keys(ex.pack).forEach(function (k) {
      var it = ex.pack[k];
      if (it && typeof it === 'object' && !it.x && it.d) { it.d = 0; it.u = now; }
    });
    trPackPush(t.id);
    trRenderPack();
    toast('체크를 모두 풀었어요');
  }
  /* 🎒 플랜B 탭 — 비·강풍 대체 일정 메모만 */
  function trRenderPlan() {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id);
    var ta = $('#planBText');
    if (ta && document.activeElement !== ta) ta.value = ex.planB.text || '';
    trPlanNote();
  }
  /* 🧳 준비물 탭 — 체크리스트 · 추가 · 기본 준비물 (office_trips/<id>/pack 잎 그대로) */
  function trRenderPack() {
    var t = trFind(TRV.id);
    if (!t) return;
    var rows = trPlanItems(t.id);
    var done = rows.filter(function (r) { return r.d; }).length;
    var left = rows.length - done;
    var sum = $('#packSummary');
    if (sum) sum.innerHTML = rows.length ? ('미체크 <b>' + left + '</b> · 완료 <b>' + done + '</b>') : '아직 준비물이 없어요';
    var sub = $('#packSub');
    if (sub) sub.textContent = rows.length ? ('전체 ' + rows.length + '개 · 체크하면 바로 저장돼요') : '아래에서 추가하거나 기본 준비물로 채워 보세요';
    var rst = $('#packReset');
    if (rst) rst.hidden = done === 0;
    var box = $('#packList');
    if (box) {
      box.hidden = !rows.length;
      box.innerHTML = rows.map(function (r) {
        return '<div class="trpkrow' + (r.d ? ' done' : '') + '">' +
          '<button type="button" class="trpkck" data-ptog="' + esc(r.id) + '" aria-pressed="' + (r.d ? 'true' : 'false') + '" aria-label="' + esc(r.n) + (r.d ? ' 체크 해제' : ' 체크') + '">✓</button>' +
          '<button type="button" class="trpktext" data-ptog="' + esc(r.id) + '" aria-pressed="' + (r.d ? 'true' : 'false') + '">' + esc(r.n) + '</button>' +
          '<span class="trpkacts">' +
            '<button type="button" class="trpkedit" data-pedit="' + esc(r.id) + '" aria-label="' + esc(r.n) + ' 이름 고치기">' + TR_PK_PENCIL + '</button>' +
            '<button type="button" class="trpkdel" data-pdel="' + esc(r.id) + '" aria-label="' + esc(r.n) + ' 지우기">×</button>' +
          '</span>' +
        '</div>';
      }).join('');
    }
    var fill = $('#packFill');
    if (fill) {
      var have = {};
      rows.forEach(function (r) { have[r.n.toLowerCase()] = 1; });
      fill.hidden = trPackDefs().every(function (name) { return have[name.toLowerCase()]; });
    }
    trUpdatePackTab();
    trPlanNote();
  }
  /* v89: 줄 오른쪽 ✏️ 수정 버튼 아이콘 (폰트 깨짐 없게 SVG) */
  var TR_PK_PENCIL = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3z"></path><path d="M13.5 6.5l3 3"></path></svg>';
  /* 🧳 v89: 준비물 이름 고치기 시트 */
  function trPackOpenEdit(itemId) {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id);
    var it = ex.pack[itemId];
    if (!it || it.x) return;
    trPackEditId = itemId;
    $('#packEditInput').value = String(it.n || '');
    $('#packEditSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
    setTimeout(function () {
      var el = $('#packEditInput');
      if (el) { el.focus(); try { el.select(); } catch (e) {} }
    }, 60);
  }
  function trHidePackEditSheet() {
    var a = $('#packEditSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
    trPackEditId = null;
  }
  function trClosePackEditSheet(fromPop) {
    trHidePackEditSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }
  /* 🧳 v89: 기본 준비물 편집 시트 — 줄마다 입력칸 · 추가 · ✕ 빼기 → 저장할 때 office_pack_default에 올려요 */
  function trPackDefRowHtml(name, i) {
    return '<div class="trpdrow">' +
      '<input type="text" class="trinput trpdinput" maxlength="40" value="' + esc(name) + '" aria-label="기본 준비물 ' + (i + 1) + '" placeholder="준비물 이름">' +
      '<button type="button" class="trpdrowdel" aria-label="이 기본 준비물 빼기">×</button>' +
    '</div>';
  }
  function trPackDefSyncReset() {
    var rst = $('#packDefReset');
    if (!rst) return;
    var cur = $$('#packDefList .trpdinput').map(function (el) { return String(el.value || '').replace(/\s+/g, ' ').trim(); }).filter(Boolean);
    rst.hidden = (cur.join('\n') === TR_PACK_DEFAULT.join('\n'));
  }
  function trPackDefPaint(list) {
    var box = $('#packDefList');
    if (!box) return;
    var arr = (list && list.length) ? list : trPackDefs();
    box.innerHTML = arr.map(function (n, i) { return trPackDefRowHtml(n, i); }).join('');
    var rst = $('#packDefReset');
    if (rst) rst.textContent = '처음 기본값 ' + TR_PACK_DEFAULT.length + '개로 되돌리기';
    trPackDefSyncReset();
  }
  function trPackDefOpenSheet() {
    trPackDefOpen = true;
    trPackDefPaint(trPackDefs());
    var add = $('#packDefAddInput');
    if (add) add.value = '';
    $('#packDefaultSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
  }
  function trHidePackDefSheet() {
    var a = $('#packDefaultSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
    trPackDefOpen = false;
    if (TRV.id && TRV.view === 'pack') trRenderPack();
  }
  function trClosePackDefSheet(fromPop) {
    trHidePackDefSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }
  function trPackDefSaveNow() {
    var vals = [];
    $$('#packDefList .trpdinput').forEach(function (inp) {
      var nm = String(inp.value || '').replace(/\s+/g, ' ').trim();
      if (nm) vals.push(nm.slice(0, 40));
    });
    if (!vals.length) { toast('기본 준비물을 하나 이상 넣어 주세요'); return; }
    var seen = {}, dup = false;
    vals.forEach(function (n) { var l = n.toLowerCase(); if (seen[l]) dup = true; seen[l] = 1; });
    if (dup) { toast('같은 이름이 두 번 들어 있어요'); return; }
    trPackDefPush(vals, Date.now());
    trClosePackDefSheet();
    if (TRV.id) trRenderPack();
    toast('기본 준비물을 저장했어요 ✨');
  }
  function trPackDefAddRow() {
    var inp = $('#packDefAddInput');
    var box = $('#packDefList');
    if (!inp || !box) return;
    var nm = String(inp.value || '').replace(/\s+/g, ' ').trim();
    if (!nm) { toast('추가할 기본 준비물을 적어 주세요'); inp.focus(); return; }
    var dup = false;
    $$('#packDefList .trpdinput').forEach(function (el) {
      if (String(el.value || '').replace(/\s+/g, ' ').trim().toLowerCase() === nm.toLowerCase()) dup = true;
    });
    if (dup) { toast('이미 있는 준비물이에요'); inp.focus(); return; }
    var i = $$('#packDefList .trpdrow').length;
    box.insertAdjacentHTML('beforeend', trPackDefRowHtml(nm.slice(0, 40), i));
    inp.value = '';
    inp.focus();
    var last = box.lastElementChild;
    if (last && last.scrollIntoView) { try { last.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
    trPackDefSyncReset();
  }

  /* ---------- ✅ D-day 준비 할 일 (office_trips/<id>/prep 잎 경로만) ---------- */
  var TR_PREP_STAGES = [
    { k: 'd30', label: 'D-30', days: 30 },
    { k: 'd7', label: 'D-7', days: 7 },
    { k: 'd1', label: 'D-1', days: 1 },
    { k: 'd0', label: '당일', days: 0 },
    { k: 'free', label: '직접', days: null }
  ];
  var TR_PREP_TPL = {
    domestic: [
      ['숙소·캠핑장 예약 확인', 'd30'],
      ['교통편(기차·버스·렌터카) 확인', 'd30'],
      ['가 볼 곳·맛집 후보 정리', 'd7'],
      ['아이들 상비약·여벌옷 챙기기', 'd1'],
      ['카메라·충전기·보조배터리', 'd1'],
      ['우산·우비·겉옷', 'd1'],
      ['집 비우기·냉장고 정리 확인', 'd1'],
      ['출발 전 날씨·교통 확인', 'd0']
    ],
    camp: [
      ['캠핑장 예약·사이트 번호 확인', 'd30'],
      ['텐트·타프·체어 장비 점검', 'd7'],
      ['버너·연료·식수·아이스박스', 'd7'],
      ['먹거리 장보기 목록', 'd1'],
      ['모기퇴치·벌레약·랜턴', 'd1'],
      ['릴선·멀티탭·쓰레기봉투', 'd1'],
      ['침낭·매트·담요', 'd1'],
      ['출발 전 날씨(비·바람) 확인', 'd0']
    ],
    abroad: [
      ['여권 유효기간 6개월 확인', 'd30'],
      ['항공권 예약·좌석 확인', 'd30'],
      ['숙소 예약·조식 확인', 'd30'],
      ['여행자보험 가입', 'd7'],
      ['환전·해외결제 카드 확인', 'd7'],
      ['로밍·유심·eSIM 준비', 'd7'],
      ['아이들 여권·상비약·멀미약', 'd1'],
      ['어댑터·충전기·보조배터리', 'd1'],
      ['입국 서류·e티켓 저장', 'd1'],
      ['공항 이동 시간 확인', 'd0']
    ]
  };
  function trPrepStage(k) {
    for (var i = 0; i < TR_PREP_STAGES.length; i++) if (TR_PREP_STAGES[i].k === k) return TR_PREP_STAGES[i];
    return TR_PREP_STAGES[4];
  }
  function trPrepIdx(k) {
    for (var i = 0; i < TR_PREP_STAGES.length; i++) if (TR_PREP_STAGES[i].k === k) return i;
    return 4;
  }
  function trPrepOf(id) {
    var ex = trExOf(id);
    if (!ex.prep || typeof ex.prep !== 'object' || Array.isArray(ex.prep)) ex.prep = { items: {}, u: 0 };
    if (!ex.prep.items || typeof ex.prep.items !== 'object' || Array.isArray(ex.prep.items)) ex.prep.items = {};
    return ex.prep;
  }
  function trPrepRows(id) {
    var p = trPrepOf(id), rows = [];
    Object.keys(p.items).forEach(function (k) {
      var it = p.items[k];
      if (!it || typeof it !== 'object' || it.x) return;
      rows.push({ id: k, n: String(it.n || ''), s: trPrepStage(it.s).k, d: it.d ? 1 : 0, c: Number(it.c) || 0 });
    });
    rows.sort(function (a, b) { return (trPrepIdx(a.s) - trPrepIdx(b.s)) || (a.c - b.c); });
    return rows;
  }
  function trDday(t) {
    var a = parseKey(t.start), n = parseKey(todayKey());
    return Math.round((a.getTime() - n.getTime()) / 86400000);
  }
  function trPrepPush(id) {
    var p = trPrepOf(id);
    p.u = Date.now();
    trExSaveLocal();
    if (!signedIn || !db) return;
    var out = { u: p.u, items: {} };
    Object.keys(p.items).forEach(function (k) {
      var it = p.items[k];
      if (!it || typeof it !== 'object') return;
      out.items[k] = { n: String(it.n || ''), s: trPrepStage(it.s).k, d: it.d ? 1 : 0, c: Number(it.c) || 0, u: Number(it.u) || 0 };
      if (it.x) out.items[k].x = 1;
    });
    db.ref(TR_PATH + '/' + id + '/prep').set(out).catch(function () {
      toast('준비 할 일을 가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function trPrepHas(p, name) {
    var lower = String(name || '').toLowerCase();
    var hit = false;
    Object.keys(p.items).forEach(function (k) {
      var it = p.items[k];
      if (it && !it.x && String(it.n || '').toLowerCase() === lower) hit = true;
    });
    return hit;
  }
  function trPrepAdd(id, name, stage) {
    var nm = String(name || '').replace(/\s+/g, ' ').trim();
    if (!nm) return false;
    var p = trPrepOf(id);
    if (trPrepHas(p, nm)) { toast('이미 있는 할 일이에요'); return false; }
    var now = Date.now();
    var nid = 'q' + now.toString(36) + Math.random().toString(36).slice(2, 4);
    p.items[nid] = { n: nm.slice(0, 60), s: trPrepStage(stage).k, d: 0, c: now, u: now };
    trPrepPush(id);
    return true;
  }
  function trPrepToggle(id, itemId) {
    var p = trPrepOf(id), it = p.items[itemId];
    if (!it || it.x) return;
    it.d = it.d ? 0 : 1;
    it.u = Date.now();
    trPrepPush(id);
  }
  function trPrepRename(id, itemId) {
    var p = trPrepOf(id), it = p.items[itemId];
    if (!it || it.x) return;
    var nm = window.prompt('할 일 이름 고치기', it.n);
    if (nm === null) return;
    nm = String(nm).replace(/\s+/g, ' ').trim();
    if (!nm) return;
    it.n = nm.slice(0, 60);
    it.u = Date.now();
    trPrepPush(id);
  }
  function trPrepDel(id, itemId) {
    var p = trPrepOf(id), it = p.items[itemId];
    if (!it) return;
    if (!window.confirm('"' + it.n + '" 할 일을 지울까요?')) return;
    p.items[itemId] = { n: String(it.n || ''), s: trPrepStage(it.s).k, d: it.d ? 1 : 0, c: Number(it.c) || Date.now(), u: Date.now(), x: 1 };
    trPrepPush(id);
  }
  function trPrepFill(id, kind) {
    var tpl = TR_PREP_TPL[kind];
    if (!tpl) return;
    var p = trPrepOf(id), now = Date.now(), n = 0;
    tpl.forEach(function (row, i) {
      if (trPrepHas(p, row[0])) return;
      var nid = 'r' + now.toString(36) + pad2(i);
      p.items[nid] = { n: row[0], s: row[1], d: 0, c: now + i, u: now + i };
      n++;
    });
    if (!n) { toast('추천 할 일은 이미 다 있어요'); return; }
    trPrepPush(id);
    toast('추천 할 일 ' + n + '개를 채웠어요 ✅');
  }
  function trRenderPrep() {
    var t = trFind(TRV.id);
    if (!t) return;
    var rows = trPrepRows(t.id);
    var total = rows.length, done = 0;
    rows.forEach(function (r) { if (r.d) done++; });
    var pct = total ? Math.round(done / total * 100) : 0;
    var dd = trDday(t), past = trIsPast(t);
    var ddTxt = past ? '다녀왔어요' : (dd > 0 ? 'D-' + dd : (dd === 0 ? 'D-DAY' : '여행 중'));
    var rng = $('#prepRange');
    if (rng) rng.textContent = trRangeText(t) + ' · ' + trNightsText(t);
    var ti = $('#prepTitle');
    if (ti) ti.textContent = t.title;
    var dEl = $('#prepDday');
    if (dEl) {
      dEl.textContent = ddTxt;
      dEl.className = 'trprep-dday' + (!past && dd <= 7 ? ' near' : '') + (past ? ' past' : '');
    }
    var bar = $('#prepBar');
    if (bar) bar.style.width = pct + '%';
    var pg = $('#prepProg');
    if (pg) pg.textContent = '준비 진행률 ' + pct + '% · ' + done + '/' + total + ' 완료';

    function rowHtml(r, nowBadge) {
      var st = trPrepStage(r.s);
      var sub = st.days === null ? '직접 정한 시기' : (st.k === 'd0' ? '당일 챙기기' : st.label + '까지 권장');
      return '<div class="trpi' + (r.d ? ' done' : '') + '">' +
        '<button type="button" class="trpick" data-preptog="' + esc(r.id) + '" aria-pressed="' + (r.d ? 'true' : 'false') + '" aria-label="' + esc(r.n) + (r.d ? ' 체크 해제' : ' 체크') + '">' + (r.d ? '✅' : '☐') + '</button>' +
        '<div class="trpib">' +
          '<div class="trpinm">' + esc(r.n) + '</div>' +
          '<div class="trpisu">' + sub + '</div>' +
        '</div>' +
        (nowBadge ? '<span class="trpibadge">지금 하세요</span>' : '') +
        '<button type="button" class="trpiedit" data-prepedit="' + esc(r.id) + '" aria-label="' + esc(r.n) + ' 고치기">✏️</button>' +
        '<button type="button" class="trpidel" data-prepdel="' + esc(r.id) + '" aria-label="' + esc(r.n) + ' 지우기">×</button>' +
      '</div>';
    }

    var nowRows = rows.filter(function (r) {
      if (r.d) return false;
      var st = trPrepStage(r.s);
      return st.days !== null && dd <= st.days;
    });
    var nowBox = $('#prepNow');
    if (nowBox) {
      if (past) {
        nowBox.innerHTML = '<p class="trprempty">지난 여행이에요 · 남은 할 일은 아래에 그대로 있어요</p>';
      } else if (!nowRows.length) {
        nowBox.innerHTML = '<p class="trprempty">' + (total ? '지금 할 일은 다 했어요 🎉' : '아직 할 일이 없어요 · 아래 ✨ 추천 할 일로 한 번에 채워 보세요') + '</p>';
      } else {
        nowBox.innerHTML = nowRows.slice(0, 5).map(function (r) { return rowHtml(r, true); }).join('') +
          (nowRows.length > 5 ? '<p class="trpremore">외 ' + (nowRows.length - 5) + '개 더 있어요 · 아래 떠나기 전 목록에 있어요</p>' : '');
      }
    }

    var tl = '';
    TR_PREP_STAGES.forEach(function (st) {
      var grp = rows.filter(function (r) { return r.s === st.k; });
      if (!grp.length) return;
      var gd = 0;
      grp.forEach(function (r) { if (r.d) gd++; });
      tl += '<div class="trpgrp">' +
        '<div class="trpgrp-h"><span class="trpdot"></span><b>' + (st.k === 'd0' ? '당일' : st.label) + '</b><i>' + gd + '/' + grp.length + '</i></div>' +
        '<div class="trpgrp-b">' + grp.map(function (r) { return rowHtml(r, false); }).join('') + '</div>' +
      '</div>';
    });
    var tlBox = $('#prepTl');
    if (tlBox) tlBox.innerHTML = tl || '<p class="trprempty">할 일을 추가하면 D-30 · D-7 · D-1 · 당일로 나눠 보여 드려요</p>';
  }

  /* ---------- 목록 ---------- */
  function trRenderList() {
    var box = $('#tripCards');
    if (!box) return;
    var q = String(($('#tripSearch') || {}).value || '').trim().toLowerCase();
    var list = trLive().slice().sort(function (a, b) {
      return String(b.start || '').localeCompare(String(a.start || ''));
    });
    if (q) {
      list = list.filter(function (t) {
        return (t.title + ' ' + (t.area || '') + ' ' + (t.memo || '')).toLowerCase().indexOf(q) > -1;
      });
    }
    if (!list.length) {
      box.innerHTML = '<p class="trempty">' + (q ? '찾는 여행이 없어요' : '아직 여행이 없어요<br>＋ 새 여행으로 첫 여행을 적어 보세요') + '</p>';
    } else {
      box.innerHTML = list.map(function (t) {
        var past = trIsPast(t);
        var bud = trBudgetOf(t), spent = trSpentOf(t);
        var money = '';
        if (bud > 0 || spent > 0) {
          money = '<div class="trcard-money">💰 ' + (bud > 0
            ? '쓴 돈 <b>' + trWon(spent) + '원</b> / 예산 ' + trWon(bud) + '원' + (spent > bud ? ' <em>초과</em>' : '')
            : '쓴 돈 <b>' + trWon(spent) + '원</b>') + '</div>';
        }
        return '<button type="button" class="trcard' + (past ? '' : ' now') + '" data-trip="' + esc(t.id) + '">' +
          '<div class="trcard-t"><b>' + esc(t.title) + '</b>' +
            '<span class="trcard-tag' + (past ? ' past' : '') + '">' + (past ? '지난 여행' : '다가오는 여행') + '</span></div>' +
          '<div class="trcard-m">' + esc(trRangeText(t)) + ' · <b>' + esc(trNightsText(t)) + '</b> · 장소 ' + trPlaceCount(t) + '곳</div>' +
          (t.area ? '<div class="trcard-m">📍 ' + esc(t.area) + '</div>' : '') +
          money +
          (t.memo ? '<div class="trcard-memo">' + esc(t.memo) + '</div>' : '') +
          '<span class="trcard-go">열기 ›</span>' +
        '</button>';
      }).join('');
    }
    var boxMap = $('#tripListView');
    if (boxMap) boxMap.hidden = (TR_TAB === 'map');
    $('#tripDetailView').hidden = true;
    var sw = $('#trSwitch');
    if (sw) sw.hidden = (TR_TAB === 'map');
    trNote();
  }

  /* ---------- 상세 ---------- */
  function trOpenTrip(id, keepScroll) {
    var t = trFind(id);
    if (!t) return;
    /* 목록 → 상세로 들어갈 때 history 칸을 1층 더 — 뒤로가기 한 번이면 목록으로 */
    TR_TAB = 'trips';
    $$('#trSwitch .trsw').forEach(function (b) {
      var on = b.getAttribute('data-trv') === 'trips';
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var kv = $('#krView');
    if (kv) kv.hidden = true;
    var sw = $('#trSwitch');
    if (sw) sw.hidden = true;
    TRV.id = id;
    if (!keepScroll) TRV.day = 0;
    var tb0 = $('#tripMapTotal');
    if (tb0) { tb0.hidden = true; tb0.textContent = ''; }
    $('#tripListView').hidden = true;
    $('#tripDetailView').hidden = false;
    trRenderDetail();
    if (!keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
    if (!keepScroll) trDetailPush(id);
  }
  /* 상세 층(trDetail) 한 칸 — 이미 상세 안이면(다른 날·보기 전환·재렌더) 쌓지 않습니다.
     시트를 닫으면서 상세로 들어오면, 그 시트 층을 상세 층으로 바꿔 씁니다(replaceState). */
  function trDetailPush(id) {
    if (TR_SHEET_PUSHED) {
      TR_SHEET_PUSHED = false;
      if (TR_DETAIL_PUSHED) { try { history.back(); } catch (e) {} return; }
      try {
        history.replaceState({ trDetail: id }, '', location.pathname + location.search + location.hash);
        TR_DETAIL_PUSHED = true;
      } catch (e) { TR_DETAIL_PUSHED = false; }
      return;
    }
    if (TR_DETAIL_PUSHED) return;
    try {
      history.pushState({ trDetail: id }, '', location.pathname + location.search + location.hash);
      TR_DETAIL_PUSHED = true;
    } catch (e) { TR_DETAIL_PUSHED = false; }
  }
  function trBackToList(fromPop) {
    var drop = 0;
    trHideSheets();
    if (TR_SHEET_PUSHED) { TR_SHEET_PUSHED = false; drop++; }
    if (TR_DETAIL_PUSHED) { TR_DETAIL_PUSHED = false; drop++; }
    TRV.id = null;
    if (trMainMap) { trMainMap.remove(); trMainMap = null; trLayer = null; }
    trPinMarks = {};
    trRenderList();
    /* 화면 안에서 직접 돌아올 때(← 목록·삭제)는 쌓아 둔 층을 한 번에 걷어
       목록에서 뒤로가기 한 번이면 📍 맵으로 갈 수 있게 합니다. */
    if (fromPop !== true && drop) { try { history.go(-drop); } catch (e) {} }
  }
  /* 여행 상세·시트를 연 채 다른 탭으로 — 층을 한 번에 걷고 목록 화면으로 되돌립니다 */
  function trLeaveTripForTab(toMap) {
    var n = 0;
    if (TR_SHEET_PUSHED) { TR_SHEET_PUSHED = false; n++; }
    if (TR_DETAIL_PUSHED) { TR_DETAIL_PUSHED = false; n++; }
    TRV.id = null;
    trHideSheets();
    trRenderList();
    if (toMap && NAV_GUARD) { NAV_GUARD = false; n++; }
    if (n) { try { history.go(-n); } catch (e) {} }
  }
  /* v83: 여행 제목 옆 날짜별 최저·최고 기온 배지 — days[i].w(최저·최고·아이콘·강수확률)가 있는 날만.
     w 데이터가 없는 여행은 통째로 숨겨 제목만 깔끔하게 둡니다. */
  function trRenderWeather(t) {
    var box = $('#tripWeather');
    if (!box) return;
    var html = '';
    ((t && t.days) || []).forEach(function (d, i) {
      var w = d && d.w;
      if (!w || typeof w !== 'object' || w.min == null || w.max == null) return;
      var mn = Number(w.min), mx = Number(w.max);
      if (!isFinite(mn) || !isFinite(mx)) return;
      var hasRain = w.rain != null && w.rain !== '' && isFinite(Number(w.rain));
      var rain = hasRain ? Math.round(Number(w.rain)) : 0;
      var label = 'Day ' + (i + 1) + (w.loc ? ' ' + w.loc : '') + ' · 최저 ' + mn + '° · 최고 ' + mx + '°' +
        (hasRain ? ' · 강수 ' + rain + '%' : '');
      html += '<span class="trwchip" role="img" aria-label="' + esc(label) + '" title="' + esc(label) + '">' +
        '<b class="trwday">Day' + (i + 1) + '</b>' +
        '<span class="trwmn">' + mn + '<span class="trw-deg" data-hp-keep>°</span></span>' +
        '<span class="trwsl">/</span>' +
        '<span class="trwmx">' + mx + '<span class="trw-deg" data-hp-keep>°</span></span>' +
        (w.icon ? '<span class="trwem" aria-hidden="true">' + esc(w.icon) + '</span>' : '') +
        (rain > 0 ? '<span class="trwrn">' + rain + '%</span>' : '') +
        '</span>';
    });
    box.innerHTML = html;
    box.hidden = !html;
  }
  function trRenderDetail() {
    var t = trFind(TRV.id);
    if (!t) { trBackToList(); return; }
    trEnsureDays(t);
    if (TRV.day >= t.days.length) TRV.day = 0;
    $('#tripTitle').textContent = t.title;
    trRenderWeather(t);
    $('#tripMeta').textContent = trRangeText(t) + ' · ' + trNightsText(t) + ' · 장소 ' + trPlaceCount(t) + '곳' +
      (t.area ? ' · ' + t.area : '');
    $$('.trview').forEach(function (b) {
      var on = b.getAttribute('data-view') === TRV.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#tripMapWrap').hidden = TRV.view !== 'map';
    $('#tripTimeline').hidden = TRV.view !== 'time';
    var statf = $('#tripStatF');
    if (statf) statf.hidden = TRV.view !== 'time';
    var planOn = TRV.view === 'plan';
    var prepOn = TRV.view === 'prep';
    var packOn = TRV.view === 'pack';
    var planBox = $('#tripPlan');
    if (planBox) planBox.hidden = !planOn;
    var prepBox = $('#tripPrep');
    if (prepBox) prepBox.hidden = !prepOn;
    var packBox = $('#tripPack');
    if (packBox) packBox.hidden = !packOn;
    var daysBox = $('#tripDays');
    if (daysBox) daysBox.hidden = planOn || prepOn || packOn;
    var fab = $('#tripAddPlace');
    if (fab) fab.hidden = planOn || prepOn || packOn;
    trRenderDays();
    trUpdatePackTab();
    if (TRV.view === 'map') trRenderMap();
    else if (TRV.view === 'time') trRenderTimeline();
    else if (prepOn) trRenderPrep();
    else if (packOn) trRenderPack();
    else trRenderPlan();
  }
  function trRenderDays() {
    var t = trFind(TRV.id);
    if (!t) return;
    var html = t.days.map(function (d, i) {
      return '<button type="button" class="trday' + (i === TRV.day ? ' on' : '') + '" data-day="' + i + '">' +
        'Day ' + (i + 1) + ' <small>' + esc(trDateLabel(d.d)) + '</small></button>';
    }).join('');
    $('#tripDays').innerHTML = html;
  }

  /* ---------- 지도 ---------- */
  function trHaversine(a, b) {
    var R = 6371000, rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
    var s = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
  }
  /* 직선거리에 도로 비율(1.25)을 곱해 '약' 도로 거리로 보여 줘요 */
  function trSegKm(a, b) { return trHaversine(a, b) * 1.25; }
  function trKmText(m) {
    if (m == null) return '';
    if (m < 1000) return '약 ' + (Math.round(m / 10) * 10) + ' m';
    var km = m / 1000;
    var t = km < 10 ? km.toFixed(1) : String(Math.round(km)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '약 ' + t + ' km';
  }
  function trRenderMap() {
    var t = trFind(TRV.id);
    if (!t) return;
    var day = trDay(t, TRV.day);
    var items = (day && day.items) || [];
    var nPlaces = items.filter(function (it) { return it.k !== 'memo'; }).length;

    /* 카드 목록 — 카드 사이에 세로 연결선 + ↓ 구간 거리 */
    var html = '', n = 0, prevPos = null, total = 0, pinned = 0, stops = [];
    items.forEach(function (it) {
      if (it.k === 'memo') {
        html += '<div class="trprow plain"><div class="trpmain"><div class="trpnote">' + esc(it.n) + (it.m ? '\n' + esc(it.m) : '') + '</div></div>' +
          '<div class="trpbtns"><button type="button" class="trpbtn" data-pedit="' + esc(it.id) + '" aria-label="수정">✏️</button></div></div>';
        return;
      }
      n++;
      var pos = trPosOf(it);
      var color = (it.k === 'flight') ? '#7FA3C9' : TR_COLORS[(n - 1) % TR_COLORS.length];
      var num = (it.k === 'flight' ? '✈' : n);
      var seg = '', m = null;
      if (pos && prevPos) {
        m = trSegKm(prevPos, pos);
        total += m;
        if (m >= 50) seg = '<div class="trdist"><b>↓ ' + trKmText(m) + '</b></div>';
      }
      if (pos) {
        prevPos = pos; pinned++;
        stops.push({ num: num, name: it.n, color: color, seg: m });
      }
      var badge = pos
        ? '<button type="button" class="trpnum" data-pgo="' + esc(it.id) + '" style="background:' + color + '" aria-label="' + esc(it.n) + ' 지도에서 보기">' + num + '</button>'
        : '<span class="trpnum" style="background:' + color + '">' + num + '</span>';
      html += seg +
        '<div class="trprow">' +
          badge +
          '<div class="trpmain">' +
            '<div class="trpname">' + esc(it.n) + (it.t ? ' <span style="font-family:Dongle,sans-serif;font-size:16px;color:#5C8C6E">' + esc(it.t) + '</span>' : '') + '</div>' +
            (it.c ? '<div class="trpcat">' + esc(it.c) + (pos ? '' : ' · 위치 없음') + '</div>' : '') +
            (it.m ? '<div class="trpnote">' + esc(it.m) + '</div>' : '') +
          '</div>' +
          '<div class="trpbtns">' +
            '<button type="button" class="trpbtn" data-pup="' + esc(it.id) + '" aria-label="위로"' + (n === 1 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="trpbtn" data-pdown="' + esc(it.id) + '" aria-label="아래로"' + (n === nPlaces ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="trpbtn" data-pedit="' + esc(it.id) + '" aria-label="수정">✏️</button>' +
          '</div>' +
        '</div>';
    });
    if (!items.length) html = '<p class="trpnone">이 날은 아직 일정이 없어요<br>＋ 장소 추가로 첫 장소를 넣어 보세요</p>';
    $('#tripMapList').innerHTML = html;

    /* 지도 바로 아래 한 줄 동선 요약 — ① 우리집 ⋯ 약 76 km ⋯ ② 황룡사 ⋯ ③ 송아카라반 */
    var sumBox = $('#tripMapSum');
    if (sumBox) {
      if (stops.length > 1) {
        var sh = '';
        stops.forEach(function (st, i) {
          if (i > 0) sh += '<span class="trsum-dash"></span><span class="trsum-km">' + trKmText(st.seg) + '</span><span class="trsum-dash"></span>';
          sh += '<span class="trsum-stop"><i style="background:' + st.color + '">' + st.num + '</i><b>' + esc(st.name) + '</b></span>';
        });
        sumBox.innerHTML = sh;
        sumBox.hidden = false;
      } else { sumBox.innerHTML = ''; sumBox.hidden = true; }
    }

    /* 지도 우측 상단 총 거리 배지 */
    var tb = $('#tripMapTotal');
    if (tb) {
      tb.hidden = !(pinned > 1);
      tb.textContent = '총 ' + trKmText(total);
    }

    /* Leaflet */
    if (!window.L) {
      $('#tripMap').innerHTML = '<p class="trpnone" style="padding:26px 8px">지도를 불러오지 못했어요 · 인터넷 연결을 확인해 주세요</p>';
      if (tb) tb.hidden = true;
      return;
    }
    if (!trMainMap) {
      trMainMap = L.map('tripMap', {
        zoomControl: true, attributionControl: true, zoomSnap: 0.25, zoomDelta: 1,
        scrollWheelZoom: false, dragging: true, touchZoom: true
      }).setView([36.4, 127.8], 7);
      trAddTiles(trMainMap);
      trAddCities(trMainMap);
      trLayer = L.layerGroup().addTo(trMainMap);
      trMainMap.on('zoomend moveend resize', function () { trArrangeLabels(); trPlaceCities(); });
    }
    trLayer.clearLayers();
    trPinMarks = {};
    trPinList = [];
    var pts = [];
    var seq = 0;
    items.forEach(function (it) {
      if (it.k === 'memo') return;
      var p = trPosOf(it);
      if (!p) return;
      seq++;
      pts.push([p.lat, p.lng]);
      var col = (it.k === 'flight') ? '#7FA3C9' : TR_COLORS[(seq - 1) % TR_COLORS.length];
      var nm = String(it.n || '');
      var lbl = nm.length > 11 ? nm.slice(0, 10) + '…' : nm;
      var pin = { id: it.id, num: it.k === 'flight' ? '✈' : seq, lbl: lbl, col: col, lat: p.lat, lng: p.lng, dir: 'top', mk: null };
      pin.mk = L.marker([p.lat, p.lng], { icon: trPinIcon(pin, 'top'), zIndexOffset: 500 }).addTo(trLayer)
        .bindPopup('<b>' + esc(it.n) + '</b>' + (it.c ? '<br>' + esc(it.c) : '') + (it.m ? '<br>' + esc(it.m).replace(/\n/g, '<br>') : ''));
      trPinList.push(pin);
      trPinMarks[it.id] = pin.mk;
    });
    if (pts.length > 1) {
      /* 흰 테두리 위에 파스텔 블루 점선 루트 — 미니멀 타일에서도 선명하게 */
      L.polyline(pts, { color: '#FFFDF9', weight: 7.5, opacity: .94, lineCap: 'round', lineJoin: 'round' }).addTo(trLayer);
      L.polyline(pts, { color: '#76A6D9', weight: 3.2, opacity: .95, dashArray: '7 8', lineCap: 'round', lineJoin: 'round' }).addTo(trLayer);
    }
    var fit = pts.length > 1 ? L.latLngBounds(pts) : null;
    function applyView() {
      if (!trMainMap) return;
      trMainMap.invalidateSize();
      if (pts.length === 1) trMainMap.setView(pts[0], 14);
      else if (fit) trMainMap.fitBounds(fit, { paddingTopLeft: [46, 78], paddingBottomRight: [46, 56], maxZoom: 12 });
      else trMainMap.setView([36.4, 127.8], 7);
      trArrangeLabels();
      trPlaceCities();
    }
    function goPin(id) {
      if (!trMainMap) return;
      var mk = trPinMarks[id];
      if (!mk) return;
      var ll = mk.getLatLng();
      trMainMap.setView(ll, 15, { animate: true });
      mk.openPopup();
      try { $('#tripMap').scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (err) {}
    }
    trFocusPin = goPin;
    applyView();
    setTimeout(applyView, 120);
    var emp = $('#tripMapEmpty');
    if (emp) emp.hidden = pts.length > 0;
  }

  /* 핀 이름 알약이 서로 겹치지 않게 위/아래/좌우·비스듬 위치를 골라요 */
  function trBoxHit(a, b, m) {
    m = m == null ? 3 : m;
    return a.x < b.x + b.w + m && a.x + a.w + m > b.x && a.y < b.y + b.h + m && a.y + a.h + m > b.y;
  }
  function trArrangeLabels() {
    if (!trMainMap || !trPinList.length) return;
    var size = trMainMap.getSize();
    if (!size.x || !size.y) return;
    var cw = size.x, ch = size.y;
    var pts = trPinList.map(function (p) { return trMainMap.latLngToContainerPoint([p.lat, p.lng]); });
    var dims = trPinList.map(function (p) {
      var el = p.mk && p.mk.getElement ? p.mk.getElement() : null;
      var lb = el ? el.querySelector('.trmk-lb') : null;
      return {
        w: lb && lb.offsetWidth ? lb.offsetWidth : Math.max(40, p.lbl.length * 12 + 24),
        h: lb && lb.offsetHeight ? lb.offsetHeight : 24
      };
    });
    var order = ['top', 'tr', 'tl', 'right', 'left', 'bottom', 'br', 'bl'];
    function boxFor(dir, cx, cy, w, h) {
      var gap = 7, r = 14;
      if (dir === 'top') return { x: cx - w / 2, y: cy - r - gap - h, w: w, h: h };
      if (dir === 'tr') return { x: cx - w * 0.10, y: cy - r - gap - h, w: w, h: h };
      if (dir === 'tl') return { x: cx - w * 0.90, y: cy - r - gap - h, w: w, h: h };
      if (dir === 'bottom') return { x: cx - w / 2, y: cy + r + gap, w: w, h: h };
      if (dir === 'br') return { x: cx - w * 0.10, y: cy + r + gap, w: w, h: h };
      if (dir === 'bl') return { x: cx - w * 0.90, y: cy + r + gap, w: w, h: h };
      if (dir === 'right') return { x: cx + r + gap, y: cy - h / 2, w: w, h: h };
      return { x: cx - r - gap - w, y: cy - h / 2, w: w, h: h };
    }
    var ui = [
      { x: 6, y: 6, w: 46, h: 76 },                       /* + − 확대 버튼 */
      { x: cw - 126, y: 4, w: 122, h: 44 },              /* 총 약 N km 배지 */
      { x: cw - 190, y: ch - 20, w: 188, h: 20 }         /* 지도 저작권 줄 */
    ];
    var placed = [];
    trPinList.forEach(function (p, i) {
      var cx = pts[i].x, cy = pts[i].y, w = dims[i].w, h = dims[i].h;
      var bestDir = 'top', bestScore = 1e9;
      for (var k = 0; k < order.length; k++) {
        var b = boxFor(order[k], cx, cy, w, h), score = 0;
        if (b.x < 2 || b.y < 2 || b.x + b.w > cw - 2 || b.y + b.h > ch - 2) score += 100;
        for (var u = 0; u < ui.length; u++) if (trBoxHit(b, ui[u], 2)) score += 10;
        for (var j = 0; j < trPinList.length; j++) {
          if (j === i) continue;
          if (trBoxHit(b, { x: pts[j].x - 15, y: pts[j].y - 15, w: 30, h: 30 }, 2)) score += 8;
        }
        for (var q = 0; q < placed.length; q++) if (trBoxHit(b, placed[q], 2)) score += 20;
        if (score < bestScore) { bestScore = score; bestDir = order[k]; }
        if (score === 0) break;
      }
      if (p.dir !== bestDir) { p.dir = bestDir; p.mk.setIcon(trPinIcon(p, bestDir)); }
      placed.push(boxFor(bestDir, cx, cy, w, h));
    });
  }

  /* 지명 없는 타일 위 주요 도시 이름 — 핀·라벨·버튼과 겹치면 살짝 밀거나 숨겨요 */
  function trPlaceCities() {
    if (!trMainMap || !trCityLayer || !trCityItems.length) return;
    var size = trMainMap.getSize(), cw = size.x, ch = size.y;
    if (!cw || !ch) return;
    var show = trMainMap.getZoom() <= 12.01;
    var mrect = trMainMap.getContainer().getBoundingClientRect();
    var boxes = [];
    if (show) {
      trPinList.forEach(function (p) {
        var el = p.mk && p.mk.getElement ? p.mk.getElement() : null;
        if (!el) return;
        var r = el.getBoundingClientRect();
        boxes.push({ x: r.left - mrect.left - 3, y: r.top - mrect.top - 3, w: r.width + 6, h: r.height + 6 });
        var lb = el.querySelector('.trmk-lb');
        if (lb) {
          var lr = lb.getBoundingClientRect();
          boxes.push({ x: lr.left - mrect.left - 2, y: lr.top - mrect.top - 2, w: lr.width + 4, h: lr.height + 4 });
        }
      });
      ['.leaflet-control-zoom', '#tripMapTotal', '.leaflet-control-attribution'].forEach(function (sel) {
        var e = document.querySelector('#tripMap ' + sel);
        if (!e || e.hidden) return;
        var r = e.getBoundingClientRect();
        if (!r.width) return;
        boxes.push({ x: r.left - mrect.left - 2, y: r.top - mrect.top - 2, w: r.width + 4, h: r.height + 4 });
      });
    }
    var shifts = [[0, 0], [0, 17], [0, -17], [-26, 0], [26, 0], [-26, 17], [26, 17], [-26, -17], [26, -17],
      [0, 34], [0, -34], [0, 46], [0, -46], [-44, 0], [44, 0], [-44, 20], [44, 20], [-44, -20], [44, -20],
      [-44, 38], [44, 38], [-44, -38], [44, -38], [0, 58], [0, -58]];
    var placed = [];
    trCityItems.forEach(function (c) {
      var el = c.mk && c.mk.getElement ? c.mk.getElement() : null;
      if (!el) return;
      if (!show) { el.style.display = 'none'; return; }
      var pt = trMainMap.latLngToContainerPoint([c.lat, c.lng]);
      var w = c.n.length * 11 + 6, h = 17, ok = null;
      for (var s = 0; s < shifts.length && !ok; s++) {
        var b = { x: pt.x + shifts[s][0] - w / 2, y: pt.y + shifts[s][1] - h / 2, w: w, h: h };
        if (b.x < 4 || b.y < 4 || b.x + b.w > cw - 4 || b.y + b.h > ch - 4) continue;
        var bad = false;
        for (var i = 0; i < boxes.length && !bad; i++) if (trBoxHit(b, boxes[i], 2)) bad = true;
        for (var j = 0; j < placed.length && !bad; j++) if (trBoxHit(b, placed[j], 4)) bad = true;
        if (!bad) ok = { b: b, sx: shifts[s][0], sy: shifts[s][1] };
      }
      if (!ok) { el.style.display = 'none'; return; }
      el.style.display = '';
      var sp = el.querySelector('.trcity');
      if (sp) sp.style.transform = 'translate(-50%,-50%) translate(' + ok.sx + 'px,' + ok.sy + 'px)';
      placed.push(ok.b);
    });
  }

  /* ---------- 타임라인 ---------- */
  /* 일정 상태 — 확정 / 예정 / 후보 / 확인 필요 */
  var TR_ST = { ok: '확정', plan: '예정', cand: '후보', chk: '확인 필요' };
  function trStOf(it, trip) {
    if (it && TR_ST[it.st]) return it.st;
    if (it && it.k === 'flight') return 'ok';
    var past = trip ? trIsPast(trip) : false;
    if (past) return 'ok';
    if (it && it.t) return 'plan';
    if (it && it.k === 'memo') return 'plan';
    return 'cand';
  }
  /* 주의사항·팁 — 여행 정보에 적어 둔 줄 + 그 날 메모에서 주차·요금·예약 같은 줄을 골라요 */
  function trTipLines(t, day) {
    var out = [];
    String((t && t.tips) || '').split('\n').forEach(function (s) {
      s = String(s).replace(/^[!\s·•-]+/, '').trim();
      if (s && out.indexOf(s) < 0 && out.length < 4) out.push(s);
    });
    if (!out.length) {
      var KEY = /주차|입장|요금|원|예약|휴무|주의|팁|불가|무료|결제|조심|혼잡|붐/;
      ((day && day.items) || []).forEach(function (it) {
        if (out.length >= 3) return;
        String(it.m || '').split('\n').forEach(function (ln) {
          ln = ln.trim();
          if (!ln || ln.length > 44) return;
          if (!KEY.test(ln)) return;
          if (out.indexOf(ln) > -1 || out.length >= 3) return;
          out.push(ln);
        });
      });
    }
    return out;
  }
  function trToggleDone(id, di) {
    var t = trFind(TRV.id);
    if (!t) return;
    var hit = null;
    var day = t.days[di];
    (day ? day.items || [] : []).forEach(function (it) { if (it.id === id) hit = it; });
    if (!hit) {
      (t.days || []).forEach(function (d) { (d.items || []).forEach(function (it) { if (it.id === id) hit = it; }); });
    }
    if (!hit) return;
    hit.dn = hit.dn ? 0 : 1;
    t.u = Date.now();
    trPush(t);
    trRenderDetail();
    toast(hit.dn ? '방문 완료로 표시했어요 ✓' : '완료를 풀었어요');
  }
  /* ---------- 💰 예산 요약 바 · Day 합계 · 추가 지출 ---------- */
  function trBudgetHtml(t) {
    var bud = trBudgetOf(t), spent = trSpentOf(t);
    if (!bud) {
      return '<section class="trbud nobud" id="tripBudgetBar">' +
        '<div class="trbud-top">' +
          '<div class="trbud-line"><span>총 쓴 돈 <b>' + trWon(spent) + '원</b></span></div>' +
          '<button type="button" class="trbud-edit" data-tbud="1">예산 설정</button>' +
        '</div></section>';
    }
    var over = spent > bud, rem = bud - spent;
    var pct = Math.min(100, Math.max(0, Math.round(spent / bud * 100)));
    return '<section class="trbud' + (over ? ' over' : '') + '" id="tripBudgetBar">' +
      '<div class="trbud-line">예산 <b>' + trWon(bud) + '원</b> · 쓴 돈 <b>' + trWon(spent) + '원</b> · ' +
        '<span class="trbud-rem">' + (over ? '초과 <b>' + trWon(-rem) + '원</b>' : '남은 돈 <b>' + trWon(rem) + '원</b>') + '</span></div>' +
      '<div class="trbud-bot">' +
        '<div class="trbud-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div>' +
        '<button type="button" class="trbud-edit" data-tbud="1">✏️ 수정</button>' +
      '</div>' +
    '</section>';
  }
  function trExtrasHtml(day, di) {
    var xs = trDayCosts(day);
    var h = '';
    if (xs.length) {
      h += '<div class="trxlist">' + xs.map(function (x) {
        var c = Math.round(Number(x.cost) || 0);
        return '<div class="trxcard" data-txedit="' + esc(x.id) + '" data-tday="' + di + '">' +
          '<div class="trxmain">' +
            '<div class="trxleft">' +
              '<div class="trxname"><span class="trxtag">지출</span>' + esc(x.n || '지출') + '</div>' +
              (x.m ? '<div class="trxmemo">' + esc(x.m) + '</div>' : '') +
            '</div>' +
            '<button type="button" class="trcost has" data-txedit="' + esc(x.id) + '" data-tday="' + di + '">' + trWon(c) + '원</button>' +
            '<button type="button" class="trxdel" data-txdel="' + esc(x.id) + '" data-tday="' + di + '" aria-label="지출 삭제">×</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
    h += '<button type="button" class="trxadd" data-txadd="1" data-tday="' + di + '">＋ 지출만 추가</button>';
    return h;
  }
  function trRenderTimeline() {
    var t = trFind(TRV.id);
    if (!t) return;
    trEnsureDays(t);
    var di = Math.min(Math.max(TRV.day, 0), t.days.length - 1);
    var day = t.days[di] || { d: '', items: [] };
    var items = day.items || [];
    var f = TRV.f || 'all';

    /* 💰 예산 요약 바 (일정 맨 위) */
    var budBox = $('#tripBudget');
    if (budBox) budBox.innerHTML = trBudgetHtml(t);
    /* 📅 Day 헤더 오른쪽 합계 */
    var dh = $('#tripDayHead');
    if (dh) dh.innerHTML = '<div class="trbday"><b>Day ' + (di + 1) + ' · ' + esc(trDateLabel(day.d)) + '</b><em>합계 ' + trWon(trDaySpent(day)) + '원</em></div>';

    /* 필터 칩 상태 */
    var stf = $('#tripStatF');
    if (stf) {
      stf.hidden = TRV.view !== 'time';
      $$('[data-stf]', stf).forEach(function (b) {
        var on = b.getAttribute('data-stf') === f;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    /* 다음 방문 장소 카드 — 이 날의 미완료 첫 일정 */
    var next = null;
    items.forEach(function (it) { if (!next && it.k !== 'memo' && !it.dn) next = it; });
    var dayTag = 'DAY ' + (di + 1) + ' / ' + esc(trDateLabel(day.d));
    var nextHtml;
    if (next) {
      var ns = trStOf(next, t);
      var sub = next.c ? String(next.c) : '';
      var note = next.m ? String(next.m).split('\n')[0] : '';
      nextHtml = '<section class="trnext">' +
        '<div class="trnext-h"><span>다음 방문 장소</span><em>' + dayTag + '</em></div>' +
        '<div class="trnext-m">' +
          (next.t ? '<span class="trnext-t">' + esc(next.t) + '</span>' : '') +
          '<span class="trtg ' + ns + '">' + TR_ST[ns] + '</span>' +
          '<span class="trnext-n' + (next.t ? '' : ' big') + '">' + (next.k === 'flight' ? '✈ ' : '') + esc(next.n) + '</span>' +
        '</div>' +
        ((sub || note) ? '<div class="trnext-c">' + esc([sub, note].filter(Boolean).join(' · ')) + '</div>' : '') +
        '<div class="trnext-b">' +
          '<button type="button" class="trnext-done" data-tdone="' + esc(next.id) + '" data-tday="' + di + '">✓ 방문 완료</button>' +
          '<button type="button" data-tmap="1">🗺️ 지도 보기</button>' +
        '</div></section>';
    } else {
      nextHtml = '<section class="trnext">' +
        '<div class="trnext-h"><span>다음 방문 장소</span><em>' + dayTag + '</em></div>' +
        '<p class="trnext-all"><b>' + (items.length ? '이 날 일정은 모두 마쳤어요 🎉' : '이 날은 아직 일정이 없어요') + '</b></p>' +
        '<div class="trnext-b"><button type="button" data-tmap="1">🗺️ 지도 보기</button></div></section>';
    }
    var nx = $('#tripNext');
    if (nx) nx.innerHTML = nextHtml;

    /* 주의사항·팁 배너 */
    var tips = trTipLines(t, day);
    var tipsBox = $('#tripTips');
    if (tipsBox) {
      tipsBox.hidden = !tips.length;
      tipsBox.innerHTML = tips.length
        ? '<div class="trtips"><div class="trtips-h">주의사항 · 팁</div>' + tips.map(function (s) { return '<p>' + esc(s) + '</p>'; }).join('') + '</div>'
        : '';
    }

    /* 타임라인 카드 */
    var box = $('#tripTlList');
    if (!box) return;
    var places = items.filter(function (x) { return x.k !== 'memo'; });
    var list = items.filter(function (it) { return f === 'all' || trStOf(it, t) === f; });
    var listHtml;
    if (!items.length) {
      listHtml = '<p class="trtempty">아직 일정이 없어요<br>＋ 장소 추가로 시간과 함께 적어 보세요</p>';
    } else if (!list.length) {
      listHtml = '<p class="trtempty">이 상태의 일정이 없어요</p>';
    } else {
      var anyTime = list.some(function (it) { return !!it.t; });
      listHtml = '<div class="trtl' + (anyTime ? '' : ' notime') + '">' + list.map(function (it) {
        var st = trStOf(it, t);
        var done = !!it.dn;
        var pi = places.indexOf(it);
        var cost = trCostOf(it);
        var costBtn = '<button type="button" class="trcost ' + (cost ? 'has' : 'add') + '" data-tcost="' + esc(it.id) + '" data-tday="' + di + '"' +
          (cost && it.cm ? ' title="' + esc(it.cm) + '"' : '') + '>' + (cost ? trWon(cost) + '원' : '＋ 금액 입력') + '</button>';
        return '<div class="trtrow' + (done ? ' done' : '') + '">' +
          '<div class="trttime">' + (it.t ? esc(it.t) : '') + '</div>' +
          '<div class="trtcirc ' + st + '">' + (done ? '✓' : '') + '</div>' +
          '<div class="trtcard' + (done ? ' done' : '') + '" data-tedit="' + esc(it.id) + '" data-tday="' + di + '">' +
            '<div class="trtmain">' +
              '<div class="trtleft">' +
                '<div class="trtb">' +
                  '<span class="trtg ' + st + '">' + TR_ST[st] + '</span>' +
                  (it.c ? '<span class="trtg-c">' + esc(it.c) + '</span>' : '') +
                '</div>' +
                '<div class="trtname">' + (it.k === 'flight' ? '✈ ' : '') + esc(it.n) + '</div>' +
                (it.m ? '<div class="trtnote">' + esc(it.m) + '</div>' : '') +
                (cost && it.cm ? '<div class="trtcostm">' + esc(it.cm) + '</div>' : '') +
              '</div>' +
              costBtn +
            '</div>' +
            '<div class="trtb-btns">' +
              '<button type="button" class="ttdone' + (done ? ' on' : '') + '" data-tdone="' + esc(it.id) + '" data-tday="' + di + '">' + (done ? '✓ 완료됨' : '✓ 완료') + '</button>' +
              (it.k !== 'memo'
                ? '<button type="button" class="ttmove" data-tup="' + esc(it.id) + '" data-tday="' + di + '"' + (pi <= 0 ? ' disabled' : '') + ' aria-label="위로">↑</button>' +
                  '<button type="button" class="ttmove" data-tdown="' + esc(it.id) + '" data-tday="' + di + '"' + (pi >= places.length - 1 ? ' disabled' : '') + ' aria-label="아래로">↓</button>'
                : '') +
              '<button type="button" class="ttedit" data-tedit="' + esc(it.id) + '" data-tday="' + di + '">✎ 수정</button>' +
            '</div>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    }
    /* 일정에 없던 추가 지출 + ＋ 지출만 추가 버튼 (일정이 없는 날도 추가 가능) */
    box.innerHTML = listHtml + trExtrasHtml(day, di);
  }

  /* ---------- 여행 시트 ---------- */
  function trOpenTripSheet(trip) {
    trEditId = trip ? trip.id : null;
    $('#tripFormTitle').textContent = trip ? '여행 정보 고치기' : '새 여행';
    $('#tripFormTitleInput').value = trip ? trip.title : '';
    $('#tripFormArea').value = trip ? (trip.area || '') : '';
    $('#tripFormStart').value = trip ? trip.start : todayKey();
    $('#tripFormEnd').value = trip ? (trip.end || trip.start) : todayKey();
    $('#tripFormMemo').value = trip ? (trip.memo || '') : '';
    if ($('#tripFormTips')) $('#tripFormTips').value = trip ? (trip.tips || '') : '';
    $('#tripFormDelete').hidden = !trip;
    $('#tripSheet').hidden = false;
    /* v83: 메모(경로)가 길어 두 줄을 넘어도 잘리지 않게 내용 높이에 맞춰 늘림 */
    var trMemoTa = $('#tripFormMemo');
    if (trMemoTa) {
      trMemoTa.style.height = 'auto';
      trMemoTa.style.height = Math.min(Math.max(trMemoTa.scrollHeight + 2, 40), 180) + 'px';
    }
    document.body.style.overflow = 'hidden';
    trSheetPush();
    setTimeout(function () { $('#tripFormTitleInput').focus(); }, 60);
  }
  /* 시트를 열면 history 칸을 하나 — 뒤로가기가 시트만 닫습니다 */
  function trSheetPush() {
    if (TR_SHEET_PUSHED) return;
    try {
      history.pushState({ trSheet: 1 }, '', location.pathname + location.search + location.hash);
      TR_SHEET_PUSHED = true;
    } catch (e) { TR_SHEET_PUSHED = false; }
  }
  function trHideTripSheet() {
    var a = $('#tripSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
  }
  function trHidePlaceSheet() {
    var b = $('#placeSheet');
    if (b) b.hidden = true;
    document.body.style.overflow = '';
    if (trPinMap) { trPinMap.remove(); trPinMap = null; trPinMarker = null; }
  }
  function trHideBudgetSheet() {
    var a = $('#tripBudgetSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
  }
  function trHideCostSheet() {
    var a = $('#tripCostSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
  }
  function trHideExtraSheet() {
    var a = $('#tripExtraSheet');
    if (a) a.hidden = true;
    document.body.style.overflow = '';
  }
  function trHideSheets() { trHideTripSheet(); trHidePlaceSheet(); trHideBudgetSheet(); trHideCostSheet(); trHideExtraSheet(); trHidePackEditSheet(); trHidePackDefSheet(); }
  /* fromPop: 뒤로가기가 이미 층을 빼 준 경우 · true 로 부르면 층은 부르는 쪽이 정리합니다 */
  function trCloseTripSheet(fromPop) {
    trHideTripSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }

  /* ---------- 장소 시트 ---------- */
  function trOpenPlaceSheet(place, dayIdx) {
    var t = trFind(TRV.id);
    if (!t) return;
    trEnsureDays(t);
    trPlaceEdit = place ? place.id : null;
    trPlaceDayIdx = (typeof dayIdx === 'number') ? dayIdx : TRV.day;
    $('#placeFormTitle').textContent = place ? '장소 고치기' : '장소 추가';
    $('#placeName').value = place ? place.n : '';
    $('#placeCat').value = place ? (place.c || '') : '';
    $('#placeTime').value = place ? (place.t || '') : '';
    if ($('#placeStatus')) $('#placeStatus').value = place ? (place.st || '') : '';
    $('#placeMemo').value = place ? (place.m || '') : '';
    $('#placeDay').innerHTML = t.days.map(function (d, i) {
      return '<option value="' + i + '">Day ' + (i + 1) + ' (' + trDateLabel(d.d) + ')</option>';
    }).join('');
    $('#placeDay').value = String(trPlaceDayIdx);
    $('#placeSearchInput').value = '';
    $('#placeResults').hidden = true;
    $('#placeResults').innerHTML = '';
    $('#placeFormDelete').hidden = !place;
    trPinPos = null;
    if (place) { var pg = trPosOf(place); if (pg) trPinPos = { lat: pg.lat, lng: pg.lng }; }
    $('#placeSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
    trInitPinMap();
    setTimeout(function () { $('#placeName').focus(); }, 60);
  }
  function trClosePlaceSheet(fromPop) {
    trHidePlaceSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }

  /* ---------- 💰 예산 · 금액 · 추가 지출 시트 ---------- */
  function trCloseBudgetSheet(fromPop) {
    trHideBudgetSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }
  function trCloseCostSheet(fromPop) {
    trHideCostSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }
  function trCloseExtraSheet(fromPop) {
    trHideExtraSheet();
    if (fromPop === true) return;
    if (!TR_SHEET_PUSHED) return;
    TR_SHEET_PUSHED = false;
    try { history.back(); } catch (e) {}
  }
  function trOpenBudgetSheet() {
    var t = trFind(TRV.id);
    if (!t) return;
    var bud = trBudgetOf(t);
    $('#tripBudgetTitle').textContent = bud ? '예산 수정' : '예산 설정';
    $('#tripBudgetInput').value = bud ? trWon(bud) : '';
    var hint = $('#tripBudgetHint');
    if (hint) hint.textContent = '지금까지 쓴 돈 ' + trWon(trSpentOf(t)) + '원';
    $('#tripBudgetDelete').hidden = !bud;
    $('#tripBudgetSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
    setTimeout(function () { $('#tripBudgetInput').focus(); }, 60);
  }
  function trOpenCostSheet(di, id) {
    var t = trFind(TRV.id);
    if (!t) return;
    var day = t.days[di];
    if (!day) return;
    var it = (day.items || []).filter(function (x) { return x.id === id; })[0];
    if (!it) return;
    trCostEdit = { day: di, id: id };
    var cost = trCostOf(it);
    $('#tripCostTitle').textContent = cost ? '금액 수정' : '금액 입력';
    $('#tripCostSub').textContent = it.n || '';
    $('#tripCostInput').value = cost ? trWon(cost) : '';
    $('#tripCostMemo').value = it.cm || '';
    $('#tripCostDelete').hidden = !cost;
    $('#tripCostSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
    setTimeout(function () { $('#tripCostInput').focus(); }, 60);
  }
  function trOpenExtraSheet(di, id) {
    var t = trFind(TRV.id);
    if (!t) return;
    trEnsureDays(t);
    var dIdx = (typeof di === 'number' && t.days[di]) ? di : Math.min(Math.max(TRV.day, 0), t.days.length - 1);
    var x = null;
    if (id) {
      t.days.forEach(function (d, i) {
        trDayCosts(d).forEach(function (c) { if (c.id === id) { x = c; dIdx = i; } });
      });
    }
    trExtraEdit = x ? x.id : null;
    $('#tripExtraTitle').textContent = x ? '지출 수정' : '지출만 추가';
    $('#tripExtraDay').innerHTML = t.days.map(function (d, i) {
      return '<option value="' + i + '">Day ' + (i + 1) + ' · ' + trDateLabel(d.d) + '</option>';
    }).join('');
    $('#tripExtraDay').value = String(dIdx);
    $('#tripExtraName').value = x ? (x.n || '') : '';
    $('#tripExtraCost').value = x && Number(x.cost) > 0 ? trWon(Math.round(Number(x.cost))) : '';
    $('#tripExtraMemo').value = x ? (x.m || '') : '';
    $('#tripExtraDelete').hidden = !x;
    $('#tripExtraSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trSheetPush();
    setTimeout(function () { $('#tripExtraCost').focus(); }, 60);
  }
  function trDelExtra(di, id) {
    var t = trFind(TRV.id);
    if (!t) return;
    var day = t.days[di];
    if (!day) return;
    var xs = trDayCosts(day);
    var x = xs.filter(function (c) { return c.id === id; })[0];
    if (!x) return;
    if (!window.confirm('"' + (x.n || '지출') + '" 지출을 지울까요?')) return;
    day.costs = xs.filter(function (c) { return c.id !== id; });
    if (!day.costs.length) delete day.costs;
    t.u = Date.now();
    trPush(t);
    trRenderDetail();
    toast('지출을 지웠어요');
  }
  function trPinNote() {
    $('#pinNote').textContent = trPinPos
      ? '위치: ' + trPinPos.lat.toFixed(5) + ', ' + trPinPos.lng.toFixed(5)
      : '아직 위치가 없어요 · 지도를 눌러 찍어 주세요';
  }
  function trInitPinMap() {
    if (!window.L) { $('#pinMap').innerHTML = '<p class="trpnone">지도를 불러오지 못했어요</p>'; return; }
    if (trPinMap) { trPinMap.remove(); trPinMap = null; trPinMarker = null; }
    var center = trPinPos ? [trPinPos.lat, trPinPos.lng] : [36.4, 127.8];
    trPinMap = L.map('pinMap', { zoomControl: true, attributionControl: true }).setView(center, trPinPos ? 14 : 7);
    trAddTiles(trPinMap, true);
    if (trPinPos) {
      trPinMarker = L.marker([trPinPos.lat, trPinPos.lng], { draggable: true }).addTo(trPinMap);
      trPinMarker.on('dragend', function () {
        var ll = trPinMarker.getLatLng();
        trPinPos = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
        trPinNote();
      });
    }
    trPinMap.on('click', function (e) {
      trPinPos = { lat: +e.latlng.lat.toFixed(6), lng: +e.latlng.lng.toFixed(6) };
      if (trPinMarker) trPinMarker.setLatLng([trPinPos.lat, trPinPos.lng]);
      else trPinMarker = L.marker([trPinPos.lat, trPinPos.lng], { draggable: true }).addTo(trPinMap);
      trPinNote();
    });
    trPinNote();
    setTimeout(function () { if (trPinMap) trPinMap.invalidateSize(); }, 80);
  }

  /* ---------- 장소 이름 검색 (Nominatim → Photon) ---------- */
  var trSearchSeq = 0;
  function trSearchPlaces(q) {
    if (!q || q.length < 2) { toast('두 글자 이상 적어 주세요'); return; }
    var box = $('#placeResults');
    box.hidden = false;
    box.innerHTML = '<p class="trpnone" style="padding:8px">찾는 중이에요…</p>';
    var seq = ++trSearchSeq;
    fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=ko&q=' + encodeURIComponent(q), {
      headers: { 'Accept': 'application/json' }
    }).then(function (r) { return r.json(); }).then(function (rows) {
      if (seq !== trSearchSeq) return;
      if (!Array.isArray(rows) || !rows.length) throw new Error('none');
      trShowResults(rows.map(function (r) {
        return { name: r.name || (r.display_name || '').split(',')[0], addr: r.display_name || '', lat: +r.lat, lng: +r.lon };
      }));
    }).catch(function () {
      return fetch('https://photon.komoot.io/api/?limit=6&q=' + encodeURIComponent(q))
        .then(function (r) { return r.json(); }).then(function (d) {
          if (seq !== trSearchSeq) return;
          var fs = (d && d.features) || [];
          if (!fs.length) throw new Error('none');
          trShowResults(fs.map(function (f) {
            var p = f.properties || {};
            var lon = f.geometry.coordinates[0], lat = f.geometry.coordinates[1];
            return {
              name: p.name || p.street || q,
              addr: [p.city, p.county, p.state, p.country].filter(Boolean).join(', '),
              lat: lat, lng: lon
            };
          }));
        });
    }).catch(function () {
      if (seq !== trSearchSeq) return;
      trShowNoResult(box, q);
    });
  }
  function trShowNoResult(box, q) {
    if (!box) box = $('#placeResults');
    if (!box) return;
    var enc = encodeURIComponent(q);
    box.hidden = false;
    box.innerHTML = '<p class="trpnone" style="padding:6px 8px">지도에서 못 찾았어요 · 이름을 조금 바꿔 보거나 아래 지도에서 찾아보세요</p>' +
      '<div class="trnolinks">' +
        '<a class="trnolink" href="https://map.naver.com/p/search/' + enc + '" target="_blank" rel="noopener">🟢 네이버지도</a>' +
        '<a class="trnolink" href="https://map.kakao.com/?q=' + enc + '" target="_blank" rel="noopener">🟡 카카오맵</a>' +
      '</div>' +
      '<p class="trnolhint">확인한 위치를 이 지도에 눌러 핀으로 찍어 주세요</p>';
  }
  function trShowResults(rr) {
    var box = $('#placeResults');
    box.hidden = false;
    box.innerHTML = rr.map(function (r, i) {
      return '<button type="button" class="trres" data-res="' + i + '"><b>' + esc(r.name) + '</b><span>' + esc(r.addr) + '</span></button>';
    }).join('');
    box._rows = rr;
  }

  /* ---------- 이벤트 ---------- */
  function trBind() {
    var nav = $('#pane-travel');
    if (!nav) return;

    var check = $('#tripSearch');
    if (check) check.addEventListener('input', function () {
      if (TRV.id) return;
      trRenderList();
      $('#tripListView').hidden = false;
      $('#tripDetailView').hidden = true;
    });

    var addT = $('#tripNew');
    if (addT) addT.addEventListener('click', function () { trOpenTripSheet(null); });

    var back = $('#tripBack');
    if (back) back.addEventListener('click', function () { trBackToList(); });

    var edit = $('#tripEdit');
    if (edit) edit.addEventListener('click', function () {
      var t = trFind(TRV.id);
      if (t) trOpenTripSheet(t);
    });

    var cards = $('#tripCards');
    if (cards) cards.addEventListener('click', function (e) {
      var b = e.target.closest('[data-trip]');
      if (!b) return;
      trOpenTrip(b.getAttribute('data-trip'));
    });

    $$('.trview').forEach(function (b) {
      b.addEventListener('click', function () {
        TRV.view = b.getAttribute('data-view');
        trRenderDetail();
      });
    });

    /* 🎒 플랜B · 준비물 */
    var pta = $('#planBText');
    if (pta) {
      pta.addEventListener('input', function () {
        TR_PLAN_SAVED = false;
        clearTimeout(TR_PLAN_T);
        TR_PLAN_T = setTimeout(function () { trPlanSaveNow(false); }, 800);
      });
      pta.addEventListener('blur', function () {
        clearTimeout(TR_PLAN_T);
        trPlanSaveNow(false);
      });
    }
    var psb = $('#planBSave');
    if (psb) psb.addEventListener('click', function () {
      clearTimeout(TR_PLAN_T);
      trPlanSaveNow(true);
    });
    var plist = $('#packList');
    if (plist) plist.addEventListener('click', function (e) {
      var t = trFind(TRV.id);
      if (!t) return;
      var tg = e.target.closest('[data-ptog]');
      if (tg) { trPackToggle(t.id, tg.getAttribute('data-ptog')); trRenderPack(); return; }
      var ed = e.target.closest('[data-pedit]');
      if (ed) { trPackOpenEdit(ed.getAttribute('data-pedit')); return; }
      var dl = e.target.closest('[data-pdel]');
      if (dl) trPackDel(t.id, dl.getAttribute('data-pdel'));
    });
    /* v89: 준비물 이름 고치기 시트 */
    $$('[data-peclose]').forEach(function (el) { el.addEventListener('click', trClosePackEditSheet); });
    var pef = $('#packEditForm');
    if (pef) pef.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t || !trPackEditId) return;
      var inp = $('#packEditInput');
      var nm = String(inp.value || '').replace(/\s+/g, ' ').trim();
      if (!nm) { toast('이름을 적어 주세요'); inp.focus(); return; }
      var ex = trExOf(t.id);
      var it = ex.pack[trPackEditId];
      if (!it || it.x) { trClosePackEditSheet(); return; }
      var lower = nm.toLowerCase(), dup = false;
      Object.keys(ex.pack).forEach(function (k) {
        var o = ex.pack[k];
        if (!o || o.x || k === trPackEditId) return;
        if (String(o.n || '').toLowerCase() === lower) dup = true;
      });
      if (dup) { toast('이미 있는 준비물이에요'); inp.focus(); return; }
      if (nm === String(it.n || '')) { trClosePackEditSheet(); return; }
      it.n = nm.slice(0, 40);
      it.u = Date.now();            /* c(순서)·d(체크)는 그대로 두고 이름·수정 시각만 */
      trPackPush(t.id);
      trClosePackEditSheet();
      trRenderPack();
      toast('준비물 이름을 고쳤어요 ✏️');
    });
    /* v89: ✨ 기본 준비물 편집 시트 */
    var pdef = $('#packDefEdit');
    if (pdef) pdef.addEventListener('click', function () { trPackDefOpenSheet(); });
    $$('[data-pdclose]').forEach(function (el) { el.addEventListener('click', trClosePackDefSheet); });
    var pdlist = $('#packDefList');
    if (pdlist) {
      pdlist.addEventListener('click', function (e) {
        var b = e.target.closest('.trpdrowdel');
        if (!b) return;
        var row = b.closest('.trpdrow');
        if (row && row.parentNode) row.parentNode.removeChild(row);
        trPackDefSyncReset();
      });
      pdlist.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || !e.target.closest('.trpdinput')) return;
        e.preventDefault();
        trPackDefSaveNow();
      });
    }
    var pdadd = $('#packDefAdd');
    if (pdadd) pdadd.addEventListener('click', function () { trPackDefAddRow(); });
    var pdaddin = $('#packDefAddInput');
    if (pdaddin) pdaddin.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter') return;
      e.preventDefault();
      trPackDefAddRow();
    });
    var pdsave = $('#packDefSave');
    if (pdsave) pdsave.addEventListener('click', function () { trPackDefSaveNow(); });
    var pdreset = $('#packDefReset');
    if (pdreset) pdreset.addEventListener('click', function () {
      if (!window.confirm('기본 준비물을 처음 값 ' + TR_PACK_DEFAULT.length + '개로 되돌려 입력할까요?\n아래 저장을 눌러야 적용돼요.')) return;
      trPackDefPaint(TR_PACK_DEFAULT.slice());
      toast('처음 기본값을 채웠어요 · 저장을 누르면 적용돼요');
    });
    var pform = $('#packForm');
    if (pform) pform.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t) return;
      var inp = $('#packInput');
      if (!inp) return;
      if (trPackAdd(t.id, inp.value)) {
        inp.value = '';
        trRenderPack();
      }
      inp.focus();
    });
    var pfill = $('#packFill');
    if (pfill) pfill.addEventListener('click', function () { trPackFillDefault(); });
    var preset = $('#packReset');
    if (preset) preset.addEventListener('click', function () { trPackReset(); });

    /* ✅ 준비 할 일 */
    var prepBox = $('#tripPrep');
    if (prepBox) prepBox.addEventListener('click', function (e) {
      var t = trFind(TRV.id);
      if (!t) return;
      var tg = e.target.closest('[data-preptog]');
      if (tg) { trPrepToggle(t.id, tg.getAttribute('data-preptog')); trRenderPrep(); return; }
      var ed = e.target.closest('[data-prepedit]');
      if (ed) { trPrepRename(t.id, ed.getAttribute('data-prepedit')); trRenderPrep(); return; }
      var dl = e.target.closest('[data-prepdel]');
      if (dl) { trPrepDel(t.id, dl.getAttribute('data-prepdel')); trRenderPrep(); return; }
      var fl = e.target.closest('[data-prepfill]');
      if (fl) { trPrepFill(t.id, fl.getAttribute('data-prepfill')); trRenderPrep(); }
    });
    var preForm = $('#prepForm');
    if (preForm) preForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t) return;
      var inp = $('#prepInput');
      if (!inp) return;
      var name = String(inp.value || '').trim();
      if (!name) { toast('할 일을 적어 주세요'); inp.focus(); return; }
      var st = $('#prepStage') ? $('#prepStage').value : 'd30';
      if (trPrepAdd(t.id, name, st)) {
        inp.value = '';
        trRenderPrep();
        toast('준비 할 일에 넣었어요 ✅');
      }
      inp.focus();
    });

    var days = $('#tripDays');
    if (days) days.addEventListener('click', function (e) {
      var b = e.target.closest('[data-day]');
      if (!b) return;
      TRV.day = Number(b.getAttribute('data-day')) || 0;
      trRenderDetail();
    });

    var addP = $('#tripAddPlace');
    if (addP) addP.addEventListener('click', function () { trOpenPlaceSheet(null, TRV.day); });

    function move(id, dir) {
      var t = trFind(TRV.id);
      var day = trDay(t, TRV.day);
      if (!day) return;
      var idxs = [];
      day.items.forEach(function (it, i) { if (it.k !== 'memo') idxs.push(i); });
      var pos = -1;
      for (var i = 0; i < idxs.length; i++) if (day.items[idxs[i]].id === id) pos = i;
      if (pos < 0) return;
      var target = pos + dir;
      if (target < 0 || target >= idxs.length) return;
      var a = idxs[pos], b = idxs[target];
      var tmp = day.items[a]; day.items[a] = day.items[b]; day.items[b] = tmp;
      t.u = Date.now();
      trPush(t);
      trRenderDetail();
    }

    var mapList = $('#tripMapList');
    if (mapList) mapList.addEventListener('click', function (e) {
      var go = e.target.closest('[data-pgo]');
      if (go) { if (trFocusPin) trFocusPin(go.getAttribute('data-pgo')); return; }
      var up = e.target.closest('[data-pup]');
      if (up) { move(up.getAttribute('data-pup'), -1); return; }
      var dn = e.target.closest('[data-pdown]');
      if (dn) { move(dn.getAttribute('data-pdown'), 1); return; }
      var ed = e.target.closest('[data-pedit]');
      if (ed) {
        var t = trFind(TRV.id);
        var day = trDay(t, TRV.day);
        var it = (day.items || []).filter(function (x) { return x.id === ed.getAttribute('data-pedit'); })[0];
        if (it) trOpenPlaceSheet(it, TRV.day);
      }
    });

    var tl = $('#tripTimeline');
    if (tl) tl.addEventListener('click', function (e) {
      var cb = e.target.closest('[data-tcost]');
      if (cb) { trOpenCostSheet(Number(cb.getAttribute('data-tday')) || 0, cb.getAttribute('data-tcost')); return; }
      var xd = e.target.closest('[data-txdel]');
      if (xd) { trDelExtra(Number(xd.getAttribute('data-tday')) || 0, xd.getAttribute('data-txdel')); return; }
      var xe = e.target.closest('[data-txedit]');
      if (xe) { trOpenExtraSheet(Number(xe.getAttribute('data-tday')) || 0, xe.getAttribute('data-txedit')); return; }
      var xa = e.target.closest('[data-txadd]');
      if (xa) { trOpenExtraSheet(Number(xa.getAttribute('data-tday')) || 0, null); return; }
      var bb = e.target.closest('[data-tbud]');
      if (bb) { trOpenBudgetSheet(); return; }
      var dn = e.target.closest('[data-tdone]');
      if (dn) { trToggleDone(dn.getAttribute('data-tdone'), Number(dn.getAttribute('data-tday')) || 0); return; }
      var up = e.target.closest('[data-tup]');
      if (up) { move(up.getAttribute('data-tup'), -1); return; }
      var dw = e.target.closest('[data-tdown]');
      if (dw) { move(dw.getAttribute('data-tdown'), 1); return; }
      var b = e.target.closest('[data-tedit]');
      if (!b) return;
      var t = trFind(TRV.id);
      if (!t) return;
      var di = Number(b.getAttribute('data-tday')) || 0;
      var day = t.days[di];
      var it = ((day && day.items) || []).filter(function (x) { return x.id === b.getAttribute('data-tedit'); })[0];
      if (it) trOpenPlaceSheet(it, di);
    });

    /* 💰 예산 · 금액 · 추가 지출 시트 */
    $$('[data-tbclose]').forEach(function (el) { el.addEventListener('click', trCloseBudgetSheet); });
    $$('[data-tcclose]').forEach(function (el) { el.addEventListener('click', trCloseCostSheet); });
    $$('[data-teclose]').forEach(function (el) { el.addEventListener('click', trCloseExtraSheet); });
    function trMoneyType(el) {
      if (!el) return;
      el.addEventListener('input', function () {
        var d = trDigits(el.value);
        el.value = d ? trWon(Number(d)) : '';
      });
    }
    trMoneyType($('#tripBudgetInput'));
    trMoneyType($('#tripCostInput'));
    trMoneyType($('#tripExtraCost'));

    var bform = $('#tripBudgetForm');
    if (bform) bform.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t) return;
      var v = trNumOf($('#tripBudgetInput').value);
      if (!v) { toast('예산 금액을 적어 주세요'); $('#tripBudgetInput').focus(); return; }
      t.budget = v;
      t.u = Date.now();
      trPush(t);
      trCloseBudgetSheet();
      trRenderDetail();
      toast('예산을 ' + trWon(v) + '원으로 저장했어요');
    });
    var bdel = $('#tripBudgetDelete');
    if (bdel) bdel.addEventListener('click', function () {
      var t = trFind(TRV.id);
      if (!t) return;
      t.budget = 0;
      t.u = Date.now();
      trPush(t);
      trCloseBudgetSheet();
      trRenderDetail();
      toast('예산 설정을 지웠어요');
    });

    var cform = $('#tripCostForm');
    if (cform) cform.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t || !trCostEdit) return;
      var day = t.days[trCostEdit.day];
      var it = ((day && day.items) || []).filter(function (x) { return x.id === trCostEdit.id; })[0];
      if (!it) return;
      var v = trNumOf($('#tripCostInput').value);
      if (!v) { toast('금액을 적어 주세요'); $('#tripCostInput').focus(); return; }
      it.cost = v;
      var cm = String($('#tripCostMemo').value || '').trim();
      if (cm) it.cm = cm; else delete it.cm;
      t.u = Date.now();
      trPush(t);
      trCloseCostSheet();
      trRenderDetail();
      toast((it.n || '일정') + ' · ' + trWon(v) + '원 저장했어요');
      trCostEdit = null;
    });
    var cdel = $('#tripCostDelete');
    if (cdel) cdel.addEventListener('click', function () {
      var t = trFind(TRV.id);
      if (!t || !trCostEdit) return;
      var day = t.days[trCostEdit.day];
      var it = ((day && day.items) || []).filter(function (x) { return x.id === trCostEdit.id; })[0];
      if (!it) return;
      delete it.cost;
      delete it.cm;
      t.u = Date.now();
      trPush(t);
      trCloseCostSheet();
      trRenderDetail();
      toast('금액을 지웠어요');
      trCostEdit = null;
    });

    var eform = $('#tripExtraForm');
    if (eform) eform.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t) return;
      trEnsureDays(t);
      var name = String($('#tripExtraName').value || '').trim();
      if (!name) { toast('지출 이름을 적어 주세요'); $('#tripExtraName').focus(); return; }
      var v = trNumOf($('#tripExtraCost').value);
      if (!v) { toast('금액을 적어 주세요'); $('#tripExtraCost').focus(); return; }
      var di = Number($('#tripExtraDay').value) || 0;
      if (!t.days[di]) di = 0;
      var m = String($('#tripExtraMemo').value || '').trim();
      var id = trExtraEdit || ('x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4));
      if (trExtraEdit) {
        t.days.forEach(function (d) {
          if (Array.isArray(d.costs)) {
            d.costs = d.costs.filter(function (c) { return c && c.id !== id; });
            if (!d.costs.length) delete d.costs;
          }
        });
      }
      if (!Array.isArray(t.days[di].costs)) t.days[di].costs = [];
      var obj = { id: id, n: name, cost: v, u: Date.now() };
      if (m) obj.m = m;
      t.days[di].costs.push(obj);
      t.u = Date.now();
      trPush(t);
      trCloseExtraSheet();
      TRV.day = di;
      trRenderDetail();
      toast(trExtraEdit ? '지출을 고쳤어요' : '지출 ' + trWon(v) + '원을 추가했어요');
      trExtraEdit = null;
    });
    var edel = $('#tripExtraDelete');
    if (edel) edel.addEventListener('click', function () {
      var t = trFind(TRV.id);
      if (!t || !trExtraEdit) return;
      var id = trExtraEdit;
      var nm = '';
      t.days.forEach(function (d) {
        trDayCosts(d).forEach(function (c) { if (c.id === id) nm = c.n || ''; });
        if (Array.isArray(d.costs)) {
          d.costs = d.costs.filter(function (c) { return c && c.id !== id; });
          if (!d.costs.length) delete d.costs;
        }
      });
      t.u = Date.now();
      trPush(t);
      trCloseExtraSheet();
      trRenderDetail();
      toast((nm || '지출') + '을 지웠어요');
      trExtraEdit = null;
    });

    /* 상태 필터 칩 (전체 · 확정 · 예정 · 후보 · 확인 필요) */
    var stf = $('#tripStatF');
    if (stf) stf.addEventListener('click', function (e) {
      var b = e.target.closest('[data-stf]');
      if (!b) return;
      TRV.f = b.getAttribute('data-stf') || 'all';
      trRenderTimeline();
    });

    /* 다음 방문 장소 카드 — 방문 완료 / 지도 보기 */
    var nx = $('#tripNext');
    if (nx) nx.addEventListener('click', function (e) {
      var dn = e.target.closest('[data-tdone]');
      if (dn) { trToggleDone(dn.getAttribute('data-tdone'), Number(dn.getAttribute('data-tday')) || 0); return; }
      if (e.target.closest('[data-tmap]')) { TRV.view = 'map'; trRenderDetail(); }
    });

    /* 여행 시트 */
    $$('[data-trclose]').forEach(function (el) { el.addEventListener('click', trCloseTripSheet); });
    var tf = $('#tripForm');
    if (tf) tf.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = String($('#tripFormTitleInput').value || '').trim();
      if (!title) { toast('여행 이름을 적어 주세요'); $('#tripFormTitleInput').focus(); return; }
      var start = $('#tripFormStart').value || todayKey();
      var end = $('#tripFormEnd').value || start;
      if (end < start) end = start;
      var now = Date.now();
      var tips = $('#tripFormTips') ? String($('#tripFormTips').value || '').trim() : '';
      var trip = trEditId ? trFind(trEditId) : null;
      if (trip) {
        trip.title = title;
        trip.area = String($('#tripFormArea').value || '').trim();
        trip.memo = String($('#tripFormMemo').value || '').trim();
        if (tips) trip.tips = tips; else delete trip.tips;
        trip.start = start;
        trip.end = end;
        trip.u = now;
        trEnsureDays(trip);
      } else {
        trip = {
          id: 't' + now.toString(36) + Math.random().toString(36).slice(2, 5),
          title: title,
          area: String($('#tripFormArea').value || '').trim(),
          memo: String($('#tripFormMemo').value || '').trim(),
          start: start, end: end,
          days: [], c: now, u: now
        };
        if (tips) trip.tips = tips;
        trEnsureDays(trip);
        TRIPS.push(trip);
        nnMarkOwn('trip', [trip.id]);   /* 이 폰에서 만든 여행은 알림 없이 본 것으로 */
      }
      trPush(trip);
      trCloseTripSheet(true);   /* 시트 층은 trOpenTrip 이 상세 층으로 바꾸거나 걷어냅니다 */
      trRenderList();
      trOpenTrip(trip.id);
      toast(trEditId ? '여행 정보를 고쳤어요 ✈️' : '새 여행을 만들었어요 ✈️');
      trEditId = null;
    });

    var tdel = $('#tripFormDelete');
    if (tdel) tdel.addEventListener('click', function () {
      if (!trEditId) return;
      var t = trFind(trEditId);
      if (!t) return;
      if (!window.confirm('"' + t.title + '" 여행을 지울까요?\n장소 ' + trPlaceCount(t) + '곳도 함께 사라져요.')) return;
      t.del = true;
      t.u = Date.now();
      t.title = t.title || '';
      trRemoveRemote(t.id, { id: t.id, title: t.title, del: true, u: t.u });
      trSaveLocal();
      if (TR_EX[t.id]) { delete TR_EX[t.id]; trExSaveLocal(); }
      trCloseTripSheet(true);
      trEditId = null;
      trBackToList();
      toast('여행을 지웠어요');
    });

    /* 장소 시트 */
    $$('[data-plclose]').forEach(function (el) { el.addEventListener('click', trClosePlaceSheet); });
    var pd = $('#placeDay');
    if (pd) pd.addEventListener('change', function () {
      trPlaceDayIdx = Number(pd.value) || 0;
    });
    var sgo = $('#placeSearchGo');
    if (sgo) sgo.addEventListener('click', function () { trSearchPlaces(String($('#placeSearchInput').value || '').trim()); });
    var ngo = $('#placeNameGo');
    if (ngo) ngo.addEventListener('click', function () {
      var q = String($('#placeName').value || '').trim() || String($('#placeSearchInput').value || '').trim();
      if (!q) { toast('장소 이름을 먼저 적어 주세요'); $('#placeName').focus(); return; }
      trSearchPlaces(q);
    });
    var si = $('#placeSearchInput');
    if (si) si.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); trSearchPlaces(String(si.value || '').trim()); }
    });
    var res = $('#placeResults');
    if (res) res.addEventListener('click', function (e) {
      var b = e.target.closest('[data-res]');
      if (!b) return;
      var rows = res._rows || [];
      var r = rows[Number(b.getAttribute('data-res'))];
      if (!r) return;
      if (!$('#placeName').value.trim()) $('#placeName').value = r.name;
      trPinPos = { lat: +r.lat.toFixed(6), lng: +r.lng.toFixed(6) };
      if (trPinMap) {
        trPinMap.setView([trPinPos.lat, trPinPos.lng], 15);
        if (trPinMarker) trPinMarker.setLatLng([trPinPos.lat, trPinPos.lng]);
        else trPinMarker = L.marker([trPinPos.lat, trPinPos.lng], { draggable: true }).addTo(trPinMap);
      }
      trPinNote();
      res.hidden = true;
      toast('위치를 찾았어요 📍');
    });

    var pf = $('#placeForm');
    if (pf) pf.addEventListener('submit', function (e) {
      e.preventDefault();
      var t = trFind(TRV.id);
      if (!t) return;
      trEnsureDays(t);
      var name = String($('#placeName').value || '').trim();
      if (!name) { toast('장소 이름을 적어 주세요'); $('#placeName').focus(); return; }
      var di = Number($('#placeDay').value) || 0;
      var now = Date.now();
      var item = {
        id: trPlaceEdit || ('p' + now.toString(36) + Math.random().toString(36).slice(2, 4)),
        k: 'place',
        n: name,
        c: String($('#placeCat').value || '').trim(),
        t: String($('#placeTime').value || ''),
        m: String($('#placeMemo').value || '').trim()
      };
      if (trPinPos) { item.lat = trPinPos.lat; item.lng = trPinPos.lng; }
      else {
        var gk = TR_GEO_MAP[trGeoKey(name)];
        if (gk) { item.lat = gk.lat; item.lng = gk.lng; }
      }
      var stv = $('#placeStatus') ? $('#placeStatus').value : '';
      if (stv) item.st = stv;
      var oldDay = null, oldIdx = -1, oldItem = null;
      if (trPlaceEdit) {
        t.days.forEach(function (d) {
          d.items.forEach(function (it, i) { if (it.id === trPlaceEdit) { oldDay = d; oldIdx = i; oldItem = it; } });
        });
        if (oldItem && oldItem.k !== 'place') item.k = oldItem.k;
        if (oldItem && oldItem.st && !item.st) item.st = oldItem.st;
        if (oldItem && oldItem.dn) item.dn = oldItem.dn;
        /* 장소 정보를 고쳐도 붙여 둔 금액·메모는 그대로 남깁니다 */
        if (oldItem && oldItem.cost) item.cost = oldItem.cost;
        if (oldItem && oldItem.cm) item.cm = oldItem.cm;
      }
      if (oldDay && oldDay === t.days[di]) {
        t.days[di].items[oldIdx] = item;
      } else {
        if (oldDay) oldDay.items.splice(oldIdx, 1);
        t.days[di].items.push(item);
      }
      t.u = now;
      trPush(t);
      trClosePlaceSheet();
      TRV.day = di;
      trRenderDetail();
      toast(trPlaceEdit ? '장소를 고쳤어요' : '장소를 추가했어요 📍');
      trPlaceEdit = null;
    });

    var pdel = $('#placeFormDelete');
    if (pdel) pdel.addEventListener('click', function () {
      if (!trPlaceEdit) return;
      var t = trFind(TRV.id);
      if (!t) return;
      var target = null, dayRef = null, idx = -1;
      t.days.forEach(function (d) {
        d.items.forEach(function (it, i) { if (it.id === trPlaceEdit) { target = it; dayRef = d; idx = i; } });
      });
      if (!target) return;
      if (!window.confirm('"' + target.n + '" 장소를 지울까요?')) return;
      dayRef.items.splice(idx, 1);
      t.u = Date.now();
      trPush(t);
      trClosePlaceSheet();
      trRenderDetail();
      toast('장소를 지웠어요');
      trPlaceEdit = null;
    });

    /* 안드로이드 뒤로가기 — 시트가 열려 있으면 시트만, 여행 상세면 목록으로 한 단계씩 */
    window.addEventListener('popstate', function (e) {
      var st = e.state || history.state;
      if (TR_SHEET_PUSHED && !(st && st.trSheet)) {
        TR_SHEET_PUSHED = false;
        trHideSheets();
        return;
      }
      if (TR_DETAIL_PUSHED && !(st && st.trDetail)) trBackToList(true);
    });
  }

  /* ============================================================
     10. 🗺️ 국내 색칠지도 (Firebase 잎 경로 office_kr_map 전용)
     ============================================================ */
  var KR_PATH = ROOT + '/office_kr_map';
  var KR_LS = 'haping_office_krmap_v1';
  var KR_SEED_FLAG = 'haping_office_krmap_seeded_v1';
  var KR_COLORS = [
    { k: 'coral', n: '코랄핑크', v: '#F6A8B4' },
    { k: 'mint', n: '민트', v: '#A8DCC6' },
    { k: 'butter', n: '버터옐로우', v: '#F8E3A3' },
    { k: 'lav', n: '라벤더', v: '#CFBDEA' },
    { k: 'sky', n: '스카이블루', v: '#AFD3EF' },
    { k: 'peach', n: '피치', v: '#FAC9A6' }
  ];
  var KR_CMAP = {};
  KR_COLORS.forEach(function (c) { KR_CMAP[c.k] = c; });

  /* 23개 여행 속 국내 지역 — 처음 한 번만 미리 색칠해 둬요 (지역 코드는 이름으로 찾아요) */
  var KR_SEED = [
    { p: '', n: '서울특별시', col: 'coral', m: '광화문·북촌·덕수궁·명동·용산 · 2026.10' },
    { p: '경기도', n: '용인시', col: 'butter', m: '에버랜드 · 2026.10' },
    { p: '경상북도', n: '경주시', col: 'lav', m: '숭문대·교촌마을·양동마을 · 2026.11' },
    { p: '경상북도', n: '포항시', col: 'mint', m: '푸른고래 카라반 1박 · 2026.11' },
    { p: '경상남도', n: '남해군', col: 'coral', m: '둔촌 갯벌체험·보리암·독일마을 · 2026.06' },
    { p: '경상남도', n: '하동군', col: 'mint', m: '스타웨이 하동 · 장수누리파크 · 2025.11' },
    { p: '충청북도', n: '단양군', col: 'sky', m: '단양 가족여행 · 2025.10' },
    { p: '강원도', n: '영월군', col: 'butter', m: '영월·양양·평창 여행 · 2026.07' },
    { p: '강원도', n: '평창군', col: 'lav', m: '영월·양양·평창 여행 · 2026.07' },
    { p: '강원도', n: '양양군', col: 'peach', m: '영월·양양·평창 여행 · 2026.07' },
    { p: '강원도', n: '강릉시', col: 'mint', m: '2026.01 · 2024.10 · 2024.02 강릉' },
    { p: '강원도', n: '속초시', col: 'coral', m: '2026.01 · 2024.10 · 2024.02 속초' },
    { p: '강원도', n: '동해시', col: 'sky', m: '동해·강릉·속초·삼척 · 2025.03' },
    { p: '강원도', n: '정선군', col: 'butter', m: '정선·삼척 · 2023.09' },
    { p: '강원도', n: '삼척시', col: 'lav', m: '2023.09 정선·삼척 · 2025.03' },
    { p: '전라북도', n: '전주시', col: 'peach', m: '전주 한옥마을 · 2023.08' },
    { p: '전라남도', n: '목포시', col: 'mint', m: '목포 여행 · 2024.03' },
    { p: '제주특별자치도', n: '제주시', col: 'sky', m: '제주 여행 · 2023.11' },
    { p: '제주특별자치도', n: '서귀포시', col: 'coral', m: '제주 여행 · 2022.10' },
    { p: '경상남도', n: '양산시', col: 'butter', m: '우리집 · 양산 동면' }
  ];

  var KRDATA = window.HAPING_KR_MAP || null;
  /* 특별시·광역시는 구·군으로 쪼개지 않고 하나로 칠해요 — 시 코드(11·21·22·23·24·25·26) → 1 */
  var KR_MERGE = {};
  (KRDATA ? (KRDATA.regions || []) : []).forEach(function (r) {
    if (r.mt) KR_MERGE[r.c] = 1;
  });
  /* 예전에 구·군 코드(11010 등)로 저장된 색칠 기록을 시 코드로 옮겨요 */
  function krNormCode(code) {
    var s = String(code || '');
    if (!s || KR_MERGE[s]) return s;
    if (s.length === 5 && KR_MERGE[s.slice(0, 2)]) return s.slice(0, 2);
    return s;
  }
  /* 같은 곳에 모인 기록 두 개를 하나로 — 칠한 색이 있으면 살리고, 더 새로운 지우기를 존중해요 */
  function krPickRec(a, b) {
    if (!a) return b;
    if (!b) return a;
    var ac = !!(a.col && !a.del), bc = !!(b.col && !b.del);
    if (ac === bc) {
      var pick = (Number(b.u) || 0) >= (Number(a.u) || 0) ? b : a;
      var other = (pick === a) ? b : a;
      return { col: pick.col || null, m: pick.m || other.m || '', u: Number(pick.u) || 0, del: !!pick.del };
    }
    var colRec = ac ? a : b, plain = ac ? b : a;
    if (!plain.col && plain.del && (Number(plain.u) || 0) > (Number(colRec.u) || 0)) {
      return { col: null, m: plain.m || colRec.m || '', u: Number(plain.u) || 0, del: true };
    }
    return { col: colRec.col, m: colRec.m || plain.m || '', u: Math.max(Number(colRec.u) || 0, Number(plain.u) || 0), del: false };
  }
  function krMigrate(map) {
    var out = {};
    Object.keys(map || {}).forEach(function (code) {
      var rec = map[code];
      if (!rec || typeof rec !== 'object') return;
      var to = krNormCode(code);
      if (to !== String(code)) {
        /* 구·군 코드 → 시: 한 구를 지운 옛 기록이 다른 구의 색까지 지우지 않게 색을 살려요 */
        if (out[to] && out[to].x && !out[to].col) return;
        out[to] = krPickColor(out[to], rec);
        return;
      }
      var picked = krPickRec(out[to], rec);
      if (out[to] && out[to].x) picked.x = 1;
      out[to] = picked;
    });
    return out;
  }
  /* 구 기록을 시 하나로 모을 때 — 색이 있으면 살리고, 모은 기록은 시 기준으로 확정(x)해 둡니다 */
  function krPickColor(a, b) {
    if (!a) return b;
    if (!b) return a;
    var ac = !!(a.col && !a.del), bc = !!(b.col && !b.del);
    var col = ac ? a : (bc ? b : null);
    var u = Math.max(Number(a.u) || 0, Number(b.u) || 0);
    if (col) {
      var other = (col === a) ? b : a;
      return { col: col.col, m: col.m || other.m || '', u: u, del: false, x: 1 };
    }
    var pick = (Number(b.u) || 0) >= (Number(a.u) || 0) ? b : a;
    var rest = (pick === a) ? b : a;
    var out = { col: null, m: pick.m || rest.m || '', u: Number(pick.u) || 0, del: !!pick.del };
    if (pick.x || rest.x) out.x = 1;
    return out;
  }
  var KRREG = [];              /* 큰 지역부터 그린 순서 */
  var KRBY = {};               /* 코드 → 지역 */
  var KRBYPN = {};             /* '시도|이름' → 지역 */
  var KR = {};                 /* 코드 → {col, m, u, del} */
  var KRSEL = null;
  var KRV = { s: 1, x: 0, y: 0 };
  var KRVB = { x: 0, y: 0, w: 1200, h: 1237 };   /* 지도 그림에 꼭 맞춘 보이는 틀 */
  var KR_INSET = '37430';                        /* 울릉군 — 본토 지도 대신 오른쪽 위 인셋 상자에 그려요 */
  var KR_FRAME_SKIP = { '37430': 1, '23320': 1, '36480': 1 };  /* 울릉·독도, 서해 먼 섬(백령도·흑산도)은 본토 틀에서 빼요 */
  var krSvg = null, krWrap = null, krLabs = null, krEls = {}, krBuilt = false;
  var krPointers = {}, krPinch = null, krDrag = null, krTapT = 0, krSaveT = null;
  var TR_TAB = 'trips';

  /* 그림(한반도 본토+제주)에 딱 맞는 틀 — 먼 섬·울릉도에 끌려 늘어나지 않게 꽉 차게 */
  function krTightFrame() {
    var pad = 6, x0 = KRDATA.w, y0 = KRDATA.h, x1 = 0, y1 = 0;
    (KRDATA.regions || []).forEach(function (r) {
      if (!r.b || KR_FRAME_SKIP[r.c]) return;
      x0 = Math.min(x0, r.b[0]); y0 = Math.min(y0, r.b[1]);
      x1 = Math.max(x1, r.b[2]); y1 = Math.max(y1, r.b[3]);
    });
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(KRDATA.w, x1 + pad); y1 = Math.min(KRDATA.h, y1 + pad);
    if (!(x1 > x0) || !(y1 > y0)) return { x: 0, y: 0, w: KRDATA.w, h: KRDATA.h };
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }

  /* ---------- 그리기 ---------- */
  function krBuild() {
    krSvg = $('#krMap');
    if (!krSvg || !KRDATA) return;
    KRREG = (KRDATA.regions || []).slice().sort(function (a, b) {
      var aa = (a.b[2] - a.b[0]) * (a.b[3] - a.b[1]);
      var bb = (b.b[2] - b.b[0]) * (b.b[3] - b.b[1]);
      return bb - aa;
    });
    KRREG.forEach(function (r) {
      KRBY[r.c] = r;
      KRBYPN[r.p + '|' + r.n] = r;
    });
    KRVB = krTightFrame();
    krSvg.setAttribute('viewBox', KRVB.x + ' ' + KRVB.y + ' ' + KRVB.w + ' ' + KRVB.h);
    KRV = { s: 1, x: 0, y: 0 };              /* 그림 이동값은 viewBox 기준(0,0 = 제자리) */
    var parts = ['<g id="krWrap">', '<g class="krbase">'];
    KRREG.forEach(function (r) {
      if (r.c === KR_INSET) return;             /* 울릉군은 오른쪽 위 인셋 상자에서 그려요 */
      parts.push('<path data-krc="' + r.c + '" d="' + r.d + '"></path>');
    });
    parts.push('</g>', '<g class="krprov">');
    (KRDATA.provinces || []).forEach(function (p) { parts.push('<path d="' + p.d + '"></path>'); });
    parts.push('</g>');
    /* 통합 광역시는 고른 표시를 시 테두리(한 줄)로 그려요 — 안쪽 구 경계가 파랗게 보이지 않게 */
    parts.push('<g class="krselout">');
    KRREG.forEach(function (r) {
      if (r.mt && r.o) parts.push('<path class="krselp" data-krsel="' + r.c + '" d="' + r.o + '"></path>');
    });
    parts.push('</g>');
    parts.push('<g id="krLabs"></g>', '</g>');
    krSvg.innerHTML = parts.join('');
    krWrap = $('#krWrap');
    krLabs = $('#krLabs');
    krEls = {};
    $$('[data-krc]', krSvg).forEach(function (el) { krEls[el.getAttribute('data-krc')] = el; });
    krBuildInset();
    krBuilt = true;
  }

  /* ---------- 울릉·독도 인셋 상자 (지도 오른쪽 위에 따로) ---------- */
  function krBuildInset() {
    var box = $('#krMapBox');
    if (!box) return;
    var old = $('#krInsetSvg');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var u = KRBY[KR_INSET];
    if (!u || !u.d) return;
    var W = 88, H = 76;
    var b = u.b || [u.x - 12, u.y - 12, u.x + 12, u.y + 12];
    var bw = Math.max(4, b[2] - b[0]), bh = Math.max(4, b[3] - b[1]);
    var k = Math.min(33 / bw, 27 / bh);                     /* 섬 그림이 상자 안에 들어오는 크기 */
    var cx = 27, cy = 42;
    var tx = cx - ((b[0] + b[2]) / 2) * k, ty = cy - ((b[1] + b[3]) / 2) * k;
    var html = '<svg id="krInsetSvg" class="krinset" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="울릉·독도">' +
      '<text class="krincap" x="9" y="15">울릉·독도</text>' +
      '<path data-krc="' + KR_INSET + '" vector-effect="non-scaling-stroke" ' +
        'transform="translate(' + tx.toFixed(2) + ',' + ty.toFixed(2) + ') scale(' + k.toFixed(3) + ')" ' +
        'd="' + u.d + '"></path>' +
      '<g class="krdokdo"><circle cx="64" cy="32" r="1.8"></circle><text x="64" y="47">독도</text></g>' +
      '<g id="krInsLab"></g>' +
      '</svg>';
    box.insertAdjacentHTML('beforeend', html);
    var el = $('#krInsetSvg');
    if (el) el.addEventListener('click', function () { krOpenSheet(KR_INSET); });
    krEls[KR_INSET] = $('#krInsetSvg [data-krc]') || null;
  }
  function krRender() {
    if (!krSvg) krSvg = $('#krMap');
    if (!krSvg) return;
    if (!KRDATA) {
      krSvg.innerHTML = '';
      var n = $('#krNote');
      if (n) n.textContent = '색칠지도 데이터를 불러오지 못했어요 · 인터넷 연결 후 다시 열어 주세요';
      return;
    }
    if (!krBuilt) krBuild();
    krMeasureLabels();              /* 화면에 보일 때 글자 폭을 다시 재요 */
    krRenderFills();
    krApply();
    krNote();
  }
  function krRenderFills() {
    Object.keys(krEls).forEach(function (code) {
      var st = KR[code];
      var col = (st && !st.del && st.col && KR_CMAP[st.col]) ? KR_CMAP[st.col] : null;
      var el = krEls[code];
      if (!el) return;
      var ins = (code === KR_INSET);            /* 인셋은 좁아서 테두리를 조금 진하게 */
      var rg = KRBY[code];
      var mt = !!(rg && rg.mt);                 /* 통합 광역시 — 안쪽 구 경계선을 지워요 */
      el.setAttribute('fill', col ? col.v : '#F8F4EB');
      el.setAttribute('stroke', mt ? (col ? col.v : '#F8F4EB') : (col ? '#FFFDF9' : (ins ? '#D6C9B6' : '#E5DBCB')));
      el.setAttribute('stroke-width', mt ? '1' : (col ? '1.3' : (ins ? '1.2' : '1')));
    });
    krRenderLabels();
    krBadge();
  }
  /* ---------- 지역 이름 라벨 (162개 전 지역) ---------- */
  /* '경주시·양산시·서울특별시·강원도' → '경주·양산·서울' (짧은 이름) */
  function krShortName(n) {
    var s = String(n || '');
    var t = s.replace(/(특별자치시|특별자치도|특별시|광역시|시|군|도)$/, '');
    return t || s;
  }
  /* 글자 폭(글씨 크기 1일 때 몇 배) — 한 번 재서 기억해 둡니다 */
  var KR_LW = {};
  var KR_MAX_FS = 13.5, KR_MIN_FS = 6.2;      /* 화면 px 기준 글씨 크기 */
  function krBuildLabels() {
    if (!krLabs) return;
    var html = '';
    KRREG.forEach(function (r) {
      if (r.c === KR_INSET) return;             /* 울릉군 이름은 인셋 안에 따로 써요 */
      html += '<g class="krlab" data-lab="' + r.c + '">' +
        '<text class="tr-label" text-anchor="middle" dominant-baseline="central">' +
        esc(krShortName(r.n)) + '</text></g>';
    });
    krLabs.innerHTML = html;
    krMeasureLabels();
  }
  function krMeasureLabels() {
    if (!krLabs) return;
    KR_LW = {};
    $$('.krlab', krLabs).forEach(function (g) {
      var t = g.firstChild;
      if (!t) return;
      var code = g.getAttribute('data-lab');
      var was = g.style.display;            /* 숨겨 둔 라벨도 잴 수 있게 잠깐 보여요 */
      g.style.display = '';
      t.setAttribute('font-size', '100');
      t.removeAttribute('stroke-width');
      var w = 0;
      try { w = t.getBBox().width; } catch (e) { w = 0; }
      t.removeAttribute('font-size');
      g.style.display = was;
      KR_LW[code] = (w > 0) ? (w / 100) : (String(t.textContent || '').length * 0.95);
    });
  }
  function krRenderLabels() {
    if (!krLabs) return;
    if (!$$('.krlab', krLabs).length) krBuildLabels();
    /* 칠한 지역 이름은 조금 진하게 */
    $$('.krlab', krLabs).forEach(function (g) {
      var st = KR[g.getAttribute('data-lab')];
      g.classList.toggle('on', !!(st && !st.del && st.col));
    });
    krLabelOrder();
    var il = $('#krInsLab');
    if (il) {
      var ist = KR[KR_INSET];
      il.innerHTML = (ist && !ist.del && ist.col)
        ? '<text x="27" y="70" text-anchor="middle">울릉</text>' : '';
    }
    krPlaceLabels();
  }
  /* 이름을 넣는 순서 — 칠한 곳 먼저, 그다음 큰 칸부터 (자리가 모자라면 작은 곳이 양보) */
  var KR_ORDER = [];
  function krLabelOrder() {
    var on = {};
    $$('.krlab', krLabs).forEach(function (g) {
      on[g.getAttribute('data-lab')] = g.classList.contains('on') ? 1 : 0;
    });
    KR_ORDER = Object.keys(on).sort(function (a, b) {
      if (on[a] !== on[b]) return on[b] - on[a];
      var ra = KRBY[a], rb = KRBY[b];
      if (!ra || !rb) return 0;
      return (rb.b[2] - rb.b[0]) * (rb.b[3] - rb.b[1]) - (ra.b[2] - ra.b[0]) * (ra.b[3] - ra.b[1]);
    });
  }
  /* ---------- 라벨 자리·크기: 지역 칸(폴리곤) 크기에 맞춰 넣고, 겹치면 비켜요 ---------- */
  function krPlaceLabels() {
    if (!krLabs) return;
    var labs = $$('.krlab', krLabs);
    if (!labs.length) return;
    if (!KR_ORDER.length) krLabelOrder();
    var byCode = {};
    labs.forEach(function (g) { byCode[g.getAttribute('data-lab')] = g; });
    var seq = [];
    KR_ORDER.forEach(function (c) { if (byCode[c]) seq.push(byCode[c]); });
    labs = seq.length ? seq : labs;
    var s = KRV.s || 1;
    var ppu = krPxPerUnit();
    if (!ppu) return;
    /* 지도 그림이 칸 안에서 가운데 놓이므로 좌우·위아래 빈칸(레터박스)만큼 더해요 */
    var rect = krSvg.getBoundingClientRect();
    if (!rect.width) return;
    var lbx = (rect.width - KRVB.w * ppu) / 2, lby = (rect.height - KRVB.h * ppu) / 2;
    var ins = krInsetBox();
    var taken = [];
    labs.forEach(function (g) {                 /* 큰 지역부터 (KRREG 순서) */
      var code = g.getAttribute('data-lab');
      var r = KRBY[code];
      if (!r) return;
      var ax = (typeof r.lx === 'number') ? r.lx : r.x;
      var ay = (typeof r.ly === 'number') ? r.ly : r.y;
      var bb = r.lb || r.b;
      var bw = Math.max(1, bb[2] - bb[0]) * s * ppu;   /* 화면에 보이는 지역 가로·세로(px) */
      var bh = Math.max(1, bb[3] - bb[1]) * s * ppu;
      var cw = KR_LW[code] || 0.95;
      var fs = Math.min(KR_MAX_FS, bw * 0.94 / cw, bh * 0.86);
      if (!(fs >= KR_MIN_FS)) { g.style.display = 'none'; return; }   /* 칸이 작으면 확대하면 보여요 */
      var sx = lbx + (KRV.x - KRVB.x + ax * s) * ppu;
      var sy = lby + (KRV.y - KRVB.y + ay * s) * ppu;
      /* 자리가 모자라면 글씨를 조금씩 줄여서라도 넣어요 (제주·서귀포처럼 붙은 곳) */
      var dx = 0, dy = 0, w = 0, h = 0, ok = false;
      for (var k = 0; k < 3 && !ok; k++) {
        fs = (k === 0) ? fs : fs * 0.8;
        if (k > 0 && fs < 7.6) break;   /* 줄여서라도 넣는 건 읽을 만할 때만 */
        w = cw * fs * 1.04; h = fs * 1.1;
        /* 칸(지역) 안을 벗어나지 않는 선에서만 살짝 비켜요 */
        var maxDy = Math.max(0, (bh - h) / 2), maxDx = Math.max(0, (bw - w) / 2);
        var dyU = Math.min(0.5 * bh, maxDy), dxU = Math.min(0.36 * bw, maxDx);
        var cands = [[0, 0], [0, -dyU], [0, dyU], [-dxU, 0], [dxU, 0],
          [-dxU, -dyU], [dxU, -dyU], [-dxU, dyU], [dxU, dyU]];
        for (var i = 0; i < cands.length && !ok; i++) {
          dx = cands[i][0]; dy = cands[i][1];
          /* 비켜 난 자리가 옆 지역 위면 안 돼요 (첫 자리는 중심점이라 그대로) */
          if (i > 0 && !krInRegion(code, ax + dx / (s * ppu), ay + dy / (s * ppu))) continue;
          var bx = sx + dx - w / 2, by = sy + dy - h / 2, hit = false;
          if (ins && !(bx + w < ins.x || ins.x + ins.w < bx || by + h < ins.y || ins.y + ins.h < by)) hit = true;
          for (var j = 0; j < taken.length && !hit; j++) {
            var o = taken[j];
            if (!(bx + w < o.x || o.x + o.w < bx || by + h < o.y || o.y + o.h < by)) hit = true;
          }
          if (!hit) ok = true;
          else ok = false;
        }
      }
      if (!ok) { g.style.display = 'none'; return; }  /* 자리가 없으면 확대할 때 보여요 */
      taken.push({ x: sx + dx - w / 2, y: sy + dy - h / 2, w: w, h: h });
      g.style.display = '';
      g.setAttribute('transform', 'translate(' + (ax + dx / (s * ppu)).toFixed(2) + ',' +
        (ay + dy / (s * ppu)).toFixed(2) + ') scale(' + (1 / s).toFixed(4) + ')');
      var t = g.firstChild;
      if (!t) return;
      var F = fs / ppu;                        /* 화면 px 글씨 크기 → 지도 단위 */
      t.setAttribute('font-size', F.toFixed(2));
      t.setAttribute('stroke-width', (F * 0.24).toFixed(2));
    });
  }
  /* 이 점이 그 지역(칸) 안인지 — 글씨를 옆 동네로 밀지 않으려고 확인해요 */
  function krInRegion(code, x, y) {
    var el = krEls[code];
    if (!el || !el.isPointInFill || !krSvg || !krSvg.createSVGPoint) return true;
    try {
      var p = krSvg.createSVGPoint();
      p.x = x; p.y = y;
      return el.isPointInFill(p);
    } catch (e) { return true; }
  }
  /* 울릉·독도 인셋 상자의 자리 (지도 칸 기준 px) */
  function krInsetBox() {
    var el = $('#krInsetSvg');
    if (!el || !krSvg) return null;
    var a = el.getBoundingClientRect(), b = krSvg.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
  }
  function krBadge() {
    var el = $('#krBadge');
    if (!el) return;
    var n = Object.keys(KR).filter(function (c) { return KR[c] && !KR[c].del && KR[c].col; }).length;
    el.textContent = '🎨 다녀온 곳 ' + n + ' / ' + KRREG.length;
  }
  function krNote() {
    var el = $('#krNote');
    if (!el) return;
    el.textContent = (signedIn && db) ? ' · 가족 앱과 함께 저장' : ' · 이 폰에 저장';
  }

  /* ---------- 줌·이동 ---------- */
  function krPxPerUnit() {
    if (!krSvg || !KRDATA) return 0.3;
    var rect = krSvg.getBoundingClientRect();
    if (!rect.width) return 0.3;
    return Math.min(rect.width / KRVB.w, rect.height / KRVB.h);
  }
  function krToView(cx, cy) {
    if (!krSvg) return { x: 0, y: 0 };
    var m = krSvg.getScreenCTM();
    if (!m) return { x: 0, y: 0 };
    var p = krSvg.createSVGPoint();
    p.x = cx; p.y = cy;
    var v = p.matrixTransform(m.inverse());
    return { x: v.x, y: v.y };
  }
  function krApply() {
    if (!krWrap) return;
    krWrap.setAttribute('transform', 'translate(' + KRV.x + ',' + KRV.y + ') scale(' + KRV.s + ')');
    krPlaceLabels();
  }
  function krSetView(s, x, y) {
    if (!KRDATA) return;
    var W = KRVB.w, H = KRVB.h, OX = KRVB.x, OY = KRVB.y;
    s = Math.min(9, Math.max(1, s));
    KRV.s = s;
    /* s=1이면 이동 없음(0) · 확대하면 viewBox 기준으로 밖을 보지 않게 */
    KRV.x = Math.min(OX * (1 - s), Math.max((OX + W) * (1 - s), x));
    KRV.y = Math.min(OY * (1 - s), Math.max((OY + H) * (1 - s), y));
    krApply();
  }
  function krZoomBy(f, vx, vy) {
    if (!KRDATA) return;
    var ax = (vx == null) ? KRVB.x + KRVB.w / 2 : vx;
    var ay = (vy == null) ? KRVB.y + KRVB.h / 2 : vy;
    var s = Math.min(9, Math.max(1, KRV.s * f));
    var k = s / KRV.s;
    krSetView(s, ax - (ax - KRV.x) * k, ay - (ay - KRV.y) * k);
  }

  /* ---------- 손가락 ---------- */
  function krDown(e) {
    if (!krSvg) return;
    try { krSvg.setPointerCapture(e.pointerId); } catch (err) {}
    var v = krToView(e.clientX, e.clientY);
    krPointers[e.pointerId] = v;
    if (Object.keys(krPointers).length === 1) {
      krDrag = { x: v.x, y: v.y, vx: KRV.x, vy: KRV.y, moved: 0 };
      krTapT = Date.now();
      krPinch = null;
    } else {
      if (krDrag) krDrag.moved = 99;
      krPinchStart();
    }
  }
  function krPinchStart() {
    var ids = Object.keys(krPointers);
    if (ids.length < 2) { krPinch = null; return; }
    var a = krPointers[ids[0]], b = krPointers[ids[1]];
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    krPinch = {
      s0: KRV.s,
      d0: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
      wx: (mx - KRV.x) / KRV.s,
      wy: (my - KRV.y) / KRV.s
    };
  }
  function krMove(e) {
    if (!krPointers[e.pointerId]) return;
    var v = krToView(e.clientX, e.clientY);
    krPointers[e.pointerId] = v;
    var ids = Object.keys(krPointers);
    if (ids.length >= 2 && krPinch) {
      var a = krPointers[ids[0]], b = krPointers[ids[1]];
      var d = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      var s = Math.min(9, Math.max(1, krPinch.s0 * (d / krPinch.d0)));
      krSetView(s, mx - krPinch.wx * s, my - krPinch.wy * s);
      return;
    }
    if (krDrag) {
      var dx = v.x - krDrag.x, dy = v.y - krDrag.y;
      krDrag.moved = Math.max(krDrag.moved, Math.hypot(dx, dy) * krPxPerUnit());
      krSetView(KRV.s, krDrag.vx + dx, krDrag.vy + dy);
    }
  }
  function krUp(e) {
    if (!krPointers[e.pointerId]) return;
    var left = Object.keys(krPointers).length - 1;
    var tap = (left === 0 && krDrag && krDrag.moved < 4 && (Date.now() - krTapT) < 800);
    delete krPointers[e.pointerId];
    if (Object.keys(krPointers).length < 2) krPinch = null;
    if (Object.keys(krPointers).length === 0) {
      krDrag = null;
      if (tap) krTap(e.clientX, e.clientY);
    }
  }
  function krTap(cx, cy) {
    var el = document.elementFromPoint(cx, cy);
    var p = (el && el.closest) ? el.closest('[data-krc]') : null;
    if (p) { krOpenSheet(p.getAttribute('data-krc')); return; }
    var v = krToView(cx, cy);
    var bd = 22 / (krPxPerUnit() || 0.3);
    var best = null;
    KRREG.forEach(function (r) {
      var d = Math.hypot(r.x - v.x, r.y - v.y);
      if (d < bd) { bd = d; best = r.c; }
    });
    if (best) krOpenSheet(best);
  }

  /* ---------- 저장 ---------- */
  function krLoadLocal() {
    try {
      var p = JSON.parse(localStorage.getItem(KR_LS) || '{}');
      if (p && typeof p === 'object' && !Array.isArray(p)) KR = krMigrate(p);
      else KR = {};
    } catch (e) { KR = {}; }
    krInjectSeed();
    krSaveLocal();
  }
  function krInjectSeed() {
    var added = 0;
    KR_SEED.forEach(function (s) {
      var r = KRBYPN[s.p + '|' + s.n];
      if (!r) return;
      if (KR[r.c]) return;
      KR[r.c] = { col: s.col, m: s.m || '', u: 0 };
      added++;
    });
    if (added) krSaveLocal();
  }
  function krSaveLocal() {
    try { localStorage.setItem(KR_LS, JSON.stringify(KR)); } catch (e) {}
  }
  function krPush(code, rec) {
    if (!signedIn || !db) { krNote(); return; }
    db.ref(KR_PATH + '/' + code).set(rec).catch(function () {
      toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
      krNote();
    });
  }
  function krMergeRemote(obj) {
    Object.keys(obj || {}).forEach(function (code) {
      var r = obj[code];
      if (!r || typeof r !== 'object') return;
      var to = krNormCode(code);          /* 구 코드로 올라온 기록은 시 코드로 모아요 */
      if (!KRBY[to]) return;
      var rec = {
        col: (typeof r.col === 'string' && KR_CMAP[r.col]) ? r.col : null,
        m: (typeof r.m === 'string') ? r.m : '',
        u: Number(r.u) || 0,
        del: !!r.del
      };
      if (r.x) rec.x = 1;
      var cur = KR[to];
      var merged;
      if (to !== String(code)) {
        if (cur && cur.x && !cur.col) return;   /* 시 하나로 지운 기록이 있으면 옛 구 기록은 건너뛰어요 */
        merged = krPickColor(cur, rec);
      } else {
        merged = krPickRec(cur, rec);
        if ((cur && cur.x) || rec.x) merged.x = 1;
      }
      if (cur && JSON.stringify(cur) === JSON.stringify(merged)) return;
      KR[to] = merged;
    });
  }
  function krRemoteLoad() {
    if (!signedIn || !db) { krNote(); return; }
    db.ref(KR_PATH).once('value').then(function (snap) {
      var v = snap.val();
      krMergeRemote(v);
      krSaveLocal();
      krRenderFills();
      krNote();
      paintBubbles();
      krSeedPushOnce(v);
    }).catch(function () { krNote(); });
  }
  function krSeedPushOnce(remote) {
    if (!signedIn || !db) return;
    if (localStorage.getItem(KR_SEED_FLAG) === '1') return;
    var rv = remote || {};
    var todo = Object.keys(KR).filter(function (c) { return !rv[c] && KR[c] && !KR[c].del; });
    if (!todo.length) { try { localStorage.setItem(KR_SEED_FLAG, '1'); } catch (e) {} return; }
    var left = todo.length;
    todo.forEach(function (c) {
      db.ref(KR_PATH + '/' + c).set(KR[c]).catch(function () {}).then(function () {
        if (--left === 0) { try { localStorage.setItem(KR_SEED_FLAG, '1'); } catch (e) {} }
      });
    });
  }

  /* ---------- 지역 카드 ---------- */
  function krOpenSheet(code) {
    var r = KRBY[code];
    if (!r) return;
    KRSEL = code;
    var st = KR[code] || {};
    $('#krSheetTitle').textContent = r.p ? (r.p + ' ' + r.n) : r.n;  /* 통합 광역시는 이름 하나로 */
    $('#krSheetSub').textContent = krSubText(st);
    $('#krMemo').value = st.m || '';
    var sb = $('#krSave');
    if (sb) sb.textContent = '저장';
    krSyncSheet();
    krHighlight(code);
    $('#krSheet').hidden = false;
  }
  function krSubText(st) {
    if (st && !st.del && st.col) return '파스텔로 칠한 곳이에요 · 색도 메모도 바꿀 수 있어요';
    if (st && st.m) return '메모만 남긴 곳이에요 · 색을 골라 칠해 보세요';
    return '파스텔 색을 골라 다녀온 곳을 칠해 보세요';
  }
  function krCloseSheet() {
    var s = $('#krSheet');
    if (s) s.hidden = true;
    KRSEL = null;
    krHighlight(null);
  }
  function krSyncSheet() {
    var st = KR[KRSEL] || {};
    $$('#krColors .krcol').forEach(function (b) {
      b.classList.toggle('on', !st.del && b.getAttribute('data-col') === st.col);
    });
  }
  function krHighlight(code) {
    if (!krSvg) return;
    $$('[data-krc]').forEach(function (el) {
      var c = el.getAttribute('data-krc');
      var r = KRBY[c];
      el.classList.toggle('krselsel', !!code && c === code && !(r && r.mt));
    });
    $$('[data-krsel]', krSvg).forEach(function (el) {
      el.classList.toggle('on', !!code && el.getAttribute('data-krsel') === code);
    });
  }
  function krSetColor(key) {
    if (!KRSEL) return;
    var rec = { col: key, m: String(($('#krMemo') || {}).value || '').trim(), u: Date.now() };
    if (KRBY[KRSEL] && KRBY[KRSEL].mt) rec.x = 1;   /* 시 하나로 정한 색 — 옛 구 기록이 덮지 않게 */
    KR[KRSEL] = rec;
    krSaveLocal();
    krPush(KRSEL, rec);
    krRenderFills();
    krSyncSheet();
    $('#krSheetSub').textContent = krSubText(KR[KRSEL]);
    toast((KR_CMAP[key] ? KR_CMAP[key].n : '파스텔') + '으로 칠했어요 🎨');
  }
  function krEraseColor() {
    if (!KRSEL) return;
    var memo = String(($('#krMemo') || {}).value || '').trim();
    var rec = { col: null, m: memo, u: Date.now() };
    if (!memo) rec.del = true;
    if (KRBY[KRSEL] && KRBY[KRSEL].mt) rec.x = 1;
    KR[KRSEL] = rec;
    krSaveLocal();
    krPush(KRSEL, rec);
    krRenderFills();
    krSyncSheet();
    $('#krSheetSub').textContent = krSubText(KR[KRSEL]);
    toast(memo ? '색은 지우고 메모는 남겼어요' : '색칠을 지웠어요');
  }
  function krSaveMemo() {
    if (!KRSEL) return;
    var memo = String(($('#krMemo') || {}).value || '').trim();
    var cur = KR[KRSEL] || {};
    var col = (!cur.del && cur.col) ? cur.col : null;
    if (!memo && !col) {
      krEraseColor();
      return;
    }
    var rec = { col: col, m: memo, u: Date.now() };
    if (KRBY[KRSEL] && KRBY[KRSEL].mt) rec.x = 1;
    KR[KRSEL] = rec;
    krSaveLocal();
    krPush(KRSEL, rec);
    krRenderFills();
    krSyncSheet();
    $('#krSheetSub').textContent = krSubText(KR[KRSEL]);
    var btn = $('#krSave');
    if (btn) {
      btn.textContent = '저장했어요 ✓';
      clearTimeout(krSaveT);
      krSaveT = setTimeout(function () { btn.textContent = '저장'; }, 1300);
    }
    toast('메모를 저장했어요 🤍');
  }

  /* ---------- 검색 ---------- */
  function krSuggest(q) {
    var box = $('#krSug');
    if (!box) return;
    var t = String(q || '').trim().toLowerCase();
    if (!t) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = KRREG.filter(function (r) {
      return (r.n + ' ' + r.p).toLowerCase().indexOf(t) > -1;
    }).sort(function (a, b) {
      var an = a.n.toLowerCase().indexOf(t), bn = b.n.toLowerCase().indexOf(t);
      if (an !== bn) return an - bn;
      return a.n.length - b.n.length;
    }).slice(0, 6);
    if (!hits.length) {
      box.innerHTML = '<p class="krsugnone">찾는 지역이 없어요</p>';
      box.hidden = false;
      return;
    }
    box.innerHTML = hits.map(function (r) {
      var st = KR[r.c];
      var dot = (st && !st.del && st.col && KR_CMAP[st.col]) ? KR_CMAP[st.col].v : '#E4DACA';
      return '<button type="button" class="krsugrow" data-kr="' + r.c + '">' +
        '<i style="background:' + dot + '"></i><b>' + esc(r.n) + '</b>' + (r.p ? '<span>' + esc(r.p) + '</span>' : '') + '</button>';
    }).join('');
    box.hidden = false;
  }
  function krFocus(code) {
    var r = KRBY[code];
    if (!r || !KRDATA) return;
    var b = r.b || [r.x - 20, r.y - 20, r.x + 20, r.y + 20];
    var bw = Math.max(8, b[2] - b[0]), bh = Math.max(8, b[3] - b[1]);
    var cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
    var inside = cx >= KRVB.x && cx <= KRVB.x + KRVB.w && cy >= KRVB.y && cy <= KRVB.y + KRVB.h;
    if (code === KR_INSET || !inside) {
      krSetView(1, 0, 0);                       /* 인셋·지도 밖 먼 섬은 전체 보기에서 이름만 */
    } else {
      var s = Math.min(8, Math.max(2.2, Math.min(KRVB.w * 0.6 / bw, KRVB.h * 0.34 / bh)));
      krSetView(s, KRVB.x + KRVB.w / 2 - cx * s, KRVB.y + KRVB.h * 0.22 - cy * s);
    }
    var sug = $('#krSug');
    if (sug) sug.hidden = true;
    var q = $('#krSearch');
    if (q) q.value = r.n;
    try { $('#krMapBox').scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
    krOpenSheet(code);
  }

  /* ---------- 내 여행 ↔ 색칠지도 ---------- */
  function trSetTab(tab) {
    TR_TAB = (tab === 'map') ? 'map' : 'trips';
    $$('#trSwitch .trsw').forEach(function (b) {
      var on = b.getAttribute('data-trv') === TR_TAB;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var kv = $('#krView');
    if (kv) kv.hidden = TR_TAB !== 'map';
    if (TR_TAB === 'map') {
      $('#tripListView').hidden = true;
      $('#tripDetailView').hidden = true;
      if (trMainMap) { trMainMap.remove(); trMainMap = null; trLayer = null; }
      krRender();
      setTimeout(function () { krApply(); }, 60);
    } else if (TRV.id) {
      trOpenTrip(TRV.id, true);
    } else {
      trRenderList();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function krBind() {
    var sw = $('#trSwitch');
    if (sw) sw.addEventListener('click', function (e) {
      var b = e.target.closest('[data-trv]');
      if (b) trSetTab(b.getAttribute('data-trv'));
    });

    var svg = $('#krMap');
    if (svg) {
      svg.addEventListener('pointerdown', krDown);
      svg.addEventListener('pointermove', krMove);
      svg.addEventListener('pointerup', krUp);
      svg.addEventListener('pointercancel', krUp);
      svg.addEventListener('wheel', function (e) {
        e.preventDefault();
        var v = krToView(e.clientX, e.clientY);
        krZoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, v.x, v.y);
      }, { passive: false });
    }

    var z = $('.krzoom');
    if (z) z.addEventListener('click', function (e) {
      var b = e.target.closest('[data-krzoom]');
      if (!b) return;
      var k = b.getAttribute('data-krzoom');
      if (k === 'in') krZoomBy(1.5);
      else if (k === 'out') krZoomBy(1 / 1.5);
      else krSetView(1, 0, 0);
    });

    var q = $('#krSearch');
    if (q) {
      q.addEventListener('input', function () { krSuggest(q.value); });
      q.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { q.value = ''; krSuggest(''); }
        if (e.key === 'Enter') {
          e.preventDefault();
          var first = $('#krSug .krsugrow');
          if (first) krFocus(first.getAttribute('data-kr'));
        }
      });
    }
    var sug = $('#krSug');
    if (sug) sug.addEventListener('click', function (e) {
      var b = e.target.closest('[data-kr]');
      if (b) krFocus(b.getAttribute('data-kr'));
    });

    var cs = $('#krColors');
    if (cs) {
      cs.innerHTML = KR_COLORS.map(function (c) {
        return '<button class="krcol" type="button" data-col="' + c.k + '">' +
          '<i style="background:' + c.v + '"></i>' + c.n + '</button>';
      }).join('');
      cs.addEventListener('click', function (e) {
        var b = e.target.closest('[data-col]');
        if (b) krSetColor(b.getAttribute('data-col'));
      });
    }
    var er = $('#krErase');
    if (er) er.addEventListener('click', krEraseColor);
    var sv = $('#krSave');
    if (sv) sv.addEventListener('click', krSaveMemo);
    $$('[data-krclose]').forEach(function (el) { el.addEventListener('click', krCloseSheet); });

    /* 글씨체·크기가 바뀌거나 웹폰트가 늦게 오면 라벨 폭을 다시 재요 */
    if (window.HapingFont && window.HapingFont.onChange) {
      window.HapingFont.onChange(function () { krMeasureLabels(); krPlaceLabels(); });
    }
    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () { krMeasureLabels(); krPlaceLabels(); });
    }
  }

  function trOnShow() {
    if (TR_TAB === 'map') { krRender(); return; }
    if (TRV.id) {
      trRenderDetail();
      setTimeout(function () { if (trMainMap) trMainMap.invalidateSize(); }, 80);
    } else {
      trRenderList();
    }
  }

  /* 탭 이동 시 여행 화면 갱신 · 라운지로 돌아오면 말풍선 최신으로 */
  var trBaseShowTab = showTab;
  showTab = function (name) {
    trBaseShowTab(name);
    if (name === 'travel') trOnShow();
    if (name === 'map') bubbleRefresh(false);
  };

  /* 폰으로 다시 들어오면 말풍선을 전부 다시 읽어 최신 상태로 (읽기 전용) */
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) bubbleRefresh(true);
  });

  /* 라운지를 보고 있는 동안에는 3분에 한 번만 가볍게 다시 읽어요 (작은 경로 3개) */
  setInterval(function () {
    var pane = $('#pane-map');
    if (!document.hidden && pane && pane.classList.contains('on')) bubbleRefresh(false);
  }, 180000);

  trLoadLocal();
  trExLoadLocal();
  trPackDefLoadLocal();
  trBind();
  trRenderList();
  trNote();

  /* 🗺️ 국내 색칠지도 */
  krBuild();
  krLoadLocal();
  krBind();
  krRenderFills();
  krBadge();
  krNote();

  /* ============================================================
     11. 👗 윤봄 OOTD — 아이별 월간 옷 기록
        · 사진은 이 폰 IndexedDB(haping_ootd_v1)에만 저장합니다.
          서버·Firebase·공개 저장소로는 한 장도 보내지 않습니다.
        · 배경 지우기(누끼)는 브라우저 안에서만(MediaPipe selfie segmenter)
          돌리고, 실패하면 원본 사진 그대로 저장합니다.
        rec = { id:'kid:YYYY-MM-DD', kid, date, memo, ts, w, h,
                orig:Blob(JPEG 0.82 · 긴 변 900), cut:Blob(PNG 누끼)|null, thumb:Blob(240) }
     ============================================================ */
  var OT_DB = 'haping_ootd_v1', OT_STORE = 'photos';
  var OT_KID = { yun: { n: '윤', g: '초5', full: '윤이' }, bomi: { n: '봄', g: '초2', full: '봄이' } };
  var OT_MAXEDGE = 900, OT_THUMB = 240;
  var OT_SEG_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var OT_SEG_WASM = OT_SEG_BASE + '/wasm';
  var OT_SEG_MODEL = 'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';

  var OT_BUB = '오늘 옷 기록';
  var OT = {
    kid: 'yun',
    month: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
    map: {},        /* 'YYYY-MM-DD' → rec (지금 달력의 아이·달 것만) */
    all: [],        /* 이 폰에 있는 모든 기록(요약·말풍선용) */
    urls: {},
    ready: false
  };
  var OT_CAL_PUSHED = false, OT_MODAL_PUSHED = false;
  var OT_VIEW = null;          /* 모달로 보고 있는 날짜 키 */
  var OT_SHOW_ORIG = false;    /* 모달에서 원본 보기 */
  var OT_DEL_ARMED = false;
  var OT_FILE_ARG = null;      /* 업로드 대상 { kid, date, replace } */
  var OT_BUSY_N = 0;

  /* ---------- IndexedDB ---------- */
  var otDbP = null;
  function otIdb() {
    if (otDbP) return otDbP;
    otDbP = new Promise(function (res, rej) {
      if (!window.indexedDB) { rej(new Error('no-idb')); return; }
      var r = indexedDB.open(OT_DB, 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains(OT_STORE)) {
          var st = d.createObjectStore(OT_STORE, { keyPath: 'id' });
          st.createIndex('kid', 'kid', { unique: false });
          st.createIndex('date', 'date', { unique: false });
        }
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('idb')); };
    });
    return otDbP;
  }
  function otReq(r) {
    return new Promise(function (res, rej) {
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('idb-req')); };
    });
  }
  function otStore(mode) {
    return otIdb().then(function (d) {
      return d.transaction(OT_STORE, mode).objectStore(OT_STORE);
    });
  }
  function otDbPut(rec) { return otStore('readwrite').then(function (s) { return otReq(s.put(rec)); }); }
  function otDbDel(id) { return otStore('readwrite').then(function (s) { return otReq(s.delete(id)); }); }
  function otDbAll() { return otStore('readonly').then(function (s) { return otReq(s.getAll()); }); }

  /* ---------- blob URL 캐시 ---------- */
  function otUrl(rec, kind) {
    if (!rec) return '';
    var blob = kind === 'cut' ? rec.cut : (kind === 'thumb' ? rec.thumb : rec.orig);
    if (!blob) return '';
    var key = rec.id + '|' + kind;
    if (OT.urls[key]) return OT.urls[key];
    var u = URL.createObjectURL(blob);
    OT.urls[key] = u;
    return u;
  }
  function otDropUrls(id) {
    ['cut', 'orig', 'thumb'].forEach(function (k) {
      var key = id + '|' + k;
      if (OT.urls[key]) {
        try { URL.revokeObjectURL(OT.urls[key]); } catch (e) {}
        delete OT.urls[key];
      }
    });
  }

  /* ---------- 이미지 도우미 ---------- */
  function otBitmap(src, maxEdge) {
    return new Promise(function (res, rej) {
      var m = maxEdge || OT_MAXEDGE;
      var fit = function (bmp) {
        var w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
        if (!w || !h) { rej(new Error('empty-image')); return; }
        if (Math.max(w, h) <= m) { res(bmp); return; }
        var sc = m / Math.max(w, h);
        var nw = Math.max(1, Math.round(w * sc)), nh = Math.max(1, Math.round(h * sc));
        var c = document.createElement('canvas'); c.width = nw; c.height = nh;
        var cx = c.getContext('2d');
        cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
        cx.drawImage(bmp, 0, 0, nw, nh);
        res(c);
      };
      var viaImg = function () {
        var im = new Image();
        var u = URL.createObjectURL(src);
        im.onload = function () { URL.revokeObjectURL(u); fit(im); };
        im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('decode')); };
        im.src = u;
      };
      if (window.createImageBitmap) {
        createImageBitmap(src, { imageOrientation: 'from-image' })
          .then(fit)
          .catch(function () {
            createImageBitmap(src).then(fit).catch(viaImg);
          });
      } else {
        viaImg();
      }
    });
  }
  function otCanvas(bmp, white) {
    var w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var cx = c.getContext('2d');
    if (white) { cx.fillStyle = '#fff'; cx.fillRect(0, 0, w, h); }
    cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
    cx.drawImage(bmp, 0, 0, w, h);
    return c;
  }
  function otBlob(c, type, q) {
    return new Promise(function (res, rej) {
      if (!c.toBlob) { rej(new Error('no-toblob')); return; }
      c.toBlob(function (b) { b ? res(b) : rej(new Error('blob')); }, type, q);
    });
  }

  /* ---------- 배경 지우기 (100% 브라우저 안 · 폰 밖으로 나가지 않음) ---------- */
  var otSegP = null;
  function otSegmenter() {
    if (otSegP) return otSegP;
    otSegP = new Promise(function (res, rej) {
      import(OT_SEG_BASE + '/vision_bundle.mjs').then(function (mod) {
        return mod.FilesetResolver.forVisionTasks(OT_SEG_WASM).then(function (fileset) {
          var opts = function (delegate) {
            return {
              baseOptions: { modelAssetPath: OT_SEG_MODEL, delegate: delegate },
              runningMode: 'IMAGE',
              outputCategoryMask: false,
              outputConfidenceMasks: true
            };
          };
          var make = function (d) { return mod.ImageSegmenter.createFromOptions(fileset, opts(d)); };
          /* 휴대폰은 GPU가 빠르고, 안 되면 CPU로 */
          return make('GPU').catch(function () { return make('CPU'); });
        });
      }).then(function (seg) { res(seg); })
        .catch(function (e) { otSegP = null; rej(e); });
    });
    return otSegP;
  }
  /* 알파 테두리 다듬기 — 1px 깎고(남은 배경선 제거) 1px 번지게 */
  function otAlphaEdge(a, W, H) {
    var e = new Uint8ClampedArray(W * H), o = new Uint8ClampedArray(W * H);
    var x, y, dx, dy, xx, yy, v, m, s, n;
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        m = 255;
        for (dy = -1; dy <= 1; dy++) {
          yy = y + dy; if (yy < 0 || yy >= H) continue;
          for (dx = -1; dx <= 1; dx++) {
            xx = x + dx; if (xx < 0 || xx >= W) continue;
            v = a[yy * W + xx];
            if (v < m) m = v;
          }
        }
        e[y * W + x] = m;
      }
    }
    for (y = 0; y < H; y++) {
      for (x = 0; x < W; x++) {
        s = 0; n = 0;
        for (dy = -1; dy <= 1; dy++) {
          yy = y + dy; if (yy < 0 || yy >= H) continue;
          for (dx = -1; dx <= 1; dx++) {
            xx = x + dx; if (xx < 0 || xx >= W) continue;
            s += e[yy * W + xx]; n++;
          }
        }
        o[y * W + x] = n ? s / n : 0;
      }
    }
    return o;
  }
  /* 사진 → 투명 배경 PNG(누끼). 사람을 못 찾으면 오류를 내 원본으로 넘어갑니다. */
  function otCutout(srcCanvas) {
    return otSegmenter().then(function (seg) {
      var res = seg.segment(srcCanvas);
      var mask = (res.confidenceMasks && res.confidenceMasks[0]) || res.categoryMask;
      if (!mask) { if (res.close) res.close(); throw new Error('no-mask'); }
      var W = mask.width, H = mask.height;
      var f = mask.getAsFloat32Array ? mask.getAsFloat32Array() : null;
      var u = f ? null : mask.getAsUint8Array();
      var a = new Uint8ClampedArray(W * H), i, v, t, keep = 0;
      for (i = 0; i < a.length; i++) {
        v = f ? f[i] : (u[i] / 255);
        t = (v - 0.30) / 0.45;
        a[i] = t <= 0 ? 0 : (t >= 1 ? 255 : Math.round(t * 255));
        if (a[i] > 40) keep++;
      }
      if (res.close) { try { res.close(); } catch (e2) {} }
      if (keep < a.length * 0.02) throw new Error('no-person');
      a = otAlphaEdge(a, W, H);

      var c = document.createElement('canvas'); c.width = W; c.height = H;
      var cx = c.getContext('2d');
      cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
      cx.drawImage(srcCanvas, 0, 0, W, H);
      var id = cx.getImageData(0, 0, W, H), d = id.data;
      var minX = W, minY = H, maxX = -1, maxY = -1;
      for (var p = 0, j = 0; p < d.length; p += 4, j++) {
        var av = a[j];
        if (av <= 6) { d[p + 3] = 0; continue; }
        d[p + 3] = Math.min(d[p + 3], av);
        var px = j % W, py = (j - px) / W;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
      cx.putImageData(id, 0, 0);
      if (maxX < 0) throw new Error('no-person');

      /* 인물만 남게 잘라 스티커처럼 (여백 2%) */
      var padX = Math.round((maxX - minX + 1) * 0.02) + 2;
      var padY = Math.round((maxY - minY + 1) * 0.02) + 2;
      var bx = Math.max(0, minX - padX), by = Math.max(0, minY - padY);
      var bw = Math.min(W - bx, (maxX - minX + 1) + padX * 2);
      var bh = Math.min(H - by, (maxY - minY + 1) + padY * 2);
      var out = document.createElement('canvas'); out.width = bw; out.height = bh;
      out.getContext('2d').drawImage(c, bx, by, bw, bh, 0, 0, bw, bh);
      return otBlob(out, 'image/png');
    });
  }

  /* 사진 한 장 처리 — 원본(JPEG) + 누끼(PNG) + 달력용 썸네일 */
  function otProcess(file) {
    return otBitmap(file, OT_MAXEDGE).then(function (bmp) {
      var base = otCanvas(bmp, true);
      return otBlob(base, 'image/jpeg', 0.82).then(function (orig) {
        return otCutout(base).catch(function () { return null; }).then(function (cut) {
          var tp = otBitmap(cut || orig, OT_THUMB)
            .then(function (small) {
              var tc = otCanvas(small, !cut);
              return otBlob(tc, 'image/webp', 0.86).catch(function () { return otBlob(tc, 'image/png'); });
            })
            .catch(function () { return otBlob(base, 'image/png'); });
          return tp.then(function (thumb) {
            return { orig: orig, cut: cut, thumb: thumb, w: base.width, h: base.height };
          });
        });
      });
    });
  }

  /* ---------- 화면 ---------- */
  function otBusy(on, text) {
    var box = $('#otBusy');
    if (!box) return;
    OT_BUSY_N = Math.max(0, OT_BUSY_N + (on ? 1 : -1));
    var b = box.querySelector('b');
    if (b && text) b.textContent = text;
    box.hidden = OT_BUSY_N === 0;
  }
  function bubOotd() { return OT_BUB || '오늘 옷 기록'; }
  function otPaintSummary() {
    var d = new Date(), mk = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
    var cy = 0, cb = 0;
    OT.all.forEach(function (r) {
      if (!r || String(r.date).slice(0, 7) !== mk) return;
      if (r.kid === 'yun') cy++;
      else if (r.kid === 'bomi') cb++;
    });
    var ey = $('#otSumY'), eb = $('#otSumB');
    if (ey) ey.textContent = cy;
    if (eb) eb.textContent = cb;
    var my = $('#otSumYM'), mb = $('#otSumBM');
    if (my) my.textContent = (d.getMonth() + 1) + '월 기록 ' + cy + '일';
    if (mb) mb.textContent = (d.getMonth() + 1) + '월 기록 ' + cb + '일';
    OT_BUB = (cy + cb) ? ('윤 ' + cy + ' · 봄 ' + cb) : '오늘 옷 기록';
    bubSet('ootd', bubOotd());
  }

  function otPaintCal() {
    var grid = $('#otGrid');
    if (!grid) return;
    var y = OT.month.getFullYear(), m = OT.month.getMonth();
    var days = new Date(y, m + 1, 0).getDate();
    var lead = new Date(y, m, 1).getDay();
    var today = new Date();
    var isThisMonth = today.getFullYear() === y && today.getMonth() === m;
    var html = '', i, d, key, rec, tcls;
    for (i = 0; i < lead; i++) html += '<span class="ot-cell ot-blank"></span>';
    for (d = 1; d <= days; d++) {
      key = y + '-' + pad2(m + 1) + '-' + pad2(d);
      rec = OT.map[key];
      tcls = (isThisMonth && today.getDate() === d) ? ' ot-today' : '';
      if (rec) {
        html += '<button class="ot-cell ot-has' + tcls + '" type="button" data-otday="' + key + '" aria-label="' + (m + 1) + '월 ' + d + '일 사진 보기">'
          + '<span class="ot-d">' + d + '</span>'
          + '<img src="' + otUrl(rec, 'thumb') + '" alt="" class="' + (rec.cut ? 'ot-stick' : 'ot-fill') + '" loading="lazy">'
          + (rec.memo ? '<span class="ot-memo" aria-hidden="true">✎</span>' : '')
          + '</button>';
      } else {
        html += '<button class="ot-cell' + tcls + '" type="button" data-otday="' + key + '" aria-label="' + (m + 1) + '월 ' + d + '일 사진 넣기">'
          + '<span class="ot-d">' + d + '</span><span class="ot-plus">＋</span></button>';
      }
    }
    grid.innerHTML = html;
    var lab = $('#otLabel');
    if (lab) lab.textContent = y + '년 ' + (m + 1) + '월';
    var cnt = $('#otMonthN');
    if (cnt) cnt.textContent = Object.keys(OT.map).length;
    var kn = $('#otMonthKids');
    if (kn) kn.textContent = OT_KID[OT.kid].full;
    $$('.ot-kidsw button').forEach(function (b) {
      var on = b.dataset.otkid === OT.kid;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  /* 지금 달력(아이·달)의 기록만 OT.map 에 담습니다 */
  function otIndex() {
    var mk = OT.month.getFullYear() + '-' + pad2(OT.month.getMonth() + 1);
    OT.map = {};
    OT.all.forEach(function (r) {
      if (!r || r.kid !== OT.kid) return;
      if (String(r.date).slice(0, 7) !== mk) return;
      OT.map[r.date] = r;
    });
  }
  function otReload() {
    return otDbAll().then(function (rows) {
      OT.all = (rows || []).filter(function (r) { return r && r.id; });
      OT.ready = true;
      otIndex();
      otPaintSummary();
      if ($('#otCal') && !$('#otCal').hidden) otPaintCal();
      return OT.all;
    }).catch(function () {
      OT.all = [];
      OT.ready = true;
      otPaintSummary();
      return [];
    });
  }

  function otShowEntry() {
    var e = $('#otEntry'), c = $('#otCal');
    if (e) e.hidden = false;
    if (c) c.hidden = true;
  }
  function otShowCal(kid, push) {
    if (kid && OT_KID[kid]) OT.kid = kid;
    $('#otEntry').hidden = true;
    $('#otCal').hidden = false;
    otIndex();
    otPaintCal();
    if (push && !OT_CAL_PUSHED) {
      try {
        history.pushState({ otCal: OT.kid }, '', location.pathname + location.search + location.hash);
        OT_CAL_PUSHED = true;
      } catch (e) { OT_CAL_PUSHED = false; }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* 다른 탭으로 갈 때 쌓아 둔 층을 한 번에 걷고 입구로 되돌립니다 */
  function otLeaveForTab() {
    var drop = 0;
    if (OT_MODAL_PUSHED) { OT_MODAL_PUSHED = false; drop++; }
    if (OT_CAL_PUSHED) { OT_CAL_PUSHED = false; drop++; }
    if (OT_VIEW) {
      OT_VIEW = null;
      OT_SHOW_ORIG = false;
      var mo = $('#otModal');
      if (mo) mo.hidden = true;
      document.body.classList.remove('oton');
    }
    otShowEntry();
    if (drop) { try { history.go(-drop); } catch (e) {} }
  }

  /* ---------- 사진 담기 ---------- */
  function otPick(kid, date) {
    OT_FILE_ARG = { kid: kid, date: date };
    var inp = $('#otFile');
    if (!inp) return;
    try { inp.value = ''; } catch (e) {}
    inp.click();
  }
  function otTake(file, kid, date) {
    if (!file) return;
    if (!/^image\//.test(file.type || '')) { toast('사진 파일만 담을 수 있어요'); return; }
    otBusy(true, '✂️ 배경 지우는 중…');
    otProcess(file).then(function (p) {
      var id = kid + ':' + date;
      var old = null;
      for (var i = 0; i < OT.all.length; i++) if (OT.all[i].id === id) { old = OT.all[i]; break; }
      var rec = {
        id: id, kid: kid, date: date,
        memo: old ? (old.memo || '') : '',
        ts: Date.now(), w: p.w, h: p.h,
        orig: p.orig, cut: p.cut, thumb: p.thumb
      };
      return otDbPut(rec).then(function () {
        otDropUrls(id);
        var idx = -1;
        for (var j = 0; j < OT.all.length; j++) if (OT.all[j].id === id) { idx = j; break; }
        if (idx >= 0) OT.all[idx] = rec; else OT.all.push(rec);
        /* 담은 날이 보이게 그 달로 이동 */
        var vm = OT.month.getFullYear() + '-' + pad2(OT.month.getMonth() + 1);
        if (date.slice(0, 7) !== vm) {
          var pd = parseKey(date);
          OT.month = new Date(pd.getFullYear(), pd.getMonth(), 1);
        }
        otIndex();
        otPaintSummary();
        otPaintCal();
        if (p.cut) toast('✂️ 누끼로 담았어요 · ' + OT_KID[kid].full + ' OOTD');
        else toast('사진을 담았어요 · 배경 지우기는 다음에 다시 해 볼게요');
      });
    }).catch(function () {
      toast('사진을 담지 못했어요 · 다시 시도해 주세요');
    }).then(function () { otBusy(false); });
  }

  /* ---------- 크게 보기 모달 ---------- */
  function otOpenModal(key) {
    var rec = OT.map[key];
    if (!rec) return;
    OT_VIEW = key;
    OT_SHOW_ORIG = false;
    OT_DEL_ARMED = false;
    otPaintModal();
    $('#otModal').hidden = false;
    document.body.classList.add('oton');
    if (!OT_MODAL_PUSHED) {
      try {
        history.pushState({ otModal: 1 }, '', location.pathname + location.search + location.hash);
        OT_MODAL_PUSHED = true;
      } catch (e) { OT_MODAL_PUSHED = false; }
    }
  }
  function otPaintModal() {
    var rec = OT.map[OT_VIEW];
    if (!rec) return;
    var d = parseKey(rec.date);
    $('#otmTitle').textContent = (d.getMonth() + 1) + '월 ' + d.getDate() + '일 · ' + OT_KID[rec.kid].full;
    var useCut = !!(rec.cut && !OT_SHOW_ORIG);
    var img = $('#otmImg');
    img.src = otUrl(rec, useCut ? 'cut' : 'orig');
    img.className = useCut ? 'otm-cut' : 'otm-orig';
    var tg = $('#otmToggle');
    if (tg) tg.hidden = !rec.cut;
    $('#otmCut').classList.toggle('on', useCut);
    $('#otmOrig').classList.toggle('on', !useCut);
    $('#otmMemo').value = rec.memo || '';
    var del = $('#otmDel');
    del.textContent = '삭제';
    del.classList.remove('arm');
  }
  function otCloseModal(fromPop) {
    if (!OT_VIEW) return;
    var rec = OT.map[OT_VIEW];
    var memoEl = $('#otmMemo');
    var memo = memoEl ? memoEl.value.trim().slice(0, 40) : '';
    var drop = (OT_MODAL_PUSHED && fromPop !== true) ? 1 : 0;
    OT_MODAL_PUSHED = false;
    OT_VIEW = null;
    OT_SHOW_ORIG = false;
    OT_DEL_ARMED = false;
    $('#otModal').hidden = true;
    document.body.classList.remove('oton');
    if (rec && memo !== (rec.memo || '')) {
      rec.memo = memo;
      otDbPut(rec).then(function () { if ($('#otCal') && !$('#otCal').hidden) otPaintCal(); }).catch(function () {});
    }
    if (drop) { try { history.go(-drop); } catch (e) {} }
  }

  /* ---------- 한 달 모아보기 이미지 ---------- */
  function otRoundRect(g, x, y, w, h, r) {
    if (g.roundRect) { g.beginPath(); g.roundRect(x, y, w, h, r); return; }
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  function otSaveMonth() {
    var y = OT.month.getFullYear(), m = OT.month.getMonth();
    var mk = y + '-' + pad2(m + 1);
    var days = new Date(y, m + 1, 0).getDate();
    var lead = new Date(y, m, 1).getDay();
    var rows = Math.ceil((lead + days) / 7);
    var W = 1080, PAD = 54, GAP = 12;
    var cw = (W - PAD * 2 - GAP * 6) / 7;
    var chh = Math.round(cw * 1.16);
    var headH = 168, wdH = 46;
    var H = Math.round(headH + wdH + rows * (chh + GAP) + 86);
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.fillStyle = '#FDF9F2'; g.fillRect(0, 0, W, H);

    var list = [];
    for (var d = 1; d <= days; d++) {
      var key = mk + '-' + pad2(d);
      if (OT.map[key]) list.push(key);
    }
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    g.fillStyle = '#7A5A44';
    g.font = '400 50px "Jua","Noto Sans KR",sans-serif';
    g.fillText(OT_KID[OT.kid].full + ' OOTD', PAD, 84);
    g.font = '400 30px "Jua","Noto Sans KR",sans-serif';
    g.fillStyle = '#A8907B';
    g.fillText(y + '년 ' + (m + 1) + '월 · ' + list.length + '일 기록', PAD, 128);

    var WD7 = ['일', '월', '화', '수', '목', '금', '토'];
    g.font = '400 24px "Jua","Noto Sans KR",sans-serif';
    g.textAlign = 'center';
    for (var i = 0; i < 7; i++) {
      g.fillStyle = i === 0 ? '#D89AA4' : (i === 6 ? '#93AECB' : '#B5A091');
      g.fillText(WD7[i], PAD + i * (cw + GAP) + cw / 2, headH + 26);
    }
    g.textAlign = 'left';

    var imgs = {};
    return Promise.all(list.map(function (k) {
      var rec = OT.map[k];
      var src = rec.cut || rec.orig || rec.thumb;
      return otBitmap(src, 420).then(function (bmp) { imgs[k] = bmp; }).catch(function () { imgs[k] = null; });
    })).then(function () {
      var today = new Date();
      for (var d2 = 1; d2 <= days; d2++) {
        var idx = lead + d2 - 1;
        var col = idx % 7, row = Math.floor(idx / 7);
        var x = PAD + col * (cw + GAP);
        var yTop = headH + wdH + row * (chh + GAP);
        var key2 = mk + '-' + pad2(d2);
        var has = !!OT.map[key2];
        g.fillStyle = has ? '#FFFDF9' : '#FBF4EA';
        otRoundRect(g, x, yTop, cw, chh, 18);
        g.fill();
        g.strokeStyle = has ? '#F0E0CE' : '#F6EADC';
        g.lineWidth = 2; g.stroke();
        g.fillStyle = has ? '#8A7361' : '#C9B7A6';
        g.font = '400 22px "Noto Sans KR",sans-serif';
        g.fillText(String(d2), x + 12, yTop + 28);
        var bmp = imgs[key2];
        if (bmp && bmp.width) {
          var pad = 8;
          var aw = cw - pad * 2, ah = chh - pad * 2 - 12;
          var sc = Math.min(aw / bmp.width, ah / bmp.height);
          var dw = bmp.width * sc, dh = bmp.height * sc;
          g.drawImage(bmp, x + (cw - dw) / 2, yTop + chh - pad - dh, dw, dh);
        }
        if (today.getFullYear() === y && today.getMonth() === m && today.getDate() === d2) {
          g.strokeStyle = '#E7B9C4'; g.lineWidth = 3;
          otRoundRect(g, x, yTop, cw, chh, 18);
          g.stroke();
        }
      }
      g.textAlign = 'center';
      g.fillStyle = '#BDAA99';
      g.font = '400 22px "Noto Sans KR",sans-serif';
      g.fillText('은혜의 하핑 비서실 · 사진은 이 폰 안에만 보관돼요', W / 2, H - 34);
      g.textAlign = 'left';
      Object.keys(imgs).forEach(function (k) {
        if (imgs[k] && imgs[k].close) { try { imgs[k].close(); } catch (e) {} }
      });
      return otBlob(c, 'image/png').then(function (blob) {
        var u = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = u;
        a.download = 'ootd-' + OT.kid + '-' + y + pad2(m + 1) + '.png';
        document.body.appendChild(a);
        a.click();
        try { a.remove(); } catch (e) {}
        setTimeout(function () { try { URL.revokeObjectURL(u); } catch (e) {} }, 8000);
        toast('한 달 모아보기를 저장했어요 📸');
      });
    }).catch(function () {
      toast('이미지를 만들지 못했어요 · 다시 시도해 주세요');
    });
  }

  /* ---------- 화면 연결 ---------- */
  (function otBind() {
    var pane = $('#pane-ootd');
    if (!pane) return;

    pane.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-otkid]') : null;
      if (!b || !pane.contains(b)) return;
      otShowCal(b.dataset.otkid, true);
    });

    var exit = $('#otExit');
    if (exit) exit.addEventListener('click', function () {
      var drop = OT_CAL_PUSHED ? 1 : 0;
      OT_CAL_PUSHED = false;
      otShowEntry();
      if (drop) { try { history.go(-drop); } catch (e) {} }
    });

    var prev = $('#otPrev'), next = $('#otNext');
    if (prev) prev.addEventListener('click', function () {
      OT.month = new Date(OT.month.getFullYear(), OT.month.getMonth() - 1, 1);
      otIndex(); otPaintCal();
    });
    if (next) next.addEventListener('click', function () {
      OT.month = new Date(OT.month.getFullYear(), OT.month.getMonth() + 1, 1);
      otIndex(); otPaintCal();
    });

    var addT = $('#otAddToday');
    if (addT) addT.addEventListener('click', function () {
      var t = todayKey();
      if (OT.map[t]) { otOpenModal(t); return; }
      otPick(OT.kid, t);
    });

    var grid = $('#otGrid');
    if (grid) grid.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-otday]') : null;
      if (!b) return;
      var key = b.dataset.otday;
      if (OT.map[key]) { otOpenModal(key); return; }
      if (key > todayKey()) { toast('아직 오지 않은 날이에요'); return; }
      otPick(OT.kid, key);
    });

    var inp = $('#otFile');
    if (inp) inp.addEventListener('change', function () {
      var f = this.files && this.files[0];
      var arg = OT_FILE_ARG;
      OT_FILE_ARG = null;
      if (!f || !arg) return;
      otTake(f, arg.kid, arg.date);
    });

    var saveM = $('#otSaveMonth');
    if (saveM) saveM.addEventListener('click', function () { otSaveMonth(); });

    $$('[data-otclose]').forEach(function (el) {
      el.addEventListener('click', function () { otCloseModal(false); });
    });
    var cutB = $('#otmCut'), origB = $('#otmOrig');
    if (cutB) cutB.addEventListener('click', function () { OT_SHOW_ORIG = false; otPaintModal(); });
    if (origB) origB.addEventListener('click', function () { OT_SHOW_ORIG = true; otPaintModal(); });

    var swap = $('#otmSwap');
    if (swap) swap.addEventListener('click', function () {
      var rec = OT.map[OT_VIEW];
      if (!rec) return;
      var kid = rec.kid, date = rec.date;
      otCloseModal(false);
      setTimeout(function () { otPick(kid, date); }, 240);
    });

    var del = $('#otmDel');
    if (del) del.addEventListener('click', function () {
      var rec = OT.map[OT_VIEW];
      if (!rec) return;
      if (!OT_DEL_ARMED) {
        OT_DEL_ARMED = true;
        del.textContent = '한 번 더 누르면 삭제';
        del.classList.add('arm');
        setTimeout(function () {
          if (!OT_VIEW) return;
          OT_DEL_ARMED = false;
          del.textContent = '삭제';
          del.classList.remove('arm');
        }, 3200);
        return;
      }
      OT_DEL_ARMED = false;
      var id = rec.id, kid = rec.kid, date = rec.date;
      otDbDel(id).then(function () {
        otDropUrls(id);
        OT.all = OT.all.filter(function (r) { return r.id !== id; });
        otCloseModal(false);
        otIndex();
        otPaintCal();
        otPaintSummary();
        var pd = parseKey(date);
        toast(OT_KID[kid].full + ' ' + (pd.getMonth() + 1) + '월 ' + pd.getDate() + '일 사진을 지웠어요');
      }).catch(function () { toast('지우지 못했어요 · 다시 시도해 주세요'); });
    });

    var mSave = $('#otmSave');
    if (mSave) mSave.addEventListener('click', function () { otCloseModal(false); });

    window.addEventListener('popstate', function (e) {
      var st = e.state || history.state || {};
      if (st && st.otModal) { OT_MODAL_PUSHED = true; return; }
      if (OT_MODAL_PUSHED) { otCloseModal(true); return; }
      if (st && st.otCal) { OT_CAL_PUSHED = true; return; }
      if (OT_CAL_PUSHED) {
        OT_CAL_PUSHED = false;
        otShowEntry();
      }
    });

    $$('.tab').forEach(function (b) {
      if (b.dataset.tab === 'ootd') b.addEventListener('click', function () { otReload(); });
    });

    otReload();
    otShowEntry();
  })();

  /* ============================================================
     🔔 새로 추가된 내역 — 여행 · 캠핑 노트 · 가계부 · 기프티콘 (v68)
     ------------------------------------------------------------
     · 무료·기기별 localStorage 기준 (my-budget v51 과 같은 방식)
     · 이 기기에서 이미 본 항목 id 를 localStorage 에 남기고, 처음 불러온 날의
       모든 항목은 바로 '본 것'으로 기준을 잡아 예전 내역이 알림처럼 뜨지 않아요.
     · 이 기기에서 직접 추가한 항목은 즉시 본 것으로 표시해 알림이 뜨지 않아요.
     · 원본 저장소는 읽기만 합니다 — office_trips · camping_meals_v1 ·
       ledgers/<가계부 계정>(권한 있을 때만) · 기프티콘 이 폰 목록.
     ============================================================ */
  var NN_SEEN_LS = 'haping_office_newnote_seen_v1';
  var NN_CAMP_OWN_LS = 'haping_camping_own_added_ids_v1';
  var NN_BUDGET_OWN_LS = 'mybudget_seen_tx_ids_v1';
  var NN_LEDGER_TX = 'ledgers/41CtUwOvUPZyYcflaxJq0PiCFUx2/tx';
  var NN_SRC = {
    trip:   { short: '여행',      emoji: '✈️' },
    camp:   { short: '캠핑 노트', emoji: '⛺' },
    budget: { short: '가계부',    emoji: '💰' },
    gift:   { short: '기프티콘',  emoji: '🎁' }
  };
  var NN_ORDER = ['trip', 'camp', 'budget', 'gift'];
  var NN = { seenLoaded: false, seen: null, ids: {}, meta: {}, campAt: 0, budgetAt: 0, html: '' };

  function nnSeenLoad() {
    if (NN.seenLoaded) return;
    NN.seenLoaded = true;
    var raw = null;
    try { raw = localStorage.getItem(NN_SEEN_LS); } catch (e) {}
    if (raw === null) { NN.seen = null; return; }
    try {
      var p = JSON.parse(raw);
      if (p && typeof p === 'object' && !Array.isArray(p)) {
        NN.seen = {};
        NN_ORDER.forEach(function (k) { if (Array.isArray(p[k])) NN.seen[k] = p[k].map(String); });
        return;
      }
    } catch (e) {}
    NN.seen = null;
  }
  function nnSeenSave() {
    if (!NN.seen) return;
    var out = {};
    NN_ORDER.forEach(function (k) { if (Array.isArray(NN.seen[k])) out[k] = NN.seen[k]; });
    try { localStorage.setItem(NN_SEEN_LS, JSON.stringify(out)); } catch (e) {}
  }
  function nnHasSeen(src) {
    nnSeenLoad();
    return !!(NN.seen && Array.isArray(NN.seen[src]));
  }
  /* 넘긴 id 를 이 기기의 '본 것' 목록에 더합니다 */
  function nnSeenMark(src, ids) {
    if (!nnHasSeen(src)) return false;
    var have = {}, changed = false;
    NN.seen[src].forEach(function (id) { have[id] = 1; });
    (ids || []).forEach(function (id) {
      id = String(id);
      if (id && !have[id]) { have[id] = 1; NN.seen[src].push(id); changed = true; }
    });
    if (changed) nnSeenSave();
    return changed;
  }
  function nnUnseen(src) {
    var ids = NN.ids[src] || [];
    if (!nnHasSeen(src)) return [];
    var have = {}, out = [];
    NN.seen[src].forEach(function (id) { have[id] = 1; });
    ids.forEach(function (id) { if (!have[id]) out.push(id); });
    return out;
  }
  /* 한 앱의 지금 항목 id 목록을 받아 첫 기준을 잡거나 새 항목을 셉니다 */
  function nnSync(src, ids, labels, definitive) {
    var uniq = [], have = {};
    (ids || []).forEach(function (x) {
      var id = String(x == null ? '' : x);
      if (id && !have[id]) { have[id] = 1; uniq.push(id); }
    });
    NN.ids[src] = uniq;
    if (labels) NN.meta[src] = labels;
    nnSeenLoad();
    if (!NN.seen) NN.seen = {};
    if (!Array.isArray(NN.seen[src]) && (uniq.length || definitive)) {
      /* 이 기기 첫 로드 — 지금 있는 항목 전부를 '본 것'으로 기준 잡기 */
      NN.seen[src] = uniq.slice();
      nnSeenSave();
    }
    nnRender();
  }
  /* 이 기기에서 직접 추가한 항목 — 알림 없이 바로 '본 것'으로 */
  function nnMarkOwn(src, ids) {
    if (!nnHasSeen(src)) return;
    if (nnSeenMark(src, ids)) nnRender();
  }
  function nnAck(src) {
    var list = nnUnseen(src);
    if (!list.length) return;
    nnSeenMark(src, list);
    nnRender();
  }
  function nnAckAll() {
    var any = 0;
    NN_ORDER.forEach(function (src) {
      var list = nnUnseen(src);
      if (list.length) { nnSeenMark(src, list); any++; }
    });
    if (any) { nnRender(); toast('새 내역을 모두 확인했어요'); }
  }
  function nnCap(n) { return n > 99 ? '99+' : String(n); }
  function nnBannerHtml(counts) {
    var chips = NN_ORDER.filter(function (src) { return counts[src] > 0; }).map(function (src) {
      var S = NN_SRC[src];
      return '<button type="button" class="nn-chip" data-nn-go="' + src + '" aria-label="' + esc(S.short) + ' 새 항목 ' + counts[src] + '건 보기">' +
        '<span class="nn-emo" aria-hidden="true">' + S.emoji + '</span>' +
        '<span class="nn-name">' + esc(S.short) + '</span>' +
        '<b class="nn-num">' + nnCap(counts[src]) + '</b></button>';
    }).join('');
    return '<div class="nn-card">' +
      '<div class="nn-head"><span class="nn-bell" aria-hidden="true">🔔</span>' +
      '<b class="nn-title">새로 추가된 내역</b>' +
      '<button type="button" class="nn-all" data-nn-all="1">모두 확인</button></div>' +
      '<div class="nn-chips">' + chips + '</div></div>';
  }
  function nnRender() {
    var counts = {}, total = 0;
    NN_ORDER.forEach(function (src) { var n = nnUnseen(src).length; counts[src] = n; total += n; });
    $$('[data-nb]').forEach(function (el) {
      var src = el.getAttribute('data-nb');
      var n = counts[src] || 0;
      if (!n) {
        if (!el.hidden) el.hidden = true;
        if (el.textContent) el.textContent = '';
      } else {
        var txt = nnCap(n);
        if (el.textContent !== txt) el.textContent = txt;
        el.hidden = false;
      }
    });
    var bar = $('#newnote');
    if (bar) {
      if (!total) {
        if (!bar.hidden) bar.hidden = true;
        if (NN.html) { bar.innerHTML = ''; NN.html = ''; }
      } else {
        var html = nnBannerHtml(counts);
        if (html !== NN.html) { bar.innerHTML = html; NN.html = html; }
        bar.hidden = false;
      }
    }
  }
  function nnGo(src) {
    if (src === 'trip') { var t = $('.tab[data-tab="travel"]'); if (t) t.click(); }
    else if (src === 'gift') { var g = $('.tab[data-tab="gift"]'); if (g) g.click(); }
    else if (src === 'camp') { var c = $('#pane-map .vtag[data-app="camping"]'); if (c) c.click(); }
    else if (src === 'budget') { var b = $('#pane-map .vtag[data-app="budget"]'); if (b) b.click(); }
  }

  /* ---------- ① 우리집 여행 (office_trips — 여행 id) ---------- */
  function nnTripSync() {
    var ids = [], labels = {};
    (TRIPS || []).forEach(function (t) {
      if (!t || t.del || !t.id) return;
      ids.push(t.id);
      labels[t.id] = t.title || '여행';
    });
    nnSync('trip', ids, labels, true);
  }

  /* ---------- ② 캠핑 노트 (camping_meals_v1 — 캠핑id:항목id) ---------- */
  function nnCampCollect(val) {
    var ids = [], labels = {};
    if (!val || typeof val !== 'object') return { ids: ids, labels: labels };
    var camps = val.camps;
    if (!Array.isArray(camps)) camps = camps && typeof camps === 'object' ? Object.keys(camps).map(function (k) { return camps[k]; }) : [];
    camps.forEach(function (c) {
      if (!c || typeof c !== 'object') return;
      var cid = String(c.id || '');
      function add(it, tag) {
        if (!it || typeof it !== 'object' || it.id == null) return;
        var key = cid + ':' + String(it.id);
        ids.push(key);
        var nm = (tag === 'buy' || tag === 'pack' || tag === 'gear') ? String(it.text || '') : String(it.menu || '');
        labels[key] = nm || '캠핑 항목';
      }
      if (c.days && typeof c.days === 'object') {
        Object.keys(c.days).sort().forEach(function (dk) {
          var d = c.days[dk] || {};
          ['breakfast', 'lunch', 'dinner', 'snack'].forEach(function (mk) {
            var arr = d[mk]; if (!arr) return;
            if (!Array.isArray(arr)) arr = Object.keys(arr).map(function (k) { return arr[k]; });
            arr.forEach(function (it) { add(it, 'meal'); });
          });
        });
      }
      ['snacks', 'buy', 'pack', 'gear'].forEach(function (fk) {
        var arr = c[fk]; if (!arr) return;
        if (!Array.isArray(arr)) arr = Object.keys(arr).map(function (k) { return arr[k]; });
        arr.forEach(function (it) { add(it, fk); });
      });
    });
    return { ids: ids, labels: labels };
  }
  /* camping.html 이 이 폰에서 직접 새로 넣은 항목 표시를 받아 '본 것'으로 */
  function nnCampOwnFlush() {
    var own = [];
    try {
      var raw = JSON.parse(localStorage.getItem(NN_CAMP_OWN_LS) || '[]');
      if (Array.isArray(raw)) raw.forEach(function (x) { if (x && x.id) own.push(String(x.id)); });
      if (own.length) localStorage.removeItem(NN_CAMP_OWN_LS);
    } catch (e) {}
    if (own.length && nnHasSeen('camp')) nnSeenMark('camp', own);
  }
  function nnCampSync(force) {
    if (!db || !signedIn) return;
    var now = Date.now();
    if (!force && now - NN.campAt < 8000) return;
    NN.campAt = now;
    nnCampOwnFlush();
    db.ref(ROOT + '/camping_meals_v1').once('value').then(function (snap) {
      var v = snap.val();
      if (!v) { nnSync('camp', [], null, false); return; }
      var res = nnCampCollect(v);
      nnSync('camp', res.ids, res.labels, true);
    }).catch(function () { nnRender(); });
  }

  /* ---------- ③ 우리집 가계부 (ledgers/<계정>/tx — 읽기 전용) ----------
     비서실 계정으로 읽을 수 있으면 새 거래만 세고, 권한이 없으면 조용히 생략합니다. */
  function nnBudgetSync(force) {
    if (!db || !signedIn) return;
    var now = Date.now();
    if (!force && now - NN.budgetAt < 8000) return;
    NN.budgetAt = now;
    db.ref(NN_LEDGER_TX).once('value').then(function (snap) {
      var tx = snap.val();
      if (!tx) { NN.budgetAt = Date.now() + 52000; return; }   /* 읽기 권한이 없거나 비어 있으면 60초쯤 뒤에 다시 — 조용히 넘어가요 */
      if (!Array.isArray(tx) && typeof tx === 'object') tx = Object.keys(tx).map(function (k) { return tx[k]; });
      if (!Array.isArray(tx)) return;
      var own = {};
      try {
        var raw = JSON.parse(localStorage.getItem(NN_BUDGET_OWN_LS) || '[]');
        if (Array.isArray(raw)) raw.forEach(function (id) { own[String(id)] = 1; });
      } catch (e) {}
      var ids = [], labels = {};
      tx.forEach(function (t) {
        if (!t || t.id == null) return;
        if (t.fixedId === '__batch__') return;   /* 말일 고정비 묶음은 건너뜀 (가계부 v51 과 같음) */
        var id = String(t.id);
        if (own[id]) return;                     /* 이 폰 가계부 앱에서 이미 본/넣은 거래 */
        ids.push(id);
        labels[id] = [t.cat || t.kind || '', t.item || t.memo || ''].filter(function (x) { return x; }).join(' · ') || '거래';
      });
      nnSync('budget', ids, labels, true);
    }).catch(function () { NN.budgetAt = Date.now() + 52000; /* 비서실 계정 권한이 없으면 조용히 생략 */ });
  }

  /* ---------- ④ 기프티콘 (이 폰 목록 — 부부 연동으로 합쳐진 것 포함) ---------- */
  function nnGiftSync(list, definitive) {
    var ids = [], labels = {};
    (Array.isArray(list) ? list : []).forEach(function (x) {
      if (!x || x.id == null) return;
      var id = String(x.id);
      ids.push(id);
      labels[id] = [x.brand, x.name].filter(function (v) { return v; }).join(' ') || '기프티콘';
    });
    nnSync('gift', ids, labels, !!definitive);
  }

  /* ---------- 4개 앱을 열면 그 앱의 새 항목은 확인한 것으로 ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest ? e.target.closest('[data-app], [data-goto], .tab') : null;
    if (!el) return;
    var src = '';
    var app = el.getAttribute('data-app'), go = el.getAttribute('data-goto'), tab = el.getAttribute('data-tab');
    if (app === 'camping') src = 'camp';
    else if (app === 'budget') src = 'budget';
    else if (go === 'travel' || tab === 'travel') src = 'trip';
    else if (go === 'gift' || tab === 'gift') src = 'gift';
    if (src) nnAck(src);
  });

  /* ---------- 배너 클릭: 항목 → 그 앱 열고 확인 · 모두 확인 ---------- */
  (function () {
    var bar = $('#newnote');
    if (!bar) return;
    bar.addEventListener('click', function (e) {
      if (e.target.closest('[data-nn-all]')) { nnAckAll(); return; }
      var go = e.target.closest('[data-nn-go]');
      if (!go) return;
      var src = go.getAttribute('data-nn-go');
      nnAck(src);
      nnGo(src);
    });
  })();

  /* 인앱 뷰어(캠핑 노트·가계부)를 닫고 돌아오면 새로 읽기 */
  function nnAfterAppClose(key) {
    if (key === 'camping') nnCampSync(true);
    else if (key === 'budget') nnBudgetSync(true);
  }

  /* ============================================================
     🎁 기프티콘 보관함 — 사진·쿠폰번호는 이 폰(localStorage)에 저장
     · 부부 자동 연동을 켜면 '가족 암호로 암호화한 덩어리'만 서버에 올립니다.
     · 평문은 절대 올리지 않습니다(비밀번호도 코드에 두지 않아요).
     ============================================================ */
  (function () {
    var GF_LS = 'haping_gifticons_v1';
    var GF_CAT = { cafe: '카페·음료', mart: '배달·마트', beauty: '뷰티·쇼핑', etc: '기타' };
    var GF_BRAND_LS = 'haping_gifticon_brands_v1';
    var GF_BRAND_DEF = ['스타벅스', '메가커피', 'CU', 'GS25', '올리브영', '배민'];
    var GF_BRAND_CHIPS = gfLoadBrands();
    var GF_CHIP_EDIT = false;

    var GF = [];
    var GF_UI = { cat: 'all', used: false, q: '' };
    var GF_EDIT = null, GF_VIEW_ID = null, GF_PHOTO = '', GF_FORM_TYPE = 'ex', GF_PUSH = false, GF_CAT_MANUAL = false;

    /* --- 자주 쓰는 브랜드 칩: 이 폰(localStorage)에만 저장 --- */
    function gfLoadBrands() {
      var raw = null;
      try { raw = JSON.parse(localStorage.getItem(GF_BRAND_LS) || 'null'); } catch (e) { raw = null; }
      if (!Array.isArray(raw)) return GF_BRAND_DEF.slice();
      var out = [], seen = {};
      for (var i = 0; i < raw.length && out.length < 30; i++) {
        var n = String(raw[i] == null ? '' : raw[i]).replace(/\s+/g, ' ').trim().slice(0, 20);
        if (!n) continue;
        var k = n.toLowerCase();
        if (seen[k]) continue;
        seen[k] = 1; out.push(n);
      }
      return out;
    }
    function gfSaveBrands() {
      try { localStorage.setItem(GF_BRAND_LS, JSON.stringify(GF_BRAND_CHIPS)); } catch (e) {}
      gfsPush();
    }

    /* --- 브랜드 색 --- */
    function gfColor(brand) {
      var s = String(brand || '').replace(/[\s·]/g, '').toLowerCase();
      if (/스타벅스|starbucks/.test(s)) return '#00704A';
      if (/투썸|할리스/.test(s)) return '#DC2626';
      if (/메가|컴포즈|이디야/.test(s)) return '#F59E0B';
      if (/(^|·)cu($|·)|씨유|gs25|세븐일레븐|7eleven/.test(s)) return '#F97316';
      if (/배민|배달의민족|요기요/.test(s)) return '#14B8A6';
      if (/올리브영|oliveyoung/.test(s)) return '#84CC16';
      return '#3B82F6';
    }

    function gfGuessCat(brand, name) {
      var s = String(brand || '') + ' ' + String(name || '');
      if (/스타벅스|메가|컴포즈|이디야|투썸|할리스|커피|카페|아메리카노|라떼|던킨|파리바게|뚜레쥬르|베이글|빵|주스|음료|쉐이크/.test(s)) return 'cafe';
      if (/CU|GS25|세븐일레븐|이마트|홈플러스|마트|편의점|배민|배달|요기요|쿠팡이츠|치킨|피자|김밥|떡볶이/.test(s)) return 'mart';
      if (/올리브영|화장품|뷰티|다이소|무신사|유니클로|백화점|쇼핑|스타필드|세제|생활/.test(s)) return 'beauty';
      return 'etc';
    }

    function gfDD(exp) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(exp || ''))) return null;
      var a = midnight(parseKey(exp)).getTime();
      var b = midnight(new Date()).getTime();
      return Math.round((a - b) / 86400000);
    }

    function gfDDText(it) {
      if (it.used) return { t: '사용완료', k: 'exp' };
      var d = gfDD(it.exp);
      if (d === null) return { t: '—', k: 'exp' };
      if (d < 0) return { t: '만료', k: 'exp' };
      if (d === 0) return { t: 'D-DAY', k: 'today' };
      return { t: 'D-' + d, k: d <= 7 ? 'warn' : '' };
    }

    /* --- 읽기·쓰기 --- */
    function gfNorm(x) {
      if (!x || typeof x !== 'object') return null;
      var id = String(x.id || ('g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)));
      var brand = String(x.brand || '').trim();
      var name = String(x.name || '').trim();
      if (!brand && !name) return null;
      var type = x.type === 'amt' ? 'amt' : 'ex';
      var amount = Math.max(0, Math.round(Number(x.amount) || 0));
      var balance = type === 'amt' ? Math.max(0, Math.round(Number(x.balance != null ? x.balance : amount) || 0)) : null;
      if (balance !== null && amount && balance > amount) balance = amount;
      return {
        id: id,
        brand: brand || '기프티콘',
        name: name || '상품',
        cat: GF_CAT[x.cat] ? x.cat : 'etc',
        type: type, amount: amount, balance: balance,
        exp: /^\d{4}-\d{2}-\d{2}$/.test(String(x.exp || '')) ? x.exp : '',
        code: String(x.code || ''), memo: String(x.memo || ''),
        img: typeof x.img === 'string' && /^data:image\//.test(x.img) ? x.img : '',
        used: x.used === true,
        usedAt: x.used === true ? (Number(x.usedAt) || Date.now()) : null,
        hist: Array.isArray(x.hist) ? x.hist.slice(-12).map(function (h) {
          return { t: Number(h && h.t) || 0, v: Math.max(0, Number(h && h.v) || 0) };
        }) : [],
        c: Number(x.c) || Date.now(),
        u: Number(x.u) || Date.now()
      };
    }

    function gfLoad() {
      var raw = null;
      try { raw = localStorage.getItem(GF_LS); } catch (e) {}
      if (!raw) { GF = []; return; }
      try {
        var p = JSON.parse(raw);
        var arr = Array.isArray(p) ? p : (p && Array.isArray(p.items) ? p.items : []);
        GF = arr.map(gfNorm).filter(Boolean);
      } catch (e) { GF = []; }
    }

    function gfPersist() {
      try { localStorage.setItem(GF_LS, JSON.stringify(GF)); }
      catch (e) { toast('폰 저장 공간이 부족해요 · 사진을 줄이거나 백업 후 지워 주세요'); return false; }
      gfsPush();
      nnGiftSync(GF, false);   /* 🔔 기프티콘 새 항목 알림 — 이 폰 목록 기준 */
      return true;
    }

    /* ============================================================
       🔐 부부 실시간 연동 — 가족 암호는 이 폰에 한 번만
       · PBKDF2(SHA-256 20만 번) → AES-GCM 256bit, 암호화는 폰에서만
       · 폰에는 암호화 키(JWK)만 남겨 두어 다음부터는 암호를 묻지 않아요
       · 서버에는 잎 경로 office_gifticons_enc 한 칸만 씁니다
       ============================================================ */
    var GFS_PATH = ROOT + '/office_gifticons_enc';
    var GFS_LS = 'haping_gf_sync_key_v1';
    var GFM_LS = 'haping_gifticon_sync_meta_v1';
    var GFS_ITER = 200000;
    var GFS = { on: false, key: null, salt: '', iter: GFS_ITER, ref: null, busy: false, quiet: false, wroteU: 0, pulse: 0 };
    var GFM = { del: {}, touch: {} };
    var GFS_TIMER = null;

    function gfsCryptoOk() {
      return !!(window.crypto && window.crypto.subtle && window.isSecureContext !== false);
    }
    function gfsB64(buf) {
      var b = new Uint8Array(buf), s = '';
      for (var i = 0; i < b.length; i += 8192) {
        s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
      }
      return btoa(s);
    }
    function gfsUnb64(str) {
      var s = atob(String(str || '')), a = new Uint8Array(s.length);
      for (var i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
      return a;
    }
    function gfsEnc8(text) { return new TextEncoder().encode(text); }
    function gfsDec8(buf) { return new TextDecoder().decode(new Uint8Array(buf)); }

    /* --- 삭제·추가 표시(양쪽 폰에서 지운 것이 되살아나지 않게) --- */
    function gfmLoad() {
      var raw = null;
      try { raw = JSON.parse(localStorage.getItem(GFM_LS) || 'null'); } catch (e) { raw = null; }
      if (raw && typeof raw === 'object') {
        if (raw.del && typeof raw.del === 'object') GFM.del = raw.del;
        if (raw.touch && typeof raw.touch === 'object') GFM.touch = raw.touch;
      }
    }
    function gfmSave() {
      try { localStorage.setItem(GFM_LS, JSON.stringify(GFM)); } catch (e) {}
    }
    function gfmTombItem(id) {
      if (!id) return;
      GFM.del[String(id)] = Date.now();
      gfmSave();
      gfsPush();
    }
    function gfmTouchBrand(name) {
      var k = 'b:' + String(name || '').toLowerCase();
      GFM.touch[k] = Date.now();
      if (GFM.del[k]) delete GFM.del[k];
      gfmSave();
      gfsPush();
    }
    function gfmTombBrand(name) {
      var k = 'b:' + String(name || '').toLowerCase();
      GFM.del[k] = Date.now();
      if (GFM.touch[k]) delete GFM.touch[k];
      gfmSave();
      gfsPush();
    }

    /* --- 키 유도·암호화 --- */
    function gfsDerive(pw, salt, iter) {
      return crypto.subtle.importKey('raw', gfsEnc8(pw), 'PBKDF2', false, ['deriveKey'])
        .then(function (base) {
          return crypto.subtle.deriveKey(
            { name: 'PBKDF2', salt: salt, iterations: iter, hash: 'SHA-256' },
            base, { name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        });
    }
    function gfsSaveKey() {
      try {
        return crypto.subtle.exportKey('jwk', GFS.key).then(function (jwk) {
          try {
            localStorage.setItem(GFS_LS, JSON.stringify({ v: 1, salt: GFS.salt, iter: GFS.iter, jwk: jwk, at: Date.now() }));
            return true;
          } catch (e) { return false; }
        });
      } catch (e) { return Promise.resolve(false); }
    }
    function gfsOpen(env) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: gfsUnb64(env.iv) }, GFS.key, gfsUnb64(env.ct))
        .then(function (buf) { return JSON.parse(gfsDec8(buf)); });
    }

    /* --- 병합: 양쪽 목록을 id 기준으로 합치고, 지운 것은 지운 채로 --- */
    function gfsSig(items, brands, del, touch) {
      var ids = (items || []).map(function (x) { return String(x.id) + ':' + (Number(x.u) || 0); }).sort();
      function smap(m) { return Object.keys(m || {}).sort().map(function (k) { return k + '=' + (Number(m[k]) || 0); }); }
      return JSON.stringify(ids) + '|' + JSON.stringify(brands || []) + '|' + JSON.stringify(smap(del)) + '|' + JSON.stringify(smap(touch));
    }
    function gfsMerge(remote) {
      var r = remote || {};
      var del = {}, touch = {};
      [GFM.del, r.del].forEach(function (m) {
        Object.keys(m || {}).forEach(function (k) { var t = Number(m[k]) || 0; if (t > (del[k] || 0)) del[k] = t; });
      });
      [GFM.touch, r.touch].forEach(function (m) {
        Object.keys(m || {}).forEach(function (k) { var t = Number(m[k]) || 0; if (t > (touch[k] || 0)) touch[k] = t; });
      });
      var by = {};
      function put(x) {
        var n = gfNorm(x);
        if (!n) return;
        var cur = by[n.id];
        if (!cur || (Number(n.u) || 0) > (Number(cur.u) || 0)) by[n.id] = n;
      }
      GF.forEach(put);
      (Array.isArray(r.items) ? r.items : []).forEach(put);
      var items = [];
      Object.keys(by).forEach(function (id) {
        var x = by[id];
        if ((Number(del[id]) || 0) >= (Number(x.u) || 0)) return;
        items.push(x);
      });
      var brands = [], seen = {};
      function addb(name) {
        var n = String(name == null ? '' : name).replace(/\s+/g, ' ').trim().slice(0, 20);
        if (!n) return;
        var k = 'b:' + n.toLowerCase();
        if (seen[k]) return;
        if ((Number(del[k]) || 0) > (Number(touch[k]) || 0)) return;
        seen[k] = 1;
        brands.push(n);
      }
      GF_BRAND_CHIPS.forEach(addb);
      (Array.isArray(r.brands) ? r.brands : []).forEach(addb);
      brands = brands.slice(0, 30);
      var cut = Date.now() - 60 * 86400000;      /* 60일 지난 삭제 표시는 정리 */
      Object.keys(del).forEach(function (k) { if ((Number(del[k]) || 0) < cut) delete del[k]; });
      Object.keys(touch).forEach(function (k) { if ((Number(touch[k]) || 0) < cut) delete touch[k]; });
      return { items: items, brands: brands, del: del, touch: touch };
    }

    /* --- 서버에서 받은 자료를 이 폰에 합치기 --- */
    function gfsApplyRemote(data) {
      if (!data || !Array.isArray(data.items)) return;
      var sigLocal = gfsSig(GF, GF_BRAND_CHIPS, GFM.del, GFM.touch);
      var safeRemote = Array.isArray(data.items) ? data.items.map(gfNorm).filter(Boolean) : [];
      var sigRemote = gfsSig(safeRemote, Array.isArray(data.brands) ? data.brands : [], data.del || {}, data.touch || {});
      var m = gfsMerge(data);
      var sigMerged = gfsSig(m.items, m.brands, m.del, m.touch);
      if (sigMerged !== sigLocal) {
        GFS.quiet = true;
        GF = m.items;
        GF_BRAND_CHIPS = m.brands;
        GFM = { del: m.del, touch: m.touch };
        gfmSave();
        gfSaveBrands();
        gfPersist();
        GFS.quiet = false;
        gfPaintBrandChips();
        gfRender();
        toast('남편 폰 기프티콘과 맞췄어요');
      }
      GFS.pulse = Date.now();
      gfsPaint();
      if (sigMerged !== sigRemote) gfsPush();
    }

    /* --- 이 폰 자료를 암호화해서 올리기 --- */
    function gfsFlush() {
      if (!GFS.on || !GFS.key || !db || !signedIn || !gfsCryptoOk()) return Promise.resolve(false);
      var payload = { v: 1, at: Date.now(), items: GF, brands: GF_BRAND_CHIPS, del: GFM.del, touch: GFM.touch };
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var u = Date.now();
      return crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, GFS.key, gfsEnc8(JSON.stringify(payload)))
        .then(function (ct) {
          return db.ref(GFS_PATH).set({
            v: 1, kdf: 'PBKDF2-SHA256', iter: GFS.iter, salt: GFS.salt,
            iv: gfsB64(iv), ct: gfsB64(ct), u: u
          });
        })
        .then(function () { GFS.wroteU = u; GFS.pulse = Date.now(); gfsPaint(); return true; })
        .catch(function () {
          gfsPaint('서버에 저장하지 못했어요 · 사진이 너무 많거나 인터넷이 끊겼대요');
          return false;
        });
    }
    function gfsPush() {
      if (!GFS.on || !GFS.key || GFS.quiet || !signedIn) return;
      if (GFS_TIMER) clearTimeout(GFS_TIMER);
      GFS_TIMER = setTimeout(function () { GFS_TIMER = null; gfsFlush(); }, 700);
    }

    /* --- 실시간 수신 --- */
    function gfsAttach() {
      if (!GFS.on || !GFS.key || !db || GFS.ref) return;
      GFS.ref = db.ref(GFS_PATH);
      GFS.ref.on('value', function (snap) {
        var v = snap.val();
        if (!v || !v.ct) return;
        if (Number(v.u) && Number(v.u) === GFS.wroteU) { GFS.pulse = Date.now(); gfsPaint(); return; }
        gfsOpen(v).then(function (data) { gfsApplyRemote(data); }).catch(function () {
          gfsPaint('서버 자료를 읽지 못했어요 · 가족 암호를 다시 넣어 주세요');
        });
      }, function () {
        gfsPaint('서버에 연결하지 못했어요 · 잠시 뒤 다시 맞춰질 거예요');
      });
    }
    function gfsDetach() {
      try { if (GFS.ref) GFS.ref.off(); } catch (e) {}
      GFS.ref = null;
    }

    /* --- 상태 바 --- */
    function gfsHHMM(ts) {
      var d = new Date(Number(ts) || Date.now());
      return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
    }
    function gfsPaint(msg, kind) {
      var box = $('#gfSync');
      if (!box) return;
      var ico = $('#gfSyncIco'), t1 = $('#gfSyncTitle'), t2 = $('#gfSyncSub');
      var go = $('#gfSyncGo'), off = $('#gfSyncOff');
      box.setAttribute('data-state', (GFS.on && signedIn) ? 'on' : 'off');
      if (GFS.busy) {
        ico.textContent = '⏳';
        t1.textContent = '맞추는 중이에요…';
        t2.textContent = '잠시만 기다려 주세요';
        go.hidden = true; off.hidden = true;
      } else if (GFS.on && signedIn) {
        ico.textContent = '✅';
        t1.textContent = '부부 실시간 연동 중';
        t2.textContent = GFS.pulse ? ('마지막 ' + gfsHHMM(GFS.pulse) + ' · 남편 폰과 바로 맞춰져요') : '남편 폰과 바로 맞춰져요';
        go.hidden = true; off.hidden = false;
      } else {
        ico.textContent = (GFS.on || GFS.key) ? '🔑' : '🔒';
        t1.textContent = (GFS.on || GFS.key) ? '가족 암호를 한 번 넣어 주세요' : '부부 자동 연동 켜기';
        t2.textContent = (GFS.on || GFS.key) ? '이 폰에 열쇠는 있는데 로그인이 풀렸어요' : '가족 암호 한 번만 넣으면 두 폰이 실시간으로 맞춰져요';
        go.hidden = false; go.textContent = (GFS.on || GFS.key) ? '넣기' : '켜기'; off.hidden = true;
      }
      var m = $('#gfSyncMsg');
      if (m) {
        m.textContent = msg || '';
        m.hidden = !msg;
        m.className = 'gfsyncmsg' + (kind === 'ok' ? ' ok' : '');
      }
      var note = $('#gfsavenote');
      if (note) {
        note.innerHTML = (GFS.on && signedIn)
          ? '🔐 기프티콘 사진·쿠폰번호는 <b>가족 암호로 암호화</b>해서 부부 폰에만 맞춰져요'
          : '🔒 기프티콘 사진·쿠폰번호는 <b>이 폰에만</b> 저장돼요 · 공개 서버에 안 올라가요';
      }
    }
    function gfsAsk(open) {
      var f = $('#gfSyncForm'), i = $('#gfSyncPw');
      if (!f) return;
      f.hidden = !open;
      if (open) { i.value = ''; try { i.focus(); } catch (e) {} }
    }

    /* --- 연동 켜기 --- */
    function gfsEnable(pw) {
      if (!gfsCryptoOk()) { gfsPaint('이 폰에서는 암호화를 쓸 수 없어요 · https 주소로 열어 주세요'); return; }
      if (!pw) { gfsPaint('가족 암호를 적어 주세요'); return; }
      if (!auth || !db) { gfsPaint('가족 앱에 연결하지 못했어요 · 인터넷을 확인해 주세요'); return; }
      GFS.busy = true;
      gfsAsk(false);
      gfsPaint();
      /* 이미 로그인돼 있어도 한 번 더 확인해, 틀린 암호와 '다른 암호로 잠긴 보관함'을 구분해요 */
      var step = auth.signInWithEmailAndPassword(FAMILY_ID, pw);
      step.then(function () {
        if (auth && auth.currentUser) signedIn = true;
        return db.ref(GFS_PATH).once('value');
      }).then(function (snap) {
        var v = snap.val() || null;
        var salt = (v && v.salt) ? gfsUnb64(v.salt) : crypto.getRandomValues(new Uint8Array(16));
        var iter = (v && Number(v.iter)) ? Number(v.iter) : GFS_ITER;
        return gfsDerive(pw, salt, iter).then(function (key) {
          GFS.key = key; GFS.salt = gfsB64(salt); GFS.iter = iter;
          if (v && v.ct) {
            return gfsOpen(v).then(function (data) {
              return gfsSaveKey().then(function () {
                GFS.on = true; GFS.busy = false;
                gfsAttach();
                gfsApplyRemote(data);
                gfsPaint();
                toast('부부 자동 연동을 켰어요 ✨');
              });
            }, function () { throw { gfs: 'locked' }; });
          }
          return gfsSaveKey().then(function () {
            GFS.on = true; GFS.busy = false;
            gfsAttach();
            return gfsFlush();
          }).then(function () {
            gfsPaint();
            toast('부부 자동 연동을 켰어요 ✨');
          });
        });
      }).catch(function (err) {
        GFS.busy = false;
        var code = (err && err.code) || '';
        if (err && err.gfs === 'locked') {
          gfsPaint('이 보관함은 다른 암호로 잠겨 있어요 · 처음 켠 폰의 암호를 넣어 주세요');
        } else if (/wrong-password|invalid-credential|user-not-found|invalid-login|invalid-api-key/.test(code)) {
          gfsPaint('가족 암호가 맞지 않아요');
        } else if (/PERMISSION_DENIED|permission/i.test(code + ' ' + String((err && err.message) || ''))) {
          gfsPaint('서버 저장 권한이 없어요 · 잠시 뒤 다시 시도해 주세요');
        } else {
          gfsPaint('연동을 켜지 못했어요 · 인터넷을 확인하고 다시 시도해 주세요');
        }
        gfsAsk(true);
      });
    }

    /* --- 연동 끄기 (이 폰 자료는 그대로) --- */
    function gfsOff() {
      if (!window.confirm('부부 자동 연동을 끌까요?\n이 폰의 기프티콘은 그대로 남아 있어요.')) return;
      gfsDetach();
      GFS.on = false; GFS.key = null; GFS.wroteU = 0; GFS.pulse = 0;
      try { localStorage.removeItem(GFS_LS); } catch (e) {}
      gfsPaint('연동을 껐어요 · 이 폰에만 저장돼요', 'ok');
      toast('부부 자동 연동을 껐어요');
    }

    /* --- 앱을 열 때: 저장해 둔 열쇠로 바로 이어 붙기 --- */
    function gfsInit() {
      var raw = null;
      try { raw = JSON.parse(localStorage.getItem(GFS_LS) || 'null'); } catch (e) { raw = null; }
      gfsPaint();
      if (!raw || !raw.jwk || !gfsCryptoOk()) return;
      GFS.salt = raw.salt || '';
      GFS.iter = Number(raw.iter) || GFS_ITER;
      crypto.subtle.importKey('jwk', raw.jwk, { name: 'AES-GCM' }, true, ['encrypt', 'decrypt'])
        .then(function (k) {
          GFS.key = k; GFS.on = true;
          if (signedIn) gfsAttach();
          gfsPaint();
        })
        .catch(function () {
          try { localStorage.removeItem(GFS_LS); } catch (e) {}
          GFS.on = false; GFS.key = null;
          gfsPaint();
        });
    }
    gfsBootHook = function () { gfsPaint(); if (GFS.on && signedIn) gfsAttach(); };

    /* --- 요약·정렬·필터 --- */
    function gfStats() {
      var act = GF.filter(function (x) {
        var d = gfDD(x.exp);
        return !x.used && (d === null || d >= 0);
      });
      var total = act.reduce(function (s, x) {
        return s + (x.type === 'amt' ? (Number(x.balance) || 0) : (Number(x.amount) || 0));
      }, 0);
      var soon = act.filter(function (x) { var d = gfDD(x.exp); return d !== null && d <= 7; }).length;
      return { n: act.length, total: total, soon: soon };
    }

    function gfSort(list) {
      function grp(x) { if (x.used) return 3; var d = gfDD(x.exp); return (d !== null && d < 0) ? 2 : 1; }
      function key(x) { var d = gfDD(x.exp); return d === null ? 99999 : d; }
      return list.slice().sort(function (a, b) {
        var ga = grp(a), gb = grp(b);
        if (ga !== gb) return ga - gb;
        var ka = key(a), kb = key(b);
        if (ga === 2) return (kb === 99999 ? -1 : ka === 99999 ? 1 : kb - ka);
        if (ka !== kb) return ka - kb;
        return (Number(b.c) || 0) - (Number(a.c) || 0);
      });
    }

    function gfFiltered() {
      var q = String(GF_UI.q || '').trim().toLowerCase();
      return gfSort(GF.filter(function (x) {
        if (GF_UI.used ? !x.used : x.used) return false;
        if (GF_UI.cat !== 'all' && (x.cat || 'etc') !== GF_UI.cat) return false;
        if (q) {
          var hay = [x.brand, x.name, x.code, x.memo].join(' ').toLowerCase();
          if (hay.indexOf(q) < 0) return false;
        }
        return true;
      }));
    }

    /* --- 그리기 --- */
    var gfEsc = function (v) { return esc(v); };

    function gfCard(it) {
      var col = gfColor(it.brand);
      var dd = gfDDText(it);
      var value = it.type === 'amt'
        ? ('잔액 ' + fmtNum(it.balance == null ? it.amount : it.balance) + '원')
        : '교환권';
      var expTxt = it.exp ? '~' + it.exp.replace(/-/g, '.') : '만료일 없음';
      return '<article class="gfc' + (it.used ? ' used' : '') + '">' +
        '<div class="gfch" style="background:' + col + '">' +
          '<span class="gfcb">' + gfEsc(it.brand) + '</span>' +
          '<span class="gfce">' + gfEsc(expTxt) + '</span>' +
        '</div>' +
        '<div class="gfcbody">' +
          '<div class="gfctop">' +
            '<div style="min-width:0">' +
              '<span class="gfccat">' + gfEsc(GF_CAT[it.cat] || '기타') + '</span>' +
              '<b class="gfcname">' + gfEsc(it.name) + '</b>' +
            '</div>' +
            '<span class="gfdd' + (dd.k ? ' ' + dd.k : '') + '">' + dd.t + '</span>' +
          '</div>' +
          '<div class="gfcfoot">' +
            '<span class="gfcval">' + value + '</span>' +
            '<button class="gfopen" type="button" data-gfopen="' + it.id + '">' + (it.used ? '보기' : '쿠폰 열기') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }

    function gfRender() {
      var list = gfFiltered();
      var box = $('#gfList');
      if (!box) return;
      box.innerHTML = list.map(gfCard).join('');

      var st = gfStats();
      $('#gfSumAvail').textContent = st.n + '장 · ' + fmtNum(st.total) + '원';
      $('#gfSumSoon').textContent = st.soon + '장 임박';
      $('#gfSumSoonCard').classList.toggle('hot', st.soon > 0);

      var usedN = GF.filter(function (x) { return x.used; }).length;
      $('#gfUsedN').textContent = usedN;

      var av = $('#todayGiftAvail'); if (av) av.textContent = st.n + '장';
      var sn = $('#todayGiftSoon'); if (sn) sn.textContent = st.soon + '장';
      var sp = $('#todayGiftSoonPill'); if (sp) sp.classList.toggle('none', st.soon === 0);
      bubSet('gift', bubGift());

      var blank = $('#gfBlank');
      var none = GF.length === 0;
      blank.hidden = list.length > 0;
      $('#gfBlankTitle').textContent = none ? '아직 담긴 기프티콘이 없어요' : '조건에 맞는 기프티콘이 없어요';
      $('#gfBlankSub').textContent = none ? '사진만 찍어 두면 만료일을 챙겨 드려요' : '검색어나 필터를 바꿔 보세요';

      $$('#gfFilters [data-gfcat]').forEach(function (b) {
        var on = GF_UI.cat === b.getAttribute('data-gfcat');
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var ub = $('#gfFilters [data-gfused]');
      if (ub) {
        ub.classList.toggle('on', GF_UI.used);
        ub.setAttribute('aria-pressed', GF_UI.used ? 'true' : 'false');
      }
    }

    /* --- 모달 열기·닫기 (안드로이드 뒤로가기는 모달만 닫기) --- */
    function gfLock() {
      var open = !$('#gfSheet').hidden || !$('#gfView').hidden;
      document.body.style.overflow = open ? 'hidden' : '';
    }
    function gfOpenModal(el) {
      el.hidden = false;
      gfLock();
      if (GF_PUSH) return;
      try {
        history.pushState({ gfModal: 1 }, '', location.pathname + location.search + location.hash);
        GF_PUSH = true;
      } catch (e) { GF_PUSH = false; }
    }
    function gfCloseModals(fromPop) {
      var was = GF_PUSH;
      var a = $('#gfSheet'), b = $('#gfView');
      if (a) a.hidden = true;
      if (b) b.hidden = true;
      GF_EDIT = null; GF_VIEW_ID = null;
      gfLock();
      GF_PUSH = false;
      if (!was) return;
      if (fromPop !== true) { try { history.back(); } catch (e) {} }
    }
    window.addEventListener('popstate', function () {
      if (GF_PUSH) gfCloseModals(true);
    });

    /* --- 사진 800px JPEG --- */
    function gfShrink(file, cb) {
      var fr = new FileReader();
      fr.onload = function () {
        var img = new Image();
        img.onload = function () {
          var w = img.naturalWidth, h = img.naturalHeight, max = 800;
          if (w > max || h > max) {
            var r = Math.min(max / w, max / h);
            w = Math.round(w * r); h = Math.round(h * r);
          }
          var cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          var cx = cv.getContext('2d');
          cx.fillStyle = '#FFFFFF'; cx.fillRect(0, 0, w, h);
          cx.drawImage(img, 0, 0, w, h);
          try { cb(cv.toDataURL('image/jpeg', 0.72)); } catch (e) { cb(null); }
        };
        img.onerror = function () { cb(null); };
        img.src = fr.result;
      };
      fr.onerror = function () { cb(null); };
      fr.readAsDataURL(file);
    }

    /* --- 추가·수정 시트 --- */
    function gfPaintPhoto() {
      var img = $('#gfPhotoImg'), empty = $('#gfPhotoEmpty'), tools = $('#gfPhotoTools');
      if (GF_PHOTO) {
        img.src = GF_PHOTO; img.hidden = false; empty.hidden = true; tools.hidden = false;
      } else {
        img.removeAttribute('src'); img.hidden = true; empty.hidden = false; tools.hidden = true;
      }
    }
    function gfPaintType() {
      $$('#gfType [data-gftype]').forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-gftype') === GF_FORM_TYPE);
      });
      $('#gfAmountLabel').textContent = GF_FORM_TYPE === 'amt' ? '충전 금액(원)' : '금액(원)';
      $('#gfAmount').required = GF_FORM_TYPE === 'amt';
    }
    function gfPaintBrandChips() {
      var box = $('#gfBrandChips');
      if (!box) return;
      var html = GF_BRAND_CHIPS.map(function (b) {
        if (GF_CHIP_EDIT) {
          return '<span class="gfchiped"><span>' + gfEsc(b) + '</span>' +
            '<button type="button" class="gfcx" data-gfchipdel="' + gfEsc(b) + '" aria-label="' + gfEsc(b) + ' 빼기">×</button></span>';
        }
        return '<button type="button" data-gfbrand="' + gfEsc(b) + '">' + gfEsc(b) + '</button>';
      }).join('');
      if (GF_CHIP_EDIT && !GF_BRAND_CHIPS.length) {
        html = '<span class="gfchipempty">브랜드가 없어요 · ✏️ 편집에서 추가해 보세요</span>';
      }
      if (!GF_CHIP_EDIT && !GF_BRAND_CHIPS.length) {
        html = '<span class="gfchipempty">브랜드가 없어요</span>';
      }
      html += '<button type="button" class="gfchipedit" id="gfChipEdit" aria-pressed="' +
        (GF_CHIP_EDIT ? 'true' : 'false') + '">' + (GF_CHIP_EDIT ? '완료' : '✏️ 편집') + '</button>';
      box.innerHTML = html;
      box.classList.toggle('editing', GF_CHIP_EDIT);
      var ebox = $('#gfChipEditBox');
      if (ebox) {
        ebox.hidden = !GF_CHIP_EDIT;
        if (!GF_CHIP_EDIT) { var ni0 = $('#gfChipNew'); if (ni0) ni0.value = ''; }
      }
    }
    function gfOpenSheet(id) {
      GF_EDIT = id || null;
      var it = id ? GF.filter(function (x) { return x.id === id; })[0] : null;
      GF_FORM_TYPE = it ? it.type : 'ex';
      GF_PHOTO = it && it.img ? it.img : '';
      $('#gfFormTitle').textContent = it ? '기프티콘 수정' : '기프티콘 추가';
      $('#gfBrand').value = it ? it.brand : '';
      $('#gfName').value = it ? it.name : '';
      $('#gfCat').value = it ? (it.cat || 'etc') : 'cafe';
      $('#gfAmount').value = it && it.amount ? it.amount : '';
      $('#gfExp').value = it ? it.exp : '';
      $('#gfCode').value = it ? it.code : '';
      $('#gfMemo').value = it ? it.memo : '';
      $('#gfDel').hidden = !it;
      GF_CAT_MANUAL = !!it;
      gfPaintType();
      gfPaintPhoto();
      GF_CHIP_EDIT = false;
      gfPaintBrandChips();
      gfOpenModal($('#gfSheet'));
      var sc = $('#gfSheet .gfcard'); if (sc) sc.scrollTop = 0;
    }

    /* --- 쿠폰 열기 --- */
    function gfPaintView(it) {
      $('#gfvTop').style.background = gfColor(it.brand);
      $('#gfvBrand').textContent = it.brand;
      $('#gfvExp').textContent = it.exp ? '~' + it.exp.replace(/-/g, '.') : '만료일 없음';
      $('#gfvCat').textContent = GF_CAT[it.cat] || '기타';
      var dd = gfDDText(it), dEl = $('#gfvDday');
      dEl.textContent = dd.t;
      dEl.className = 'gfv-dday' + (dd.k ? ' ' + dd.k : '');
      $('#gfvName').textContent = it.name;

      if (it.img) {
        $('#gfvImg').src = it.img;
        $('#gfvImgWrap').hidden = false;
        $('#gfvImgNone').hidden = true;
      } else {
        $('#gfvImg').removeAttribute('src');
        $('#gfvImgWrap').hidden = true;
        $('#gfvImgNone').hidden = false;
      }

      var cb = $('#gfvCodeBox');
      if (it.code) {
        cb.classList.remove('none');
        $('#gfvCode').textContent = it.code;
      } else {
        cb.classList.add('none');
        $('#gfvCode').textContent = '쿠폰번호 없이 저장됨';
      }

      var bb = $('#gfvBalBox');
      if (it.type === 'amt') {
        bb.hidden = false;
        $('#gfvBal').textContent = fmtNum(it.balance == null ? it.amount : it.balance) + '원';
        $('#gfvBalInput').value = (it.balance == null ? it.amount : it.balance);
        $('#gfvHist').innerHTML = (it.hist || []).slice(-4).reverse().map(function (h) {
          var d = new Date(Number(h.t) || Date.now());
          return (d.getMonth() + 1) + '.' + d.getDate() + ' · ' + fmtNum(h.v) + '원';
        }).join(' · ');
      } else bb.hidden = true;

      var memo = $('#gfvMemo');
      memo.hidden = !it.memo;
      memo.textContent = it.memo;

      var used = $('#gfvUsed');
      used.hidden = !it.used;
      if (it.used) {
        var ud = new Date(Number(it.usedAt) || Date.now());
        used.textContent = '✔ ' + (ud.getMonth() + 1) + '월 ' + ud.getDate() + '일에 사용 완료했어요';
      }
      var ub = $('#gfvUse');
      ub.textContent = it.used ? '사용 완료 되돌리기' : '사용 완료 처리';
      ub.classList.toggle('undo', it.used);
    }
    function gfOpenView(id) {
      var it = GF.filter(function (x) { return x.id === id; })[0];
      if (!it) return;
      GF_VIEW_ID = id;
      gfPaintView(it);
      gfOpenModal($('#gfView'));
      var sv = $('#gfView .gfcard'); if (sv) sv.scrollTop = 0;
    }

    /* --- 복사 --- */
    function gfCopyOld(text) {
      try {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.top = '0'; ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch (e) { return false; }
    }
    function gfCopy(text) {
      function ok() { toast('쿠폰번호를 복사했어요'); }
      function fail() { toast('복사가 안 됐어요 · 길게 눌러 복사해 주세요'); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(ok).catch(function () { gfCopyOld(text) ? ok() : fail(); });
      } else { gfCopyOld(text) ? ok() : fail(); }
    }

    /* --- 백업·불러오기 --- */
    function gfExport() {
      if (!GF.length) { toast('내보낼 기프티콘이 없어요'); return; }
      try {
        var data = { app: 'haping-office', kind: 'gifticons', v: 1, exportedAt: new Date().toISOString(), items: GF };
        var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = '기프티콘보관함-' + todayKey().replace(/-/g, '') + '.json';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
        toast('백업 파일을 내려받았어요');
      } catch (e) { toast('백업 파일을 만들지 못했어요'); }
    }

    /* --- 이벤트 --- */
    function gfBind() {
      var pane = $('#pane-gift');
      if (!pane) return;

      pane.addEventListener('click', function (e) {
        var el;
        if ((el = e.target.closest('[data-gfopen]'))) { gfOpenView(el.getAttribute('data-gfopen')); return; }
        if ((el = e.target.closest('[data-gfcat]'))) {
          var c = el.getAttribute('data-gfcat');
          GF_UI.cat = (GF_UI.cat === c) ? 'all' : c;
          gfRender();
          return;
        }
        if ((el = e.target.closest('[data-gfused]'))) { GF_UI.used = !GF_UI.used; gfRender(); return; }
        if ((el = e.target.closest('[data-gfsort]'))) { toast('만료 임박한 순서로 보여 드려요'); return; }
        if (e.target.closest('[data-gfadd]')) { gfOpenSheet(null); return; }
      });

      $('#gfAdd').addEventListener('click', function () { gfOpenSheet(null); });

      $('#gfSearch').addEventListener('input', function () {
        GF_UI.q = this.value || '';
        gfRender();
      });

      /* 필터 칩을 두 번 누르면 카테고리 해제 */
      $$('[data-gfclose]').forEach(function (b) { b.addEventListener('click', function () { gfCloseModals(); }); });
      $$('[data-gfviewclose]').forEach(function (b) { b.addEventListener('click', function () { gfCloseModals(); }); });
      document.addEventListener('keydown', function (e) {
        if (e.key !== 'Escape') return;
        if (!$('#gfSheet').hidden || !$('#gfView').hidden) gfCloseModals();
      });

      /* 사진 */
      var fi = $('#gfPhotoInput');
      function pick() { try { fi.value = ''; fi.click(); } catch (e) {} }
      $('#gfPhotoPick').addEventListener('click', pick);
      $('#gfPhotoChange').addEventListener('click', pick);
      $('#gfPhotoDel').addEventListener('click', function () { GF_PHOTO = ''; gfPaintPhoto(); });
      fi.addEventListener('change', function () {
        var f = fi.files && fi.files[0];
        if (!f) return;
        if (!/^image\//.test(f.type)) { toast('사진 파일만 넣을 수 있어요'); return; }
        gfShrink(f, function (data) {
          if (!data) { toast('사진을 읽지 못했어요'); return; }
          GF_PHOTO = data;
          gfPaintPhoto();
        });
      });

      /* 브랜드 칩·종류 */
      $('#gfBrandChips').addEventListener('click', function (e) {
        if (e.target.closest('#gfChipEdit')) {
          GF_CHIP_EDIT = !GF_CHIP_EDIT;
          gfPaintBrandChips();
          if (GF_CHIP_EDIT) { var ni = $('#gfChipNew'); if (ni) ni.focus(); }
          return;
        }
        var del = e.target.closest('[data-gfchipdel]');
        if (del) {
          var gone = del.getAttribute('data-gfchipdel');
          GF_BRAND_CHIPS = GF_BRAND_CHIPS.filter(function (x) { return x !== gone; });
          gfmTombBrand(gone);
          gfSaveBrands(); gfPaintBrandChips();
          toast(gone + ' 브랜드를 뺐어요');
          return;
        }
        var b = e.target.closest('[data-gfbrand]');
        if (!b) return;
        var name = b.getAttribute('data-gfbrand');
        $('#gfBrand').value = name;
        GF_CAT_MANUAL = false;
        $('#gfCat').value = gfGuessCat(name, $('#gfName').value);
      });
      function gfAddBrand() {
        var el = $('#gfChipNew');
        if (!el) return;
        var name = String(el.value || '').replace(/\s+/g, ' ').trim().slice(0, 20);
        if (!name) { toast('브랜드 이름을 적어 주세요'); el.focus(); return; }
        var dup = GF_BRAND_CHIPS.some(function (x) { return x.toLowerCase() === name.toLowerCase(); });
        if (dup) { el.value = ''; toast('이미 있는 브랜드예요'); el.focus(); return; }
        if (GF_BRAND_CHIPS.length >= 30) { toast('브랜드는 30개까지 넣을 수 있어요'); return; }
        GF_BRAND_CHIPS = GF_BRAND_CHIPS.concat([name]);
        gfmTouchBrand(name);
        gfSaveBrands();
        el.value = '';
        gfPaintBrandChips();
        var ni2 = $('#gfChipNew'); if (ni2) ni2.focus();
        toast(name + ' 브랜드를 더했어요');
      }
      $('#gfChipAdd').addEventListener('click', gfAddBrand);
      $('#gfChipNew').addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.keyCode === 13) { e.preventDefault(); gfAddBrand(); }
      });
      $('#gfChipReset').addEventListener('click', function () {
        var before = GF_BRAND_CHIPS.slice();
        GF_BRAND_CHIPS = GF_BRAND_DEF.slice();
        var keep = {};
        GF_BRAND_CHIPS.forEach(function (n) { keep[n.toLowerCase()] = 1; });
        before.forEach(function (n) { if (!keep[n.toLowerCase()]) gfmTombBrand(n); });
        GF_BRAND_CHIPS.forEach(gfmTouchBrand);
        gfSaveBrands(); gfPaintBrandChips();
        toast('기본 브랜드로 되돌렸어요');
      });
      $('#gfType').addEventListener('click', function (e) {
        var b = e.target.closest('[data-gftype]');
        if (!b) return;
        GF_FORM_TYPE = b.getAttribute('data-gftype');
        gfPaintType();
      });
      function guessCat() {
        if (GF_CAT_MANUAL) return;
        $('#gfCat').value = gfGuessCat($('#gfBrand').value, $('#gfName').value);
      }
      $('#gfBrand').addEventListener('blur', guessCat);
      $('#gfName').addEventListener('blur', guessCat);
      $('#gfCat').addEventListener('change', function () { GF_CAT_MANUAL = true; });

      /* 저장 */
      $('#gfForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var brand = $('#gfBrand').value.trim();
        var name = $('#gfName').value.trim();
        var exp = $('#gfExp').value;
        var amount = Math.max(0, Math.round(Number($('#gfAmount').value) || 0));
        if (!brand) { toast('브랜드를 적어 주세요'); $('#gfBrand').focus(); return; }
        if (!name) { toast('상품명을 적어 주세요'); $('#gfName').focus(); return; }
        if (!exp) { toast('만료일을 골라 주세요'); $('#gfExp').focus(); return; }
        if (GF_FORM_TYPE === 'amt' && !amount) { toast('충전 금액을 적어 주세요'); $('#gfAmount').focus(); return; }

        var base = GF_EDIT ? GF.filter(function (x) { return x.id === GF_EDIT; })[0] : null;
        var ts = Date.now();
        var item = {
          id: base ? base.id : ('g' + ts.toString(36) + Math.random().toString(36).slice(2, 6)),
          brand: brand, name: name,
          cat: $('#gfCat').value || 'etc',
          type: GF_FORM_TYPE, amount: amount,
          balance: GF_FORM_TYPE === 'amt' ? Math.min(amount, base && base.type === 'amt' ? (Number(base.balance) || 0) : amount) : null,
          exp: exp,
          code: $('#gfCode').value.trim(),
          memo: $('#gfMemo').value.trim(),
          img: GF_PHOTO,
          used: base ? base.used : false,
          usedAt: base ? base.usedAt : null,
          hist: base ? (base.hist || []).slice() : [],
          c: base ? base.c : ts,
          u: ts
        };
        if (base && base.type === 'amt' && GF_FORM_TYPE === 'amt' && amount !== base.amount) {
          item.hist = item.hist.concat([{ t: ts, v: item.balance }]).slice(-12);
        }
        GF = base
          ? GF.map(function (x) { return x.id === base.id ? item : x; })
          : [item].concat(GF);
        if (!base) nnMarkOwn('gift', [item.id]);   /* 이 폰에서 담은 기프티콘은 알림 없이 */
        if (!gfPersist()) return;
        gfCloseModals();
        gfRender();
        toast(base ? '기프티콘을 고쳤어요' : '기프티콘을 담았어요 🎁');
      });

      /* 시트 안 삭제 */
      $('#gfDel').addEventListener('click', function () {
        if (!GF_EDIT) return;
        var it = GF.filter(function (x) { return x.id === GF_EDIT; })[0];
        if (!it) return;
        if (!window.confirm('이 기프티콘을 지울까요?')) return;
        GF = GF.filter(function (x) { return x.id !== it.id; });
        gfmTombItem(it.id);
        if (!gfPersist()) return;
        gfCloseModals();
        gfRender();
        toast('기프티콘을 지웠어요');
      });

      /* 쿠폰 열기 안 버튼 */
      $('#gfvCopy').addEventListener('click', function () {
        var it = GF.filter(function (x) { return x.id === GF_VIEW_ID; })[0];
        if (!it || !it.code) return;
        gfCopy(it.code);
      });
      $('#gfvBalSave').addEventListener('click', function () {
        var it = GF.filter(function (x) { return x.id === GF_VIEW_ID; })[0];
        if (!it) return;
        var v = Math.round(Number($('#gfvBalInput').value));
        if (!isFinite(v) || v < 0 || $('#gfvBalInput').value === '') { toast('남은 금액을 숫자로 적어 주세요'); return; }
        if (it.amount && v > it.amount) { toast('충전 금액보다 클 수 없어요'); return; }
        it.balance = v;
        it.u = Date.now();
        it.hist = (it.hist || []).concat([{ t: Date.now(), v: v }]).slice(-12);
        if (!gfPersist()) return;
        gfPaintView(it);
        gfRender();
        toast('잔액을 ' + fmtNum(v) + '원으로 고쳤어요');
      });
      $('#gfvBalInput').addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); $('#gfvBalSave').click(); }
      });
      $('#gfvUse').addEventListener('click', function () {
        var it = GF.filter(function (x) { return x.id === GF_VIEW_ID; })[0];
        if (!it) return;
        it.used = !it.used;
        it.usedAt = it.used ? Date.now() : null;
        it.u = Date.now();
        if (!gfPersist()) return;
        gfPaintView(it);
        gfRender();
        toast(it.used ? '사용 완료로 표시했어요' : '사용 완료를 되돌렸어요');
      });
      $('#gfvEdit').addEventListener('click', function () {
        var id = GF_VIEW_ID;
        if (!id) return;
        $('#gfView').hidden = true;
        gfOpenSheet(id);
      });
      $('#gfvDel').addEventListener('click', function () {
        var it = GF.filter(function (x) { return x.id === GF_VIEW_ID; })[0];
        if (!it) return;
        if (!window.confirm('이 기프티콘을 지울까요?')) return;
        GF = GF.filter(function (x) { return x.id !== it.id; });
        gfmTombItem(it.id);
        if (!gfPersist()) return;
        gfCloseModals();
        gfRender();
        toast('기프티콘을 지웠어요');
      });

      /* 백업·불러오기 */
      $('#gfBackup').addEventListener('click', gfExport);
      $('#gfExport').addEventListener('click', gfExport);
      $('#gfImport').addEventListener('click', function () { try { $('#gfImpFile').click(); } catch (e) {} });
      $('#gfImpFile').addEventListener('change', function (e) {
        var f = e.target.files && e.target.files[0];
        if (!f) return;
        var fr = new FileReader();
        fr.onload = function () {
          var items = [];
          try {
            var p = JSON.parse(String(fr.result || ''));
            var arr = Array.isArray(p) ? p : (p && Array.isArray(p.items) ? p.items : []);
            items = arr.map(gfNorm).filter(Boolean);
          } catch (err) { toast('백업 파일을 읽지 못했어요'); return; }
          if (!items.length) { toast('불러올 기프티콘이 없어요'); return; }
          if (!window.confirm(items.length + '장을 불러올까요? 같은 기프티콘은 덮어써요.')) return;
          items.forEach(function (n) {
            var at = -1;
            GF.forEach(function (x, k) { if (x.id === n.id) at = k; });
            if (at >= 0) GF[at] = n; else GF.unshift(n);
          });
          nnMarkOwn('gift', items.map(function (x) { return x.id; }));
          if (!gfPersist()) return;
          gfRender();
          toast(items.length + '장을 불러왔어요');
        };
        fr.onerror = function () { toast('백업 파일을 읽지 못했어요'); };
        fr.readAsText(f);
        e.target.value = '';
      });

      /* 🔐 부부 실시간 연동 */
      $('#gfSyncGo').addEventListener('click', function () { gfsAsk(true); });
      $('#gfSyncOff').addEventListener('click', gfsOff);
      $('#gfSyncForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var pw = $('#gfSyncPw').value;
        if (!pw) { gfsPaint('가족 암호를 적어 주세요'); $('#gfSyncPw').focus(); return; }
        gfsEnable(pw);
      });

      /* 기프티콘 탭을 열 때마다 D-day·요약 새로 그리기 */
      $$('.tab').forEach(function (b) {
        if (b.dataset.tab === 'gift') b.addEventListener('click', function () { gfRender(); });
      });
    }

    gfmLoad();
    gfLoad();
    nnGiftSync(GF, false);   /* 🔔 첫 로드 — 지금 있는 기프티콘을 '본 것'으로 기준 */
    gfBind();
    gfRender();
    gfsInit();
  })();

  /* ============================================================
     🖥️ 인앱 앱 뷰어 — 앱을 새 창이 아닌 비서실 안에서 열고, 뒤로가기로 돌아오기
     ============================================================ */
  (function () {
    var APPS = {
      family:  { name: '윤봄패밀리의 하루', url: 'https://laima0213-web.github.io/family-dashboard/' },
      budget:  { name: '우리집 가계부',     url: 'https://laima0213-web.github.io/my-budget/' },
      academy: { name: '학원 스케줄',       url: 'https://laima0213-web.github.io/academy-schedule/' },
      fridge:  { name: '밤의 서재',         url: 'https://laima0213-web.github.io/my-fridge/' },
      camping: { name: campLabel(),         url: CAMP_APP.url },
      vacation: { name: '슬기로운 겨울방학', url: 'https://laima0213-web.github.io/yunbom-agit/' }
    };

    var view = $('#appView'), bodyEl = $('#avBody'), titleEl = $('#avTitle'),
        extEl = $('#avExt'), loadEl = $('#avLoad'), backEl = $('#avBack');
    if (!view || !bodyEl || !titleEl) return;

    var OPEN = null;        /* 열린 앱 키 (없으면 null) */
    var PUSHED = false;     /* 우리가 history 칸을 하나 밀어 넣었는지 */
    var AV_SUB = false;     /* 앱이 '뒤로 갈 곳'이 있어 그 위에 한 층 더 쌓아 둔 상태 */
    var AV_WANT = false;    /* 앱이 마지막으로 알려 온 '뒤로 갈 곳 있음' */
    var AV_QUIET = false;   /* 우리가 쌓아 둔 층을 걷어내며 생긴 popstate 는 무시 */
    var CLOSING = false;    /* '← 비서실로'로 닫는 중 */
    var SCROLL = 0;         /* 돌아올 때 되돌릴 스크롤 위치 */
    var TIMER = null;
    var frame = null;

    function makeFrame() {
      var f = document.createElement('iframe');
      f.id = 'avFrame';
      f.className = 'avframe';
      f.title = '앱 화면';
      f.setAttribute('allow', 'autoplay; fullscreen; clipboard-write');
      f.addEventListener('load', function () {
        if (!OPEN) return;
        if (TIMER) { clearTimeout(TIMER); TIMER = null; }
        loadEl.classList.add('off');
        if (OPEN === 'vacation') vacTryOpen();   /* 로드되자마자 아지트 안 방학 화면으로 */
      });
      return f;
    }

    function clearHash() {
      try {
        if (location.hash.indexOf('#app-') === 0) {
          history.replaceState({ office: 1 }, '', location.pathname + location.search);
        }
      } catch (e) {}
    }

    /* 뷰어를 통째로 걷어 메모리·소리가 남지 않게 */
    function hide() {
      if (!OPEN) return;
      var closedKey = OPEN;
      OPEN = null;
      vacStop();
      PUSHED = false;
      AV_SUB = false;
      AV_WANT = false;
      AV_QUIET = false;
      CLOSING = false;
      if (TIMER) { clearTimeout(TIMER); TIMER = null; }
      if (frame) {
        var dead = frame;
        frame = null;
        try { dead.src = 'about:blank'; } catch (e) {}
        if (dead.parentNode) dead.parentNode.removeChild(dead);
      }
      view.hidden = true;
      document.body.classList.remove('avon');
      loadEl.classList.remove('off');
      window.scrollTo(0, SCROLL);
      try { nnAfterAppClose(closedKey); } catch (e) {}
    }

    function open(key, noPush) {
      var a = APPS[key];
      if (!a || OPEN) return;
      OPEN = key;
      SCROLL = window.pageYOffset || 0;
      titleEl.textContent = a.name;
      extEl.href = a.url;
      frame = makeFrame();
      frame.src = a.url;
      bodyEl.insertBefore(frame, loadEl);
      view.hidden = false;
      document.body.classList.add('avon');
      window.scrollTo(0, 0);
      loadEl.classList.remove('off');
      TIMER = setTimeout(function () { loadEl.classList.add('off'); }, 9000);  /* 느릴 때도 화면은 비우기 */
      PUSHED = false;
      AV_SUB = false;
      AV_WANT = false;
      AV_QUIET = false;
      CLOSING = false;
      if (key === 'vacation') VAC_TIMER = setInterval(vacTryOpen, 300);
      if (noPush) return;
      try { history.pushState({ officeApp: key }, '', '#app-' + key); PUSHED = true; }
      catch (e) { PUSHED = false; }
    }

    /* ✨ 슬기로운 겨울방학 — 윤·봄 비밀 아지트(같은 주소 laima0213-web.github.io) 안의 방학 화면
       (#vvView)을 iframe 안에서 바로 열어 줍니다. 아지트가 처음이면 이름 고르기·가족 암호 문이
       먼저 뜨므로 그 문이 닫히고 아이가 정해지면 그때 열고, 주소가 달라 못 열면 조용히 지나갑니다. */
    var VAC_TIMER = null;
    function vacTryOpen() {
      if (OPEN !== 'vacation' || !frame || !frame.contentWindow) return;
      var w = frame.contentWindow, opened = false;
      try {
        if (!w.VACA || !w.S || !w.document) return;          /* 아지트 스크립트가 아직 안 붙었을 때 */
        var st = w.VACA.state ? w.VACA.state() : null;
        if (st && st.open) opened = true;
        else {
          var gate = w.document.getElementById('gate');
          if (gate && gate.classList.contains('on')) return;  /* 이름 고르기·가족 암호 문이 먼저 */
          if (!w.S.who) return;
          /* 아지트가 자기 히스토리 칸을 쌓으면 뒤로가기가 한 번에 비서실로 오지 못하므로,
             뷰어 안에서는 히스토리 한 칸은 비서실 것 하나만 씁니다 */
          try { w.histPush = function () {}; w.histDrop = function () {}; } catch (e2) {}
          w.VACA.open();
          opened = true;
        }
      } catch (e) { opened = false; }
      if (opened) vacStop();
    }
    function vacStop() {
      if (VAC_TIMER) { clearInterval(VAC_TIMER); VAC_TIMER = null; }
    }

    /* 앱 안쪽에서 한 단계 더 들어갔을 때(시트·카드 상세·다른 탭) 그 위로 history 칸을 하나 더 쌓고,
       뒤로가기가 오면 앱을 닫지 않고 앱에게 { type:'av_back' } 을 넘깁니다.
       앱이 더 갈 곳이 없다고 하면 쌓아 둔 칸을 조용히 걷어내, 다음 뒤로가기 한 번에 비서실로 나옵니다. */
    function postToFrame(msg) {
      try { if (frame && frame.contentWindow) frame.contentWindow.postMessage(msg, '*'); } catch (e) {}
    }

    function avDropSub() {
      if (!AV_SUB) return;
      AV_SUB = false;
      AV_QUIET = true;
      try { history.back(); } catch (e) { AV_QUIET = false; return; }
      setTimeout(function () { AV_QUIET = false; }, 1000);
    }

    function avSubSet(on) {
      AV_WANT = !!on;
      if (!on) { avDropSub(); return; }
      if (AV_SUB) return;
      /* 앱이 뒤로가기를 처리한 직후 브라우저가 popstate 를 마무리할 틈을 조금 둡니다 */
      setTimeout(function () {
        if (!OPEN || !AV_WANT || AV_SUB) return;
        try { history.pushState({ officeApp: OPEN, avSub: 1 }, '', '#app-' + OPEN); AV_SUB = true; } catch (e) {}
      }, 30);
    }

    window.addEventListener('message', function (e) {
      if (!OPEN || !frame || (e.source && e.source !== frame.contentWindow)) return;
      var d = e.data;
      if (!d || d.type !== 'av_sub') return;
      avSubSet(!!d.active);
    });

    /* '← 비서실로' — 어느 단계에 있든 즉시 비서실로.
       앱이 쌓아 둔 층(avSub)이 있으면 한 칸씩 더 되돌려 정확히 원래 칸으로 돌아옵니다. */
    function backToOffice() {
      if (!OPEN) return;
      if (!PUSHED && !AV_SUB) { hide(); clearHash(); return; }
      CLOSING = true;
      AV_WANT = false;
      AV_QUIET = false;
      try { history.back(); } catch (e) { CLOSING = false; hide(); clearHash(); return; }
      /* popstate가 오지 않는 경우의 안전판 */
      setTimeout(function () { if (OPEN && CLOSING) { CLOSING = false; PUSHED = false; AV_SUB = false; hide(); clearHash(); } }, 800);
    }

    window.addEventListener('popstate', function (e) {
      if (!OPEN) return;
      if (CLOSING) {
        /* 방금 앱이 쌓아 둔 층을 걷어냈으면 원래 칸까지 한 번 더 */
        if (AV_SUB) {
          AV_SUB = false;
          try { history.back(); return; } catch (err) {}
        }
        CLOSING = false;
        PUSHED = false;
        hide();
        clearHash();
        return;
      }
      if (AV_QUIET) { AV_QUIET = false; return; }     /* 우리가 걷어낸 층 — 화면은 그대로 */
      if (AV_SUB) {                                   /* 앱이 쌓아 둔 층 — 앱에게 뒤로가기를 넘김 */
        AV_SUB = false;
        AV_WANT = false;
        postToFrame({ type: 'av_back' });
        return;
      }
      PUSHED = false;
      hide();
    });

    $$('[data-app]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        open(b.dataset.app);
      });
    });

    if (backEl) backEl.addEventListener('click', backToOffice);

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && OPEN) backToOffice();
    });

    /* 주소에 #app-family 처럼 남아 있으면 새로고침해도 그 앱으로 */
    var m = /^#app-(family|budget|academy|fridge|camping|vacation)$/.exec(location.hash || '');
    if (m) open(m[1], true);
  })();

  /* ============================================================
     🔠 글씨체 · 크기 바꾸기 — 여기서 고르면 7개 앱 전체가 같이 바뀜
     ============================================================ */
  (function () {
    var HF = window.HapingFont;
    var btn = $('#fontBtn'), sheet = $('#fontSheet');
    if (!HF || !btn || !sheet) return;
    var fontsBox = $('#fnFonts'), sizesBox = $('#fnSizes');
    var FN_PUSHED = false;

    function paint() {
      var cur = HF.get();
      fontsBox.innerHTML = HF.FONTS.map(function (f) {
        return '<button type="button" class="fncard' + (f.key === cur.family ? ' on' : '') + '" data-fnfont="' + f.key + '">' +
          '<span class="fnn" data-hp-keep style="--hp-keep:\'' + f.face + '\'">' + esc(f.name) + '</span>' +
          '<span class="fnd">' + esc(f.note) + '</span>' +
          (f.key === cur.family ? '<span class="fnchk">✓ 쓰는 중</span>' : '') +
          '</button>';
      }).join('');
      sizesBox.innerHTML = HF.SCALES.map(function (s) {
        var nm = s === 90 ? '작게' : s === 100 ? '보통' : s === 110 ? '크게' : '아주 크게';
        return '<button type="button" class="fnsize' + (s === cur.scale ? ' on' : '') + '" data-fnscale="' + s + '">' +
          '<b>' + nm + '</b><span>' + s + '%</span></button>';
      }).join('');
    }

    function open() {
      paint();
      sheet.hidden = false;
      document.body.style.overflow = 'hidden';
      if (FN_PUSHED) return;
      try {
        history.pushState({ fnSheet: 1 }, '', location.pathname + location.search + location.hash);
        FN_PUSHED = true;
      } catch (e) { FN_PUSHED = false; }
    }
    function close(fromPop) {
      var wasOpen = !sheet.hidden;
      sheet.hidden = true;
      document.body.style.overflow = '';
      if (!FN_PUSHED) return;
      FN_PUSHED = false;
      if (fromPop !== true && wasOpen) { try { history.back(); } catch (e) {} }
    }

    btn.addEventListener('click', open);
    $$('[data-fnclose]').forEach(function (b) {
      b.addEventListener('click', function () { close(false); });
    });
    $('#fnApply').addEventListener('click', function () {
      close(false);
      toast('글씨를 바꿨어요 · 7개 앱 모두 🤍');
    });
    fontsBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fnfont]');
      if (!b) return;
      HF.set(b.getAttribute('data-fnfont'), HF.get().scale);
      paint();
    });
    sizesBox.addEventListener('click', function (e) {
      var b = e.target.closest('[data-fnscale]');
      if (!b) return;
      HF.set(HF.get().family, Number(b.getAttribute('data-fnscale')));
      paint();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sheet.hidden) close(false);
    });
    window.addEventListener('popstate', function () { if (FN_PUSHED) close(true); });
  })();

  /* ============================================================
     📏 키 · 몸무게 — 성장 기록 인앱 뷰 (v80 · 수치 라벨 8.2px 점 옆 밀착 · 2층 가운데 벽 딥그린 눈금 · X축 만 나이 1살 간격)
     · Firebase 전용 잏 경로 homes/6013b071e038aa90/office_growth/{k1|k2}/{recordId}
     · 저장 항목: { date:'YYYY-MM-DD', h:키(cm) | 없음, w:몸무게(kg) | 없음, u:수정시각 }
     · 부부 실시간 연동(on('value')) — 다른 폰에서 넣어도 바로 그려집니다
     ============================================================ */
  (function () {
    var view = $('#growthView'), bodyEl = $('#grBody'), sheet = $('#grSheet');
    if (!view || !bodyEl || !sheet) return;
    var GR_PATH = ROOT + '/office_growth';
    var GR_LS = 'haping_office_growth_v1';
    var KIDS = [
      { id: 'k1', name: '윤', color: '#2BB6A3', dark: '#1A9C8B' },
      { id: 'k2', name: '봄', color: '#F28B7D', dark: '#E2735F' }
    ];
    var KID = {};
    KIDS.forEach(function (k) { KID[k.id] = k; });
    var data = { k1: {}, k2: {} };      /* office_growth 와 같은 모양 */
    var state = { who: 'all', metric: 'h' };
    var OPEN = false, PUSHED = false, SHEET_PUSHED = false;
    var EDIT = null;                    /* 수정 중인 기록 { kid, id } */
    var FORM_KID = 'k1';
    var ref = null;
    var delTimer = null;
    var lastW = 0, winTimer = null;

    /* ---------- 도우미 ---------- */
    function num(v) {
      if (v === null || v === undefined || v === '') return null;
      var n = Number(v);
      return isFinite(n) ? n : null;
    }
    function normRec(id, r) {
      if (!r || typeof r !== 'object') return null;
      var d = String(r.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return null;
      var h = num(r.h), w = num(r.w);
      if (h === null && w === null) return null;
      return {
        id: String(id), date: d,
        h: h === null ? null : Math.round(h * 10) / 10,
        w: w === null ? null : Math.round(w * 10) / 10,
        u: Number(r.u) || 0
      };
    }
    function plain(r) {
      var o = { date: r.date, u: r.u };
      if (r.h != null) o.h = r.h;
      if (r.w != null) o.w = r.w;
      return o;
    }
    function fmt1(n) { return (Math.round(Number(n) * 10) / 10).toFixed(1); }
    function fmtYY(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s); return m ? m[1].slice(2) + '.' + (+m[2]) + '.' + (+m[3]) : s; }
    function fmtTick(t) { return Math.abs(t - Math.round(t)) < 1e-9 ? String(Math.round(t)) : t.toFixed(1); }
    /* 생일 → 실제 날짜를 출생일 기준 연속 만 나이(세)로 환산 (1살 간격 X축 · v79) */
    var DOB = { k1: { y: 2015, m: 2, d: 13 }, k2: { y: 2018, m: 7, d: 28 } };
    var YEAR_MS = 365.2425 * 86400000;
    function dateMs(s) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
      return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
    }
    function ageOf(kid, date) {
      var b = DOB[kid], t = dateMs(date), t0 = b ? Date.UTC(b.y, b.m - 1, b.d) : null;
      return (t === null || t0 === null) ? 0 : (t - t0) / YEAR_MS;
    }
    function monthsOf(kid, date) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), b = DOB[kid];
      if (!m || !b) return 0;
      var n = (+m[1] - b.y) * 12 + (+m[2] - b.m);
      if (+m[3] < b.d) n -= 1;
      return Math.max(0, n);
    }
    function list(kid) {
      var m = data[kid] || {};
      return Object.keys(m).map(function (id) { return m[id]; }).sort(function (a, b) {
        if (a.date !== b.date) return a.date < b.date ? -1 : 1;
        return (a.u || 0) - (b.u || 0);
      });
    }

    /* ---------- 이 폰 저장 + 가족 앱 실시간 ---------- */
    function loadLocal() {
      try {
        var raw = JSON.parse(localStorage.getItem(GR_LS) || 'null');
        if (!raw || typeof raw !== 'object') return;
        ['k1', 'k2'].forEach(function (k) {
          var m = raw[k] || {};
          Object.keys(m).forEach(function (id) { var n = normRec(id, m[id]); if (n) data[k][id] = n; });
        });
      } catch (e) {}
    }
    function saveLocal() {
      try {
        var o = { k1: {}, k2: {} };
        ['k1', 'k2'].forEach(function (k) {
          Object.keys(data[k] || {}).forEach(function (id) { o[k][id] = plain(data[k][id]); });
        });
        localStorage.setItem(GR_LS, JSON.stringify(o));
      } catch (e) {}
    }
    function attach() {
      if (ref || !signedIn || !db) return;
      try {
        ref = db.ref(GR_PATH);
        ref.on('value', function (snap) {
          var v = snap.val() || {};
          var next = { k1: {}, k2: {} };
          ['k1', 'k2'].forEach(function (k) {
            var m = (v && v[k]) || {};
            Object.keys(m).forEach(function (id) { var n = normRec(id, m[id]); if (n) next[k][id] = n; });
          });
          data = next;
          saveLocal();
          render();
        }, function () {});
      } catch (e) { ref = null; }
    }
    function push(kid, rec) {
      if (!signedIn || !db) { paintNote(); return; }
      try {
        db.ref(GR_PATH + '/' + kid + '/' + rec.id).set(plain(rec)).catch(function () {
          toast('가족 앱에 올리지 못했어요 · 이 폰에만 저장했어요');
        });
      } catch (e) {}
    }
    function removeRemote(kid, id) {
      if (!signedIn || !db) return;
      try { db.ref(GR_PATH + '/' + kid + '/' + id).remove().catch(function () {}); } catch (e) {}
    }

    /* ---------- 그리기 ---------- */
    function paintNote() {
      var el = $('#grNote');
      if (!el) return;
      var ok = !!(signedIn && db);
      el.hidden = ok;
      el.textContent = ok ? '' : '지금은 이 폰에만 저장돼요 · 요약 탭에서 가족 암호로 연결하면 부부가 함께 저장하고 실시간으로 봐요';
    }
    function paintFilters() {
      $$('#grFilters [data-grwho]').forEach(function (b) {
        var on = b.getAttribute('data-grwho') === state.who;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function paintMetric() {
      $$('#grMetric [data-grmetric]').forEach(function (b) {
        var on = b.getAttribute('data-grmetric') === state.metric;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function paintWho() {
      $$('#grWho [data-grwho]').forEach(function (b) {
        var on = b.getAttribute('data-grwho') === FORM_KID;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }

    function renderSummary() {
      var ids = state.who === 'all' ? ['k1', 'k2'] : [state.who];
      var box = $('#grSum');
      box.className = 'grsum' + (ids.length === 1 ? ' one' : '');
      box.innerHTML = ids.map(function (kid) {
        var k = KID[kid], arr = list(kid);
        var hs = arr.filter(function (r) { return r.h != null; });
        var ws = arr.filter(function (r) { return r.w != null; });
        var lh = hs[hs.length - 1], ph = hs[hs.length - 2], lw = ws[ws.length - 1];
        var h = '<div class="grcard grsum-card"><div class="grsum-name"><i class="grdot" style="background:' + k.color + '"></i>' + esc(k.name) + '</div>';
        if (!hs.length && !ws.length) return h + '<div class="grsum-wait">첫 기록 대기</div></div>';
        h += '<div class="grsum-h">';
        if (lh) {
          h += '<b>' + fmt1(lh.h) + '</b><i>cm</i>';
          if (ph) {
            var d = Math.round((lh.h - ph.h) * 10) / 10;
            h += '<span class="grsum-d" style="color:' + k.dark + '">(' + (d > 0 ? '+' : '') + (d === 0 ? '0.0' : fmt1(d)) + ')</span>';
          }
        } else {
          h += '<b>–</b><i>cm</i>';
        }
        h += '</div><div class="grsum-w">' + (lw ? fmt1(lw.w) + ' kg' : '– kg') + '</div></div>';
        return h;
      }).join('');
    }

    function niceTicks(lo, hi) {
      var span = hi - lo, raw = span / 4;
      var mag = Math.pow(10, Math.floor(Math.log10(raw)));
      var n = raw / mag, step;
      if (n <= 1.2) step = 1 * mag;
      else if (n <= 2.2) step = 2 * mag;
      else if (n <= 3) step = 2.5 * mag;
      else if (n <= 5.5) step = 5 * mag;
      else step = 10 * mag;
      if (step < 0.5) step = 0.5;
      var t0 = Math.floor(lo / step + 1e-9) * step, t1 = Math.ceil(hi / step - 1e-9) * step;
      if (t1 - t0 > step * 6) {
        step *= 2;
        t0 = Math.floor(lo / step + 1e-9) * step;
        t1 = Math.ceil(hi / step - 1e-9) * step;
      }
      var out = [];
      for (var v = t0; v <= t1 + step * 1e-6; v += step) out.push(Math.round(v * 100) / 100);
      return out;
    }

    function renderChart(force) {
      var box = $('#grChart');
      if (!box) return;
      var W = Math.round(box.clientWidth || 0);
      if (!W) W = 330;
      if (!force && W === lastW) return;
      lastW = W;
      var metric = state.metric;
      var kids = state.who === 'all' ? ['k1', 'k2'] : [state.who];
      var series = [];
      kids.forEach(function (kid) {
        var pts = list(kid).filter(function (r) { return r[metric] != null; }).map(function (r) {
          return { date: r.date, v: r[metric], age: ageOf(kid, r.date) };
        });
        pts.sort(function (a, b) { return a.age - b.age; });
        series.push({ kid: kid, pts: pts });
      });
      $('#grLegend').innerHTML = series.filter(function (s) { return s.pts.length; }).map(function (s) {
        var k = KID[s.kid];
        return '<span><i style="background:' + k.color + '"></i>' + esc(k.name) + '</span>';
      }).join('');
      var total = 0;
      series.forEach(function (s) { total += s.pts.length; });
      if (!total) {
        box.innerHTML = '<div class="gr-empty"><b>아직 ' + (metric === 'h' ? '키' : '몸무게') + ' 기록이 없어요</b>＋ 기록을 눌러 첫 기록을 남겨 보세요</div>';
        return;
      }

      /* X축: 만 나이(세) — 실제 날짜를 출생일 기준 나이로 환산, 정수 1살 간격 눈금 · 세로 점선 격자 */
      var minAge = Infinity, maxAge = -Infinity;
      series.forEach(function (s) { s.pts.forEach(function (p) { if (p.age < minAge) minAge = p.age; if (p.age > maxAge) maxAge = p.age; }); });
      var a0 = Math.floor(minAge + 1e-6), a1 = Math.ceil(maxAge - 1e-6);
      if (a1 <= a0) a1 = a0 + 1;
      var ages = [];
      for (var av = a0; av <= a1; av++) ages.push(av);

      var H = 244;
      var padL = 46, padR = 30, padT = 30, padB = 40;
      var plotW = W - padL - padR, plotH = H - padT - padB;
      var vals = [];
      series.forEach(function (s) { s.pts.forEach(function (p) { vals.push(p.v); }); });
      var lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
      var minSpan = metric === 'h' ? 6 : 3;
      if (hi - lo < minSpan) {
        var mid = (lo + hi) / 2, half = metric === 'h' ? 4 : 2.5;
        lo = mid - half; hi = mid + half;
      }
      var ticks = niceTicks(lo, hi);
      lo = ticks[0]; hi = ticks[ticks.length - 1];
      function X(age) { return padL + plotW * (age - a0) / (a1 - a0); }
      function Y(v) { return padT + plotH * (1 - (v - lo) / (hi - lo)); }
      var fs = (ages.length > 8 || W < 315) ? 9.5 : 10.5;
      var baseY = padT + plotH;
      var s = '<svg class="gr-chart" viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + (metric === 'h' ? '키' : '몸무게') + ' 나이별 성장 그래프">';

      /* ① Y축 — 왼쪽 위 단위 (cm)/(kg) · 가로 점선 눈금 + 숫자 라벨 */
      s += '<text x="6" y="' + (padT - 13) + '" text-anchor="start" font-size="10" fill="#9AA49E">(' + (metric === 'h' ? 'cm' : 'kg') + ')</text>';
      ticks.forEach(function (t) {
        var y = Y(t);
        s += '<line x1="' + padL + '" y1="' + y.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + y.toFixed(1) + '" stroke="#E6E0D6" stroke-width="1" stroke-dasharray="3 4"/>';
        s += '<text x="' + (padL - 7) + '" y="' + (y + 3.5).toFixed(1) + '" text-anchor="end" font-size="10" fill="#9AA49E">' + fmtTick(t) + '</text>';
      });
      /* ② X축 — 1살 간격 세로 점선 격자 + 정수 나이 라벨 · 오른쪽 끝 (세) */
      var txY = baseY + 17;
      ages.forEach(function (a) {
        var x = X(a);
        s += '<line x1="' + x.toFixed(1) + '" y1="' + padT + '" x2="' + x.toFixed(1) + '" y2="' + baseY + '" stroke="#EAE4DA" stroke-width="1" stroke-dasharray="2 5"/>';
        s += '<text x="' + x.toFixed(1) + '" y="' + txY + '" text-anchor="middle" font-size="' + fs + '" fill="#7A8680">' + a + '</text>';
      });
      s += '<text x="' + (W - 5) + '" y="' + txY + '" text-anchor="end" font-size="' + (fs - 0.5) + '" fill="#9AA49E">(세)</text>';
      /* ③ 바닥 기준선 */
      s += '<line x1="' + padL + '" y1="' + baseY.toFixed(1) + '" x2="' + (W - padR) + '" y2="' + baseY.toFixed(1) + '" stroke="#DCD5C9" stroke-width="1"/>';

      /* ④ 선 · 점 — 실제 나이 위치에 찍어 쭉 잇기 */
      series.forEach(function (ser) {
        if (!ser.pts.length) return;
        var k = KID[ser.kid];
        var pts = ser.pts.map(function (p) { return { x: X(p.age), y: Y(p.v), v: p.v }; });
        ser.xy = pts;
        if (pts.length >= 2) {
          s += '<polyline fill="none" stroke="' + k.color + '" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" points="' +
            pts.map(function (p) { return p.x.toFixed(1) + ',' + p.y.toFixed(1); }).join(' ') + '"/>';
        }
        pts.forEach(function (p, idx) {
          var last = idx === pts.length - 1;
          s += '<circle cx="' + p.x.toFixed(1) + '" cy="' + p.y.toFixed(1) + '" r="' + (last ? 4.4 : 3.8) + '" fill="' + k.color + '" stroke="#FFFFFF" stroke-width="1.8"/>';
        });
      });

      /* ⑤ 수치 라벨(v80) — 작고 단정한 8.2px · 자기 점 바로 옆에 바짝(위/아래/좌우/대각선 후보 중 거리 최소 + 겹침 0 우선)
         · 점 색의 다크 톤 + 얇은 흰 외곽선(2.5px)으로 격자선 위에서도 또렷하게
         · 축·선·점을 먼저 그려 넣고 실제 글꼴로 라벨 폭·높이를 잰 뒤(getBBox) 배치 */
      var lfs = 8.2;                         /* v79 11px → 8.2px (약 75%) */
      var dotBoxes = [];
      series.forEach(function (ser) {
        var arr = ser.xy || [];
        arr.forEach(function (p, idx) {
          var rr = (idx === arr.length - 1 ? 4.4 : 3.8) + 0.9 + 0.45;
          dotBoxes.push({ l: p.x - rr, r: p.x + rr, t: p.y - rr, b: p.y + rr });
        });
      });
      function gapArea(bb, labs) {
        var pen = 0, q, o, ix, iy, M = 0.8;   /* 라벨끼리 최소 0.8px 숨통 */
        for (q = 0; q < labs.length; q++) {
          o = labs[q];
          ix = Math.min(bb.r, o.r) - Math.max(bb.l, o.l) + M;
          iy = Math.min(bb.b, o.b) - Math.max(bb.t, o.t) + M;
          if (ix > 0 && iy > 0) pen += ix * iy;
        }
        for (q = 0; q < dotBoxes.length; q++) {
          o = dotBoxes[q];
          ix = Math.min(bb.r, o.r) - Math.max(bb.l, o.l);
          iy = Math.min(bb.b, o.b) - Math.max(bb.t, o.t);
          if (ix > 0 && iy > 0) pen += ix * iy * 1.6;
        }
        return pen;
      }
      s += '</svg>';
      box.innerHTML = s;
      var svgEl = box.querySelector('svg');
      var measCache = {};
      function measureLabel(txt) {
        if (measCache[txt]) return measCache[txt];
        var t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        t.setAttribute('x', '0'); t.setAttribute('y', '0');
        t.setAttribute('text-anchor', 'middle');
        t.setAttribute('font-size', lfs); t.setAttribute('font-weight', '700');
        t.setAttribute('visibility', 'hidden');
        t.textContent = txt;
        svgEl.appendChild(t);
        var b = t.getBBox();
        svgEl.removeChild(t);
        var m = { w: b.width, h: b.height, asc: -b.y, desc: b.y + b.height };
        measCache[txt] = m;
        return m;
      }
      var items = [], itemNo = 0;
      series.forEach(function (ser) {
        if (!ser.pts.length) return;
        var k = KID[ser.kid], arr = ser.xy || [];
        arr.forEach(function (p, idx) {
          var txt = fmt1(p.v), m = measureLabel(txt);
          items.push({
            no: itemNo++, k: k, p: p, txt: txt,
            tw: m.w + 0.4, lh: m.h + 0.3,
            baseOff: (m.asc - m.desc) / 2,
            last: idx === arr.length - 1
          });
        });
      });
      function candsFor(it) {
        var p = it.p, tw = it.tw, lth = it.lh;
        var rE = (it.last ? 4.4 : 3.8) + 0.9 + 0.55;   /* 점 테두리 바깥 + 살짝 띄움 */
        var vC = rE + lth / 2, dxC = rE + tw / 2;
        var minCX = padL - 4 + tw / 2, maxCX = W - 5 - tw / 2;
        var minCY = 2 + lth / 2, maxCY = baseY + 5 - lth / 2;   /* 바닥 점은 축선을 살짝 넘어 아래로도 허용 */
        var out = [];
        function add(cx, cy) {
          cx = Math.min(Math.max(cx, minCX), maxCX);
          cy = Math.min(Math.max(cy, minCY), maxCY);
          var dx = cx - p.x, dy = cy - p.y;
          out.push({ x: cx, y: cy, d: Math.sqrt(dx * dx + dy * dy), bb: { l: cx - tw / 2, r: cx + tw / 2, t: cy - lth / 2, b: cy + lth / 2 } });
        }
        var SL = [0, -3.5, 3.5, -6.5, 6.5, -9.5, 9.5, -12.5, 12.5];
        SL.forEach(function (sx) { add(p.x + sx, p.y - vC); });   /* 바로 위 (대각선 밀착 포함) */
        SL.forEach(function (sx) { add(p.x + sx, p.y + vC); });   /* 바로 아래 */
        [0, -3.5, 3.5, -7, 7, -10, 10].forEach(function (sy) {
          add(p.x - dxC, p.y + sy); add(p.x + dxC, p.y + sy);     /* 바로 왼쪽 · 오른쪽 */
        });
        [lth + 2.5, lth * 2 + 5].forEach(function (ex) {          /* 한 줄 더 멀리 (막혔을 때만) */
          [0, -7, 7, -13, 13].forEach(function (sx) {
            add(p.x + sx, p.y - vC - ex); add(p.x + sx, p.y + vC + ex);
          });
        });
        [tw * 0.5, tw * 1.05].forEach(function (ex) {
          [0, -8, 8].forEach(function (sy) { add(p.x - dxC - ex, p.y + sy); add(p.x + dxC + ex, p.y + sy); });
        });
        out.sort(function (a, b) { return a.d - b.d; });
        return out;
      }
      function layout(order) {
        var placed = [], res = [], totPen = 0, maxD = 0, sumD = 0;
        order.forEach(function (it) {
          var cs = it.cands || (it.cands = candsFor(it));
          var best = null, bestPen = Infinity;
          for (var i = 0; i < cs.length; i++) {
            var c = cs[i], pen = gapArea(c.bb, placed);
            if (pen === 0) { best = c; bestPen = 0; break; }
            if (pen < bestPen - 1e-6) { bestPen = pen; best = c; }
          }
          placed.push(best.bb);
          res.push({ it: it, x: best.x, y: best.y, d: best.d });
          totPen += bestPen;
          if (best.d > maxD) maxD = best.d;
          sumD += best.d;
        });
        return { res: res, totPen: totPen, maxD: maxD, sumD: sumD };
      }
      /* 점이 몰린 순서·좌우 순서 등 여러 순서로 놓아 보고 (겹침 0 → 최대 거리 → 거리 합) 가장 좋은 배치를 고름 */
      function crowdOf(it) {
        var n = 0;
        items.forEach(function (o) {
          if (o === it) return;
          var dx = o.p.x - it.p.x, dy = o.p.y - it.p.y;
          if (dx * dx + dy * dy < 24 * 24) n++;
        });
        return n;
      }
      var byX = items.slice().sort(function (a, b) { return a.p.x - b.p.x; });
      var byCrowd = items.slice().sort(function (a, b) { return (crowdOf(b) - crowdOf(a)) || (a.p.x - b.p.x); });
      var orders = [items.slice(), byX, byX.slice().reverse(), byCrowd, byCrowd.slice().reverse()];
      var bestLay = null;
      orders.forEach(function (o) {
        var lay = layout(o);
        if (!bestLay || lay.totPen < bestLay.totPen - 1e-6 ||
            (Math.abs(lay.totPen - bestLay.totPen) <= 1e-6 && (lay.maxD < bestLay.maxD - 0.05 ||
            (Math.abs(lay.maxD - bestLay.maxD) <= 0.05 && lay.sumD < bestLay.sumD)))) bestLay = lay;
      });
      var outRes = bestLay.res.slice().sort(function (a, b) { return a.it.no - b.it.no; });
      var labHtml = '';
      outRes.forEach(function (r) {
        labHtml += '<text x="' + r.x.toFixed(1) + '" y="' + (r.y + r.it.baseOff).toFixed(1) + '" text-anchor="middle" font-size="' + lfs + '" font-weight="700" fill="' + r.it.k.dark + '" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round" paint-order="stroke">' + r.it.txt + '</text>';
      });
      if (labHtml) svgEl.insertAdjacentHTML('beforeend', labHtml);
    }

    function renderList() {
      var kids = state.who === 'all' ? ['k1', 'k2'] : [state.who];
      var rows = [];
      kids.forEach(function (kid) { list(kid).forEach(function (r) { rows.push({ kid: kid, r: r }); }); });
      rows.sort(function (a, b) {
        if (a.r.date !== b.r.date) return a.r.date < b.r.date ? 1 : -1;
        return (b.r.u || 0) - (a.r.u || 0);
      });
      var el = $('#grList');
      if (!rows.length) {
        el.innerHTML = '<div class="grlist-empty">아직 기록이 없어요 · ＋ 기록으로 남겨 보세요</div>';
        return;
      }
      el.innerHTML = rows.map(function (x) {
        var k = KID[x.kid], r = x.r, parts = [];
        if (r.h != null) parts.push('<span class="grrow-v">' + fmt1(r.h) + ' cm</span>');
        if (r.w != null) parts.push('<span class="grrow-v">' + fmt1(r.w) + ' kg</span>');
        return '<button class="grrow" type="button" data-grkid="' + x.kid + '" data-grid="' + esc(r.id) + '">' +
          '<span class="grrow-d">' + fmtYY(r.date) + '</span>' +
          '<i class="grdot" style="background:' + k.color + '"></i>' +
          '<span class="grrow-n">' + esc(k.name) + '</span>' +
          '<span class="grrow-age">' + monthsOf(x.kid, r.date) + '개월</span>' +
          parts.join('<span class="grrow-sep">·</span>') + '</button>';
      }).join('');
    }

    function render() {
      if (!OPEN) return;
      paintFilters(); paintMetric(); paintNote();
      renderSummary();
      renderChart(true);
      renderList();
    }

    /* ---------- 인앱 뷰 열기 · 닫기 ---------- */
    function openView(noPush) {
      if (OPEN) return;
      OPEN = true;
      view.hidden = false;
      document.body.classList.add('gron');
      bodyEl.scrollTop = 0;
      lastW = 0;
      render();
      if (noPush) return;
      try {
        history.pushState({ growthView: 1 }, '', location.pathname + location.search + '#growth');
        PUSHED = true;
      } catch (e) { PUSHED = false; }
    }
    function closeView(fromPop) {
      if (!OPEN) return;
      if (!sheet.hidden) closeSheet(true);
      OPEN = false;
      view.hidden = true;
      document.body.classList.remove('gron');
      if (!PUSHED) {
        if (location.hash === '#growth') {
          try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
        }
        return;
      }
      PUSHED = false;
      if (fromPop !== true) { try { history.back(); } catch (e) {} }
    }

    /* ---------- 기록 입력 · 수정 시트 ---------- */
    function resetDel() {
      var b = $('#grDel');
      if (!b) return;
      b.classList.remove('two');
      b.textContent = '삭제';
      if (delTimer) { clearTimeout(delTimer); delTimer = null; }
    }
    function openSheet(rec) {
      var kid, r;
      if (rec) { EDIT = { kid: rec.kid, id: rec.id }; kid = rec.kid; r = rec.r; }
      else { EDIT = null; kid = state.who === 'k2' ? 'k2' : 'k1'; r = null; }
      FORM_KID = kid;
      $('#grSheetTitle').textContent = EDIT ? '기록 수정' : '기록 추가';
      $('#grDate').value = r ? r.date : todayKey();
      $('#grH').value = r && r.h != null ? fmt1(r.h) : '';
      $('#grW').value = r && r.w != null ? fmt1(r.w) : '';
      $('#grDel').hidden = !EDIT;
      resetDel();
      paintWho();
      sheet.hidden = false;
      if (SHEET_PUSHED) return;
      try {
        history.pushState({ grSheet: 1 }, '', location.pathname + location.search + location.hash);
        SHEET_PUSHED = true;
      } catch (e) { SHEET_PUSHED = false; }
    }
    function closeSheet(fromPop) {
      if (sheet.hidden) { SHEET_PUSHED = false; return; }
      sheet.hidden = true;
      EDIT = null;
      resetDel();
      if (!SHEET_PUSHED) return;
      SHEET_PUSHED = false;
      if (fromPop !== true) { try { history.back(); } catch (e) {} }
    }

    window.addEventListener('popstate', function (e) {
      if (!OPEN) return;
      var st = e.state || null;
      if (SHEET_PUSHED && !(st && st.grSheet)) { SHEET_PUSHED = false; closeSheet(true); return; }
      if (PUSHED && !(st && st.growthView)) { PUSHED = false; closeView(true); }
    });

    /* ---------- 버튼 · 입력 ---------- */
    $('#grBack').addEventListener('click', function () { closeView(false); });
    $('#grAdd').addEventListener('click', function () { openSheet(null); });
    $('#grFilters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-grwho]');
      if (!b) return;
      state.who = b.getAttribute('data-grwho');
      render();
    });
    $('#grMetric').addEventListener('click', function (e) {
      var b = e.target.closest('[data-grmetric]');
      if (!b) return;
      state.metric = b.getAttribute('data-grmetric');
      render();
    });
    $('#grWho').addEventListener('click', function (e) {
      var b = e.target.closest('[data-grwho]');
      if (!b) return;
      FORM_KID = b.getAttribute('data-grwho');
      paintWho();
    });
    $('#grList').addEventListener('click', function (e) {
      var b = e.target.closest('[data-grid]');
      if (!b) return;
      var kid = b.getAttribute('data-grkid'), id = b.getAttribute('data-grid');
      var r = data[kid] && data[kid][id];
      if (!r) return;
      openSheet({ kid: kid, id: id, r: r });
    });
    $$('[data-grclose]').forEach(function (b) {
      b.addEventListener('click', function () { closeSheet(false); });
    });

    $('#grDel').addEventListener('click', function () {
      if (!EDIT) return;
      var b = this;
      if (!b.classList.contains('two')) {
        b.classList.add('two');
        b.textContent = '정말 삭제?';
        if (delTimer) clearTimeout(delTimer);
        delTimer = setTimeout(resetDel, 2600);
        return;
      }
      var kid = EDIT.kid, id = EDIT.id;
      delete data[kid][id];
      removeRemote(kid, id);
      saveLocal();
      closeSheet(false);
      render();
      toast('기록을 지웠어요');
    });

    $('#grForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var kid = FORM_KID;
      var date = String($('#grDate').value || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) { toast('날짜를 골라 주세요'); return; }
      var hs = String($('#grH').value || '').trim().replace(',', '.');
      var ws = String($('#grW').value || '').trim().replace(',', '.');
      var h = hs === '' ? null : Number(hs), w = ws === '' ? null : Number(ws);
      if (h !== null && (!isFinite(h) || h < 30 || h > 230)) { toast('키는 30~230 cm 사이로 적어 주세요'); return; }
      if (w !== null && (!isFinite(w) || w < 2 || w > 200)) { toast('몸무게는 2~200 kg 사이로 적어 주세요'); return; }
      if (h === null && w === null) { toast('키나 몸무게 중 하나는 적어 주세요'); return; }
      h = h === null ? null : Math.round(h * 10) / 10;
      w = w === null ? null : Math.round(w * 10) / 10;
      var now = Date.now(), wasEdit = !!EDIT, id, rec;
      if (wasEdit) {
        id = EDIT.id;
        var oldKid = EDIT.kid;
        if (oldKid !== kid) { delete data[oldKid][id]; removeRemote(oldKid, id); }
        rec = { id: id, date: date, h: h, w: w, u: now };
        data[kid][id] = rec;
      } else {
        id = 'g' + now.toString(36) + Math.random().toString(36).slice(2, 5);
        rec = { id: id, date: date, h: h, w: w, u: now };
        data[kid][id] = rec;
      }
      push(kid, rec);
      saveLocal();
      closeSheet(false);
      render();
      toast(wasEdit ? '기록을 고쳤어요' : '기록을 저장했어요');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !OPEN) return;
      if (!sheet.hidden) closeSheet(false); else closeView(false);
    });

    /* 키재기 자 · 키 · 몸무게 캡슐 → 성장 기록 뷰 */
    $$('[data-growth]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openView(false); });
    });

    /* 창 너비 · 글씨체가 바뀌면 그래프 다시 */
    window.addEventListener('resize', function () {
      if (!OPEN) return;
      if (winTimer) clearTimeout(winTimer);
      winTimer = setTimeout(function () { winTimer = null; renderChart(false); }, 100);
    });
    if (window.HapingFont && window.HapingFont.onChange) {
      window.HapingFont.onChange(function () { if (OPEN) setTimeout(function () { renderChart(false); }, 80); });
    }
    if (window.ResizeObserver) {
      try {
        new ResizeObserver(function () { if (OPEN) renderChart(false); }).observe($('#grChart'));
      } catch (e) {}
    }

    /* ---------- 시작 ---------- */
    loadLocal();
    grBootHook = function () {
      attach();
      paintNote();
      saveLocal();
      render();
    };
    if (signedIn && db) attach();
    if (location.hash === '#growth') openView(true);
  })();

  /* ============================================================
     🗓️ 명성님 근무표 — 출근부 인앱 뷰 (v85 · 테라스 텐트 치는 명성님 '근무표' 캡슐 → #attendance)
     · 기본 근무표 34일(2026-12-29 ~ 2027-01-31) 위에 사용자가 고친 날짜만 덮어쓰기
     · Firebase 잎 경로 homes/6013b071e038aa90/office_attendance/{YYYY-MM}/{YYYY-MM-DD} (PUT · 부모 경로 X)
     · 이 폰 미러: localStorage 'mart_plan_att_v1:YYYY-MM' (수정한 날짜만 JSON)
     ============================================================ */
  (function () {
    var view = $('#attendanceView'), bodyEl = $('#attBody'), sheet = $('#attSheet');
    if (!view || !bodyEl || !sheet) return;
    var ATT_PATH = ROOT + '/office_attendance';
    var LS_PREFIX = 'mart_plan_att_v1:';
    var MONTH_MIN = '2026-12', MONTH_MAX = '2027-12';
    var DOW = ['일', '월', '화', '수', '목', '금', '토'];

    var CODES = [
      { k: '조', cls: 'c-jo', g: 'work' },
      { k: '만', cls: 'c-man', g: 'work' },
      { k: '중', cls: 'c-jung', g: 'work' },
      { k: '조출', cls: 'c-jochul', g: 'work' },
      { k: '휴', cls: 'c-hyu', g: 'off' },
      { k: '주휴', cls: 'c-juhyu', g: 'off' },
      { k: '연', cls: 'c-yeon', g: 'off' },
      { k: '경조', cls: 'c-gyeongjo', g: 'off' },
      { k: '의무휴업', cls: 'c-uimu', g: 'off', short: '의무' }
    ];
    var CODE_BY = {};
    CODES.forEach(function (c) { CODE_BY[c.k] = c; });

    /* 기본 출근부 (2026-12-01 ~ 2027-01-31 · 62일)
       · 2026년 12월 = 명성님 인쇄 출근부(‘12월 정직원 출근부’ 노란 줄 김명성) 그대로 — 빈칸 일요일 12/13·12/27은 의무휴업, 12/30·12/31은 연
       · 2027년 1월 합계: 근무 22일(조 13·만 9) / 휴무 9일(주휴 3·휴 2·연 2·의무휴업 2) */
    var DEFAULT = {
      '2026-12-01': '조', '2026-12-02': '만', '2026-12-03': '조', '2026-12-04': '조',
      '2026-12-05': '연', '2026-12-06': '중', '2026-12-07': '조', '2026-12-08': '주휴',
      '2026-12-09': '휴', '2026-12-10': '만', '2026-12-11': '조', '2026-12-12': '만',
      '2026-12-13': '의무휴업', '2026-12-14': '만', '2026-12-15': '조', '2026-12-16': '만',
      '2026-12-17': '조', '2026-12-18': '휴', '2026-12-19': '만', '2026-12-20': '조',
      '2026-12-21': '조', '2026-12-22': '주휴', '2026-12-23': '만', '2026-12-24': '조',
      '2026-12-25': '조', '2026-12-26': '연', '2026-12-27': '의무휴업', '2026-12-28': '조',
      '2026-12-29': '조', '2026-12-30': '연', '2026-12-31': '연',
      '2027-01-01': '만', '2027-01-02': '조', '2027-01-03': '조', '2027-01-04': '조',
      '2027-01-05': '만', '2027-01-06': '조', '2027-01-07': '주휴', '2027-01-08': '만',
      '2027-01-09': '조', '2027-01-10': '의무휴업', '2027-01-11': '휴', '2027-01-12': '만',
      '2027-01-13': '만', '2027-01-14': '조', '2027-01-15': '휴', '2027-01-16': '만',
      '2027-01-17': '조', '2027-01-18': '주휴', '2027-01-19': '만', '2027-01-20': '조',
      '2027-01-21': '만', '2027-01-22': '조', '2027-01-23': '연', '2027-01-24': '의무휴업',
      '2027-01-25': '조', '2027-01-26': '조', '2027-01-27': '연', '2027-01-28': '만',
      '2027-01-29': '조', '2027-01-30': '조', '2027-01-31': '주휴'
    };

    /* 2027년 관공서 공휴일(월력요항 기준) — 5일 카드 배지용 짧은 이름 */
    var HOLIDAYS = {
      '2027-01-01': '신정',
      '2027-02-06': '설연휴', '2027-02-07': '설날', '2027-02-08': '설연휴', '2027-02-09': '대체휴일',
      '2027-03-01': '삼일절',
      '2027-05-01': '노동절', '2027-05-03': '대체휴일', '2027-05-05': '어린이날', '2027-05-13': '부처님',
      '2027-06-06': '현충일',
      '2027-07-17': '제헌절', '2027-07-19': '대체휴일',
      '2027-08-15': '광복절', '2027-08-16': '대체휴일',
      '2027-09-14': '추석연휴', '2027-09-15': '추석', '2027-09-16': '추석연휴',
      '2027-10-03': '개천절', '2027-10-04': '대체휴일', '2027-10-09': '한글날', '2027-10-11': '대체휴일',
      '2027-12-25': '성탄절', '2027-12-27': '대체휴일'
    };

    var ov = {};                       /* 사용자가 고친 날짜만 { c:코드|''(비움), m:메모, u:시각 } */
    var curMonth = '2027-01';
    var OPEN = false, PUSHED = false, SHEET_PUSHED = false;
    var EDIT_D = null, FORM_C = '';
    var ref = null;

    /* ---------- 날짜 도우미 ---------- */
    function parseYm(ym) { var p = ym.split('-'); return { y: Number(p[0]), m: Number(p[1]) }; }
    function daysIn(ym) { var p = parseYm(ym); return new Date(p.y, p.m, 0).getDate(); }
    function keyOf(ym, d) { return ym + '-' + pad2(d); }
    function shiftMonth(ym, delta) { var p = parseYm(ym); var t = new Date(p.y, p.m - 1 + delta, 1); return t.getFullYear() + '-' + pad2(t.getMonth() + 1); }
    function addDays(dt, n) { return new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n); }
    function fmtMD(d) { var p = d.split('-'); return Number(p[1]) + '/' + Number(p[2]); }
    function fmtLong(d) { var p = d.split('-'); var dt = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2])); return (Number(p[1])) + '월 ' + (Number(p[2])) + '일 ' + DOW[dt.getDay()] + '요일'; }
    function clsOf(c) { return CODE_BY[c] ? CODE_BY[c].cls : 'c-none'; }
    function shortOf(c) { var x = CODE_BY[c]; return x && x.short ? x.short : c; }

    /* ---------- 기본 + 덮어쓰기 합치기 ---------- */
    function normEntry(v) {
      if (v == null) return null;
      if (typeof v === 'string') v = { c: v };
      if (typeof v !== 'object') return null;
      var c = String(v.c == null ? '' : v.c).trim();
      if (c && !CODE_BY[c]) return null;
      return { c: c, m: String(v.m == null ? '' : v.m), u: Number(v.u) || 0 };
    }
    function codeOf(d) { if (ov[d]) return ov[d].c; return DEFAULT[d] || ''; }
    function memoOf(d) { return ov[d] ? (ov[d].m || '') : ''; }

    /* ---------- 이 폰 저장 (localStorage · 수정한 날짜만) ---------- */
    function loadLocal() {
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (!k || k.indexOf(LS_PREFIX) !== 0) continue;
          var ym = k.slice(LS_PREFIX.length);
          if (!/^\d{4}-\d{2}$/.test(ym)) continue;
          var obj = JSON.parse(localStorage.getItem(k) || 'null');
          if (!obj || typeof obj !== 'object') continue;
          Object.keys(obj).forEach(function (d) {
            if (d.slice(0, 7) !== ym || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
            var n = normEntry(obj[d]); if (n) ov[d] = n;
          });
        }
      } catch (e) {}
    }
    function plEntry(r) { var o = { c: r.c }; if (r.m) o.m = r.m; if (r.u) o.u = r.u; return o; }
    function saveMonthLocal(ym) {
      try {
        var o = {}, n = 0;
        Object.keys(ov).forEach(function (d) { if (d.slice(0, 7) === ym) { o[d] = plEntry(ov[d]); n++; } });
        if (n) localStorage.setItem(LS_PREFIX + ym, JSON.stringify(o));
        else localStorage.removeItem(LS_PREFIX + ym);
      } catch (e) {}
    }
    function saveLocal() {
      var ms = {};
      Object.keys(ov).forEach(function (d) { ms[d.slice(0, 7)] = 1; });
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(LS_PREFIX) === 0) ms[k.slice(LS_PREFIX.length)] = 1;
        }
      } catch (e) {}
      Object.keys(ms).forEach(saveMonthLocal);
    }

    /* ---------- 가족 앱 실시간 (읽기) + 잎 경로 PUT ---------- */
    function attach() {
      if (ref || !signedIn || !db) return;
      try {
        ref = db.ref(ATT_PATH);
        ref.on('value', function (snap) {
          var v = snap.val() || {}, next = {};
          if (v && typeof v === 'object') {
            Object.keys(v).forEach(function (ym) {
              if (!/^\d{4}-\d{2}$/.test(ym)) return;
              var mm = v[ym]; if (!mm || typeof mm !== 'object') return;
              Object.keys(mm).forEach(function (d) {
                if (d.slice(0, 7) !== ym || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
                var n = normEntry(mm[d]); if (n) next[d] = n;
              });
            });
          }
          ov = next;
          saveLocal();
          render();
        }, function () {});
      } catch (e) { ref = null; }
    }
    function pushRemote(d, rec) {
      if (!signedIn || !db) { paintNote(); return; }
      try {
        db.ref(ATT_PATH + '/' + d.slice(0, 7) + '/' + d).set(rec).catch(function () {
          toast('가족 앱에 올리지 못했어요 · 이 폰에만 저장했어요');
        });
      } catch (e) {}
    }
    function removeRemote(d) {
      if (!signedIn || !db) return;
      try { db.ref(ATT_PATH + '/' + d.slice(0, 7) + '/' + d).remove().catch(function () {}); } catch (e) {}
    }

    /* ---------- 그리기 ---------- */
    function paintNote() {
      var el = $('#attNote'); if (!el) return;
      var ok = !!(signedIn && db);
      el.hidden = ok;
      el.textContent = ok ? '' : '지금은 이 폰에만 저장돼요 · 요약 탭에서 가족 암호로 연결하면 부부가 함께 저장하고 실시간으로 봐요';
    }
    function pillHtml(code) {
      if (!code) return '';
      return '<span class="attcode ' + clsOf(code) + '">' + esc(shortOf(code)) + '</span>';
    }
    /* v90 — 달력 칸 전체를 코드 색으로 채움: 칸 자체에 c-* 클래스를 주고, 칸 안에는 코드 이름(의무휴업까지)을 그대로 적는다 */
    function cellCodeClass(code) { return code && CODE_BY[code] ? ' has-code ' + clsOf(code) : ''; }
    function cellCodeHtml(code) {
      if (!code) return '';
      var k = CODE_BY[code] ? CODE_BY[code].k : code;
      return '<span class="attcode' + (k.length >= 3 ? ' long' : '') + '">' + esc(k) + '</span>';
    }
    function ariaOf(d, hol, code, memo) {
      return fmtLong(d) + (hol ? ' ' + hol : '') + ' · ' + (code ? code : '근무 없음') + (memo ? ' · 메모 ' + memo : '');
    }

    function renderStrip() {
      var today = midnight(new Date()), html = '';
      for (var i = 0; i < 5; i++) {
        var dt = addDays(today, i), d = ymd(dt), dow = dt.getDay(), hol = HOLIDAYS[d] || '';
        var code = codeOf(d), memo = memoOf(d);
        var badge;
        if (i === 0) badge = '<span class="attbadge today">오늘</span>';
        else if (i === 1) badge = '<span class="attbadge naeil">내일</span>';
        else if (hol) badge = '<span class="attbadge hol">' + esc(hol) + '</span>';
        else badge = '<span class="attbadge ph" aria-hidden="true">·</span>';
        var dowCls = dow === 0 ? ' sun' : (dow === 6 ? ' sat' : '');
        var holCls = (hol && dow !== 0 && dow !== 6) ? ' hol' : '';
        html += '<button class="attday' + (i === 0 ? ' today' : '') + '" type="button" data-attdate="' + d + '" aria-label="' + esc(ariaOf(d, hol, code, memo)) + '">' +
          badge + '<span class="attdate' + dowCls + holCls + '">' + fmtMD(d) + '</span>' +
          '<span class="attdow' + dowCls + holCls + '">' + DOW[dow] + '</span>' + pillHtml(code) +
          (memo ? '<i class="attmemo" aria-hidden="true"></i>' : '') + '</button>';
      }
      $('#att5Grid').innerHTML = html;
    }

    function monthCounts(ym) {
      var n = daysIn(ym), q = { work: 0, off: 0, by: {} };
      for (var d = 1; d <= n; d++) {
        var c = codeOf(keyOf(ym, d));
        if (!c || !CODE_BY[c]) continue;
        if (CODE_BY[c].g === 'work') q.work++; else q.off++;
        q.by[c] = (q.by[c] || 0) + 1;
      }
      return q;
    }

    function renderMonth() {
      var ym = curMonth, p = parseYm(ym);
      $('#attPrev').disabled = ym <= MONTH_MIN;
      $('#attNext').disabled = ym >= MONTH_MAX;
      $('#attMonthLabel').textContent = p.y + '년 ' + p.m + '월 근무표';
      var q = monthCounts(ym);
      var first = new Date(p.y, p.m - 1, 1).getDay(), n = daysIn(ym), tk = todayKey();
      var pYm = shiftMonth(ym, -1), pP = parseYm(pYm), pn = daysIn(pYm);
      var html = '';
      /* 1일 앞 빈칸에는 전달 꼬리 날짜를 색연하게 채웁니다 (2027-01 → 12/27~12/31 · 이번 달 집계·범례에는 안 넣음 · 눌러서 수정 가능) */
      for (var b = 0; b < first; b++) {
        var pd = pn - first + 1 + b, pk = keyOf(pYm, pd), pdow = new Date(pP.y, pP.m - 1, pd).getDay();
        var phol = HOLIDAYS[pk] || '', pcode = codeOf(pk), pmemo = memoOf(pk);
        var pnum = pdow === 0 ? ' sun' : (pdow === 6 ? ' sat' : '');
        if (phol && pdow !== 0 && pdow !== 6) pnum += ' hol';
        html += '<button class="attcell prev' + cellCodeClass(pcode) + '" type="button" data-attdate="' + pk + '" data-prev="1" aria-label="지난달 ' + esc(ariaOf(pk, phol, pcode, pmemo)) + '">' +
          '<span class="attn' + pnum + '">' + pP.m + '/' + pd + '</span>' + cellCodeHtml(pcode) +
          (pmemo ? '<i class="attmemo" aria-hidden="true"></i>' : '') + '</button>';
      }
      for (var dd = 1; dd <= n; dd++) {
        var d = keyOf(ym, dd), dow = new Date(p.y, p.m - 1, dd).getDay(), hol = HOLIDAYS[d] || '';
        var code = codeOf(d), memo = memoOf(d);
        var numCls = dow === 0 ? ' sun' : (dow === 6 ? ' sat' : '');
        if (hol && dow !== 0 && dow !== 6) numCls += ' hol';
        html += '<button class="attcell' + (d === tk ? ' today' : '') + cellCodeClass(code) + '" type="button" data-attdate="' + d + '" aria-label="' + esc(ariaOf(d, hol, code, memo)) + '">' +
          '<span class="attn' + numCls + '">' + dd + '</span>' + cellCodeHtml(code) +
          (memo ? '<i class="attmemo" aria-hidden="true"></i>' : '') + '</button>';
      }
      $('#attCalGrid').innerHTML = html;
      /* v88 — 범례를 근무/휴일 2줄로 묶어 표시 (근무 22일 · 조 13 · 만 9 / 휴일 9일 · 휴 2 · 주휴 3 · 연 2 · 의무휴업 2) */
      var chip = function (c) {
        return '<span class="attleg ' + c.cls + '">' + esc(c.k) + ' <b>' + q.by[c.k] + '</b></span>';
      };
      var workLegs = CODES.filter(function (c) { return c.g === 'work' && q.by[c.k]; }).map(chip);
      var offLegs = CODES.filter(function (c) { return c.g === 'off' && q.by[c.k]; }).map(chip);
      $('#attCalLegend').innerHTML = (workLegs.length || offLegs.length)
        ? '<div class="attleg-row"><span class="attleg-label">근무 <b>' + q.work + '</b>일</span><div class="attleg-chips">' + workLegs.join('') + '</div></div>' +
          '<div class="attleg-row"><span class="attleg-label">휴일 <b>' + q.off + '</b>일</span><div class="attleg-chips">' + offLegs.join('') + '</div></div>'
        : '<span class="attleg-none">이 달에는 아직 근무표가 없어요</span>';
    }

    function render() {
      if (!OPEN) return;
      paintNote();
      renderStrip();
      renderMonth();
    }

    /* 처음 여는 달 — 이번 달 남은 근무표가 적고 다음 달이 더 채워져 있으면 다음 달부터 보여 줍니다 (12/29 → 2027년 1월) */
    function defaultMonth() {
      var tk = todayKey(), cur = tk.slice(0, 7);
      if (cur < MONTH_MIN) return MONTH_MIN;
      if (cur > MONTH_MAX) return MONTH_MAX;
      var nx = shiftMonth(cur, 1);
      if (nx <= MONTH_MAX) {
        var c1 = 0, c2 = 0, d, n1 = daysIn(cur), n2 = daysIn(nx);
        for (d = 1; d <= n1; d++) { var k1 = keyOf(cur, d); if (k1 >= tk && codeOf(k1)) c1++; }
        for (d = 1; d <= n2; d++) { if (codeOf(keyOf(nx, d))) c2++; }
        if (c1 < 5 && c2 > c1) return nx;
      }
      return cur;
    }

    /* ---------- 인앱 뷰 열기 · 닫기 ---------- */
    function openView(noPush) {
      if (OPEN) return;
      OPEN = true;
      curMonth = defaultMonth();
      view.hidden = false;
      document.body.classList.add('atton');
      bodyEl.scrollTop = 0;
      render();
      if (noPush) return;
      try {
        history.pushState({ attView: 1 }, '', location.pathname + location.search + '#attendance');
        PUSHED = true;
      } catch (e) { PUSHED = false; }
    }
    function closeView(fromPop) {
      if (!OPEN) return;
      if (!sheet.hidden) closeSheet(true);
      OPEN = false;
      view.hidden = true;
      document.body.classList.remove('atton');
      if (!PUSHED) {
        if (location.hash === '#attendance') {
          try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
        }
        return;
      }
      PUSHED = false;
      if (fromPop !== true) { try { history.back(); } catch (e) {} }
    }

    /* ---------- 날짜 고치기 시트 ---------- */
    function buildCodes() {
      $('#attCodes').innerHTML = CODES.map(function (c) {
        return '<button class="attcbtn ' + c.cls + '" type="button" data-attcode="' + esc(c.k) + '" aria-pressed="false">' + esc(c.k) + '</button>';
      }).join('');
    }
    function paintCodes() {
      $$('#attCodes .attcbtn').forEach(function (b) {
        var on = b.getAttribute('data-attcode') === FORM_C;
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    function paintHint() {
      var el = $('#attHint'); if (!el) return;
      var def = DEFAULT[EDIT_D] || '', o = ov[EDIT_D], txt;
      if (def) {
        txt = '기본 근무표 · ' + def + (o ? (o.c ? ' (바꾼 날)' : ' (비운 날)') : '');
      } else {
        txt = '기본 근무표에 없는 날이에요 · 코드를 고르면 이 날짜가 추가돼요';
      }
      el.textContent = txt;
      el.hidden = !txt;
    }
    function openSheet(d) {
      EDIT_D = d;
      FORM_C = codeOf(d);
      var hol = HOLIDAYS[d] || '';
      $('#attSheetTitle').textContent = fmtLong(d) + (hol ? ' · ' + hol : '');
      $('#attMemo').value = memoOf(d);
      paintCodes(); paintHint();
      $('#attClear').disabled = !ov[d] && !DEFAULT[d];
      sheet.hidden = false;
      if (SHEET_PUSHED) return;
      try {
        history.pushState({ attSheet: 1 }, '', location.pathname + location.search + location.hash);
        SHEET_PUSHED = true;
      } catch (e) { SHEET_PUSHED = false; }
    }
    function closeSheet(fromPop) {
      if (sheet.hidden) { SHEET_PUSHED = false; return; }
      sheet.hidden = true;
      EDIT_D = null;
      if (!SHEET_PUSHED) return;
      SHEET_PUSHED = false;
      if (fromPop !== true) { try { history.back(); } catch (e) {} }
    }

    window.addEventListener('popstate', function (e) {
      if (!OPEN) return;
      var st = e.state || null;
      if (SHEET_PUSHED && !(st && st.attSheet)) { SHEET_PUSHED = false; closeSheet(true); return; }
      if (PUSHED && !(st && st.attView)) { PUSHED = false; closeView(true); }
    });

    /* ---------- 버튼 · 입력 ---------- */
    $('#attBack').addEventListener('click', function () { closeView(false); });
    $('#attPrev').addEventListener('click', function () {
      var n = shiftMonth(curMonth, -1);
      if (n < MONTH_MIN) return;
      curMonth = n; renderMonth();
    });
    $('#attNext').addEventListener('click', function () {
      var n = shiftMonth(curMonth, 1);
      if (n > MONTH_MAX) return;
      curMonth = n; renderMonth();
    });
    bodyEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-attdate]');
      if (!b) return;
      openSheet(b.getAttribute('data-attdate'));
    });
    $('#attCodes').addEventListener('click', function (e) {
      var b = e.target.closest('[data-attcode]');
      if (!b) return;
      var k = b.getAttribute('data-attcode');
      FORM_C = (FORM_C === k) ? '' : k;
      paintCodes();
    });
    $$('[data-attclose]').forEach(function (b) {
      b.addEventListener('click', function () { closeSheet(false); });
    });

    $('#attClear').addEventListener('click', function () {
      if (!EDIT_D) return;
      var d = EDIT_D, now = Date.now();
      if (DEFAULT[d]) {
        ov[d] = { c: '', m: '', u: now };
        saveMonthLocal(d.slice(0, 7));
        pushRemote(d, { c: '', u: now });
      } else {
        delete ov[d];
        saveMonthLocal(d.slice(0, 7));
        removeRemote(d);
      }
      closeSheet(false);
      render();
      toast('날짜를 비웠어요');
    });

    $('#attForm').addEventListener('submit', function (e) {
      e.preventDefault();
      if (!EDIT_D) return;
      if (!FORM_C) { toast('근무 코드를 골라 주세요'); return; }
      var memo = String($('#attMemo').value || '').trim();
      var now = Date.now();
      var rec = { c: FORM_C, u: now };
      if (memo) rec.m = memo;
      ov[EDIT_D] = { c: FORM_C, m: memo, u: now };
      saveMonthLocal(EDIT_D.slice(0, 7));
      pushRemote(EDIT_D, rec);
      closeSheet(false);
      render();
      toast('근무표를 저장했어요');
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || !OPEN) return;
      if (!sheet.hidden) closeSheet(false); else closeView(false);
    });

    /* 테라스 「근무표」 캡슐 → 근무표 인앱 뷰 */
    $$('[data-att]').forEach(function (b) {
      b.addEventListener('click', function (e) { e.preventDefault(); openView(false); });
    });

    /* 자정 · 화면 복귀 · 포커스 때 오늘 기준으로 다시 (5일 카드가 하루씩 밀림) */
    var lastToday = todayKey();
    function checkDay() {
      var t = todayKey();
      if (t === lastToday) return;
      lastToday = t;
      if (OPEN) render();
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) checkDay(); });
    window.addEventListener('focus', checkDay);
    (function scheduleMidnight() {
      var now = new Date();
      var nx = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 3);
      setTimeout(function () { checkDay(); scheduleMidnight(); }, Math.max(1000, nx - now));
    })();

    /* ---------- 시작 ---------- */
    buildCodes();
    loadLocal();
    attBootHook = function () {
      attach();
      paintNote();
      saveLocal();
      render();
    };
    if (signedIn && db) attach();
    if (location.hash === '#attendance') openView(true);
  })();

  /* ---------- 안드로이드 뒤로가기: 탭 한 단계씩 ----------
     맨 마지막에 걸어 시트(루틴·기프티콘)·인앱 뷰어의 popstate가 먼저 닫히게 합니다. */
  window.addEventListener('popstate', function (e) {
    var st = e.state || history.state;
    /* 시트·인앱 뷰어가 자기 칸을 밀어 둔 경우 — 그 칸이 빠졌으니 화면은 각자 닫았습니다 */
    if (st && (st.hapingGuard || st.trDetail || st.trSheet || st.otCal || st.otModal || st.gfModal || st.officeApp || st.wbDetail || st.growthView || st.grSheet || st.attView || st.attSheet)) {
      if (st.hapingGuard) NAV_GUARD = true;
      return;
    }
    NAV_GUARD = false;
    if (TAB_CUR !== 'map') { showTab('map'); return; }             /* 안쪽 탭 → 📍 맵 */
  });

  /* 서비스 워커 (설치형 앱) */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
