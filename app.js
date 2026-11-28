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
     1. 탭
     ============================================================ */
  function showTab(name) {
    $$('.tab').forEach(function (b) {
      var on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.pane').forEach(function (p) { p.classList.toggle('on', p.id === 'pane-' + name); });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  $$('.tab').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.tab); });
  });
  $$('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () { showTab(b.dataset.goto); });
  });

  var now = new Date();
  $('#todayLine').textContent = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' +
    WD[now.getDay()] + '요일 · 하핑이가 챙길게요';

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

  function renderAll() {
    renderKids(DATA.state);
    renderAcademy(DATA.academy);
    renderFridge(DATA.fridge);
    if (DATA.state) {
      var ids = kidIds(DATA.state);
      setSum('family', ids.map(function (id) { return kidName(DATA.state, id) + ' ' + kidPoint(DATA.state, id) + 'P'; }).join(' · '));
    }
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
     7. 토스트 & 시작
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
  initFirebase();
  updateMemoHelp();

  /* 서비스 워커 (설치형 앱) */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
