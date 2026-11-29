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
      wbRemoteLoad();
      trRemoteLoad();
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
    db.ref(TR_PATH + '/' + trip.id).set(trip).catch(function () {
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
      trMergeRemote(snap.val());
      trSaveLocal();
      trRenderList();
      if (TRV.id) trOpenTrip(TRV.id, true);
      trNote();
      trSeedPushOnce(snap.val());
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
    if (boxMap) boxMap.hidden = false;
    $('#tripDetailView').hidden = true;
    trNote();
  }

  /* ---------- 상세 ---------- */
  function trOpenTrip(id, keepScroll) {
    var t = trFind(id);
    if (!t) return;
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
    trRenderDays();
    if (TRV.view === 'map') trRenderMap(); else trRenderTimeline();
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

  function trOnShow() {
    if (TRV.id) {
      trRenderDetail();
      setTimeout(function () { if (trMainMap) trMainMap.invalidateSize(); }, 80);
    } else {
      trRenderList();
    }
  }

  /* 탭 이동 시 여행 화면 갱신 */
  var trBaseShowTab = showTab;
  showTab = function (name) {
    trBaseShowTab(name);
    if (name === 'travel') trOnShow();
  };

  trLoadLocal();
  trBind();
  trRenderList();
  trNote();

  /* 서비스 워커 (설치형 앱) */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
