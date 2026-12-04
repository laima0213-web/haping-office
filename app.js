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

  /* ============================================================
     1. 탭 · 안드로이드 뒤로가기
     ============================================================ */
  /* 안쪽 탭·💛 이런마음 폴더에 들어가 있는 동안에는 history 칸을 딱 1층(가드)만
     밀어 둡니다. 뒤로가기를 누르면 그 가드가 한 번 빠지면서
     폴더 → 폴더 목록 → 📍 맵처럼 한 단계씩 돌아오고, 앱이 바로 꺼지지 않습니다.
     시트·인앱 뷰어는 자기 칸을 그 위에 따로 밀어 두므로, 가드로 돌아오는 popstate는
     '위층이 닫힌 것'으로 보고 탭·폴더를 건드리지 않습니다.
     연속으로 다른 탭을 눌러도 가드는 1층만 유지되어 히스토리가 쌓이지 않습니다. */
  var TAB_CUR = 'map';
  var NAV_GUARD = false;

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
  /* 💛 이런마음 안쪽 화면(폴더·검색·즐겨찾기)이 열려 있는지 */
  function navMindInner() {
    if (mdFolder) return true;
    if (mdFav) return true;
    var s = $('#mdSearch');
    return !!(s && String(s.value || '').replace(/^\s+|\s+$/g, ''));
  }
  function navMindReset() {
    if (typeof mdBackToFolders === 'function') mdBackToFolders();
  }

  function showTab(name) {
    TAB_CUR = name;
    $$('.tab').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.pane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + name); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  /* 탭 버튼·바로가기로 이동 — 홈(map)이 아니면 가드를 켜고, 홈으로 오면 끕니다 */
  function goTab(name) {
    if (name !== 'mind' && navMindInner()) navMindReset();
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
  var DATA = { state: null, academy: null, fridge: null };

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
      rtNote();
      loadMemosRemote(true);
      return;
    }
    $('#authBox').hidden = true;
    setConn('', '가족 앱과 맞추는 중이에요…');
    Promise.all([
      db.ref(ROOT + '/state').once('value'),
      db.ref(ROOT + '/academy/yunbom_schedule_v1').once('value'),
      db.ref(ROOT + '/fridge/eunhye_fridge_v1').once('value')
    ]).then(function (res) {
      DATA.state = res[0].val();
      DATA.academy = res[1].val();
      DATA.fridge = res[2].val();
      var t = new Date();
      setConn('ok', '가족 앱과 맞췄어요 · ' + pad2(t.getHours()) + ':' + pad2(t.getMinutes()));
      renderAll();
      loadMemosRemote(false);
      wbRemoteLoad();
      trRemoteLoad();
      krRemoteLoad();
      rtRemoteLoad();
      mdRemoteLoad();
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

  /* ---------- 냉장고 ---------- */
  function dday(exp) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(exp || ''));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    d.setHours(0, 0, 0, 0);
    return Math.round((d - midnight(new Date())) / 86400000);
  }
  function fridgeSummary(f) {
    var items = (f && f.items) || {};
    var fr = items.fridge || [], fz = items.freezer || [];
    var soon = fr.concat(fz).map(function (it) {
      return { name: it.name || it.text || '재료', dd: dday(it.exp) };
    }).filter(function (it) { return it.dd !== null && it.dd <= 3; })
      .sort(function (a, b) { return a.dd - b.dd; });
    return { fridge: fr.length, freezer: fz.length, soon: soon };
  }
  function ddLabel(dd) {
    if (dd === 0) return '오늘까지';
    if (dd < 0) return Math.abs(dd) + '일 지남';
    return 'D-' + dd;
  }

  /* ============================================================
     4. 그리기
     ============================================================ */
  function renderUnconnected() {
    $('#kidRows').innerHTML = '<p class="empty">가족 앱에 연결되면 윤·봄이 포인트와 치카·청소 기록이 여기에 보여요 🌸</p>';
    $('#acadRows').innerHTML = '<p class="empty">오늘 학원 일정은 학원 스케줄 앱에서 볼 수 있어요 🎒</p>';
    $('#fridgeRows').innerHTML = '<p class="empty">냉장고 속 재료는 냉장고 앱에서 볼 수 있어요 🧊</p>';
    setSum('family', '오늘 기록은 앱에서');
    setSum('academy', '오늘 일정은 앱에서');
    setSum('fridge', '냉장고 속은 앱에서');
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

  function renderFridge(f) {
    var s0 = fridgeSummary(f);
    if (!s0.fridge && !s0.freezer) {
      $('#fridgeRows').innerHTML = '<p class="empty">냉장고가 아직 비어 있어요 · 앱에 넣으면 임박한 재료를 챙겨 드려요 🧊</p>';
      setSum('fridge', '아직 비어 있어요');
      return;
    }
    var s = s0;
    var html = '<div class="fbox">🧊 냉장실<b>' + s.fridge + '개</b></div>' +
      '<div class="fbox">❄️ 냉동실<b>' + s.freezer + '개</b></div>';
    if (s.soon.length) {
      html += '<div class="fbox" style="width:100%">⏰ 3일 안에 먹을 재료<b>' + s.soon.length + '개</b></div>' +
        '<div class="soon">' + s.soon.slice(0, 8).map(function (it) {
          return '<span class="chip">' + esc(it.name) + ' <b>' + esc(ddLabel(it.dd)) + '</b></span>';
        }).join('') + '</div>';
    } else {
      html += '<div class="fbox" style="width:100%">🍃 급한 재료는 없어요</div>';
    }
    $('#fridgeRows').innerHTML = html;
    setSum('fridge', '냉장 ' + s.fridge + ' · 냉동 ' + s.freezer + (s.soon.length ? ' · 임박 ' + s.soon.length : ''));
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
  function bubFridge(f) {
    var s = fridgeSummary(f);
    if (!s.fridge && !s.freezer) return '냉장고가 비었어요';
    return s.soon.length ? '임박 재료 ' + s.soon.length + '개' : '신선해요!';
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
  /* ✨ 루틴·100 — 이번 달 습관 중 오늘 체크한 수 */
  function bubRoutine() {
    if (!Array.isArray(RT_HABITS)) return '오늘 O/X 체크';
    var t = new Date(), mk = t.getFullYear() + '-' + pad2(t.getMonth() + 1);
    var hs = rtMonthHabits(mk);
    if (!hs.length) return '습관 등록하기';
    var done = 0;
    hs.forEach(function (h) { if (rtDayVal(mk, t.getDate(), h.id)) done++; });
    return '오늘 ' + done + '/' + hs.length + ' 체크';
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
    bubSet('fridge', bubFridge(DATA.fridge));
    bubSet('workbook', bubBooks());
    bubSet('trip', bubTrip());
    bubSet('routine', bubRoutine());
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
      db.ref(ROOT + '/academy/yunbom_schedule_v1').once('value'),
      db.ref(ROOT + '/fridge/eunhye_fridge_v1').once('value')
    ];
    if (deep) {
      jobs.push(db.ref(WB_PATH).once('value'));
      jobs.push(db.ref(TR_PATH).once('value'));
      jobs.push(db.ref(KR_PATH).once('value'));
    }
    Promise.all(jobs).then(function (res) {
      DATA.state = res[0].val();
      DATA.academy = res[1].val();
      DATA.fridge = res[2].val();
      if (deep) {
        wbMergeRemote(res[3].val());
        wbSaveLocal();
        var all = res[4].val() || {};
        Object.keys(all).forEach(function (id) {
          var r = all[id];
          if (r && typeof r === 'object') { delete r.planB; delete r.pack; }
        });
        trMergeRemote(all);
        trSaveLocal();
        krMergeRemote(res[5].val());
        krSaveLocal();
      }
      paintBubbles();
    }).catch(function () {}).then(function () { BUB_BUSY = false; });
  }

  function renderAll() {
    renderKids(DATA.state);
    renderAcademy(DATA.academy);
    renderFridge(DATA.fridge);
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
  var wbPhotoTarget = null;
  var WB_GRADE_MAX = 12;                   /* 1~6 초1~6 · 7~9 중1~3 · 10~12 고1~3 */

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
  function wbCard(b) {
    if ((b.status || 'doing') === 'wish') {
      return '<div class="wbcard wbwishcard" data-wbcard="' + esc(b.id) + '" role="button" tabindex="0">' +
        '<button type="button" class="wbphoto' + (b.photo ? ' has' : '') + '" data-wbphoto="' + esc(b.id) + '" aria-label="문제집 사진">📷</button>' +
        '<div class="wbnamerow"><span class="wbname">' + esc(b.name) + '</span><span class="wbtag">살 예정</span></div>' +
        '<div class="wbwishrow">' +
          (b.memo ? '<div class="wbmemo">' + esc(b.memo) + '</div>' : '<div class="wbmemo wbmemo-none">메모 없이 적어 둔 문제집이에요</div>') +
          '<button type="button" class="wbbegin" data-wbbegin="' + esc(b.id) + '">시작하기</button>' +
        '</div>' +
      '</div>';
    }
    var meta = wbMeta(b);
    var stars = (Number(b.stars) > 0) ? '<span class="wbstars">' + wbStarsHtml(Number(b.stars)) + '</span>' : '';
    var score = (b.score !== '' && b.score != null) ? '<span class="wbscore">' + esc(b.score) + '점</span>' : '';
    return '<div class="wbcard" data-wbcard="' + esc(b.id) + '" role="button" tabindex="0">' +
      '<button type="button" class="wbphoto' + (b.photo ? ' has' : '') + '" data-wbphoto="' + esc(b.id) + '" aria-label="문제집 사진">📷</button>' +
      '<div class="wbname">' + esc(b.name) + '</div>' +
      (meta ? '<div class="wbmeta">' + meta + '</div>' : '') +
      ((stars || score) ? '<div class="wbrowstars">' + stars + score + '</div>' : '') +
      (b.memo ? '<div class="wbmemo">' + esc(b.memo) + '</div>' : '') +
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
    $('#wbList').innerHTML = list.length
      ? list.map(wbCard).join('')
      : '<p class="wbempty">' + (wbState.status === 'wish'
          ? '아직 \'살 예정\' 문제집이 없어요<br>사고 싶은 문제집을 가볍게 적어 두세요'
          : '아직 등록된 문제집이 없어요<br>아래 \'＋ 문제집 추가\'로 첫 권을 적어 보세요') + '</p>';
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
  /* 살 예정은 이름·학년·메모만 — 날짜·별표·점수는 숨김 */
  function wbFormFields() {
    var wish = wbFormStatus === 'wish';
    ['#wbFieldStart', '#wbFieldEnd', '#wbFieldStars', '#wbFieldScore'].forEach(function (s) {
      var el = $(s);
      if (el) el.hidden = wish;
    });
    var lb = $('#wbMemoLabel');
    if (lb) lb.textContent = wish ? '한 줄 메모' : '부족한 점 메모';
    var ta = $('#wbMemo');
    if (ta) ta.placeholder = wish ? '예) 카페에서 추천 많음 · 다음 달에 사기' : '예) 분수의 곱셈 서술형 한 번 더';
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
    $$('#wbFormKids .wbsegbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-kid') === wbFormKid); });
    $$('#wbFormStatus .wbsegbtn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-st') === wbFormStatus); });
    var g = book && book.grade ? Number(book.grade) : kidGrade(wbFormKid);
    wbGradeSelect(wbFormKid, g);
    wbStarsEdit();
    wbEndLabel();
    wbFormFields();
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
      if (bk) wbOpenSheet(bk);
    });
    if (list) list.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-wbcard]');
      if (!card) return;
      e.preventDefault();
      var bk = wbBook(card.getAttribute('data-wbcard'));
      if (bk) wbOpenSheet(bk);
    });
    var add = $('#wbAdd');
    if (add) add.addEventListener('click', function () { wbOpenSheet(null); });

    $$('[data-wbclose]').forEach(function (el) { el.addEventListener('click', wbCloseSheet); });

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
      var book = {
        id: id || ('w' + now.toString(36) + Math.random().toString(36).slice(2, 5)),
        kid: wbFormKid,
        grade: Number($('#wbGrade').value) || kidGrade(wbFormKid),
        name: name,
        start: wish ? '' : ($('#wbStart').value || todayKey()),
        status: wbFormStatus,
        end: wish ? '' : ($('#wbEnd').value || (wbFormStatus === 'done' ? todayKey() : '')),
        stars: wish ? 0 : (wbFormStars || 0),
        score: wish ? '' : String($('#wbScore').value || '').trim(),
        memo: String($('#wbMemo').value || '').trim(),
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
  }
  function wbPickPhoto(id) {
    wbPhotoTarget = id;
    var fi = $('#wbPhotoInput');
    if (fi) fi.click();
  }
  function wbOpenPhoto(id) {
    var bk = wbBook(id);
    if (!bk || !bk.photo) return;
    $('#wbViewImg').src = bk.photo;
    $('#wbView').setAttribute('data-id', id);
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
  var TRV = { id: null, day: 0, view: 'map' };
  var TR_EX_LS = 'haping_office_trips_ex_v1';
  var TR_EX = {};            /* 여행 id → { planB:{text,u}, pack:{ id:{n,d,c,u,x} } } — office_trips/<id>/planB·pack 잎과 같은 모양 */
  var TR_PLAN_T = null, TR_PLAN_SAVED = false;
  var TR_COLORS = ['#E08C9B', '#7FA3C9', '#8DAA7B', '#D9B168', '#A18BBE', '#7FB79A', '#D39B7A'];
  var trMainMap = null, trLayer = null, trPinMarks = {}, trFocusPin = null, trEditId = null, trPlaceEdit = null;
  var trPinMap = null, trPinMarker = null, trPinPos = null, trPlaceDayIdx = 0;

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
    /* 플랜B·준비물은 planB·pack 잎으로 따로 쓰니, 여행 본문만 update로 올려요 */
    var core = {};
    Object.keys(trip).forEach(function (k) {
      if (k === 'planB' || k === 'pack') return;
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
        if (typeof r.planB !== 'undefined' || typeof r.pack !== 'undefined') {
          trExMergeRemote(id, r.planB, r.pack);
          delete r.planB;
          delete r.pack;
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
  function trExMergeRemote(id, rPlan, rPack) {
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
    trRenderPlan();
  }
  function trPackFillDefault() {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id);
    var have = {};
    Object.keys(ex.pack).forEach(function (k) { var it = ex.pack[k]; if (it && !it.x) have[String(it.n || '').toLowerCase()] = 1; });
    var now = Date.now(), n = 0;
    TR_PACK_DEFAULT.forEach(function (name, i) {
      if (have[name.toLowerCase()]) return;
      var nid = 'd' + now.toString(36) + pad2(i);
      ex.pack[nid] = { n: name, d: 0, c: now + i, u: now + i };
      n++;
    });
    if (!n) { toast('기본 준비물은 이미 다 있어요'); trRenderPlan(); return; }
    trPackPush(t.id);
    trRenderPlan();
    toast('기본 준비물 ' + n + '개를 채웠어요 ✨');
  }
  function trRenderPlan() {
    var t = trFind(TRV.id);
    if (!t) return;
    var ex = trExOf(t.id);
    var ta = $('#planBText');
    if (ta && document.activeElement !== ta) ta.value = ex.planB.text || '';
    var rows = trPlanItems(t.id);
    var done = rows.filter(function (r) { return r.d; }).length;
    var cnt = $('#packCount');
    if (cnt) cnt.textContent = rows.length ? (done + ' / ' + rows.length) : '';
    var box = $('#packList');
    if (box) {
      box.innerHTML = rows.length ? rows.map(function (r) {
        return '<div class="trpitem' + (r.d ? ' done' : '') + '">' +
          '<button type="button" class="trpck" data-ptog="' + esc(r.id) + '" aria-pressed="' + (r.d ? 'true' : 'false') + '" aria-label="' + esc(r.n) + (r.d ? ' 체크 해제' : ' 체크') + '">' + (r.d ? '✅' : '☐') + '</button>' +
          '<span class="trpnm">' + esc(r.n) + '</span>' +
          '<button type="button" class="trpdel" data-pdel="' + esc(r.id) + '" aria-label="' + esc(r.n) + ' 지우기">×</button>' +
        '</div>';
      }).join('') : '<p class="trpempty">아직 준비물이 없어요 · 아래에 하나씩 적거나 ✨ 기본 준비물로 한 번에 채워 보세요</p>';
    }
    var fill = $('#packFill');
    if (fill) {
      var have = {};
      rows.forEach(function (r) { have[r.n.toLowerCase()] = 1; });
      fill.hidden = TR_PACK_DEFAULT.every(function (name) { return have[name.toLowerCase()]; });
    }
    trPlanNote();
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
        return '<button type="button" class="trcard' + (past ? '' : ' now') + '" data-trip="' + esc(t.id) + '">' +
          '<div class="trcard-t"><b>' + esc(t.title) + '</b>' +
            '<span class="trcard-tag' + (past ? ' past' : '') + '">' + (past ? '지난 여행' : '다가오는 여행') + '</span></div>' +
          '<div class="trcard-m">' + esc(trRangeText(t)) + ' · <b>' + esc(trNightsText(t)) + '</b> · 장소 ' + trPlaceCount(t) + '곳</div>' +
          (t.area ? '<div class="trcard-m">📍 ' + esc(t.area) + '</div>' : '') +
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
    $('#tripListView').hidden = true;
    $('#tripDetailView').hidden = false;
    trRenderDetail();
    if (!keepScroll) window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function trBackToList() {
    TRV.id = null;
    if (trMainMap) { trMainMap.remove(); trMainMap = null; trLayer = null; }
    trPinMarks = {};
    trRenderList();
  }
  function trRenderDetail() {
    var t = trFind(TRV.id);
    if (!t) { trBackToList(); return; }
    trEnsureDays(t);
    if (TRV.day >= t.days.length) TRV.day = 0;
    $('#tripTitle').textContent = t.title;
    $('#tripMeta').textContent = trRangeText(t) + ' · ' + trNightsText(t) + ' · 장소 ' + trPlaceCount(t) + '곳' +
      (t.area ? ' · ' + t.area : '');
    $$('.trview').forEach(function (b) {
      var on = b.getAttribute('data-view') === TRV.view;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $('#tripMapWrap').hidden = TRV.view !== 'map';
    $('#tripTimeline').hidden = TRV.view !== 'time';
    var planOn = TRV.view === 'plan';
    var planBox = $('#tripPlan');
    if (planBox) planBox.hidden = !planOn;
    var daysBox = $('#tripDays');
    if (daysBox) daysBox.hidden = planOn;
    var fab = $('#tripAddPlace');
    if (fab) fab.hidden = planOn;
    trRenderDays();
    if (TRV.view === 'map') trRenderMap();
    else if (TRV.view === 'time') trRenderTimeline();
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
  function trDistText(m) {
    if (m == null) return '';
    if (m < 1000) return Math.round(m / 10) * 10 + 'm';
    return (m / 1000).toFixed(m < 10000 ? 1 : 0) + 'km';
  }
  function trRenderMap() {
    var t = trFind(TRV.id);
    if (!t) return;
    var day = trDay(t, TRV.day);
    var items = (day && day.items) || [];
    var pinItems = items.filter(function (it) { return it.k !== 'memo'; });
    var withPos = items.filter(function (it) { return typeof it.lat === 'number' && typeof it.lng === 'number'; });

    /* 카드 목록 */
    var html = '';
    var n = 0;
    items.forEach(function (it, i) {
      if (it.k === 'memo') {
        html += '<div class="trprow plain"><div class="trpmain"><div class="trpnote">' + esc(it.n) + (it.m ? '\n' + esc(it.m) : '') + '</div></div>' +
          '<div class="trpbtns"><button type="button" class="trpbtn" data-pedit="' + esc(it.id) + '" aria-label="수정">✏️</button></div></div>';
        return;
      }
      n++;
      var color = (it.k === 'flight') ? '#7FA3C9' : TR_COLORS[(n - 1) % TR_COLORS.length];
      var prev = null;
      for (var j = i - 1; j >= 0; j--) {
        if (items[j].k !== 'memo') { prev = items[j]; break; }
      }
      var dist = '';
      if (prev && typeof prev.lat === 'number' && typeof it.lat === 'number') {
        var dm = trHaversine(prev, it);
        dist = dm >= 15 ? '<div class="trdist">' + trDistText(dm) + '</div>' : '';
      }
      var onMap = typeof it.lat === 'number' && typeof it.lng === 'number';
      var num = (it.k === 'flight' ? '✈' : n);
      var badge = onMap
        ? '<button type="button" class="trpnum" data-pgo="' + esc(it.id) + '" style="background:' + color + '" aria-label="' + esc(it.n) + ' 지도에서 보기">' + num + '</button>'
        : '<span class="trpnum" style="background:' + color + '">' + num + '</span>';
      html += dist +
        '<div class="trprow">' +
          badge +
          '<div class="trpmain">' +
            '<div class="trpname">' + esc(it.n) + (it.t ? ' <span style="font-family:Dongle,sans-serif;font-size:16px;color:#5C8C6E">' + esc(it.t) + '</span>' : '') + '</div>' +
            (it.c ? '<div class="trpcat">' + esc(it.c) + (typeof it.lat === 'number' ? '' : ' · 위치 없음') + '</div>' : '') +
            (it.m ? '<div class="trpnote">' + esc(it.m) + '</div>' : '') +
          '</div>' +
          '<div class="trpbtns">' +
            '<button type="button" class="trpbtn" data-pup="' + esc(it.id) + '" aria-label="위로"' + (n === 1 ? ' disabled' : '') + '>↑</button>' +
            '<button type="button" class="trpbtn" data-pdown="' + esc(it.id) + '" aria-label="아래로"' + (n === pinItems.length ? ' disabled' : '') + '>↓</button>' +
            '<button type="button" class="trpbtn" data-pedit="' + esc(it.id) + '" aria-label="수정">✏️</button>' +
          '</div>' +
        '</div>';
    });
    if (!items.length) html = '<p class="trpnone">이 날은 아직 일정이 없어요<br>＋ 장소 추가로 첫 장소를 넣어 보세요</p>';
    $('#tripMapList').innerHTML = html;

    /* Leaflet */
    if (!window.L) {
      $('#tripMap').innerHTML = '<p class="trpnone" style="padding:26px 8px">지도를 불러오지 못했어요 · 인터넷 연결을 확인해 주세요</p>';
      return;
    }
    if (!trMainMap) {
      trMainMap = L.map('tripMap', {
        zoomControl: true, attributionControl: true, zoomSnap: 0.25, zoomDelta: 1,
        scrollWheelZoom: false, dragging: true, touchZoom: true
      }).setView([36.4, 127.8], 7);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 18, attribution: '© OpenStreetMap'
      }).addTo(trMainMap);
      trLayer = L.layerGroup().addTo(trMainMap);
    }
    trLayer.clearLayers();
    trPinMarks = {};
    var pts = [];
    var seq = 0;
    items.forEach(function (it) {
      if (typeof it.lat !== 'number' || typeof it.lng !== 'number') return;
      if (it.k === 'memo') return;
      seq++;
      pts.push([it.lat, it.lng]);
      var col = (it.k === 'flight') ? '#7FA3C9' : TR_COLORS[(seq - 1) % TR_COLORS.length];
      var ic = L.divIcon({
        className: 'trpin-wrap',
        html: '<div class="trpin-num" style="background:' + col + '">' + (it.k === 'flight' ? '✈' : seq) + '</div>',
        iconSize: [28, 28], iconAnchor: [14, 14], popupAnchor: [0, -14]
      });
      trPinMarks[it.id] = L.marker([it.lat, it.lng], { icon: ic }).addTo(trLayer)
        .bindPopup('<b>' + esc(it.n) + '</b>' + (it.c ? '<br>' + esc(it.c) : '') + (it.m ? '<br>' + esc(it.m).replace(/\n/g, '<br>') : ''));
    });
    if (pts.length > 1) {
      L.polyline(pts, { color: '#5E90C8', weight: 3.5, opacity: .95, dashArray: '9 8', lineCap: 'round' }).addTo(trLayer);
    }
    var fit = pts.length > 1 ? L.latLngBounds(pts) : null;
    function applyView() {
      if (!trMainMap) return;
      trMainMap.invalidateSize();
      if (pts.length === 1) trMainMap.setView(pts[0], 13);
      else if (fit) trMainMap.fitBounds(fit, { padding: [26, 26], maxZoom: 15 });
      else trMainMap.setView([36.4, 127.8], 7);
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

  /* ---------- 타임라인 ---------- */
  function trRenderTimeline() {
    var t = trFind(TRV.id);
    if (!t) return;
    var html = '';
    t.days.forEach(function (d, di) {
      var items = (d.items || []).slice();
      var timed = items.filter(function (x) { return x.t; });
      if (!timed.length && !items.length) return;
      html += '<div class="trtday">D' + (di + 1) + '<small>' + esc(trDateLabel(d.d)) + '</small></div>';
      if (!items.length) {
        html += '<p class="trtempty">일정이 비어 있어요</p>';
        return;
      }
      items.forEach(function (it) {
        var cls = 'trtrow' + (it.k === 'flight' ? ' flight' : (it.k === 'memo' ? ' memo' : ''));
        html += '<div class="' + cls + '">' +
          '<div class="trttime">' + (it.t ? esc(it.t) : '') + '</div>' +
          '<div class="trtdot"></div>' +
          '<button type="button" class="trtcard" data-tedit="' + esc(it.id) + '" data-tday="' + di + '">' +
            '<div class="trtname">' + (it.k === 'flight' ? '✈ ' : '') + esc(it.n) + '</div>' +
            (it.c ? '<div class="trtcat">' + esc(it.c) + '</div>' : '') +
            (it.m ? '<div class="trtnote">' + esc(it.m) + '</div>' : '') +
          '</button>' +
        '</div>';
      });
    });
    if (!html) html = '<p class="trtempty">아직 일정이 없어요<br>＋ 장소 추가로 시간과 함께 적어 보세요</p>';
    $('#tripTimeline').innerHTML = html;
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
    $('#tripFormDelete').hidden = !trip;
    $('#tripSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    setTimeout(function () { $('#tripFormTitleInput').focus(); }, 60);
  }
  function trCloseTripSheet() {
    $('#tripSheet').hidden = true;
    document.body.style.overflow = '';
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
    $('#placeMemo').value = place ? (place.m || '') : '';
    $('#placeDay').innerHTML = t.days.map(function (d, i) {
      return '<option value="' + i + '">Day ' + (i + 1) + ' (' + trDateLabel(d.d) + ')</option>';
    }).join('');
    $('#placeDay').value = String(trPlaceDayIdx);
    $('#placeSearchInput').value = '';
    $('#placeResults').hidden = true;
    $('#placeResults').innerHTML = '';
    $('#placeFormDelete').hidden = !place;
    trPinPos = (place && typeof place.lat === 'number') ? { lat: place.lat, lng: place.lng } : null;
    $('#placeSheet').hidden = false;
    document.body.style.overflow = 'hidden';
    trInitPinMap();
    setTimeout(function () { $('#placeName').focus(); }, 60);
  }
  function trClosePlaceSheet() {
    $('#placeSheet').hidden = true;
    document.body.style.overflow = '';
    if (trPinMap) { trPinMap.remove(); trPinMap = null; trPinMarker = null; }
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
    trPinMap = L.map('pinMap', { zoomControl: true, attributionControl: false }).setView(center, trPinPos ? 14 : 7);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18 }).addTo(trPinMap);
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
      return fetch('https://photon.komoot.io/api/?limit=6&lang=ko&q=' + encodeURIComponent(q))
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
      box.innerHTML = '<p class="trpnone" style="padding:8px">못 찾았어요 · 지도를 눌러 직접 찍어 주세요</p>';
    });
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
      if (tg) { trPackToggle(t.id, tg.getAttribute('data-ptog')); trRenderPlan(); return; }
      var dl = e.target.closest('[data-pdel]');
      if (dl) trPackDel(t.id, dl.getAttribute('data-pdel'));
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
        trRenderPlan();
      }
      inp.focus();
    });
    var pfill = $('#packFill');
    if (pfill) pfill.addEventListener('click', function () { trPackFillDefault(); });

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
      var b = e.target.closest('[data-tedit]');
      if (!b) return;
      var t = trFind(TRV.id);
      var di = Number(b.getAttribute('data-tday')) || 0;
      var day = t.days[di];
      var it = (day.items || []).filter(function (x) { return x.id === b.getAttribute('data-tedit'); })[0];
      if (it) trOpenPlaceSheet(it, di);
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
      var trip = trEditId ? trFind(trEditId) : null;
      if (trip) {
        trip.title = title;
        trip.area = String($('#tripFormArea').value || '').trim();
        trip.memo = String($('#tripFormMemo').value || '').trim();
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
        trEnsureDays(trip);
        TRIPS.push(trip);
      }
      trPush(trip);
      trCloseTripSheet();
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
      trCloseTripSheet();
      trEditId = null;
      TRV.id = null;
      trRenderList();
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
      var oldDay = null, oldIdx = -1, oldItem = null;
      if (trPlaceEdit) {
        t.days.forEach(function (d) {
          d.items.forEach(function (it, i) { if (it.id === trPlaceEdit) { oldDay = d; oldIdx = i; oldItem = it; } });
        });
        if (oldItem && oldItem.k !== 'place') item.k = oldItem.k;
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
  function krRenderLabels() {
    if (!krLabs) return;
    var html = '';
    KRREG.forEach(function (r) {
      if (r.c === KR_INSET) return;             /* 울릉군 이름은 인셋 안에 따로 써요 */
      var st = KR[r.c];
      if (!st || st.del || !st.col) return;
      html += '<g class="krlab" data-lab="' + r.c + '"><text text-anchor="middle" dy="11">' + esc(r.n) + '</text></g>';
    });
    krLabs.innerHTML = html;
    var il = $('#krInsLab');
    if (il) {
      var ist = KR[KR_INSET];
      il.innerHTML = (ist && !ist.del && ist.col)
        ? '<text x="27" y="70" text-anchor="middle">울릉군</text>' : '';
    }
    krPlaceLabels();
  }
  function krPlaceLabels() {
    if (!krLabs) return;
    var labs = $$('.krlab', krLabs);
    var s = KRV.s || 1;
    var ppu = krPxPerUnit();
    if (!ppu) return;
    /* 지도 그림이 칸 안에서 가운데 놓이므로 좌우·위아래 빈칸(레터박스)만큼 더해요 */
    var rect = krSvg.getBoundingClientRect();
    var lbx = (rect.width - KRVB.w * ppu) / 2, lby = (rect.height - KRVB.h * ppu) / 2;
    var ins = krInsetBox();
    var taken = [];
    labs.forEach(function (g) {
      var r = KRBY[g.getAttribute('data-lab')];
      if (!r) return;
      var sx = lbx + (KRV.x - KRVB.x + r.x * s) * ppu, sy = lby + (KRV.y - KRVB.y + r.y * s) * ppu;
      var w = String(g.textContent || '').length * 9.8 + 5, h = 14;
      var dx = 0;
      if (ins) {
        var ox = sx - w / 2, oy = sy - h / 2;
        if (!(ox + w < ins.x || ins.x + ins.w < ox || oy + h < ins.y || ins.y + ins.h < oy)) {
          dx = (ins.x - 8) - (ox + w);          /* 울릉·독도 인셋 상자를 피해 왼쪽으로 비켜요 */
          if (sx + dx < w / 2) dx = 0;
        }
      }
      var bx = sx + dx - w / 2, by = sy - h / 2, hit = false;
      for (var i = 0; i < taken.length; i++) {
        var o = taken[i];
        if (!(bx + w < o.x || o.x + o.w < bx || by + h < o.y || o.y + o.h < by)) { hit = true; break; }
      }
      g.setAttribute('transform', 'translate(' + (r.x + dx / (s * ppu)) + ',' + r.y + ') scale(' + (1 / s) + ')');
      g.style.display = hit ? 'none' : '';
      if (!hit) taken.push({ x: bx, y: by, w: w, h: h });
    });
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
     11. ✨ 나의 루틴·100 (Firebase 잎 경로 office_routine 전용)
        habits/{id} · logs/{YYYY-MM}/{day}/{habitId} · bucket100/{year}/{num}
        — office_routine 밖의 경로는 읽지도 쓰지도 않습니다.
     ============================================================ */
  var RT_HAB_PATH = ROOT + '/office_routine/habits';
  var RT_LOG_PATH = ROOT + '/office_routine/logs';
  var RT_B100_PATH = ROOT + '/office_routine/bucket100';
  var RT_H_LS = 'haping_office_rt_habits_v1';
  var RT_L_LS = 'haping_office_rt_logs_v1';
  var RT_B_LS = 'haping_office_rt_bucket100_v1';

  var RT_HABITS = [];          /* [{ id, n, o, f, u }] */
  var RT_LOGS = {};            /* { 'YYYY-MM': { day: { habitId: 'O'|'X' } } } */
  var RT_B100 = {};            /* { '2026': { num: { t, cat, st, d, u } } } */
  var RT_MONTHS_LOADED = {};
  var RT_YEARS_LOADED = {};
  var RT_VIEW = 'ox';
  var RT_MONTH = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  var RT_YEAR = new Date().getFullYear();
  var RT_BVIEW = 'g5';
  var RT_BSTAT = 'all';
  var RT_HAB_EDIT = null;
  var RT_GOAL_NUM = null;
  var RT_GOAL = { st: 'doing' };
  var RT_SHEET_PUSHED = false;   /* 시트를 열 때 history 칸을 하나 밀어, 안드로이드 뒤로가기로 닫기 */

  var RT_SUGGEST = ['물 1.5L', '영양제', '무지출', '스트레칭', '일찍 자기'];

  /* ---------- 작은 도우미 ---------- */
  /* 목표 상태는 달성(⭕ O) / 미달성(✖️ X) 두 가지. 예전 데이터의 'pass' 등은 X로 본다. */
  function rtSt(s) { return s === 'done' ? 'done' : 'doing'; }
  function rtMK(d) { d = d || RT_MONTH; return d.getFullYear() + '-' + pad2(d.getMonth() + 1); }
  function rtDim(d) { d = d || RT_MONTH; return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); }
  function rtIsThisMonth(d) {
    var n = new Date();
    return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth();
  }
  function rtNum3(n) { return String(n).padStart(3, '0'); }
  function rtHabitsSorted() {
    return RT_HABITS.slice().sort(function (a, b) {
      var oa = Number(a.o) || 0, ob = Number(b.o) || 0;
      if (oa !== ob) return oa - ob;
      return String(a.n || '').localeCompare(String(b.n || ''), 'ko');
    });
  }
  function rtMonthHabits(mk) {
    return rtHabitsSorted().filter(function (h) { return !h.f || String(h.f) <= mk; });
  }
  function rtDayVal(mk, day, hid) {
    var m = RT_LOGS[mk];
    if (!m) return '';
    var d = m[day];
    if (!d) return '';
    var v = d[hid];
    return (v === 'O' || v === 'X') ? v : '';
  }
  function rtCount(mk, hid) {
    var m = RT_LOGS[mk] || {}, n = 0;
    Object.keys(m).forEach(function (d) { if (m[d] && m[d][hid] === 'O') n++; });
    return n;
  }
  function rtSaveFail() { toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요'); }

  /* ---------- 저장 (이 폰 + 잎 경로만) ---------- */
  function rtLoadLocal() {
    try {
      var h = JSON.parse(localStorage.getItem(RT_H_LS) || '[]');
      if (Array.isArray(h)) {
        RT_HABITS = h.filter(function (x) {
          return x && typeof x.id === 'string' && typeof x.n === 'string' && x.n.trim();
        });
      }
    } catch (e) { RT_HABITS = []; }
    try {
      var l = JSON.parse(localStorage.getItem(RT_L_LS) || '{}');
      if (l && typeof l === 'object' && !Array.isArray(l)) RT_LOGS = l;
    } catch (e) { RT_LOGS = {}; }
    try {
      var b = JSON.parse(localStorage.getItem(RT_B_LS) || '{}');
      if (b && typeof b === 'object' && !Array.isArray(b)) RT_B100 = b;
    } catch (e) { RT_B100 = {}; }
  }
  function rtSaveLocal() {
    try {
      localStorage.setItem(RT_H_LS, JSON.stringify(RT_HABITS));
      localStorage.setItem(RT_L_LS, JSON.stringify(RT_LOGS));
      localStorage.setItem(RT_B_LS, JSON.stringify(RT_B100));
    } catch (e) {}
  }
  function rtNote() {
    var el = $('#rtSaveNote');
    if (el) {
      el.textContent = (signedIn && db)
        ? '가족 앱과 함께 저장돼요 · 폰을 바꿔도 그대로'
        : '이 폰에 저장돼요 · 가족 앱에 연결하면 함께 저장돼요';
    }
    var c = $('#rtConnect');
    if (c) c.hidden = !!(signedIn && db);
  }

  function rtPushHabit(h) {
    if (!signedIn || !db) { rtNote(); return; }
    db.ref(RT_HAB_PATH + '/' + h.id).set(h).catch(rtSaveFail);
  }
  function rtLogSet(mk, day, hid, val) {
    var m = RT_LOGS[mk] || (RT_LOGS[mk] = {});
    var dd = m[day] || (m[day] = {});
    if (val === 'O' || val === 'X') dd[hid] = val;
    else delete dd[hid];
    if (!Object.keys(dd).length) delete m[day];
    if (!Object.keys(m).length) delete RT_LOGS[mk];
    rtSaveLocal();
    if (!signedIn || !db) { rtNote(); return; }
    var p = RT_LOG_PATH + '/' + mk + '/' + day + '/' + hid;
    if (val === 'O' || val === 'X') db.ref(p).set(val).catch(rtSaveFail);
    else db.ref(p).remove().catch(function () {});
  }
  function rtPutGoal(num, obj) {
    var y = String(RT_YEAR);
    var map = RT_B100[y] || (RT_B100[y] = {});
    if (obj) map[num] = obj; else delete map[num];
    if (!Object.keys(map).length) delete RT_B100[y];
    rtSaveLocal();
    if (!signedIn || !db) { rtNote(); return; }
    var p = RT_B100_PATH + '/' + y + '/' + num;
    if (obj) db.ref(p).set(obj).catch(rtSaveFail);
    else db.ref(p).remove().catch(function () {});
  }

  /* ---------- 원격 읽기·병합 ---------- */
  function rtMergeHabits(obj) {
    var map = {};
    RT_HABITS.forEach(function (h) { map[h.id] = h; });
    Object.keys(obj || {}).forEach(function (id) {
      var r = obj[id];
      if (!r || typeof r !== 'object' || typeof r.n !== 'string' || !r.n.trim()) return;
      r.id = id;
      var cur = map[id];
      if (!cur || (Number(r.u) || 0) > (Number(cur.u) || 0)) map[id] = r;
    });
    RT_HABITS = Object.keys(map).map(function (k) { return map[k]; });
  }
  function rtMergeLogs(mk, obj) {
    var out = {};
    var local = RT_LOGS[mk] || {};
    Object.keys(local).forEach(function (day) { out[day] = Object.assign({}, local[day]); });
    Object.keys(obj || {}).forEach(function (day) {
      var r = obj[day];
      if (!r || typeof r !== 'object') return;
      var merged = Object.assign({}, out[day] || {});
      Object.keys(r).forEach(function (hid) {
        var v = r[hid];
        if (v === 'O' || v === 'X') merged[hid] = v;
      });
      out[day] = merged;
    });
    RT_LOGS[mk] = out;
  }
  function rtMergeB100(y, obj) {
    var map = {};
    var cur = RT_B100[y] || {};
    Object.keys(cur).forEach(function (k) { map[k] = cur[k]; });
    Object.keys(obj || {}).forEach(function (n) {
      var r = obj[n];
      if (!r || typeof r !== 'object' || typeof r.t !== 'string' || !r.t.trim()) return;
      var c = map[n];
      if (!c || (Number(r.u) || 0) > (Number(c.u) || 0)) map[n] = r;
    });
    RT_B100[y] = map;
  }
  function rtEnsureMonthRemote(force) {
    if (!signedIn || !db) return;
    var mk = rtMK(RT_MONTH);
    if (RT_MONTHS_LOADED[mk] && !force) return;
    RT_MONTHS_LOADED[mk] = 1;
    db.ref(RT_LOG_PATH + '/' + mk).once('value').then(function (snap) {
      rtMergeLogs(mk, snap.val());
      rtSaveLocal();
      if (rtMK(RT_MONTH) === mk) rtRenderOx();
    }).catch(function () { RT_MONTHS_LOADED[mk] = 0; });
  }
  function rtLoadYear(y) {
    if (!signedIn || !db) return;
    var k = String(y);
    db.ref(RT_B100_PATH + '/' + k).once('value').then(function (snap) {
      rtMergeB100(k, snap.val());
      RT_YEARS_LOADED[k] = 1;
      rtSaveLocal();
      if (String(RT_YEAR) === k) rtRenderB100();
    }).catch(function () {});
  }
  function rtRemoteLoad() {
    if (!signedIn || !db) { rtNote(); return; }
    db.ref(RT_HAB_PATH).once('value').then(function (snap) {
      rtMergeHabits(snap.val());
      rtSaveLocal();
      rtRenderAll();
      rtNote();
    }).catch(function () { rtNote(); });
    rtLoadYear(RT_YEAR);
    rtEnsureMonthRemote(true);
  }

  /* ---------- 매일 O/X 그리기 ---------- */
  function rtPaintSuggest() {
    var box = $('#rtSuggest');
    if (!box) return;
    box.innerHTML = RT_SUGGEST.map(function (s) {
      return '<button class="rt-chip" type="button" data-rtqh="' + esc(s) + '">' + esc(s) + '</button>';
    }).join('');
  }
  function rtRenderQuick() {
    bubSet('routine', bubRoutine());
    var box = $('#rtQuick');
    var isCur = rtIsThisMonth(RT_MONTH);
    var todayBox = $('#rtTodayBox');
    if (todayBox) todayBox.hidden = !isCur;
    if (!isCur || !box) return;
    var t = new Date();
    var label = $('#rtTodayLabel');
    if (label) label.textContent = (t.getMonth() + 1) + '월 ' + t.getDate() + '일 오늘 체크';
    var mk = rtMK(RT_MONTH);
    var hs = rtMonthHabits(mk);
    if (!hs.length) {
      box.innerHTML = '<span class="rt-quick-empty">습관을 추가하면 여기서 바로 누를 수 있어요</span>';
      return;
    }
    box.innerHTML = hs.map(function (h) {
      var v = rtDayVal(mk, t.getDate(), h.id);
      var st = v === 'O' ? '성공' : (v === 'X' ? '실패' : '미체크');
      return '<button class="rt-q" type="button" data-rtq="' + esc(h.id) + '" aria-label="' + esc(h.n) + ' 오늘 ' + st + '">' +
        '<span class="rt-qn">' + esc(h.n) + '</span>' +
        '<span class="rt-qc' + (v ? ' v-' + v.toLowerCase() : '') + '">' + (v || '○') + '</span>' +
      '</button>';
    }).join('');
  }
  function rtRenderOx(keepScroll) {
    if (!$('#rtMatrix')) return;
    var scKeep = $('#rtMatrixScroll');
    var slKeep = (keepScroll && scKeep) ? scKeep.scrollLeft : null;
    var mk = rtMK(RT_MONTH), dim = rtDim(RT_MONTH);
    var isCur = rtIsThisMonth(RT_MONTH);
    var t = new Date();
    var ml = $('#rtMonthLabel');
    if (ml) ml.textContent = RT_MONTH.getFullYear() + '년 ' + (RT_MONTH.getMonth() + 1) + '월';

    rtRenderQuick();

    var hs = rtMonthHabits(mk);
    var has = hs.length > 0;
    var card = $('#rtMatrixCard'), empty = $('#rtEmptyCard'), topc = $('#rtTopCard');
    if (card) card.hidden = !has;
    if (empty) empty.hidden = has;
    if (topc) topc.hidden = !has;
    if (!has) {
      $('#rtMatrix').innerHTML = '';
      var tl = $('#rtTopList'); if (tl) tl.innerHTML = '';
      rtPaintSuggest();
      return;
    }

    var head = '<thead><tr><th class="rt-th-h" scope="col"><div class="rt-thh"><span>습관</span></div></th>';
    for (var d = 1; d <= dim; d++) {
      head += '<th class="rt-th-d' + (isCur && d === t.getDate() ? ' is-today' : '') + '" scope="col">' + d + '</th>';
    }
    head += '<th class="rt-th-s" scope="col">합계</th></tr></thead>';

    var body = '<tbody>';
    var tops = [];
    hs.forEach(function (h) {
      var ok = rtCount(mk, h.id);
      var pct = Math.round(ok / dim * 100);
      tops.push({ n: h.n, ok: ok, pct: pct });
      body += '<tr><th class="rt-h" scope="row">' +
        '<button class="rt-hname" type="button" data-rthab="' + esc(h.id) + '" title="눌러서 이름 고치기">' + esc(h.n) + '</button></th>';
      for (var dd = 1; dd <= dim; dd++) {
        var v = rtDayVal(mk, dd, h.id);
        body += '<td class="rt-d"><button type="button" class="rt-cell' +
          (v ? ' v-' + v.toLowerCase() : '') + (isCur && dd === t.getDate() ? ' is-today' : '') +
          '" data-rtcell="1" data-h="' + esc(h.id) + '" data-d="' + dd +
          '" aria-label="' + esc(h.n) + ' ' + dd + '일 ' + (v === 'O' ? '성공' : v === 'X' ? '실패' : '미체크') + '">' +
          (v || '') + '</button></td>';
      }
      body += '<td class="rt-s"><div class="rt-sum"><b>' + ok + '<i>/' + dim + '</i></b>' +
        '<small>(' + pct + '%)</small><span class="rt-bar"><i style="width:' + pct + '%"></i></span></div></td></tr>';
    });
    body += '</tbody>';
    $('#rtMatrix').innerHTML = head + body;

    tops.sort(function (a, b) { return b.ok - a.ok || b.pct - a.pct; });
    var sub = $('#rtTopSub');
    if (sub) sub.textContent = (RT_MONTH.getMonth() + 1) + '월 ' + dim + '일 기준';
    var tl2 = $('#rtTopList');
    if (tl2) {
      tl2.innerHTML = tops.map(function (x, i) {
        return '<li class="rt-toprow">' +
          '<span class="rt-rank' + (i < 3 ? ' r' + (i + 1) : '') + '">' + (i + 1) + '</span>' +
          '<span class="rt-tl-name">' + esc(x.n) + '</span>' +
          '<span class="rt-tl-bar"><i style="width:' + x.pct + '%"></i></span>' +
          '<span class="rt-tl-pct">' + x.pct + '%</span>' +
          '<span class="rt-tl-cnt">' + x.ok + '/' + dim + '</span>' +
        '</li>';
      }).join('');
    }

    var sc = $('#rtMatrixScroll');
    if (sc) {
      if (slKeep !== null) {
        sc.scrollLeft = slKeep;
      } else if (isCur) {
        requestAnimationFrame(function () {
          var cell = sc.querySelector('.rt-th-d.is-today');
          if (!cell) return;
          var cr = cell.getBoundingClientRect(), sr = sc.getBoundingClientRect();
          var target = (cr.left - sr.left) + sc.scrollLeft - (sc.clientWidth / 2) + (cr.width / 2);
          sc.scrollLeft = Math.max(0, target);
        });
      } else {
        sc.scrollLeft = 0;
      }
    }
  }

  /* ---------- 올해 100가지 그리기 ---------- */
  function rtGoalCardHtml(n, g) {
    var num = rtNum3(n);
    if (!g || !g.t) {
      return '<button class="rt-bcard empty" type="button" data-rtgoal="' + n + '">' +
        '<span class="rt-bnum">' + num + '</span><span class="rt-bt">＋ 목표 적기</span></button>';
    }
    var st = rtSt(g.st);
    var meta = st === 'done'
      ? (g.d ? String(g.d).slice(5).replace('-', '.') + ' 달성' : '달성')
      : '미달성';
    return '<button class="rt-bcard st-' + st + '" type="button" data-rtgoal="' + n + '">' +
      '<span class="rt-bnum">' + num + '</span>' +
      '<span class="rt-bst" aria-hidden="true">' + (st === 'done' ? '✓' : '') + '</span>' +
      '<span class="rt-bt">' + esc(g.t) + '</span>' +
      '<span class="rt-bm">' + esc(meta) + '</span></button>';
  }
  function rtBStatMatch(g) {
    return RT_BSTAT === 'all' || rtSt(g && g.st) === RT_BSTAT;
  }
  function rtRenderB100() {
    if (!$('#rtCards')) return;
    var yl = $('#rtYearLabel');
    if (yl) yl.textContent = RT_YEAR + '년';
    var map = RT_B100[String(RT_YEAR)] || {};
    var done = 0, filled = 0;
    for (var i = 1; i <= 100; i++) {
      var g = map[i];
      if (!g || !g.t) continue;
      filled++;
      if (rtSt(g.st) === 'done') done++;
    }
    if ($('#rtProgN')) $('#rtProgN').textContent = done;
    if ($('#rtProgBar')) $('#rtProgBar').style.width = done + '%';

    var stHtml = '<button class="rt-bstat' + (RT_BSTAT === 'all' ? ' on' : '') + '" type="button" data-rtbstat="all">전체<span class="n">' + filled + '</span></button>' +
      '<button class="rt-bstat' + (RT_BSTAT === 'done' ? ' on' : '') + '" type="button" data-rtbstat="done"><i class="rt-lg done"></i>⭕ O<span class="n">' + done + '</span></button>' +
      '<button class="rt-bstat' + (RT_BSTAT === 'doing' ? ' on' : '') + '" type="button" data-rtbstat="doing"><i class="rt-lg doing"></i>✖️ X<span class="n">' + (filled - done) + '</span></button>';
    if ($('#rtBStats')) $('#rtBStats').innerHTML = stHtml;

    var rows = '';
    for (var n = 1; n <= 100; n++) {
      var gg = map[n];
      if (!rtBStatMatch(gg)) continue;
      rows += rtGoalCardHtml(n, gg);
    }
    if (!rows) {
      rows = '<p class="rt-cards-empty">' + (RT_BSTAT === 'all' ? '아직 적은 목표가 없어요' : '이 상태인 목표가 아직 없어요') + '</p>';
    }
    if (RT_BSTAT === 'doing') {
      rows += '<button class="rt-bcard empty rt-badd" type="button" data-rtbadd="1">' +
        '<span class="rt-bt">＋ 새 목표 추가</span></button>';
    }
    if ($('#rtCards')) $('#rtCards').innerHTML = rows;

    var gr = '';
    for (var n2 = 1; n2 <= 100; n2++) {
      var g2 = map[n2];
      var dimc = rtBStatMatch(g2) ? '' : ' dim';
      if (g2 && g2.t) {
        var s2 = rtSt(g2.st);
        gr += '<button type="button" class="rt-gcell st-' + s2 + dimc + '" data-rtgoal="' + n2 +
          '" title="' + esc(rtNum3(n2) + ' ' + g2.t + ' · ' + (s2 === 'done' ? 'O 달성' : 'X 미달성')) + '">' + n2 + '</button>';
      } else {
        gr += '<button type="button" class="rt-gcell' + dimc + '" data-rtgoal="' + n2 +
          '" title="' + rtNum3(n2) + ' 목표 적기">' + n2 + '</button>';
      }
    }
    if ($('#rtGrid100')) $('#rtGrid100').innerHTML = gr;

    /* 5×20 글씨판 — 5열 × 20행, 칸마다 번호·상태 배지·목표 제목(최대 3줄) */
    var g5 = '';
    for (var n3 = 1; n3 <= 100; n3++) {
      var g3 = map[n3];
      var dim3 = rtBStatMatch(g3) ? '' : ' dim';
      var t3 = g3 && g3.t ? String(g3.t) : '';
      if (t3) {
        var s3 = rtSt(g3.st);
        g5 += '<button type="button" class="rt-g5c st-' + s3 + dim3 + '" data-rtgoal="' + n3 +
          '" title="' + esc(rtNum3(n3) + ' ' + t3 + ' · ' + (s3 === 'done' ? 'O 달성' : 'X 미달성')) + '">' +
          '<span class="rt-g5n">' + n3 + '</span>' +
          '<span class="rt-g5b" aria-hidden="true">' + (s3 === 'done' ? '✓' : '') + '</span>' +
          '<span class="rt-g5t">' + esc(t3) + '</span></button>';
      } else {
        g5 += '<button type="button" class="rt-g5c' + dim3 + '" data-rtgoal="' + n3 +
          '" title="' + rtNum3(n3) + ' 목표 적기">' +
          '<span class="rt-g5n">' + n3 + '</span></button>';
      }
    }
    if ($('#rtGrid5')) $('#rtGrid5').innerHTML = g5;
    if ($('#rtGrid5Wrap')) $('#rtGrid5Wrap').hidden = RT_BVIEW !== 'g5';
    if ($('#rtCards')) $('#rtCards').hidden = RT_BVIEW !== 'cards';
    if ($('#rtGridWrap')) $('#rtGridWrap').hidden = RT_BVIEW !== 'grid';
    $$('#rtBViewSeg [data-rtbview]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-rtbview') === RT_BVIEW);
    });
    var bs = $('#rtB100Sub');
    if (bs) bs.textContent = filled ? filled + '개 적음' : '올해 100가지';
  }

  function rtRenderSwitch() {
    $$('[data-rtview]').forEach(function (b) {
      var on = b.getAttribute('data-rtview') === RT_VIEW;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    if ($('#rtOxView')) $('#rtOxView').hidden = RT_VIEW !== 'ox';
    if ($('#rtB100View')) $('#rtB100View').hidden = RT_VIEW !== 'b100';
  }
  function rtRenderAll() {
    rtRenderSwitch();
    rtRenderOx();
    rtRenderB100();
    rtNote();
  }

  /* ---------- 동작 ---------- */
  function rtShiftMonth(delta) {
    RT_MONTH = new Date(RT_MONTH.getFullYear(), RT_MONTH.getMonth() + delta, 1);
    rtRenderOx();
    rtEnsureMonthRemote();
  }
  function rtShiftYear(delta) {
    RT_YEAR += delta;
    rtRenderB100();
    rtLoadYear(RT_YEAR);
  }
  function rtCycle(hid, day) {
    var mk = rtMK(RT_MONTH);
    var cur = rtDayVal(mk, day, hid);
    var nxt = cur === 'O' ? 'X' : (cur === 'X' ? '' : 'O');
    rtLogSet(mk, day, hid, nxt);
    rtRenderOx(true);
  }
  function rtAddHabit(name) {
    var n = String(name || '').trim().slice(0, 20);
    if (!n) { toast('습관 이름을 적어 주세요'); return false; }
    var dup = RT_HABITS.filter(function (h) { return h.n === n; })[0];
    if (dup) { toast('이미 있는 습관이에요'); return false; }
    var maxO = 0;
    RT_HABITS.forEach(function (h) { maxO = Math.max(maxO, Number(h.o) || 0); });
    var h = {
      id: 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      n: n, o: maxO + 1, f: rtMK(RT_MONTH), u: Date.now()
    };
    RT_HABITS.push(h);
    rtSaveLocal();
    rtPushHabit(h);
    rtRenderOx();
    toast('"' + n + '" 습관을 시작했어요');
    return true;
  }
  function rtRenameHabit(id, name) {
    var h = RT_HABITS.filter(function (x) { return x.id === id; })[0];
    if (!h) return false;
    var n = String(name || '').trim().slice(0, 20);
    if (!n) { toast('습관 이름을 적어 주세요'); return false; }
    h.n = n;
    h.u = Date.now();
    rtSaveLocal();
    rtPushHabit(h);
    rtRenderOx();
    toast('이름을 고쳤어요');
    return true;
  }
  function rtDeleteHabit(id) {
    var h = RT_HABITS.filter(function (x) { return x.id === id; })[0];
    if (!h) return;
    RT_HABITS = RT_HABITS.filter(function (x) { return x.id !== id; });
    Object.keys(RT_LOGS).forEach(function (mk) {
      Object.keys(RT_LOGS[mk]).forEach(function (day) {
        delete RT_LOGS[mk][day][id];
        if (!Object.keys(RT_LOGS[mk][day]).length) delete RT_LOGS[mk][day];
      });
      if (!Object.keys(RT_LOGS[mk]).length) delete RT_LOGS[mk];
    });
    rtSaveLocal();
    if (signedIn && db) {
      db.ref(RT_HAB_PATH + '/' + id).remove().catch(function () {
        toast('가족 앱에서 지우지 못했어요 · 잠시 뒤 다시');
      });
    } else rtNote();
    rtRenderOx();
    toast('습관을 지웠어요');
  }

  /* ---------- 습관 시트 ---------- */
  function rtPaintHabitChips() {
    var box = $('#rtHabitChips');
    if (!box) return;
    box.innerHTML = RT_SUGGEST.map(function (s) {
      return '<button class="rt-catchip" type="button" data-rtfill-habit="' + esc(s) + '">' + esc(s) + '</button>';
    }).join('');
  }
  /* 시트 열기 — 뒤로가기(popstate)가 시트를 닫도록 history 칸을 하나 밀어 둡니다 */
  function rtOpenSheet(id) {
    var el = $('#' + id);
    if (!el) return;
    el.hidden = false;
    if (RT_SHEET_PUSHED) return;
    try {
      history.pushState({ rtSheet: id }, '', location.pathname + location.search + location.hash);
      RT_SHEET_PUSHED = true;
    } catch (e) { RT_SHEET_PUSHED = false; }
  }
  function rtOpenHabit(id) {
    RT_HAB_EDIT = id || null;
    var h = id ? RT_HABITS.filter(function (x) { return x.id === id; })[0] : null;
    $('#rtHabitTitle').textContent = h ? '습관 고치기' : '습관 추가';
    $('#rtHabitName').value = h ? h.n : '';
    $('#rtHabitDel').hidden = !h;
    rtPaintHabitChips();
    rtOpenSheet('rtHabitSheet');
    setTimeout(function () { try { $('#rtHabitName').focus(); } catch (e) {} }, 120);
  }

  /* ---------- 100 시트 ---------- */
  function rtPaintGoalPicks() {
    $$('#rtGoalStatus [data-rtstatus]').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-rtstatus') === rtSt(RT_GOAL.st));
    });
    var isDone = rtSt(RT_GOAL.st) === 'done';
    $('#rtGoalDateWrap').hidden = !isDone;
    if (isDone && !$('#rtGoalDate').value) $('#rtGoalDate').value = todayKey();
  }
  function rtOpenGoal(num) {
    RT_GOAL_NUM = num;
    var g = (RT_B100[String(RT_YEAR)] || {})[num] || null;
    RT_GOAL = { st: rtSt(g && g.st) };
    $('#rtGoalNum').textContent = rtNum3(num) + ' / 100';
    $('#rtGoalTitle').textContent = g ? '목표 고치기' : '목표 적기';
    $('#rtGoalText').value = g ? (g.t || '') : '';
    $('#rtGoalDate').value = (g && g.d) ? g.d : '';
    $('#rtGoalDel').hidden = !g;
    rtPaintGoalPicks();
    rtOpenSheet('rtGoalSheet');
    setTimeout(function () { try { $('#rtGoalText').focus(); } catch (e) {} }, 120);
  }
  function rtCloseSheets(fromPop) {
    var a = $('#rtHabitSheet'), b = $('#rtGoalSheet');
    var wasOpen = !!((a && !a.hidden) || (b && !b.hidden));
    if (a) a.hidden = true;
    if (b) b.hidden = true;
    if (!RT_SHEET_PUSHED) { return; }
    RT_SHEET_PUSHED = false;
    if (fromPop !== true && wasOpen) {
      try { history.back(); } catch (e) {}
    }
  }

  /* ---------- 이벤트 ---------- */
  function rtBind() {
    var pane = $('#pane-routine100');
    if (!pane) return;

    pane.addEventListener('click', function (e) {
      var el;
      if ((el = e.target.closest('[data-rtcell]'))) {
        rtCycle(el.getAttribute('data-h'), Number(el.getAttribute('data-d')));
        return;
      }
      if ((el = e.target.closest('[data-rtq]'))) {
        if (rtIsThisMonth(RT_MONTH)) rtCycle(el.getAttribute('data-rtq'), new Date().getDate());
        return;
      }
      if ((el = e.target.closest('[data-rtqh]'))) {
        rtAddHabit(el.getAttribute('data-rtqh'));
        return;
      }
      if ((el = e.target.closest('[data-rtadd]'))) {
        rtOpenHabit(null);
        return;
      }
      if ((el = e.target.closest('[data-rthab]'))) {
        rtOpenHabit(el.getAttribute('data-rthab'));
        return;
      }
      if ((el = e.target.closest('[data-rtview]'))) {
        RT_VIEW = el.getAttribute('data-rtview');
        rtRenderAll();
        return;
      }
      if ((el = e.target.closest('[data-rtbview]'))) {
        RT_BVIEW = el.getAttribute('data-rtbview');
        rtRenderB100();
        return;
      }
      if ((el = e.target.closest('[data-rtbstat]'))) {
        RT_BSTAT = el.getAttribute('data-rtbstat');
        rtRenderB100();
        return;
      }
      if ((el = e.target.closest('[data-rtbadd]'))) {
        var free = 1;
        var mp = RT_B100[String(RT_YEAR)] || {};
        while (free <= 100 && mp[free] && mp[free].t) free++;
        if (free > 100) { toast('100칸이 모두 찼어요 🎉'); return; }
        rtOpenGoal(free);
        return;
      }
      if ((el = e.target.closest('[data-rtgoal]'))) {
        rtOpenGoal(Number(el.getAttribute('data-rtgoal')));
        return;
      }
    });

    var prev = $('#rtPrev'); if (prev) prev.addEventListener('click', function () { rtShiftMonth(-1); });
    var next = $('#rtNext'); if (next) next.addEventListener('click', function () { rtShiftMonth(1); });
    var yp = $('#rtYearPrev'); if (yp) yp.addEventListener('click', function () { rtShiftYear(-1); });
    var yn = $('#rtYearNext'); if (yn) yn.addEventListener('click', function () { rtShiftYear(1); });
    var conn = $('#rtConnect');
    if (conn) conn.addEventListener('click', function () {
      goTab('today');
      toast('요약 탭에서 가족 암호를 한 번만 넣어 주세요');
    });

    $$('[data-rtclose]').forEach(function (b) { b.addEventListener('click', rtCloseSheets); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') rtCloseSheets(); });
    window.addEventListener('popstate', function () {
      if (RT_SHEET_PUSHED) rtCloseSheets(true);
    });

    var hf = $('#rtHabitForm');
    if (hf) hf.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = String($('#rtHabitName').value || '').trim();
      if (!v) { toast('습관 이름을 적어 주세요'); return; }
      var ok = RT_HAB_EDIT ? rtRenameHabit(RT_HAB_EDIT, v) : rtAddHabit(v);
      if (ok) rtCloseSheets();
    });
    var hd = $('#rtHabitDel');
    if (hd) hd.addEventListener('click', function () {
      if (!RT_HAB_EDIT) return;
      var h = RT_HABITS.filter(function (x) { return x.id === RT_HAB_EDIT; })[0];
      if (!h) return;
      if (!window.confirm('"' + h.n + '" 습관을 지울까요?\n이 습관의 O/X 기록도 함께 지워져요.')) return;
      rtDeleteHabit(RT_HAB_EDIT);
      rtCloseSheets();
    });
    var hc = $('#rtHabitChips');
    if (hc) hc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-rtfill-habit]');
      if (!b) return;
      $('#rtHabitName').value = b.getAttribute('data-rtfill-habit');
      try { $('#rtHabitName').focus(); } catch (er) {}
    });

    var gf = $('#rtGoalForm');
    if (gf) gf.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!RT_GOAL_NUM) return;
      var t = String($('#rtGoalText').value || '').trim().slice(0, 60);
      if (!t) { toast('목표를 적어 주세요'); return; }
      var obj = { t: t, st: rtSt(RT_GOAL.st), u: Date.now() };
      if (rtSt(RT_GOAL.st) === 'done') obj.d = $('#rtGoalDate').value || todayKey();
      rtPutGoal(RT_GOAL_NUM, obj);
      rtCloseSheets();
      rtRenderB100();
      toast(RT_GOAL.st === 'done' ? '달성! 정말 잘했어요 🎉' : '목표를 저장했어요');
    });
    var gd = $('#rtGoalDel');
    if (gd) gd.addEventListener('click', function () {
      if (!RT_GOAL_NUM) return;
      if (!window.confirm('이 목표를 지울까요?')) return;
      rtPutGoal(RT_GOAL_NUM, null);
      rtCloseSheets();
      rtRenderB100();
      toast('목표를 지웠어요');
    });
    $$('#rtGoalStatus [data-rtstatus]').forEach(function (b) {
      b.addEventListener('click', function () {
        RT_GOAL.st = rtSt(b.getAttribute('data-rtstatus'));
        rtPaintGoalPicks();
      });
    });
    var gt = $('#rtGoalToday');
    if (gt) gt.addEventListener('click', function () { $('#rtGoalDate').value = todayKey(); });

    /* 루틴·100 탭을 열 때마다 오늘 날짜·기록을 새로 그려요 */
    $$('.tab').forEach(function (b) {
      if (b.dataset.tab === 'routine100') b.addEventListener('click', function () { rtRenderAll(); });
    });
  }

  rtLoadLocal();
  rtBind();
  rtRenderAll();
  rtNote();

  /* ============================================================
     🎁 기프티콘 보관함 — 사진·쿠폰번호는 이 폰(localStorage)에만
     · 공개 Firebase에는 무슨 일이 있어도 올리지 않습니다.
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
      try { localStorage.setItem(GF_LS, JSON.stringify(GF)); return true; }
      catch (e) { toast('폰 저장 공간이 부족해요 · 사진을 줄이거나 백업 후 지워 주세요'); return false; }
    }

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
        GF_BRAND_CHIPS = GF_BRAND_DEF.slice();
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
          if (!gfPersist()) return;
          gfRender();
          toast(items.length + '장을 불러왔어요');
        };
        fr.onerror = function () { toast('백업 파일을 읽지 못했어요'); };
        fr.readAsText(f);
        e.target.value = '';
      });

      /* 기프티콘 탭을 열 때마다 D-day·요약 새로 그리기 */
      $$('.tab').forEach(function (b) {
        if (b.dataset.tab === 'gift') b.addEventListener('click', function () { gfRender(); });
      });
    }

    gfLoad();
    gfBind();
    gfRender();
  })();

  /* ============================================================
     🖥️ 인앱 앱 뷰어 — 앱을 새 창이 아닌 비서실 안에서 열고, 뒤로가기로 돌아오기
     ============================================================ */
  (function () {
    var APPS = {
      family:  { name: '윤봄패밀리의 하루', url: 'https://laima0213-web.github.io/family-dashboard/' },
      budget:  { name: '우리집 가계부',     url: 'https://laima0213-web.github.io/my-budget/' },
      academy: { name: '학원 스케줄',       url: 'https://laima0213-web.github.io/academy-schedule/' },
      fridge:  { name: '은혜네 냉장고',     url: 'https://laima0213-web.github.io/my-fridge/' }
    };

    var view = $('#appView'), bodyEl = $('#avBody'), titleEl = $('#avTitle'),
        extEl = $('#avExt'), loadEl = $('#avLoad'), backEl = $('#avBack');
    if (!view || !bodyEl || !titleEl) return;

    var OPEN = null;        /* 열린 앱 키 (없으면 null) */
    var PUSHED = false;     /* 우리가 history 칸을 하나 밀어 넣었는지 */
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
      OPEN = null;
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
      if (noPush) return;
      try { history.pushState({ officeApp: key }, '', '#app-' + key); PUSHED = true; }
      catch (e) { PUSHED = false; }
    }

    /* '← 비서실로' — history 칸을 되돌리며 닫기 */
    function backToOffice() {
      if (!OPEN) return;
      if (!PUSHED) { hide(); clearHash(); return; }
      PUSHED = false;
      try { history.back(); } catch (e) {}
      /* popstate가 오지 않는 경우의 안전판 */
      setTimeout(function () { if (OPEN) { hide(); clearHash(); } }, 420);
    }

    window.addEventListener('popstate', function () {
      if (!OPEN) return;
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
    var m = /^#app-(family|budget|academy|fridge)$/.exec(location.hash || '');
    if (m) open(m[1], true);
  })();

  /* ============================================================
     12. 💛 이런마음 — 폴더형 글귀 보관함 (Firebase 잎 경로 office_mind 전용)
     ============================================================ */
  var MD_PATH = ROOT + '/office_mind';
  var MD_F_LS = 'haping_office_mind_folders_v1';
  var MD_Q_LS = 'haping_office_mind_quotes_v1';
  var MD_SEEDED = 'haping_office_mind_seeded_v1';
  var MD_PUSHED = 'haping_office_mind_pushed_v1';
  var MD_SEED_U = 1764000000000;                 /* 기본 폴더를 처음 만들 때 쓰는 고정 시각 */
  var MD_COLORS = ['#FED7AA', '#A7F3D0', '#FEF08A', '#E9D5FF', '#FBCFE8', '#BFDBFE'];
  var MD_FOLDERS = [];                           /* {id,n,col,o,c,u,del} */
  var MD_QUOTES = [];                            /* {id,f,t,p,h,c,u,del} */
  var mdLoaded = false;
  var mdFolder = null;                           /* 열어 둔 폴더 id */
  var mdFav = false;
  var mdEditF = null, mdEditQ = null, mdFormPhoto = null, mdFormCol = 0;
  var mdViewMode = '';                           /* 폴더 안 보기: 'album' 사진 그리드 · 'list' 글귀 목록 */
  var MD_VM_LS = 'haping_office_md_viewmode_v1';
  var MDPIC = [], MDPIX = 0;                     /* 사진 뷰어가 넘겨 볼 사진 순서 */
  var mdStack = [];                              /* 열려 있는 시트 — 뒤로가기가 위에서 하나씩 닫음 */
  var mdSkipPop = 0;

  function mdUid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  function mdFolderOk(f) { return !!f && typeof f.id === 'string' && typeof f.n === 'string' && !!f.n.trim(); }
  function mdQuoteOk(q) { return !!q && typeof q.id === 'string' && typeof q.t === 'string'; }
  function mdCol(f) { return MD_COLORS[((Number(f && f.col) || 0) % MD_COLORS.length + MD_COLORS.length) % MD_COLORS.length]; }

  /* ---------- 저장 (이 폰 + office_mind 폴더/글귀 잎만) ---------- */
  function mdLoadLocal() {
    if (mdLoaded) return;
    mdLoaded = true;
    try {
      var f = JSON.parse(localStorage.getItem(MD_F_LS) || '[]');
      if (Array.isArray(f)) MD_FOLDERS = f.filter(function (x) { return !!x && typeof x.id === 'string'; });
    } catch (e) { MD_FOLDERS = []; }
    try {
      var q = JSON.parse(localStorage.getItem(MD_Q_LS) || '[]');
      if (Array.isArray(q)) MD_QUOTES = q.filter(function (x) { return !!x && typeof x.id === 'string'; });
    } catch (e) { MD_QUOTES = []; }
    mdSeed();
  }
  function mdSeed() {
    var flag = null;
    try { flag = localStorage.getItem(MD_SEEDED); } catch (e) {}
    if (flag === '1') return;
    if (!MD_FOLDERS.length) {
      MD_FOLDERS = [
        { id: 'mf1', n: '마음에 남는 말', col: 0, o: 1, c: MD_SEED_U, u: MD_SEED_U },
        { id: 'mf2', n: '다시 꺼내볼 글귀', col: 2, o: 2, c: MD_SEED_U, u: MD_SEED_U }
      ];
      mdSaveLocal();
    }
    try { localStorage.setItem(MD_SEEDED, '1'); } catch (e) {}
  }
  function mdSaveLocal() {
    try {
      localStorage.setItem(MD_F_LS, JSON.stringify(MD_FOLDERS));
      localStorage.setItem(MD_Q_LS, JSON.stringify(MD_QUOTES));
    } catch (e) {
      toast('이 폰 저장 공간이 부족해요 · 사진이 많은 글귀를 지워 주세요');
    }
  }
  function mdPushF(f) {
    mdSaveLocal();
    if (!signedIn || !db) { mdNote(); return; }
    db.ref(MD_PATH + '/folders/' + f.id).set(f).catch(function () {
      toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }
  function mdPushQ(q) {
    mdSaveLocal();
    if (!signedIn || !db) { mdNote(); return; }
    db.ref(MD_PATH + '/quotes/' + q.id).set(q).catch(function () {
      toast('가족 앱에 올리지 못했어요 · 이 폰에 저장했어요');
    });
  }

  /* ---------- 가족 앱과 맞추기 ---------- */
  function mdMergeFolder(map, id, r) {
    if (!r || typeof r !== 'object') return;
    r.id = id;
    var cur = map[id];
    if (r.del) {
      if (!cur || (Number(r.u) || 0) >= (Number(cur.u) || 0)) {
        map[id] = { id: id, n: r.n || '', col: Number(r.col) || 0, o: Number(r.o) || 0, del: true, u: Number(r.u) || 0 };
      }
      return;
    }
    if (!mdFolderOk(r)) return;
    if (!cur || (Number(r.u) || 0) > (Number(cur.u) || 0)) map[id] = r;
  }
  function mdMergeQuote(map, id, r) {
    if (!r || typeof r !== 'object') return;
    r.id = id;
    var cur = map[id];
    if (r.del) {
      if (!cur || (Number(r.u) || 0) >= (Number(cur.u) || 0)) {
        map[id] = { id: id, f: r.f || '', t: '', del: true, u: Number(r.u) || 0 };
      }
      return;
    }
    if (!mdQuoteOk(r)) return;
    if (!cur || (Number(r.u) || 0) > (Number(cur.u) || 0)) map[id] = r;
  }
  function mdMergeRemote(fs, qs) {
    var fm = {};
    MD_FOLDERS.forEach(function (f) { fm[f.id] = f; });
    Object.keys(fs || {}).forEach(function (id) { mdMergeFolder(fm, id, fs[id]); });
    var qm = {};
    MD_QUOTES.forEach(function (q) { qm[q.id] = q; });
    Object.keys(qs || {}).forEach(function (id) { mdMergeQuote(qm, id, qs[id]); });
    MD_FOLDERS = Object.keys(fm).map(function (k) { return fm[k]; });
    MD_QUOTES = Object.keys(qm).map(function (k) { return qm[k]; });
  }
  function mdRemoteLoad() {
    if (!signedIn || !db) { mdNote(); return; }
    mdLoadLocal();
    db.ref(MD_PATH).once('value').then(function (snap) {
      var all = snap.val() || {};
      mdMergeRemote(all.folders || {}, all.quotes || {});
      mdSaveLocal();
      mdRender();
      mdNote();
      mdPushLocalOnce(all);
    }).catch(function () { mdNote(); });
  }
  /* 연결 전에 이 폰에 적어 둔 폴더·글귀를 처음 한 번만 가족 앱으로 올림 */
  function mdPushLocalOnce(all) {
    if (!signedIn || !db) return;
    var done = null;
    try { done = localStorage.getItem(MD_PUSHED); } catch (e) {}
    if (done === '1') return;
    var rf = (all && all.folders) || {}, rq = (all && all.quotes) || {};
    var jobs = [];
    mdLiveF().forEach(function (f) { if (!rf[f.id]) jobs.push(['folders', f]); });
    mdLiveQ().forEach(function (q) { if (!rq[q.id]) jobs.push(['quotes', q]); });
    if (!jobs.length) { try { localStorage.setItem(MD_PUSHED, '1'); } catch (e) {} return; }
    var left = jobs.length;
    jobs.forEach(function (j) {
      db.ref(MD_PATH + '/' + j[0] + '/' + j[1].id).set(j[1]).catch(function () {}).then(function () {
        if (--left === 0) { try { localStorage.setItem(MD_PUSHED, '1'); } catch (e) {} }
      });
    });
  }
  function mdNote() {
    var el = $('#mdNote');
    if (!el) return;
    el.textContent = (signedIn && db)
      ? '가족 앱과 함께 저장돼요'
      : '이 폰에 저장돼요 · 가족 앱 연결하면 함께 저장';
  }

  /* ---------- 보기 ---------- */
  function mdLiveF() {
    return MD_FOLDERS.filter(function (f) { return !f.del && mdFolderOk(f); }).sort(function (a, b) {
      return ((Number(a.o) || 0) - (Number(b.o) || 0)) || ((Number(a.c) || 0) - (Number(b.c) || 0));
    });
  }
  function mdLiveQ() {
    return MD_QUOTES.filter(function (q) { return !q.del && mdQuoteOk(q); }).sort(function (a, b) {
      return (Number(b.c) || 0) - (Number(a.c) || 0);
    });
  }
  function mdFOf(id) {
    return mdLiveF().filter(function (f) { return f.id === id; })[0] || null;
  }
  function mdQOf(fid) {
    return mdLiveQ().filter(function (q) { return q.f === fid; });
  }
  function mdQById(id) {
    return mdLiveQ().filter(function (q) { return q.id === id; })[0] || null;
  }

  function mdRenderFav() {
    var b = $('#mdFav');
    if (!b) return;
    b.classList.toggle('on', mdFav);
    b.setAttribute('aria-pressed', mdFav ? 'true' : 'false');
  }
  function mdRender() {
    var fv = $('#mdFoldersView'), lv = $('#mdListView');
    if (!fv || !lv) return;
    mdRenderFav();
    var s = $('#mdSearch');
    var term = String((s && s.value) || '').replace(/^\s+|\s+$/g, '');
    if (term || mdFav) {
      fv.hidden = true; lv.hidden = false;
      mdRenderResults(term);
      return;
    }
    if (mdFolder === '@album') {
      fv.hidden = true; lv.hidden = false;
      mdRenderAlbumAll();
      return;
    }
    if (mdFolder && mdFOf(mdFolder)) {
      fv.hidden = true; lv.hidden = false;
      mdRenderFolder(mdFolder);
      return;
    }
    mdFolder = null;
    fv.hidden = false; lv.hidden = true;
    mdRenderFolders();
  }
  function mdRenderFolders() {
    var box = $('#mdFolders');
    if (!box) return;
    var hn = mdLiveQ().filter(function (q) { return !!q.p; }).length;
    var h = '';
    if (hn) {
      h += '<button class="mdfolder mdfalbum" type="button" data-mdalbum="1" aria-label="사진 앨범, 사진 ' + hn + '장 한번에 보기">' +
        '<span class="mdfi" aria-hidden="true">📸</span>' +
        '<span class="mdfn">사진 앨범</span>' +
        '<span class="mdfc">' + hn + '장</span></button>';
    }
    h += mdLiveF().map(function (f) {
      var n = mdQOf(f.id).length;
      var pn = mdQOf(f.id).filter(function (q) { return !!q.p; }).length;
      return '<div class="mdfolder" role="button" tabindex="0" style="--fc:' + mdCol(f) + '" data-mdfolder="' + esc(f.id) + '" aria-label="' + esc(f.n) + ' 폴더, 글귀 ' + n + '개">' +
        (pn ? '<span class="mdfi mdfpic" aria-hidden="true">📸 ' + pn + '</span>' : '<span class="mdfi" aria-hidden="true">📁</span>') +
        '<span class="mdfn">' + esc(f.n) + '</span>' +
        '<span class="mdfc">' + n + '개</span>' +
        '<button class="mdfedit" type="button" data-mdfedit="' + esc(f.id) + '" aria-label="' + esc(f.n) + ' 폴더 이름 고치기">✏️</button>' +
      '</div>';
    }).join('');
    h += '<button class="mdfolder mdfnew" type="button" id="mdNewFolder">' +
      '<span class="mdplus" aria-hidden="true">＋</span><span class="mdfn">새 폴더</span></button>';
    box.innerHTML = h;
  }
  function mdQuoteCard(q, showFolder) {
    var f = mdFOf(q.f);
    var h = '<article class="mdq" data-mdq="' + esc(q.id) + '">';
    h += '<div class="mdqmain">';
    if (q.p) {
      h += '<button class="mdqthumb" type="button" data-mdphoto="' + esc(q.id) + '" aria-label="사진 크게 보기">' +
        '<img src="' + esc(q.p) + '" alt="글귀 사진" loading="lazy" decoding="async"></button>';
    }
    if (q.t) h += '<p class="mdqtext">' + esc(q.t) + '</p>';
    else if (!q.p) h += '<p class="mdqtext mdqtext-empty">아직 적은 글귀가 없어요</p>';
    h += '</div>';
    h += '<div class="mdqfoot">';
    h += '<span class="mdqfol">' + (showFolder ? '📁 ' + esc(f ? f.n : '지운 폴더') : '') + '</span>';
    h += '<button class="mdqheart' + (q.h ? ' on' : '') + '" type="button" data-mdheart="' + esc(q.id) + '" aria-pressed="' + (q.h ? 'true' : 'false') + '" aria-label="즐겨찾기">❤️</button>';
    h += '<button class="mdqedit" type="button" data-mdedit="' + esc(q.id) + '" aria-label="글귀 고치기">✏️</button>';
    h += '<button class="mdqdel" type="button" data-mddel="' + esc(q.id) + '" aria-label="글귀 지우기">🗑️</button>';
    h += '</div></article>';
    return h;
  }
  function mdRenderFolder(fid) {
    var f = mdFOf(fid);
    if (!f) { mdFolder = null; mdRender(); return; }
    var list = mdQOf(fid);
    var t = $('#mdListTitle');
    if (t) t.innerHTML = '<span class="mdlt-ico" aria-hidden="true">📁</span>' +
      '<span class="mdlt-n">' + esc(f.n) + '</span>' +
      '<span class="mdlt-c">' + list.length + '개</span>';
    mdBlankSay(list.length ? '' : '아직 담긴 글귀가 없어요<br><span>마음에 남은 글귀를 하나 적어 보세요</span>');
    mdPaintView(list, false, 'folder');
  }
  function mdRenderResults(term) {
    var list = mdLiveQ().filter(function (q) {
      if (mdFav && !q.h) return false;
      if (!term) return true;
      var f = mdFOf(q.f);
      var hay = (String(q.t || '') + ' ' + (f ? f.n : '')).toLowerCase();
      return hay.indexOf(term.toLowerCase()) >= 0;
    });
    var t = $('#mdListTitle');
    if (t) t.innerHTML = '<span class="mdlt-n mdlt-res">' + (term ? '🔍 ' + esc(term) : '❤️ 즐겨찾기') + '</span>' +
      '<span class="mdlt-c">' + list.length + '개</span>';
    mdBlankSay(list.length ? '' : (term
      ? '검색 결과가 없어요'
      : '아직 하트를 누른 글귀가 없어요<br><span>마음에 드는 글귀에 ❤️를 눌러 보세요</span>'));
    mdPaintView(list, true, 'results');
  }
  function mdRenderAlbumAll() {
    var list = mdLiveQ().filter(function (q) { return !!q.p; });
    var t = $('#mdListTitle');
    if (t) t.innerHTML = '<span class="mdlt-ico" aria-hidden="true">📸</span>' +
      '<span class="mdlt-n">사진 앨범</span>' +
      '<span class="mdlt-c">' + list.length + '장</span>';
    mdBlankSay(list.length ? '' : '사진이 있는 글귀가 아직 없어요<br><span>글귀를 담을 때 사진을 함께 붙여 보세요</span>');
    mdPaintView(list, true, 'album');
  }
  function mdBlankSay(html) {
    var b = $('#mdBlank');
    if (!b) return;
    b.innerHTML = html || '';
    b.hidden = !html;
  }
  /* 목록·사진 앨범 중 어느 것으로 보여 줄지 */
  function mdViewModeGet() {
    if (mdViewMode !== 'list' && mdViewMode !== 'album') {
      try { mdViewMode = localStorage.getItem(MD_VM_LS) === 'list' ? 'list' : 'album'; }
      catch (e) { mdViewMode = 'album'; }
    }
    return mdViewMode;
  }
  function mdSetViewMode(m) {
    mdViewMode = (m === 'list') ? 'list' : 'album';
    try { localStorage.setItem(MD_VM_LS, mdViewMode); } catch (e) {}
    mdRender();
  }
  /* 사진이 있는 글귀는 4열 네모 앨범으로, 나머지는 지금처럼 글귀 카드로 */
  function mdPaintView(list, showFolder, mode) {
    var photos = list.filter(function (q) { return !!q.p; });
    var tabsOn = (mode !== 'album') && photos.length > 0;
    var album = (mode === 'album') ? photos.length > 0 : (tabsOn && mdViewModeGet() === 'album');
    var tabs = $('#mdViewTabs'), grid = $('#mdAlbum'), ql = $('#mdQuotes');
    if (tabs) {
      tabs.hidden = !tabsOn;
      var nb = $('#mdViewTabsN');
      if (nb) nb.textContent = photos.length + '장';
      $$('[data-mdview]', tabs).forEach(function (b) {
        var on = b.getAttribute('data-mdview') === (album ? 'album' : 'list');
        b.classList.toggle('on', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    MDPIC = photos.map(function (q) { return q.id; });     /* 이 화면에서 넘겨 볼 사진 순서 */
    if (grid) {
      grid.hidden = !album;
      grid.innerHTML = album ? photos.map(function (q) {
        return '<button type="button" class="mdgitem" data-mdphoto="' + esc(q.id) + '" aria-label="사진 크게 보기">' +
          '<img src="' + esc(q.p) + '" alt="글귀 사진" loading="lazy" decoding="async">' +
          (q.h ? '<span class="mdgheart" aria-hidden="true">❤️</span>' : '') +
        '</button>';
      }).join('') : '';
    }
    if (ql) {
      ql.hidden = !!album;
      ql.innerHTML = album ? '' : list.map(function (x) { return mdQuoteCard(x, showFolder); }).join('');
    }
    if (album) mdBlankSay('');
  }
  function mdBackToFolders() {
    var s = $('#mdSearch');
    if (s) s.value = '';
    mdFav = false;
    mdFolder = null;
    mdRender();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) {}
  }

  /* ---------- 시트·뒤로가기 ---------- */
  function mdSheetOpen(id) {
    var el = $('#' + id);
    if (!el) return;
    el.hidden = false;
    document.body.style.overflow = 'hidden';
    if (mdStack.indexOf(id) >= 0) return;
    mdStack.push(id);
    try { history.pushState({ mdSheet: id }, '', location.pathname + location.search + location.hash); } catch (e) {}
  }
  function mdSheetClose(id, fromPop) {
    var el = $('#' + id);
    if (el) el.hidden = true;
    if (id === 'mdFolderSheet') mdEditF = null;
    if (id === 'mdQuoteSheet') { mdEditQ = null; mdFormPhoto = null; }
    if (id === 'mdPhotoView') {
      var im = $('#mdViewImg');
      if (im) im.removeAttribute('src');
      MDPIX = 0;
    }
    var i = mdStack.indexOf(id);
    if (i >= 0) mdStack.splice(i, 1);
    if (!mdStack.length) document.body.style.overflow = '';
    if (fromPop !== true) {
      mdSkipPop++;
      try { history.back(); } catch (e) { mdSkipPop--; }
    }
  }
  function mdSheetTop() { return mdStack.length ? mdStack[mdStack.length - 1] : null; }

  /* ---------- 폴더 시트 ---------- */
  function mdPaintColors() {
    var box = $('#mdFolderColors');
    if (!box) return;
    box.innerHTML = MD_COLORS.map(function (c, i) {
      return '<button type="button" class="mdcol' + (i === mdFormCol ? ' on' : '') + '" data-mdcol="' + i + '"' +
        ' style="--fc:' + c + '" aria-label="폴더 색 ' + (i + 1) + '" aria-pressed="' + (i === mdFormCol ? 'true' : 'false') + '"></button>';
    }).join('');
  }
  function mdOpenFolderSheet(id) {
    mdEditF = id || null;
    var f = id ? mdFOf(id) : null;
    mdFormCol = f ? (Number(f.col) || 0) : (mdLiveF().length % MD_COLORS.length);
    var ti = $('#mdFolderFormTitle');
    if (ti) ti.textContent = f ? '폴더 고치기' : '새 폴더';
    if ($('#mdFolderName')) $('#mdFolderName').value = f ? f.n : '';
    if ($('#mdFolderDel')) $('#mdFolderDel').hidden = !f;
    mdPaintColors();
    mdSheetOpen('mdFolderSheet');
    setTimeout(function () { try { $('#mdFolderName').focus(); } catch (e) {} }, 140);
  }
  function mdSaveFolder() {
    var n = String(($('#mdFolderName') && $('#mdFolderName').value) || '').replace(/^\s+|\s+$/g, '').slice(0, 16);
    if (!n) { toast('폴더 이름을 적어 주세요'); return; }
    var now = Date.now();
    var f = mdEditF ? mdFOf(mdEditF) : null;
    var dup = mdLiveF().some(function (x) { return x.id !== (f ? f.id : '') && x.n === n; });
    if (dup) { toast('같은 이름의 폴더가 이미 있어요'); return; }
    var isNew = !f;
    if (f) {
      f.n = n; f.col = mdFormCol; f.u = now;
    } else {
      var maxO = 0;
      mdLiveF().forEach(function (x) { maxO = Math.max(maxO, Number(x.o) || 0); });
      f = { id: mdUid('mf'), n: n, col: mdFormCol, o: maxO + 1, c: now, u: now };
      MD_FOLDERS.push(f);
    }
    mdPushF(f);
    mdSheetClose('mdFolderSheet');
    mdRender();
    toast(isNew ? '폴더를 만들었어요' : '폴더 이름을 고쳤어요');
  }
  function mdDeleteFolder() {
    var f = mdEditF ? mdFOf(mdEditF) : null;
    if (!f) return;
    var qs = mdQOf(f.id);
    var others = mdLiveF().filter(function (x) { return x.id !== f.id; });
    var target = others[0] || null;
    var msg;
    if (qs.length && target) {
      msg = '「' + f.n + '」 폴더를 지울까요?\n안에 있던 글귀 ' + qs.length + '개는 「' + target.n + '」 폴더로 옮겨 둘게요.';
    } else if (qs.length) {
      msg = '「' + f.n + '」 폴더를 지울까요?\n남은 폴더가 없어서 안에 있던 글귀 ' + qs.length + '개도 함께 지워져요.';
    } else {
      msg = '「' + f.n + '」 폴더를 지울까요?';
    }
    if (!window.confirm(msg)) return;
    var now = Date.now();
    if (target) {
      qs.forEach(function (q) { q.f = target.id; q.u = now; mdPushQ(q); });
    } else {
      qs.forEach(function (q) { q.del = true; q.u = now; mdPushQ(q); });
    }
    f.del = true; f.u = now;
    mdPushF(f);
    if (mdFolder === f.id) mdFolder = null;
    mdSheetClose('mdFolderSheet');
    mdRender();
    toast(target && qs.length ? '폴더를 지우고 글귀는 「' + target.n + '」로 옮겼어요' : '폴더를 지웠어요');
  }

  /* ---------- 글귀 시트 ---------- */
  function mdFolderOptions(sel) {
    return mdLiveF().map(function (f) {
      return '<option value="' + esc(f.id) + '"' + (f.id === sel ? ' selected' : '') + '>' + esc(f.n) + '</option>';
    }).join('');
  }
  function mdPaintPhoto() {
    var add = $('#mdPhotoAdd'), prev = $('#mdPhotoPrev'), img = $('#mdPhotoImg');
    if (!add || !prev) return;
    var has = !!mdFormPhoto;
    add.hidden = has;
    prev.hidden = !has;
    if (img) {
      if (has) img.src = mdFormPhoto;
      else img.removeAttribute('src');
    }
  }
  function mdOpenQuoteSheet(id, defFolder) {
    var fs = mdLiveF();
    if (!fs.length) { toast('먼저 폴더를 하나 만들어 주세요'); mdOpenFolderSheet(null); return; }
    mdEditQ = id || null;
    var q = id ? mdQById(id) : null;
    var fid = q ? q.f : (defFolder || mdFolder || fs[0].id);
    if (!mdFOf(fid)) fid = fs[0].id;
    if ($('#mdQuoteFolder')) $('#mdQuoteFolder').innerHTML = mdFolderOptions(fid);
    var ti = $('#mdQuoteFormTitle');
    if (ti) ti.textContent = q ? '글귀 고치기' : '글귀 추가';
    if ($('#mdQuoteText')) $('#mdQuoteText').value = q ? (q.t || '') : '';
    mdFormPhoto = q ? (q.p || null) : null;
    mdPaintPhoto();
    if ($('#mdQuoteDel')) $('#mdQuoteDel').hidden = !q;
    mdSheetOpen('mdQuoteSheet');
    if (!q) setTimeout(function () { try { $('#mdQuoteText').focus(); } catch (e) {} }, 140);
  }
  function mdSaveQuote() {
    var t = String(($('#mdQuoteText') && $('#mdQuoteText').value) || '').replace(/^\s+|\s+$/g, '');
    if (!t && !mdFormPhoto) { toast('글귀를 적거나 사진을 붙여 주세요'); return; }
    var fid = $('#mdQuoteFolder') ? $('#mdQuoteFolder').value : '';
    if (!mdFOf(fid)) { toast('폴더를 골라 주세요'); return; }
    var now = Date.now();
    var isNew = !mdEditQ;
    var q = mdEditQ ? mdQById(mdEditQ) : null;
    if (q) {
      q.t = t; q.f = fid; q.u = now;
      if (mdFormPhoto) q.p = mdFormPhoto; else delete q.p;
    } else {
      q = { id: mdUid('mq'), f: fid, t: t, h: 0, c: now, u: now };
      if (mdFormPhoto) q.p = mdFormPhoto;
      MD_QUOTES.push(q);
    }
    mdFolder = fid;
    mdPushQ(q);
    mdSheetClose('mdQuoteSheet');
    mdRender();
    toast(isNew ? '글귀를 담았어요 💛' : '글귀를 고쳤어요');
  }
  function mdDeleteQuote(id) {
    var q = mdQById(id);
    if (!q) return;
    if (!window.confirm('이 글귀를 지울까요?')) return;
    q.del = true; q.u = Date.now();
    mdPushQ(q);
    if (mdStack.indexOf('mdQuoteSheet') >= 0) mdSheetClose('mdQuoteSheet');
    mdRender();
    toast('글귀를 지웠어요');
  }
  function mdToggleHeart(id) {
    var q = mdQById(id);
    if (!q) return;
    q.h = q.h ? 0 : 1;
    q.u = Date.now();
    mdPushQ(q);
    mdRender();
  }
  function mdDate(t) {
    var n = Number(t) || 0;
    if (!n) return '';
    var d = new Date(n);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + ('0' + d.getDate()).slice(-2);
  }
  function mdViewPhoto(id) {
    var q = mdQById(id);
    if (!q || !q.p) return;
    if (MDPIC.indexOf(id) < 0) {
      MDPIC = mdLiveQ().filter(function (x) { return !!x.p; }).map(function (x) { return x.id; });
    }
    if (MDPIC.indexOf(id) < 0) MDPIC = [id];
    MDPIX = MDPIC.indexOf(id);
    mdPaintViewer();
    mdSheetOpen('mdPhotoView');
  }
  /* 사진 한 장 + 몇 번째인지 + 글귀·날짜 — 좌우로 넘겨 봐요 */
  function mdPaintViewer() {
    var id = MDPIC[MDPIX];
    var q = id ? mdQById(id) : null;
    var img = $('#mdViewImg'), idx = $('#mdViewIdx'), tx = $('#mdViewText'), mt = $('#mdViewMeta');
    var pv = $('#mdViewPrev'), nx = $('#mdViewNext');
    if (img) {
      if (q && q.p) img.src = q.p;
      else img.removeAttribute('src');
    }
    if (idx) idx.textContent = (MDPIC.length ? (MDPIX + 1) : 0) + ' / ' + MDPIC.length;
    if (tx) tx.textContent = (q && q.t) ? q.t : '';
    if (mt) {
      var f = q ? mdFOf(q.f) : null;
      var bits = [];
      if (f) bits.push('📁 ' + f.n);
      var dt = q ? mdDate(q.c) : '';
      if (dt) bits.push(dt);
      mt.textContent = bits.join(' · ');
    }
    if (pv) pv.disabled = MDPIX <= 0;
    if (nx) nx.disabled = MDPIX >= MDPIC.length - 1;
  }
  function mdStepPhoto(d) {
    if (!MDPIC.length) return;
    var i = MDPIX + d;
    if (i < 0 || i >= MDPIC.length) return;
    MDPIX = i;
    mdPaintViewer();
  }
  /* 캡처 사진은 800px JPEG로 줄여서 담아요 */
  function mdShrink(file, cb) {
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

  /* ---------- 이벤트 ---------- */
  function mdBind() {
    var pane = $('#pane-mind');
    if (!pane) return;
    pane.addEventListener('click', function (e) {
      var el;
      if ((el = e.target.closest('[data-mdfedit]'))) { mdOpenFolderSheet(el.getAttribute('data-mdfedit')); return; }
      if ((el = e.target.closest('[data-mdfolder]'))) {
        mdFolder = el.getAttribute('data-mdfolder');
        mdRender();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e2) {}
        return;
      }
      if ((el = e.target.closest('#mdNewFolder'))) { mdOpenFolderSheet(null); return; }
      if ((el = e.target.closest('[data-mdalbum]'))) {
        mdFolder = '@album';
        mdRender();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e2) {}
        return;
      }
      if ((el = e.target.closest('[data-mdview]'))) { mdSetViewMode(el.getAttribute('data-mdview')); return; }
      if ((el = e.target.closest('#mdBack'))) { mdBackToFolders(); return; }
      if ((el = e.target.closest('#mdAdd'))) { mdOpenQuoteSheet(null, null); return; }
      if ((el = e.target.closest('[data-mdheart]'))) { mdToggleHeart(el.getAttribute('data-mdheart')); return; }
      if ((el = e.target.closest('[data-mdphoto]'))) { mdViewPhoto(el.getAttribute('data-mdphoto')); return; }
      if ((el = e.target.closest('[data-mdedit]'))) { mdOpenQuoteSheet(el.getAttribute('data-mdedit'), null); return; }
      if ((el = e.target.closest('[data-mddel]'))) { mdDeleteQuote(el.getAttribute('data-mddel')); return; }
    });
    pane.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var el = e.target.closest('[data-mdfolder]');
      if (!el || e.target.closest('[data-mdfedit]')) return;
      e.preventDefault();
      mdFolder = el.getAttribute('data-mdfolder');
      mdRender();
    });

    var s = $('#mdSearch');
    if (s) {
      s.addEventListener('input', function () { mdRender(); });
      s.addEventListener('search', function () { mdRender(); });
    }
    var fav = $('#mdFav');
    if (fav) fav.addEventListener('click', function () { mdFav = !mdFav; mdRender(); });

    var ff = $('#mdFolderForm');
    if (ff) ff.addEventListener('submit', function (e) { e.preventDefault(); mdSaveFolder(); });
    var fc = $('#mdFolderColors');
    if (fc) fc.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mdcol]');
      if (!b) return;
      mdFormCol = Number(b.getAttribute('data-mdcol')) || 0;
      mdPaintColors();
    });
    var fd = $('#mdFolderDel');
    if (fd) fd.addEventListener('click', mdDeleteFolder);

    var qf = $('#mdQuoteForm');
    if (qf) qf.addEventListener('submit', function (e) { e.preventDefault(); mdSaveQuote(); });
    var qd = $('#mdQuoteDel');
    if (qd) qd.addEventListener('click', function () { if (mdEditQ) mdDeleteQuote(mdEditQ); });
    var pa = $('#mdPhotoAdd');
    if (pa) pa.addEventListener('click', function () { var inp = $('#mdPhotoInput'); if (inp) inp.click(); });
    var pd = $('#mdPhotoDel');
    if (pd) pd.addEventListener('click', function () { mdFormPhoto = null; mdPaintPhoto(); });
    var pi = $('#mdPhotoInput');
    if (pi) pi.addEventListener('change', function () {
      var f = pi.files && pi.files[0];
      pi.value = '';
      if (!f) return;
      mdShrink(f, function (data) {
        if (!data) { toast('사진을 읽지 못했어요 · 다른 사진으로 해보세요'); return; }
        mdFormPhoto = data;
        mdPaintPhoto();
      });
    });

    $$('[data-mdclose]').forEach(function (b) {
      b.addEventListener('click', function () { mdSheetClose(b.getAttribute('data-mdclose')); });
    });

    /* 사진 뷰어 — ‹ › 버튼과 좌우 스와이프로 넘겨 봐요 */
    var vp = $('#mdViewPrev'), vn = $('#mdViewNext');
    if (vp) vp.addEventListener('click', function () { mdStepPhoto(-1); });
    if (vn) vn.addEventListener('click', function () { mdStepPhoto(1); });
    var vc = $('#mdViewCard');
    if (vc) {
      var sx = 0, sy = 0, sw = false;
      vc.addEventListener('touchstart', function (e) {
        if (!e.touches || e.touches.length !== 1) { sw = false; return; }
        sx = e.touches[0].clientX; sy = e.touches[0].clientY; sw = true;
      }, { passive: true });
      vc.addEventListener('touchend', function (e) {
        if (!sw) return;
        sw = false;
        var t = e.changedTouches && e.changedTouches[0];
        if (!t) return;
        var dx = t.clientX - sx, dy = t.clientY - sy;
        if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
        mdStepPhoto(dx < 0 ? 1 : -1);
      }, { passive: true });
    }
    window.addEventListener('popstate', function () {
      if (mdSkipPop > 0) { mdSkipPop--; return; }
      var top = mdSheetTop();
      if (top) mdSheetClose(top, true);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var top = mdSheetTop();
      if (top) mdSheetClose(top);
    });
    document.addEventListener('keydown', function (e) {
      var pv = $('#mdPhotoView');
      if (!pv || pv.hidden) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); mdStepPhoto(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); mdStepPhoto(-1); }
    });
  }

  mdLoadLocal();
  mdBind();
  mdRender();
  mdNote();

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

  /* ---------- 안드로이드 뒤로가기: 탭·💛 이런마음 한 단계씩 ----------
     맨 마지막에 걸어 시트(루틴·기프티콘·이런마음)·인앱 뷰어의 popstate가 먼저 닫히게 합니다. */
  window.addEventListener('popstate', function (e) {
    var st = e.state || history.state;
    /* 시트·인앱 뷰어가 자기 칸을 밀어 둔 경우 — 그 칸이 빠졌으니 화면은 각자 닫았습니다 */
    if (st && (st.hapingGuard || st.mdSheet || st.rtSheet || st.gfModal || st.officeApp)) {
      if (st.hapingGuard) NAV_GUARD = true;
      return;
    }
    NAV_GUARD = false;
    if (navMindInner()) { navMindReset(); navGuardOn(); return; }   /* 폴더 → 폴더 목록 */
    if (TAB_CUR !== 'map') { showTab('map'); return; }             /* 안쪽 탭 → 📍 맵 */
  });

  /* 서비스 워커 (설치형 앱) */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
