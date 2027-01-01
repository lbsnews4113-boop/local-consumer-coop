/* =====================================================================
   로컬소비자협동조합 — 1단계 미니앱 스크립트 (오프라인 전용)
   ===================================================================== */
(function () {
  'use strict';

  /* ---------- 기본 도우미 ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  var TERMS = window.TERMS;
  var D = TERMS.docs;
  var PFX = 'coop.v1.';
  function won(n) { return Number(n || 0).toLocaleString('ko-KR'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function digits(s) { return String(s == null ? '' : s).replace(/\D/g, ''); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(ts) { var d = new Date(ts); return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.'; }
  function dateTimeStr(ts) {
    var d = new Date(ts);
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function newId(prefix) {
    var d = new Date();
    var ts = String(d.getFullYear()).slice(2) + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', r = '';
    for (var i = 0; i < 3; i++) r += chars.charAt(Math.floor(Math.random() * chars.length));
    return (prefix || 'LC') + '-' + ts + '-' + r;
  }
  var CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>';
  var CHEV = '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  var XSVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  var CHEVR = '<svg class="core-go" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>';

  /* 법인통장이 개설되면 아래 bank / number 에 실제 값을 넣으면 앱 전체에 반영됩니다. */
  var ACCOUNT = { bank: '', number: '', holder: '로컬소비자협동조합' };

  /* ---------- 구글 시트 자동 접수 (선택) ----------
     아래 SHEET_ENDPOINT 가 비어 있으면 지금처럼 1단계(이 기기에만 저장) 모드로 동작합니다.
     Google Apps Script 웹 앱을 '모든 사용자'로 배포한 뒤 나오는 /exec 주소를
     따옴표 안에 그대로 넣으면, 제출할 때마다 구글 시트 '로컬소비자협동조합_신청명부'로
     신청서를 자동 전송합니다. (배포 안내: local-consumer-coop-sheets/SETUP_GUIDE.md) */
  var SHEET_ENDPOINT = 'https://script.google.com/macros/s/AKfycbx4LrHJa2R-85XRjjEicYml1zkmWSH-cXuaQ8OAOQCC5rrwFvuvsnU3E-_CMbKIWw5Z/exec';
  function sheetEnabled() {
    return /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(\?[^\s]*)?$/.test(String(SHEET_ENDPOINT || '').trim());
  }

  /* ---------- 토스트 ---------- */
  var toastTimer = null;
  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2800);
  }

  /* ---------- 앱 공유 ----------
     ① 스마트폰 기본 공유 시트(navigator.share)가 있으면 그대로 호출합니다(취소는 조용히 넘어감).
     ② 없거나 실패하면 공개 주소를 클립보드에 복사(writeText → 안 되면 textarea + execCommand)하고 토스트를 띄웁니다. */
  var SHARE_URL = 'https://lbsnews4113-boop.github.io/local-consumer-coop/';
  var SHARE_TITLE = '로컬소비자협동조합';
  var SHARE_TEXT = '함께 만들고 함께 누리는 로컬소비자협동조합 공식 앱입니다.';
  var SHARE_COPIED = '앱 링크가 복사되었습니다!';
  function copyShareLink() {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(SHARE_URL).then(function () { return true; }, function () { return copyText(SHARE_URL); });
    }
    return Promise.resolve(copyText(SHARE_URL));
  }
  function copyShareLinkAndTell() {
    copyShareLink().then(function (ok) {
      if (ok) { toast(SHARE_COPIED); return; }
      showManualCopy(SHARE_URL);
    });
  }
  function shareApp() {
    if (navigator.share) {
      try {
        var p = navigator.share({ title: SHARE_TITLE, text: SHARE_TEXT, url: SHARE_URL });
        if (p && typeof p.then === 'function') {
          p.then(function () {}, function (err) {
            if (err && err.name === 'AbortError') return; /* 사용자가 공유를 취소함 */
            copyShareLinkAndTell();
          });
        }
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    copyShareLinkAndTell();
  }

  /* ---------- 숫자 롤링 ---------- */
  function animateWon(el, target) {
    if (!el) return;
    var from = el.dataset.v != null && el.dataset.v !== '' ? Number(el.dataset.v) : target;
    el.dataset.v = target;
    if (el._raf) cancelAnimationFrame(el._raf);
    if (from === target) { el.textContent = won(target) + '원'; return; }
    var start = performance.now(), dur = 280;
    function step(now) {
      var p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      el.textContent = won(Math.round(from + (target - from) * e)) + '원';
      if (p < 1) el._raf = requestAnimationFrame(step); else el.textContent = won(target) + '원';
    }
    el._raf = requestAnimationFrame(step);
  }

  /* ---------- 복사 ----------
     모바일 앱 웹뷰에는 브라우저 클립보드 API가 없으므로,
     보이지 않는 textarea 를 선택해 execCommand('copy') 를 누른 차례에 바로 시도하고,
     그래도 복사되지 않으면 손가락으로 길게 눌러 고를 수 있는 글상자로 내용을 보여 준다. */
  function copyText(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.setAttribute('aria-hidden', 'true');
      ta.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;border:0;padding:0;';
      document.body.appendChild(ta);
      ta.focus({ preventScroll: true });
      ta.select(); ta.setSelectionRange(0, text.length);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }
  function doCopy(text, okMsg) {
    var ok = copyText(text);
    if (ok) { toast(okMsg || '복사했어요.'); return true; }
    showManualCopy(text);
    return false;
  }
  function showManualCopy(text) {
    pushModal({
      title: '길게 눌러 복사해 주세요',
      body: '<p class="hint" style="margin:0 0 6px">이 화면에서는 자동 복사가 막혀 있어요. 아래 내용을 길게 눌러 전체를 선택한 뒤 “복사”를 눌러 주세요.</p>' +
        '<textarea class="input manual-copy" readonly aria-label="복사할 내용">' + esc(text) + '</textarea>' +
        '<p class="hint" style="margin-top:6px">내용을 모두 선택해 두었습니다. 길게 누르면 “복사” 메뉴가 나타납니다.</p>',
      foot: '<button type="button" class="btn btn-primary btn-block" data-close="1">닫기</button>',
      onMount: function (root) { var ta = root.querySelector('.manual-copy'); if (ta) { setTimeout(function () { try { ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length); } catch (e) {} }, 60); } }
    });
  }

  /* ---------- 모달 스택 ---------- */
  var modalStack = [];
  var lastFocus = null;
  function renderModal() {
    var root = $('#modalRoot');
    if (!modalStack.length) {
      root.hidden = true; root.innerHTML = '';
      document.body.classList.remove('modal-open');
      if (lastFocus && document.contains(lastFocus)) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
      lastFocus = null;
      return;
    }
    var m = modalStack[modalStack.length - 1];
    if (!document.body.classList.contains('modal-open')) lastFocus = document.activeElement;
    root.hidden = false;
    document.body.classList.add('modal-open');
    root.innerHTML =
      '<div class="modal-backdrop" data-close="1"></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" aria-label="' + esc(m.title) + '">' +
        '<div class="sheet-head"><h3 class="sheet-title">' + esc(m.title) + '</h3>' +
        '<button class="sheet-x" type="button" data-close="1" aria-label="닫기">' + XSVG + '</button></div>' +
        '<div class="sheet-body">' + m.body + '</div>' +
        (m.foot ? '<div class="sheet-foot">' + m.foot + '</div>' : '') +
      '</div>';
    if (m.onMount) m.onMount(root);
    var btn = root.querySelector('.sheet-x');
    if (btn) { try { btn.focus({ preventScroll: true }); } catch (e) {} }
  }
  function pushModal(m) { modalStack.push(m); renderModal(); }
  function popModal() { var m = modalStack.pop(); renderModal(); if (m && m.onClose) m.onClose(); }
  function closeAllModals() { modalStack = []; renderModal(); }

  $('#modalRoot').addEventListener('click', function (e) {
    if (e.target.closest('[data-close]')) popModal();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) popModal();
  });

  /* ---------- 저장소 (항목별 키 분리) ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function saveJoin(rec) { return lsSet(PFX + 'join.' + rec.id, JSON.stringify(rec)); }
  function saveCms(rec) { return lsSet(PFX + 'cms.' + rec.id, JSON.stringify(rec)); }
  function getSaved() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (!k) continue;
        var kind = null;
        if (k.indexOf(PFX + 'join.') === 0) kind = 'join';
        else if (k.indexOf(PFX + 'cms.') === 0) kind = 'cms';
        if (!kind) continue;
        try {
          var rec = JSON.parse(localStorage.getItem(k));
          if (rec && rec.id) out.push({ key: k, kind: kind, rec: rec });
        } catch (e) {}
      }
    } catch (e) {}
    out.sort(function (a, b) { return (b.rec.ts || 0) - (a.rec.ts || 0); });
    return out;
  }
  function refreshSavedUI() {
    var n = getSaved().length;
    var a = $('#savedCount'), b = $('#savedCount2');
    if (a) a.textContent = String(n);
    if (b) b.textContent = String(n);
    renderMyName();
  }

  /* =====================================================================
     구글 시트 자동 접수
     ---------------------------------------------------------------------
     · SHEET_ENDPOINT 가 비어 있으면 아무 일도 하지 않습니다 (1단계 그대로).
     · 주소가 채워져 있으면 제출 시 rec.sheet.state 를 sending → sent/failed
       로 기록하고, 확인증 화면의 상태 배지(#mSheetStatus)에 보여 줍니다.
     · fetch 는 mode:'no-cors' + text/plain (CORS 사전 요청 없음)이라 응답을
       읽을 수 없습니다. 그래서 fetch 가 성공하면 '전송 요청 완료', 실패하면
       '전송 실패'로만 표시하고, 시트 반영 여부는 단정하지 않습니다.
     ===================================================================== */
  /* 소속 지역·지부(선택) — 새 열을 만들지 않고 시트의 기존 ‘비고’(note) 칸에만 적는다.
     Apps Script(v4)는 join·cms 모두 p.note 를 비고 칸에 넣고, 값이 없으면 ‘앱 자동 접수’로 채운다. */
  function branchNote(branch) {
    var b = String(branch == null ? '' : branch).trim();
    return b ? '소속 지역·지부: ' + b : '';
  }
  function sheetPayload(rec) {
    if (rec.kind === 'join') {
      return {
        type: 'join', id: rec.id, ts: rec.ts, dateTime: dateTimeStr(rec.ts),
        joinType: rec.type,
        name: rec.name || '', bizno: rec.bizno || '', ceo: rec.ceo || '', manager: rec.manager || '',
        phone: rec.phone || '', email: rec.email || '', addr: rec.addr || '', ref: rec.ref || '',
        branch: rec.branch || '', note: branchNote(rec.branch),
        shares: rec.shares, fee: rec.fee, invest: rec.invest, total: rec.total,
        agree: {
          terms: !!(rec.agree && rec.agree.terms), duties: !!(rec.agree && rec.agree.duties),
          privacy: !!(rec.agree && rec.agree.privacy), marketing: !!(rec.agree && rec.agree.marketing)
        }
      };
    }
    return {
      type: 'cms', id: rec.id, ts: rec.ts, dateTime: dateTimeStr(rec.ts),
      payKind: rec.payKind, amount: rec.amount, day: rec.day, bank: rec.bank,
      acct: rec.acct, holder: rec.holder, idType: rec.idType, idNum: rec.idNum,
      branch: rec.branch || '', note: branchNote(rec.branch),
      agree: !!rec.agree, signed: !!rec.sig
    };
  }
  function sheetPersist(rec) { if (rec.kind === 'join') saveJoin(rec); else saveCms(rec); }

  function postToSheet(payload) {
    if (typeof fetch !== 'function') return Promise.resolve(false);
    try {
      return fetch(String(SHEET_ENDPOINT || '').trim(), {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      }).then(function () { return true; }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  function sheetStatusHTML(rec) {
    var st = rec && rec.sheet && rec.sheet.state;
    if (st === 'sending') return '<span class="badge-muted">구글 시트로 보내는 중…</span>';
    if (st === 'sent') return '<span class="stamp-badge">' + CHECK + '<span>구글 시트로 전송 요청 완료</span></span>' +
      '<span class="badge-sub">‘로컬소비자협동조합_신청명부’ 시트(소유자 전용)에 접수됩니다. 반영 여부는 잠시 후 시트에서 확인해 주세요.</span>';
    if (st === 'failed') return '<span class="tag amber">구글 시트 전송 실패</span>' +
      '<span class="badge-sub">이 기기에는 저장되어 있어요. 잠시 뒤 다시 보내 주세요.</span>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-sheet-retry="1">다시 보내기</button>';
    return '';
  }
  function paintSheetStatus(rec) {
    var el = document.getElementById('mSheetStatus');
    if (!el || el.getAttribute('data-rec') !== rec.id) return;
    el.innerHTML = sheetStatusHTML(rec);
  }
  function sheetStatusBoxHTML(rec) {
    if (!sheetEnabled()) return '';
    return '<div class="badge-row" id="mSheetStatus" data-rec="' + esc(rec.id) + '" aria-live="polite">' + sheetStatusHTML(rec) + '</div>';
  }
  function sendToSheet(rec) {
    if (!sheetEnabled()) return;
    rec.sheet = { state: 'sending', at: Date.now() };
    sheetPersist(rec);
    paintSheetStatus(rec);
    postToSheet(sheetPayload(rec)).then(function (ok) {
      rec.sheet = { state: ok ? 'sent' : 'failed', at: Date.now() };
      sheetPersist(rec);
      paintSheetStatus(rec);
    });
  }
  function wireSheetRetry(root, rec) {
    var el = root.querySelector('#mSheetStatus');
    if (!el || !sheetEnabled()) return;
    el.addEventListener('click', function (e) {
      if (!e.target.closest('[data-sheet-retry]')) return;
      if (rec.sheet && rec.sheet.state === 'sending') return;
      sendToSheet(rec);
    });
  }
  function histSheetPill(r) {
    var st = r && r.sheet && r.sheet.state;
    if (!st) return '';
    if (st === 'sent') return '<div style="margin-top:6px"><span class="pill">시트 전송 요청 완료</span></div>';
    if (st === 'failed') return '<div style="margin-top:6px"><span class="pill sample">시트 전송 실패</span></div>';
    if (st === 'sending') return '<div style="margin-top:6px"><span class="pill">시트 전송 중…</span></div>';
    return '';
  }
  /* 위 페이지의 안내 문구를 시트 자동 접수 모드에 맞게 바꿉니다 (주소가 비어 있으면 그대로 둠). */
  function applySheetModeTexts() {
    if (!sheetEnabled()) return;
    var map = {
      stageNote07: '지금 화면은 구글 시트 자동 접수 모드입니다. 작성하신 신청서는 제출 즉시 구글 시트 ‘로컬소비자협동조합_신청명부’(소유자 전용)로 접수되며, 법인통장·사무국·CMS 대행사(효성·나이스 등) 계약 후 정식 가입 승인과 출금이체가 시작됩니다.',
      footerStageNote: '가입 신청서·CMS 동의 신청서는 제출하시면 구글 시트 신청명부로 자동 접수됩니다. 실제 가입 확정은 출자금 납입과 이사회 승인 후입니다(정관 제11조).',
      joinStageNotice: '제출하신 신청서는 구글 시트 신청명부로 자동 접수되고 이 기기에도 보관됩니다. 실제 가입 승인은 출자금 납입과 사무국 확인 뒤 진행합니다.',
      joinSubmitHint: '제출하시면 신청서 요약과 디지털 신청 확인증을 보여드리고, 구글 시트 신청명부로 자동 접수합니다.',
      cmsStageNotice: '※ 실제 정기 자동출금은 법인통장 및 CMS 대행사(효성·나이스 등) 계약 완료 후 연동됩니다. 지금 제출하시면 출금이체 동의 신청서가 구글 시트 신청명부로 자동 접수됩니다.',
      cmsSubmitHint: '제출하시면 동의 신청 확인증을 보여드리고 구글 시트 신청명부로 자동 접수합니다. 실제 출금은 아직 일어나지 않습니다.'
    };
    Object.keys(map).forEach(function (id) { var el = document.getElementById(id); if (el) el.textContent = map[id]; });
  }
  /* 신청서 복사·확인증에 붙는 안내 문장 */
  function sheetCopyHead(rec, kind) {
    var st = rec && rec.sheet && rec.sheet.state;
    if (st === 'sent') return kind === 'join' ? '※ 앱에서 작성해 구글 시트 신청명부로 전송한 가입신청서입니다. ' : '※ 앱에서 작성해 구글 시트 신청명부로 전송한 CMS 출금이체 동의 신청서입니다. ';
    if (st === 'failed') return kind === 'join' ? '※ 앱에서 작성해 이 기기에 저장한 가입신청서입니다(구글 시트 전송 실패). ' : '※ 앱에서 작성해 이 기기에 저장한 CMS 출금이체 동의 신청서입니다(구글 시트 전송 실패). ';
    if (st === 'sending') return kind === 'join' ? '※ 앱에서 작성해 구글 시트 신청명부로 보내는 중인 가입신청서입니다(이 기기에도 저장). ' : '※ 앱에서 작성해 구글 시트 신청명부로 보내는 중인 CMS 동의 신청서입니다(이 기기에도 저장). ';
    return kind === 'join' ? '※ 1단계 앱에서 이 기기에 저장된 가입신청서입니다. ' : '※ 1단계 앱에서 이 기기에 저장된 동의 신청서입니다. ';
  }

  /* ---------- 탭 이동 ---------- */
  var currentTab = 'home';
  var rendered = {};
  var termsDoc = 'jeonggwan';
  function go(tab) {
    var prevTab = currentTab;
    currentTab = tab;
    if (prevTab === 'admin' && tab !== 'admin') adminLockQuiet();
    $$('.tab').forEach(function (sec) { sec.classList.toggle('is-active', sec.dataset.tab === tab); });
    $$('.tabbar button').forEach(function (b) { b.setAttribute('aria-selected', b.dataset.go === tab ? 'true' : 'false'); });
    if (tab === 'terms') { ensureDoc(termsDoc); if (!$('#zgCoreList').children.length) renderZgCore(); }
    if (tab === 'transfer') refreshTransfer();
    if (tab === 'home') refreshSavedUI();
    if (tab === 'cms') requestAnimationFrame(function () { if (window.SIG) SIG.ensure(); });
    if (tab === 'admin') adminOnEnter();
    window.scrollTo(0, 0);
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-go]');
    if (!t) return;
    go(t.dataset.go);
    if (t.dataset.go === 'join' && t.dataset.jointype) setJoinType(t.dataset.jointype);
  });
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-share]')) shareApp();
  });
  document.addEventListener('click', function (e) {
    var s = e.target.closest('[data-scroll]');
    if (!s) return;
    var el = document.getElementById(s.dataset.scroll);
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (err) { el.scrollIntoView(); }
  });

  /* =====================================================================
     가입 신청
     ===================================================================== */
  var J = { type: 'personal', shares: 1 };

  function fmtPhone(v) {
    var d = digits(v).slice(0, 11);
    if (!d) return '';
    if (d.charAt(0) === '0' && d.charAt(1) === '2') {
      if (d.length <= 2) return d;
      if (d.length <= 5) return '02-' + d.slice(2);
      if (d.length <= 9) return '02-' + d.slice(2, d.length - 4) + '-' + d.slice(d.length - 4);
      return '02-' + d.slice(2, 6) + '-' + d.slice(6, 10);
    }
    if (d.length <= 3) return d;
    if (d.length < 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + (d.length > 6 ? '-' + d.slice(6) : '');
    return d.slice(0, 3) + '-' + d.slice(3, d.length - 4) + '-' + d.slice(d.length - 4);
  }
  function fmtBizno(v) {
    var d = digits(v).slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 5) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }

  function setJoinType(t) {
    J.type = (t === 'corporate') ? 'corporate' : 'personal';
    $$('#joinType button').forEach(function (b) {
      var on = b.dataset.type === J.type;
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('[data-only]').forEach(function (el) { el.hidden = el.dataset.only !== J.type; });
    $('#joinInfoTitle').textContent = J.type === 'corporate' ? '회원사(법인) 정보' : '신청인 정보';
    $('#lbl-j-addr').innerHTML = (J.type === 'corporate' ? '본점 소재지 (사업장 주소)' : '주소') + '<span class="req">필수</span>';
    $('#lbl-j-phone').innerHTML = (J.type === 'corporate' ? '담당자 연락처' : '연락처') + '<span class="req">필수</span>';
    clearErrors();
  }

  function setShares(n) {
    n = Math.round(Number(n));
    if (!isFinite(n)) n = 1;
    n = Math.max(1, Math.min(100, n));
    J.shares = n;
    $('#j-shares').value = String(n);
    $$('#shChips .chip').forEach(function (c) { c.classList.toggle('is-on', Number(c.dataset.n) === n); });
    $('#shMinus').disabled = n <= 1;
    $('#shPlus').disabled = n >= 100;
    var badge = $('#shBadge');
    if (n >= 3) {
      badge.innerHTML = '<span class="stamp-badge">' + CHECK + '<span>대의원 후보 자격 요건 충족 · ' + n + '좌 (3좌 이상)</span></span>' +
        '<span class="badge-sub">정관 제32조⑥ — 후보 등록일 현재 3좌(300,000원) 이상 납입</span>';
    } else {
      badge.innerHTML = '<span class="badge-muted">대의원 후보 자격(3좌 이상)까지 ' + (3 - n) + '좌 남았어요</span>';
    }
    $('#totShares').textContent = n + '좌 × 100,000원';
    $('#totInvest').textContent = won(n * 100000) + '원';
    animateWon($('#totAmount'), 10000 + n * 100000);
  }

  function clearErrors() {
    $$('.err').forEach(function (p) { p.classList.remove('show'); p.textContent = ''; });
    $$('.invalid').forEach(function (i) { i.classList.remove('invalid'); i.removeAttribute('aria-invalid'); });
    var sb = $('#sigBox'); if (sb) sb.classList.remove('invalid');
  }
  function applyErrors(map) {
    clearErrors();
    var first = null;
    Object.keys(map).forEach(function (id) {
      var p = document.getElementById('err-' + id);
      if (p) { p.textContent = map[id]; p.classList.add('show'); }
      var inp = document.getElementById(id);
      if (inp && inp.classList && inp.classList.contains('input')) { inp.classList.add('invalid'); inp.setAttribute('aria-invalid', 'true'); }
      if (!first) first = inp || p;
    });
    return first;
  }
  function focusFirst(el) {
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
    if (el.focus && (el.tagName === 'INPUT' || el.tagName === 'SELECT' || el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON')) {
      setTimeout(function () { try { el.focus({ preventScroll: true }); } catch (e) {} }, 350);
    }
  }

  function joinCopyText(rec) {
    var L = [];
    L.push('[로컬소비자협동조합 조합원 가입신청서]');
    L.push('신청번호: ' + rec.id);
    L.push('신청 구분: ' + (rec.type === 'corporate' ? '법인 회원사' : '개인 조합원'));
    if (rec.type === 'corporate') {
      L.push('상호: ' + rec.name);
      L.push('사업자등록번호: ' + rec.bizno);
      L.push('대표자명: ' + rec.ceo);
      L.push('담당자 성명: ' + rec.manager);
    } else {
      L.push('성명: ' + rec.name);
    }
    L.push('연락처: ' + fmtPhone(rec.phone));
    if (rec.email) L.push('이메일: ' + rec.email);
    L.push('주소: ' + rec.addr);
    if (rec.ref) L.push('추천인: ' + rec.ref);
    if (rec.branch) L.push('소속 지역·지부: ' + rec.branch);
    L.push('출자 좌수: ' + rec.shares + '좌');
    L.push('평생 가입비: 10,000원 (1회)');
    L.push('출자금: ' + won(rec.invest) + '원 (' + rec.shares + '좌 × 100,000원)');
    L.push('총 납부액: ' + won(rec.total) + '원');
    L.push('동의: 정관·규약 동의 / 납입·의무 확인 / 개인정보 수집·이용' + (rec.agree && rec.agree.marketing ? ' / 광고성 정보 수신' : ' / 광고성 정보 수신 미동의'));
    L.push('신청일시: ' + dateTimeStr(rec.ts));
    L.push(sheetCopyHead(rec, 'join') + '실제 조합원 확정은 출자금 납입과 이사회 승인 후입니다(정관 제11조).');
    return L.join('\n');
  }

  function collectJoin() {
    var t = J.type;
    var rec = { id: newId('LC-J'), kind: 'join', type: t };
    if (t === 'personal') rec.name = $('#j-name').value.trim();
    else {
      rec.name = $('#j-corp').value.trim();
      rec.bizno = digits($('#j-bizno').value);
      rec.ceo = $('#j-ceo').value.trim();
      rec.manager = $('#j-manager').value.trim();
    }
    rec.phone = digits($('#j-phone').value);
    rec.email = $('#j-email').value.trim();
    rec.addr = $('#j-addr').value.trim();
    rec.ref = $('#j-ref').value.trim();
    rec.branch = $('#j-branch').value.trim();
    rec.shares = J.shares;
    rec.fee = 10000;
    rec.invest = rec.shares * 100000;
    rec.total = rec.fee + rec.invest;
    rec.agree = {
      terms: $('#agTerms').checked, duties: $('#agDuties').checked,
      privacy: $('#agPrivacy').checked, marketing: $('#agMarketing').checked
    };
    rec.ts = Date.now();
    rec.createdAt = new Date(rec.ts).toISOString();
    return rec;
  }

  function validateJoin(rec) {
    var e = {};
    if (rec.type === 'personal') {
      if (!rec.name) e['j-name'] = '성명을 입력해 주세요.';
    } else {
      if (!rec.name) e['j-corp'] = '상호(법인명)를 입력해 주세요.';
      if (rec.bizno.length !== 10) e['j-bizno'] = '사업자등록번호 10자리를 입력해 주세요. 예: 123-45-67890';
      if (!rec.ceo) e['j-ceo'] = '대표자명을 입력해 주세요.';
      if (!rec.manager) e['j-manager'] = '담당자 성명을 입력해 주세요.';
    }
    if (rec.phone.length < 9 || rec.phone.charAt(0) !== '0') e['j-phone'] = '연락처를 정확히 입력해 주세요. 예: 010-1234-5678';
    if (rec.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rec.email)) e['j-email'] = '이메일 형식이 올바르지 않아요. 예: name@example.com';
    if (!rec.addr) e['j-addr'] = rec.type === 'corporate' ? '본점 소재지를 입력해 주세요.' : '주소를 입력해 주세요.';
    if (!rec.agree.terms || !rec.agree.duties || !rec.agree.privacy) {
      e['ag'] = '필수 약관 3가지에 모두 동의해 주세요. (전문을 확인하신 뒤 체크해 주세요)';
    }
    return e;
  }

  function resetJoinForm() {
    ['j-name', 'j-corp', 'j-bizno', 'j-ceo', 'j-manager', 'j-phone', 'j-email', 'j-addr', 'j-ref', 'j-branch'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.value = '';
    });
    ['agTerms', 'agDuties', 'agPrivacy', 'agMarketing', 'agAll'].forEach(function (id) { var el = document.getElementById(id); if (el) el.checked = false; });
    clearErrors();
    setShares(1);
  }

  function submitJoin() {
    var rec = collectJoin();
    var errs = validateJoin(rec);
    if (Object.keys(errs).length) {
      var first = applyErrors(errs);
      toast('입력하신 내용을 확인해 주세요.');
      focusFirst(first);
      return;
    }
    if (sheetEnabled()) rec.sheet = { state: 'sending', at: Date.now() };
    if (!saveJoin(rec)) { toast('저장 공간이 부족해 신청서를 저장하지 못했어요.'); return; }
    refreshSavedUI();
    openJoinSuccess(rec);
    resetJoinForm();
    if (sheetEnabled()) sendToSheet(rec);
  }

  function certJoinHTML(rec) {
    var typeLabel = rec.type === 'corporate' ? '법인 회원사' : '개인 조합원';
    var nameLabel = rec.type === 'corporate' ? '상호' : '성명';
    var rows = '';
    rows += '<div><dt>구분</dt><dd>' + typeLabel + '</dd></div>';
    if (rec.type === 'corporate') {
      rows += '<div><dt>상호</dt><dd>' + esc(rec.name) + '</dd></div>';
      rows += '<div><dt>대표자</dt><dd>' + esc(rec.ceo) + '</dd></div>';
    } else {
      rows += '<div><dt>성명</dt><dd>' + esc(rec.name) + '</dd></div>';
    }
    rows += '<div><dt>출자 좌수</dt><dd>' + rec.shares + '좌 (' + won(rec.invest) + '원)</dd></div>';
    rows += '<div><dt>총 납부액</dt><dd>' + won(rec.total) + '원</dd></div>';
    rows += '<div><dt>신청일</dt><dd>' + dateStr(rec.ts) + '</dd></div>';
    return '<div class="cert" role="img" aria-label="가입 신청 확인증 — ' + esc(rec.name) + ', ' + typeLabel + ', ' + rec.shares + '좌">' +
      '<div class="cert-frame">' +
        '<div class="cert-top"><img class="cert-logo" src="assets/emblem.png" alt=""><div class="cert-org"><span class="ko">로컬소비자협동조합</span><span class="en">LOCAL CONSUMER COOPERATIVE</span></div></div>' +
        '<div class="cert-heading"><span class="cert-ttl">가입 신청 확인증</span><span class="cert-no">' + esc(rec.id) + '</span></div>' +
        '<dl class="cert-rows">' + rows + '</dl>' +
        '<div class="cert-bottom"><p>위 ' + (rec.type === 'corporate' ? '법인' : '사람') + '은(는) 로컬소비자협동조합 조합원 가입을 신청하였기에 이 확인증을 드립니다.</p>' +
          '<div class="cert-seal" aria-hidden="true"><span>신청<br>확인</span></div></div>' +
        '<p class="cert-note">※ ' + (sheetEnabled() ? '전자 신청 확인증' : '1단계 전자 신청 확인증') + ' · 실제 조합원 확정은 출자금 납입과 이사회 승인 후입니다(정관 제11조).</p>' +
      '</div></div>';
  }

  function joinSummaryHTML(rec) {
    var rows = '';
    rows += '<div><dt>신청 구분</dt><dd>' + (rec.type === 'corporate' ? '법인 회원사' : '개인 조합원') + '</dd></div>';
    rows += '<div><dt>' + (rec.type === 'corporate' ? '상호' : '성명') + '</dt><dd>' + esc(rec.name) + '</dd></div>';
    if (rec.type === 'corporate') {
      rows += '<div><dt>사업자등록번호</dt><dd>' + esc(fmtBizno(rec.bizno)) + '</dd></div>';
      rows += '<div><dt>대표자 / 담당자</dt><dd>' + esc(rec.ceo) + ' / ' + esc(rec.manager) + '</dd></div>';
    }
    rows += '<div><dt>연락처</dt><dd>' + esc(fmtPhone(rec.phone)) + '</dd></div>';
    if (rec.email) rows += '<div><dt>이메일</dt><dd>' + esc(rec.email) + '</dd></div>';
    rows += '<div><dt>주소</dt><dd>' + esc(rec.addr) + '</dd></div>';
    if (rec.ref) rows += '<div><dt>추천인</dt><dd>' + esc(rec.ref) + '</dd></div>';
    if (rec.branch) rows += '<div><dt>소속 지역 · 지부</dt><dd>' + esc(rec.branch) + '</dd></div>';
    rows += '<div><dt>출자 좌수</dt><dd>' + rec.shares + '좌</dd></div>';
    rows += '<div><dt>평생 가입비</dt><dd>10,000원 (1회)</dd></div>';
    rows += '<div><dt>출자금</dt><dd>' + won(rec.invest) + '원</dd></div>';
    rows += '<div class="big"><dt>총 납부액</dt><dd>' + won(rec.total) + '원</dd></div>';
    return '<dl class="sum">' + rows + '</dl>';
  }

  function openJoinSuccess(rec) {
    var on = sheetEnabled();
    pushModal({
      title: on ? '가입 신청서를 제출했어요' : '가입 신청서를 저장했어요',
      body: '<p class="cert-caption">' + CHECK + ' 아래 확인증은 가입 신청을 확인하는 ' + (on ? '전자' : '1단계 전자') + ' 확인증입니다.</p>' +
        certJoinHTML(rec) + joinSummaryHTML(rec) +
        sheetStatusBoxHTML(rec) +
        '<p class="hint" style="margin-top:12px">' + (on
          ? '제출하신 신청서는 구글 시트 ‘로컬소비자협동조합_신청명부’(소유자 전용)로 전송됩니다. 실제 조합원 확정은 출자금 납입과 이사회 승인 후입니다(정관 제11조).'
          : '1단계 앱에서는 이 기기에만 저장되며, 조합에 자동으로 접수되지 않습니다. 실제 조합원 확정은 출자금 납입과 이사회 승인 후입니다(정관 제11조).') + '</p>',
      foot: '<button type="button" class="btn btn-primary btn-block" id="mCopyJoin">신청서 복사하기</button>' +
        '<div class="cta-row"><button type="button" class="btn btn-ghost btn-sm" id="mGoTransfer">바로 계좌이체 안내</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" id="mGoCms">CMS 자동이체 신청</button></div>' +
        '<button type="button" class="btn btn-soft btn-block" data-close="1">닫기</button>',
      onMount: function (root) {
        root.querySelector('#mCopyJoin').addEventListener('click', function () { doCopy(joinCopyText(rec), '신청서를 복사했어요.'); });
        root.querySelector('#mGoTransfer').addEventListener('click', function () { closeAllModals(); go('transfer'); applyTransferFor(rec); });
        root.querySelector('#mGoCms').addEventListener('click', function () { closeAllModals(); go('cms'); applyCmsFor(rec); });
        wireSheetRetry(root, rec);
      }
    });
  }

  function initJoin() {
    $('#joinType').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-type]'); if (b) setJoinType(b.dataset.type);
    });
    $('#shMinus').addEventListener('click', function () { setShares(J.shares - 1); });
    $('#shPlus').addEventListener('click', function () { setShares(J.shares + 1); });
    $('#j-shares').addEventListener('input', function () {
      var d = digits(this.value).slice(0, 3);
      if (d === '') return;
      setShares(Number(d));
    });
    $('#j-shares').addEventListener('blur', function () { setShares(this.value === '' ? 1 : Number(digits(this.value))); });
    $('#shChips').addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (c) setShares(Number(c.dataset.n)); });

    $('#j-phone').addEventListener('input', function () { this.value = fmtPhone(this.value); });
    $('#j-bizno').addEventListener('input', function () { this.value = fmtBizno(this.value); });
    ['j-name', 'j-corp', 'j-bizno', 'j-ceo', 'j-manager', 'j-phone', 'j-email', 'j-addr'].forEach(function (id) {
      var el = document.getElementById(id); if (el) el.addEventListener('input', function () { var p = document.getElementById('err-' + id); if (p && p.classList.contains('show')) { p.classList.remove('show'); el.classList.remove('invalid'); } });
    });
    function syncAgAll() {
      var req = ['agTerms', 'agDuties', 'agPrivacy'];
      var all = req.every(function (id) { return document.getElementById(id).checked; });
      $('#agAll').checked = all;
      if (all) { var p = $('#err-ag'); if (p) { p.classList.remove('show'); p.textContent = ''; } }
    }
    $('#agAll').addEventListener('change', function () {
      var on = this.checked;
      ['agTerms', 'agDuties', 'agPrivacy'].forEach(function (id) { document.getElementById(id).checked = on; });
      if (on) { var p = $('#err-ag'); if (p) { p.classList.remove('show'); p.textContent = ''; } }
    });
    ['agTerms', 'agDuties', 'agPrivacy'].forEach(function (id) { document.getElementById(id).addEventListener('change', syncAgAll); });

    $$('.readbtn').forEach(function (b) { b.addEventListener('click', function () { openRead(b.dataset.read); }); });

    $('#joinForm').addEventListener('submit', function (e) { e.preventDefault(); submitJoin(); });
    $('#joinToPos').addEventListener('click', function () {
      go('home');
      setTimeout(function () { var el = $('#positioning'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
    });
    $('#partnerInfo').addEventListener('click', function () { openRead('partner'); });
  }

  /* =====================================================================
     전자서명 패드
     ===================================================================== */
  function initSig() {
    var canvas = $('#sigPad'), ph = $('#sigPh'), state = $('#sigState'), box = $('#sigBox');
    var ctx = null, w = 0, h = 180, dpr = 1, hasInk = false, drawing = false, px = 0, py = 0;

    function setup(preserve) {
      var rect = canvas.getBoundingClientRect();
      var cw = Math.round(rect.width);
      if (!cw) return false;
      var prev = (preserve && hasInk && ctx) ? canvas.toDataURL() : null;
      dpr = Math.min(window.devicePixelRatio || 1, 3);
      w = cw; h = 180;
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.lineWidth = 2.8; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#231A14'; ctx.fillStyle = '#231A14';
      if (prev) {
        var img = new Image();
        img.onload = function () { try { ctx.drawImage(img, 0, 0, w, h); } catch (e) {} };
        img.src = prev;
      }
      return true;
    }
    function markInk() {
      if (!hasInk) {
        hasInk = true;
        if (ph) ph.hidden = true;
        state.textContent = '서명됨';
        state.classList.add('ok');
        var p = $('#err-cSig'); if (p) { p.classList.remove('show'); p.textContent = ''; }
        box.classList.remove('invalid');
      }
    }
    function pos(e) { var r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }

    canvas.addEventListener('pointerdown', function (e) {
      if (!ctx) setup(false);
      if (!ctx) return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
      drawing = true;
      var p = pos(e); px = p.x; py = p.y;
      ctx.beginPath(); ctx.arc(px, py, 1.5, 0, Math.PI * 2); ctx.fill();
      markInk();
    });
    canvas.addEventListener('pointermove', function (e) {
      if (!drawing || !ctx) return;
      e.preventDefault();
      var p = pos(e);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(p.x, p.y); ctx.stroke();
      px = p.x; py = p.y;
    });
    function end() { drawing = false; }
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('pointerleave', function () { if (drawing) drawing = false; });

    $('#sigClear').addEventListener('click', function () {
      if (!ctx) { setup(false); return; }
      ctx.clearRect(0, 0, w, h);
      hasInk = false;
      if (ph) ph.hidden = false;
      state.textContent = '서명 전';
      state.classList.remove('ok');
    });

    var rzTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(rzTimer);
      rzTimer = setTimeout(function () { if (ctx && canvas.offsetParent !== null) setup(true); }, 180);
    });

    return {
      ensure: function () { if (!ctx || Math.round(canvas.getBoundingClientRect().width) !== w) setup(hasInk); },
      hasInk: function () { return hasInk; },
      clear: function () { $('#sigClear').click(); },
      image: function () {
        if (!hasInk || !ctx) return '';
        var out = document.createElement('canvas');
        var ow = 360, oh = Math.round(h * (ow / Math.max(w, 1)));
        out.width = ow; out.height = oh;
        var o = out.getContext('2d');
        o.fillStyle = '#FFFFFF'; o.fillRect(0, 0, ow, oh);
        o.drawImage(canvas, 0, 0, ow, oh);
        return out.toDataURL('image/png');
      }
    };
  }
  var SIG = null;

  /* =====================================================================
     CMS 자동이체
     ===================================================================== */
  var C = { kind: '출자금 분할납부', amount: 30000, day: 10, idType: 'person' };
  var CMS_KINDS = {
    '출자금 분할납부': '출자 1좌(100,000원)를 매월 나누어 납입합니다. 정관 제20조②에 따라 1회 최소 납입액은 100,000원입니다.',
    '후원금': '한끼나눔·건강복지 등 조합 사업을 위한 정기 후원입니다. 후원금은 출자금과 달리 의결권과 무관합니다.',
    '회비': '월 회비 팬덤 — 월 1만 원: 랜덤 · 월 3만 원: 랜덤 + 정기 상품 + 이벤트 혜택 · 기타: 원하시는 금액 또는 별도 구성(협의). 세부 기준은 창립총회·이사회 심의를 거쳐 정관·규약에 최종 반영 예정입니다.'
  };

  function cmsAmountNote() {
    var hintEl = $('#cKindHint'), noteEl = $('#cAmountNote');
    hintEl.textContent = CMS_KINDS[C.kind] || '';
    var amt = C.amount;
    var html = '';
    if (C.kind === '출자금 분할납부' && amt > 0) {
      if (amt < 100000) {
        html += '<span style="color:var(--amber); font-weight:700">정관 제20조②의 1회 최소 납입액(100,000원)보다 적은 금액입니다.</span> 분할 납입 기준은 총회·이사회 확정 후 안내드리며, 지금은 신청 내용만 저장합니다.';
      } else {
        html += '1좌(100,000원) 기준: 매월 ' + won(amt) + '원 → ' + Math.ceil(100000 / amt) + '회 납입';
      }
    } else if (C.kind === '후원금' && amt > 0) {
      html += '연간 ' + won(amt * 12) + '원 정기 후원 예정입니다.';
    } else if (C.kind === '회비' && amt > 0) {
      if (amt === 10000) {
        html += '<b style="color:var(--terra-d)">월 1만 원 구성 — 랜덤</b> · 매달 정기 랜덤 구성으로 받아보는 기본 회비입니다.';
      } else if (amt === 30000) {
        html += '<b style="color:var(--terra-d)">월 3만 원 구성 — 랜덤 + 정기 상품 + 이벤트 혜택</b> · 월 회비 팬덤의 추천 구성입니다.';
      } else {
        html += '<b style="color:var(--terra-d)">기타 구성 — 원하시는 금액 또는 별도 구성(협의)</b> · 희망하시는 금액과 구성을 함께 정합니다.';
      }
      html += ' <span style="color:var(--ink-3)">세부 기준은 창립총회·이사회 심의를 거쳐 정관·규약에 최종 반영 예정입니다.</span>';
    }
    noteEl.innerHTML = html;
  }

  function setCmsKind(v) {
    C.kind = v;
    $$('#cKind .chip').forEach(function (b) { var on = b.dataset.v === v; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
    cmsAmountNote();
  }
  function setCmsAmount(n, fromInput) {
    n = digits(n);
    C.amount = n === '' ? 0 : Math.min(99999999, Number(n));
    if (!fromInput) $('#cAmount').value = C.amount ? won(C.amount) : '';
    $$('#cAmountChips .chip').forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.v) === C.amount); });
    cmsAmountNote();
  }
  function setCmsDay(v) {
    C.day = Number(v);
    $$('#cDay .chip').forEach(function (b) { var on = Number(b.dataset.v) === C.day; b.classList.toggle('is-on', on); b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  function setCmsIdType(v) {
    C.idType = v === 'biz' ? 'biz' : 'person';
    $$('#cIdType button').forEach(function (b) { var on = b.dataset.v === C.idType; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    var inp = $('#cIdNum');
    inp.value = '';
    var p = $('#err-cIdNum'); if (p) { p.classList.remove('show'); p.textContent = ''; }
    inp.classList.remove('invalid');
    if (C.idType === 'biz') {
      $('#lbl-c-idnum').innerHTML = '사업자등록번호 (10자리)<span class="req">필수</span>';
      inp.placeholder = '예: 123-45-67890'; inp.maxLength = 12;
      $('#cIdHint').textContent = 'CMS 출금이체 표준 입력 항목입니다. 사업자등록번호 10자리를 입력해 주세요.';
    } else {
      $('#lbl-c-idnum').innerHTML = '생년월일 (6자리)<span class="req">필수</span>';
      inp.placeholder = '예: 690101'; inp.maxLength = 6;
      $('#cIdHint').textContent = 'CMS 출금이체 표준 입력 항목입니다. 주민등록번호 전체(13자리)는 받지 않습니다.';
    }
  }
  function updateCmsAgreeText() {
    var holder = $('#cHolder').value.trim();
    var el = $('#cAgreeText');
    el.textContent = (holder ? '예금주 ' + holder + ' 본인은 ' : '예금주 본인은 ') +
      '로컬소비자협동조합이 위 계좌에서 매월 지정일에 신청 금액을 출금(이체)하는 것에 동의합니다.';
  }

  function collectCms() {
    return {
      id: newId('LC-C'), kind: 'cms',
      payKind: C.kind, amount: C.amount, day: C.day,
      bank: $('#cBank').value,
      acct: digits($('#cAcct').value),
      holder: $('#cHolder').value.trim(),
      branch: $('#cBranch').value.trim(),
      idType: C.idType,
      idNum: C.idType === 'biz' ? digits($('#cIdNum').value) : digits($('#cIdNum').value),
      agree: $('#cAgree').checked,
      ts: Date.now()
    };
  }
  function validYymmdd(d) {
    if (d.length !== 6) return false;
    var mm = Number(d.slice(2, 4)), dd = Number(d.slice(4, 6));
    if (mm < 1 || mm > 12) return false;
    var maxd = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mm - 1];
    return dd >= 1 && dd <= maxd;
  }
  function validateCms(rec) {
    var e = {};
    if (!rec.amount) e['cAmount'] = '월 납부액을 입력해 주세요.';
    else if (rec.amount < 1000) e['cAmount'] = '월 납부액은 1,000원 이상으로 입력해 주세요.';
    else if (rec.amount > 10000000) e['cAmount'] = '월 납부액은 10,000,000원 이하로 입력해 주세요.';
    if (!rec.bank) e['cBank'] = '은행을 선택해 주세요.';
    if (rec.acct.length < 8 || rec.acct.length > 16) e['cAcct'] = '계좌번호를 정확히 입력해 주세요 (숫자 8~16자리).';
    if (rec.holder.length < 2) e['cHolder'] = '예금주명을 입력해 주세요.';
    if (rec.idType === 'person') {
      if (!validYymmdd(rec.idNum)) e['cIdNum'] = '생년월일 6자리를 정확히 입력해 주세요. 예: 690101';
    } else if (rec.idNum.length !== 10) {
      e['cIdNum'] = '사업자등록번호 10자리를 입력해 주세요. 예: 123-45-67890';
    }
    if (!rec.agree) e['cAgree'] = '출금이체 동의에 체크해 주세요.';
    return e;
  }

  function cmsCopyText(rec) {
    var L = [];
    L.push('[로컬소비자협동조합 CMS 출금이체 동의 신청서]');
    L.push('신청번호: ' + rec.id);
    L.push('납부 구분: ' + rec.payKind);
    L.push('월 납부액: ' + won(rec.amount) + '원');
    L.push('희망 이체일: 매월 ' + rec.day + '일');
    L.push('은행: ' + rec.bank);
    L.push('계좌번호: ' + rec.acct);
    L.push('예금주명: ' + rec.holder);
    if (rec.branch) L.push('소속 지역·지부: ' + rec.branch);
    L.push((rec.idType === 'biz' ? '사업자등록번호(10자리): ' : '생년월일(6자리): ') + rec.idNum);
    L.push('출금이체 동의: 동의함');
    L.push('전자서명: 서명 이미지 포함 (기기 저장)');
    L.push('신청일시: ' + dateTimeStr(rec.ts));
    L.push(sheetCopyHead(rec, 'cms') + '실제 정기 자동출금은 법인통장 및 CMS 대행사(효성·나이스 등) 계약 완료 후 연동됩니다.');
    return L.join('\n');
  }

  function certCmsHTML(rec) {
    var tail = rec.acct.slice(-4);
    var rows = '';
    rows += '<div><dt>구분</dt><dd>CMS 출금이체 동의 신청</dd></div>';
    rows += '<div><dt>납부 구분</dt><dd>' + esc(rec.payKind) + '</dd></div>';
    rows += '<div><dt>월 납부액</dt><dd>' + won(rec.amount) + '원</dd></div>';
    rows += '<div><dt>희망 이체일</dt><dd>매월 ' + rec.day + '일</dd></div>';
    rows += '<div><dt>예금주</dt><dd>' + esc(rec.holder) + '</dd></div>';
    rows += '<div><dt>출금 계좌</dt><dd>' + esc(rec.bank) + ' · 끝 ' + esc(tail) + '</dd></div>';
    rows += '<div><dt>신청일</dt><dd>' + dateStr(rec.ts) + '</dd></div>';
    return '<div class="cert" role="img" aria-label="CMS 출금이체 동의 신청 확인증 — ' + esc(rec.holder) + ', 월 ' + won(rec.amount) + '원">' +
      '<div class="cert-frame">' +
        '<div class="cert-top"><img class="cert-logo" src="assets/emblem.png" alt=""><div class="cert-org"><span class="ko">로컬소비자협동조합</span><span class="en">LOCAL CONSUMER COOPERATIVE</span></div></div>' +
        '<div class="cert-heading"><span class="cert-ttl">CMS 동의 신청 확인증</span><span class="cert-no">' + esc(rec.id) + '</span></div>' +
        '<dl class="cert-rows">' + rows + '</dl>' +
        '<div class="cert-bottom"><p>예금주 ' + esc(rec.holder) + '은(는) 위 계좌에서 매월 ' + rec.day + '일 ' + won(rec.amount) + '원의 출금이체를 신청하였기에 이 확인증을 드립니다.</p>' +
          (rec.sig ? '<img class="cert-sign" src="' + rec.sig + '" alt="전자서명">' : '<div class="cert-seal" aria-hidden="true"><span>신청<br>확인</span></div>') +
        '</div>' +
        '<p class="cert-note">※ ' + (sheetEnabled() ? '전자 신청 확인증' : '1단계 전자 신청 확인증') + ' · 실제 출금은 법인통장 및 CMS 대행사 계약 완료 후 연동됩니다.</p>' +
      '</div></div>';
  }

  function cmsSummaryHTML(rec) {
    var rows = '';
    rows += '<div><dt>납부 구분</dt><dd>' + esc(rec.payKind) + '</dd></div>';
    rows += '<div><dt>월 납부액</dt><dd>' + won(rec.amount) + '원</dd></div>';
    rows += '<div><dt>희망 이체일</dt><dd>매월 ' + rec.day + '일</dd></div>';
    rows += '<div><dt>은행</dt><dd>' + esc(rec.bank) + '</dd></div>';
    rows += '<div><dt>계좌번호</dt><dd>' + esc(rec.acct) + '</dd></div>';
    rows += '<div><dt>예금주명</dt><dd>' + esc(rec.holder) + '</dd></div>';
    if (rec.branch) rows += '<div><dt>소속 지역 · 지부</dt><dd>' + esc(rec.branch) + '</dd></div>';
    rows += '<div><dt>' + (rec.idType === 'biz' ? '사업자등록번호' : '생년월일 (6자리)') + '</dt><dd>' + esc(rec.idType === 'biz' ? fmtBizno(rec.idNum) : rec.idNum) + '</dd></div>';
    rows += '<div><dt>출금이체 동의</dt><dd>동의함</dd></div>';
    return '<dl class="sum">' + rows + '</dl>';
  }

  function resetCmsForm() {
    $('#cBank').value = ''; $('#cAcct').value = ''; $('#cHolder').value = ''; $('#cBranch').value = '';
    $('#cIdNum').value = ''; $('#cAgree').checked = false;
    clearErrors();
    if (SIG) SIG.clear();
    setCmsKind('출자금 분할납부');
    setCmsAmount(30000);
    setCmsDay(10);
    setCmsIdType('person');
    updateCmsAgreeText();
  }

  function submitCms() {
    var rec = collectCms();
    var errs = validateCms(rec);
    if (!SIG.hasInk()) {
      errs['cSig'] = '전자서명이 필요합니다. 서명 패드에 손가락으로 서명해 주세요.';
      $('#sigBox').classList.add('invalid');
    }
    if (Object.keys(errs).length) {
      var first = applyErrors(errs);
      if (errs['cSig']) { SIG.ensure(); }
      toast('입력하신 내용을 확인해 주세요.');
      focusFirst(first && first !== $('#err-cSig') ? first : $('#sigBox'));
      return;
    }
    rec.sig = SIG.image();
    rec.createdAt = new Date(rec.ts).toISOString();
    if (sheetEnabled()) rec.sheet = { state: 'sending', at: Date.now() };
    if (!saveCms(rec)) { toast('저장 공간이 부족해 동의 신청서를 저장하지 못했어요.'); return; }
    refreshSavedUI();
    openCmsSuccess(rec);
    resetCmsForm();
    if (sheetEnabled()) sendToSheet(rec);
  }

  function openCmsSuccess(rec) {
    var on = sheetEnabled();
    pushModal({
      title: on ? 'CMS 동의 신청서를 제출했어요' : 'CMS 동의 신청서를 저장했어요',
      body: '<p class="cert-caption">' + CHECK + ' 아래 확인증은 출금이체 동의 신청을 확인하는 ' + (on ? '전자' : '1단계 전자') + ' 확인증입니다.</p>' +
        certCmsHTML(rec) + cmsSummaryHTML(rec) +
        sheetStatusBoxHTML(rec) +
        '<p class="hint" style="margin-top:12px">' + (on
          ? '제출하신 동의 신청서는 구글 시트 ‘로컬소비자협동조합_신청명부’(소유자 전용)로 전송됩니다. 실제 출금은 법인통장과 CMS 대행사(효성·나이스 등) 계약이 끝난 뒤 연동됩니다.'
          : '1단계 앱에서는 이 기기에만 저장되며, 실제 출금은 법인통장과 CMS 대행사(효성·나이스 등) 계약이 끝난 뒤 연동됩니다.') + '</p>',
      foot: '<button type="button" class="btn btn-primary btn-block" id="mCopyCms">신청서 복사하기</button>' +
        '<button type="button" class="btn btn-ghost btn-block" id="mOpenHist">내 신청 내역 보기</button>' +
        '<button type="button" class="btn btn-soft btn-block" data-close="1">닫기</button>',
      onMount: function (root) {
        root.querySelector('#mCopyCms').addEventListener('click', function () { doCopy(cmsCopyText(rec), '신청서를 복사했어요.'); });
        root.querySelector('#mOpenHist').addEventListener('click', function () { closeAllModals(); openHistory(); });
        wireSheetRetry(root, rec);
      }
    });
  }

  function initCms() {
    $('#cKind').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (b) setCmsKind(b.dataset.v); });
    $('#cAmountChips').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (b) { setCmsAmount(Number(b.dataset.v)); var p = $('#err-cAmount'); if (p) p.classList.remove('show'); $('#cAmount').classList.remove('invalid'); } });
    $('#cAmount').addEventListener('input', function () { var d = digits(this.value).slice(0, 8); this.value = d ? won(Number(d)) : ''; C.amount = d ? Number(d) : 0; $$('#cAmountChips .chip').forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.v) === C.amount); }); cmsAmountNote(); });
    $('#cDay').addEventListener('click', function (e) { var b = e.target.closest('.chip'); if (b) setCmsDay(b.dataset.v); });
    $('#cIdType').addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) setCmsIdType(b.dataset.v); });
    $('#cAcct').addEventListener('input', function () { this.value = digits(this.value).slice(0, 16); });
    $('#cIdNum').addEventListener('input', function () {
      if (C.idType === 'biz') this.value = fmtBizno(this.value);
      else this.value = digits(this.value).slice(0, 6);
    });
    $('#cHolder').addEventListener('input', updateCmsAgreeText);
    $('#cAgree').addEventListener('change', function () { if (this.checked) { var p = $('#err-cAgree'); if (p) { p.classList.remove('show'); p.textContent = ''; } } });
    ['cBank', 'cAcct', 'cHolder', 'cIdNum'].forEach(function (id) {
      var el = document.getElementById(id);
      el.addEventListener('input', function () { var p = document.getElementById('err-' + id); if (p) p.classList.remove('show'); el.classList.remove('invalid'); });
      el.addEventListener('change', function () { var p = document.getElementById('err-' + id); if (p) p.classList.remove('show'); el.classList.remove('invalid'); });
    });
    $('#cmsForm').addEventListener('submit', function (e) { e.preventDefault(); submitCms(); });
    // 초기 상태
    setCmsKind(C.kind); setCmsAmount(30000); setCmsDay(10); setCmsIdType('person'); updateCmsAgreeText();
  }

  function applyCmsFor(joinRec) {
    // 가입 신청 직후 CMS 화면으로 넘어올 때 예금주명·소속 지역·지부만 미리 채워 둔다.
    if (joinRec && joinRec.name) { var h = $('#cHolder'); if (h && !h.value) { h.value = joinRec.name; updateCmsAgreeText(); } }
    if (joinRec && joinRec.branch) { var b = $('#cBranch'); if (b && !b.value) b.value = joinRec.branch; }
    if (joinRec && joinRec.type === 'corporate') setCmsIdType('biz');
  }

  /* =====================================================================
     계좌이체 안내
     ===================================================================== */
  var T = { fee: true, shares: 1, donation: 0 };
  var PRESETS = [
    { label: '가입비만', amount: '10,000원', fee: true, shares: 0, donation: 0 },
    { label: '1좌 + 가입비', amount: '110,000원', fee: true, shares: 1, donation: 0 },
    { label: '3좌 + 가입비', amount: '310,000원', fee: true, shares: 3, donation: 0 },
    { label: '5좌 + 가입비', amount: '510,000원', fee: true, shares: 5, donation: 0 },
    { label: '후원금', amount: '50,000원', fee: false, shares: 0, donation: 50000 }
  ];
  function trTotal() { return (T.fee ? 10000 : 0) + T.shares * 100000 + T.donation; }

  function renderPresets() {
    var html = '';
    PRESETS.forEach(function (p, i) {
      html += '<button type="button" class="preset" data-p="' + i + '"><b>' + p.amount + '</b><span>' + p.label + '</span></button>';
    });
    $('#trPresets').innerHTML = html;
  }
  function refreshTransfer() {
    $('#trFee').checked = T.fee;
    $('#trShares').value = String(T.shares);
    $('#trMinus').disabled = T.shares <= 0;
    $('#trPlus').disabled = T.shares >= 100;
    $$('#trDonChips .chip').forEach(function (c) { c.classList.toggle('is-on', Number(c.dataset.v) === T.donation); });
    var di = $('#trDonInput');
    if (document.activeElement !== di) di.value = T.donation ? String(T.donation) : '';
    $$('#trPresets .preset').forEach(function (c, i) {
      var p = PRESETS[i];
      c.classList.toggle('is-on', p.fee === T.fee && p.shares === T.shares && p.donation === T.donation);
    });
    $('#trDonAmt').textContent = won(T.donation) + '원';
    var total = trTotal();
    animateWon($('#trTotal'), total);
    var parts = [];
    if (T.fee) parts.push('가입비 10,000원');
    if (T.shares) parts.push('출자금 ' + T.shares + '좌 ' + won(T.shares * 100000) + '원');
    if (T.donation) parts.push('후원금 ' + won(T.donation) + '원');
    $('#trBreakdown').textContent = parts.length ? parts.join(' + ') : '금액을 선택해 주세요';
    // 계좌 카드
    if (ACCOUNT.number) {
      $('#acctBank').textContent = ACCOUNT.bank || '입금 계좌';
      $('#acctNum').textContent = ACCOUNT.number;
      $('#acctNum').classList.remove('pending');
    } else {
      $('#acctBank').textContent = '은행 · 법인통장 개설 후 입력 예정';
      $('#acctNum').textContent = '[법인통장 개설 후 입력 예정]';
      $('#acctNum').classList.add('pending');
    }
    $('#acctHolder').textContent = ACCOUNT.holder;
  }

  function acctCopyText(withAmount) {
    var L = ['예금주: ' + ACCOUNT.holder];
    if (ACCOUNT.number) { L.push('은행: ' + ACCOUNT.bank); L.push('계좌번호: ' + ACCOUNT.number); }
    else { L.push('은행: [법인통장 개설 후 입력 예정]'); L.push('계좌번호: [법인통장 개설 후 입력 예정]'); }
    if (withAmount) L.push('입금액: ' + won(trTotal()) + '원');
    return L.join('\n');
  }
  function copyAccount(withAmount) {
    var msg = ACCOUNT.number ? (withAmount ? '계좌 정보와 입금액을 복사했어요.' : '계좌 정보를 복사했어요.') : '복사했어요. 계좌번호는 법인통장 개설 후 확정됩니다.';
    return doCopy(acctCopyText(withAmount), msg);
  }

  function applyTransferFor(rec) {
    T.shares = Math.max(0, Math.min(100, rec.shares || 0));
    T.fee = true; T.donation = 0;
    refreshTransfer();
  }

  function renderMyName() {
    var box = $('#trMyName'); if (!box) return;
    var list = getSaved().filter(function (x) { return x.kind === 'join'; });
    if (!list.length) {
      box.innerHTML = '<div class="myname" style="background:var(--cream-2)"><span class="mn-l"><small style="color:var(--ink-3)">내 입금자명</small><b style="font-size:14.5px; font-family:inherit">가입 신청을 하시면 입금자명을 자동으로 만들어 드려요</b></span><button type="button" class="btn btn-ghost btn-sm" data-go="join">가입 신청</button></div>';
      return;
    }
    var rec = list[0].rec;
    var nm = (rec.name + (rec.type === 'corporate' ? rec.bizno : rec.phone)).replace(/\s+/g, '');
    box.innerHTML = '<div class="myname"><span class="mn-l"><small>내 입금자명 · ' + (rec.type === 'corporate' ? '회원사' : '개인') + '</small><b>' + esc(nm) + '</b></span>' +
      '<button type="button" class="btn btn-ghost btn-sm" id="myNameCopy">복사</button></div>';
    var b = $('#myNameCopy'); if (b) b.addEventListener('click', function () { doCopy(nm, '입금자명을 복사했어요.'); });
  }

  var APP_GUIDES = {
    toss: {
      name: '토스', ic: 'toss', icText: '토스',
      steps: ['아래 “계좌정보 복사”를 누릅니다.', '토스 앱을 열고 홈의 “송금”을 누릅니다.', '“계좌이체”에서 받는 분 칸에 복사한 계좌번호를 붙여넣습니다.', '금액과 입금자명을 넣고 이체합니다.']
    },
    kakao: {
      name: '카카오뱅크', ic: 'kakao', icText: '카뱅',
      steps: ['아래 “계좌정보 복사”를 누릅니다.', '카카오뱅크 앱을 열고 “이체”를 누릅니다.', '“계좌번호로 이체”에 계좌번호를 붙여넣고 받는 분을 확인합니다.', '금액과 입금자명을 넣고 이체합니다.']
    },
    bank: {
      name: '주요 은행 앱', ic: 'bank', icText: '은행',
      steps: ['아래 “계좌정보 복사”를 누릅니다.', '사용하시는 은행(국민·신한·우리·하나·농협 등) 앱에서 “이체”를 누릅니다.', '받는 분 계좌번호 칸에 복사한 계좌번호를 붙여넣습니다.', '금액과 입금자명을 넣고 이체합니다.']
    }
  };
  function openAppGuide(id) {
    var g = APP_GUIDES[id]; if (!g) return;
    var steps = g.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var note = ACCOUNT.number
      ? '<p class="hint" style="margin-top:12px">입금 계좌: ' + esc(ACCOUNT.bank) + ' ' + esc(ACCOUNT.number) + ' (예금주 ' + esc(ACCOUNT.holder) + ')</p>'
      : '<p class="hint" style="margin-top:12px">계좌번호는 법인통장 개설 후 확정됩니다. 지금 복사하면 “[법인통장 개설 후 입력 예정]” 안내가 함께 복사됩니다.</p>';
    var josa = /앱$/.test(g.name) ? '으로' : '로';
    pushModal({
      title: g.name + josa + ' 보내기',
      body: '<ol class="steps">' + steps + '</ol>' + note +
        '<div class="myname" style="margin-top:14px"><span class="mn-l"><small>입금하실 금액</small><b>' + won(trTotal()) + '원</b></span></div>',
      foot: '<button type="button" class="btn btn-primary btn-block" id="agCopy">계좌정보 복사</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>',
      onMount: function (root) {
        root.querySelector('#agCopy').addEventListener('click', function () { copyAccount(true); });
      }
    });
  }

  function initTransfer() {
    renderPresets();
    $('#trPresets').addEventListener('click', function (e) {
      var c = e.target.closest('.preset'); if (!c) return;
      var p = PRESETS[Number(c.dataset.p)];
      T.fee = p.fee; T.shares = p.shares; T.donation = p.donation; refreshTransfer();
    });
    $('#trFee').addEventListener('change', function () { T.fee = this.checked; refreshTransfer(); });
    $('#trMinus').addEventListener('click', function () { T.shares = Math.max(0, T.shares - 1); refreshTransfer(); });
    $('#trPlus').addEventListener('click', function () { T.shares = Math.min(100, T.shares + 1); refreshTransfer(); });
    $('#trShares').addEventListener('input', function () { var d = digits(this.value); if (d === '') return; T.shares = Math.min(100, Number(d)); refreshTransfer(); });
    $('#trShares').addEventListener('blur', function () { this.value = String(T.shares); });
    $('#trDonChips').addEventListener('click', function (e) { var c = e.target.closest('.chip'); if (!c) return; T.donation = Number(c.dataset.v); refreshTransfer(); });
    $('#trDonInput').addEventListener('input', function () { var d = digits(this.value).slice(0, 8); this.value = d; T.donation = d ? Number(d) : 0; $$('#trDonChips .chip').forEach(function (c) { c.classList.toggle('is-on', Number(c.dataset.v) === T.donation); }); $('#trDonAmt').textContent = won(T.donation) + '원'; animateWon($('#trTotal'), trTotal()); var parts = []; if (T.fee) parts.push('가입비 10,000원'); if (T.shares) parts.push('출자금 ' + T.shares + '좌 ' + won(T.shares * 100000) + '원'); if (T.donation) parts.push('후원금 ' + won(T.donation) + '원'); $('#trBreakdown').textContent = parts.length ? parts.join(' + ') : '금액을 선택해 주세요'; });
    $('#acctCopy').addEventListener('click', function () { copyAccount(true); });
    $('#acctCopyAmt').addEventListener('click', function () {
      var t = trTotal();
      if (!t) { toast('먼저 입금하실 금액을 선택해 주세요.'); return; }
      doCopy(won(t) + '원', '입금액을 복사했어요.');
    });
    $$('.app-tile').forEach(function (b) { b.addEventListener('click', function () { openAppGuide(b.dataset.app); }); });
    refreshTransfer();
  }

  /* =====================================================================
     정관 · 약관
     ===================================================================== */
  function blocksHTML(blocks) {
    return blocks.map(function (b) {
      var k = b[0], v = b[1];
      if (k === 'p') return '<p>' + esc(v).replace(/\n/g, '<br>') + '</p>';
      if (k === 'li') return '<p class="li">' + esc(v) + '</p>';
      if (k === 'li2') return '<p class="li2">' + esc(v) + '</p>';
      if (k === 'center') return '<p class="center">' + esc(v) + '</p>';
      if (k === 'h3') return '<p class="art-t" style="font-size:16px; margin:12px 0 6px; font-family:Hahmlet, Georgia, serif; font-weight:800;">' + esc(v) + '</p>';
      if (k === 'note') return '<div class="acc-note">' + esc(v).replace(/\n/g, '<br>') + '</div>';
      if (k === 'tbl') return tableHTML(v);
      return '';
    }).join('');
  }
  function tableHTML(rows) {
    var cols = 0, chars = 0;
    rows.forEach(function (r) { cols = Math.max(cols, r.length); r.forEach(function (c) { chars += String(c).length; }); });
    var wide = cols >= 4 || chars > 300;
    var head = rows[0].map(function (c) { return '<th>' + esc(c).replace(/\n/g, '<br>') + '</th>'; }).join('');
    var body = rows.slice(1).map(function (r) {
      return '<tr>' + r.map(function (c) { return '<td>' + esc(c).replace(/\n/g, '<br>') + '</td>'; }).join('') + '</tr>';
    }).join('');
    return '<div class="tbl-wrap"><table class="doc' + (wide ? ' wide' : '') + '"><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>' + (wide ? '<p class="tbl-hint">좌우로 밀어서 표 전체를 볼 수 있어요</p>' : '');
  }
  function accHTML(title, inner, open) {
    return '<details class="acc"' + (open ? ' open' : '') + '><summary><span>' + esc(title) + '</span>' + CHEV + '</summary><div class="acc-b">' + inner + '</div></details>';
  }
  function chaptersHTML(d) {
    return d.chapters.map(function (ch) {
      var h = '<section class="ch"><h3 class="ch-t">' + esc(ch.t) + '</h3>';
      if (ch.basis) h += '<p class="ch-basis">' + esc(ch.basis) + '</p>';
      if (ch.pre) h += blocksHTML(ch.pre);
      if (ch.arts) h += ch.arts.map(function (a) { return accHTML(a.t, blocksHTML(a.b)); }).join('');
      h += '</section>';
      return h;
    }).join('');
  }
  function renderDoc(key) {
    var d = D[key];
    if (key === 'jeonggwan') {
      $('#zgFull').innerHTML = '<p class="doc-note">2027. 1. 1. 확정본 v2 전문입니다. 감사 2인 체제·자기감사 배제(제35조의2), 지역 모임(지부)과 대의원총회의 분리(제8조의2), 매월 배당·모집수당 금지(제26조의2)를 반영했으며, 창립총회 전 확정할 항목은 [확인 필요]·[기재 필요]로 표시되어 있습니다. 끝의 부록(v2 개정 요약·확정 전 확인 사항)도 함께 담았습니다.</p>' + chaptersHTML(d);
      rendered.jeonggwan = true; return;
    }
    var el = document.getElementById('doc-' + key);
    var html = '<div class="doc-head"><div><h2 class="doc-title">' + esc(d.title) + '</h2><p class="doc-sub">' + esc(d.sub) + '</p></div></div>';
    if (key === 'gyuyak') {
      html += '<p class="doc-note">' + esc(d.preamble) + '</p>';
      html += accHTML('규약·규정 12편 한눈에 보기', tableHTML(d.toc), false);
      html += chaptersHTML(d);
    } else {
      html += '<p class="doc-note">' + (key === 'privacy'
        ? '이 개인정보 처리방침은 2026. 12. 31. 작성한 1단계 초안이며, 정식 서비스 개시 전 법률 검토를 거쳐 확정합니다.'
        : '이 약관은 2026. 12. 31. 작성한 1단계 초안이며, 실제 출금이체 개시 전 법률·대행사 약관 검토를 거쳐 확정합니다.') + '</p>';
      var first = true;
      d.chapters.forEach(function (ch) { html += accHTML(ch.t, blocksHTML(ch.b), first); first = false; });
    }
    el.innerHTML = html;
    rendered[key] = true;
  }
  function ensureDoc(key) {
    if (!rendered[key]) renderDoc(key);
    termsDoc = key;
    $$('.ttab').forEach(function (b) { var on = b.dataset.doc === key; b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false'); });
    $$('#tab-terms .doc[data-doc]').forEach(function (el) { el.hidden = el.dataset.doc !== key; });
  }

  /* 정관 핵심 카드 */
  var CORE = [
    { t: '명칭과 목적', d: '「협동조합 기본법」에 따른 협동조합 “로컬소비자협동조합(LOCAL CONSUMER COOPERATIVE)”. 생산·유통·소비의 선순환 경제체계로 조합원의 권익 증진과 지역경제 활성화에 기여합니다.', tags: ['jeonggwan:제1조', 'jeonggwan:제2조'] },
    { t: '주사무소와 사업구역', d: '주사무소는 서울특별시 동작구 상도로 68길 23, 송월하이츠 102호. 사업구역은 대한민국 전역이며 해외 수출 사업은 해외에서도 합니다.', tags: ['jeonggwan:제3조', 'jeonggwan:제5조'] },
    { t: '사업 — 정관 제4조 14개 호', d: '공동구매·공동판매, 식품 개발·유통, 해외 수출, 판로 개척, 한끼나눔, 건강복지(4개 분야), 교육, 지역경제, 온라인 플랫폼, 연예인 기부단체 협력 기부사업, 매거진·인터넷신문(추후) 등 14개 호.', tags: ['jeonggwan:제4조'] },
    { t: '조합원의 자격과 네 가지 유형', d: '개인 또는 법인(외국인·외국법인 포함). 소비자 · 생산자 · 사업참여 · 지역·전문 조합원. 유형에 따라 의결권·선거권에 차등을 두지 않습니다.', tags: ['jeonggwan:제9조', 'jeonggwan:제10조'] },
    { t: '가입 절차', d: '가입신청서 제출 → 조합은 받은 날부터 10일 이내에 가입 여부 통지 → 이사회 승인 → 출자금을 납입한 때에 조합원이 됩니다.', tags: ['jeonggwan:제11조'] },
    { t: '조합원의 권리와 의무 — 1인 1표', d: '의결권·선거권, 사업 이용, 잉여금 배당, 회계자료 열람. 출자좌수와 관계없이 1개의 의결권과 선거권을 가집니다. 출자금·가입비 납입과 정관·규약 준수는 의무입니다.', tags: ['jeonggwan:제12조', 'jeonggwan:제13조'] },
    { t: '탈퇴·제명과 지분 환급', d: '30일 전 예고 후 탈퇴. 탈퇴·제명된 조합원은 다음 회계연도부터 납입출자금을 한도로 지분 환급을 청구할 수 있고, 청구권은 2년간 행사하지 않으면 소멸합니다.', tags: ['jeonggwan:제14조', 'jeonggwan:제15조', 'jeonggwan:제16조'] },
    { t: '평생 가입비와 출자금', d: '평생 가입비 10,000원(1회, 출자금 아님·반환 없음). 출자금은 1좌 100,000원, 1좌 이상 출자, 1인의 출자좌수는 총 출자좌수의 30%를 넘을 수 없습니다.', tags: ['jeonggwan:제17조의2', 'jeonggwan:제18조', 'jeonggwan:제19조', 'jeonggwan:제20조'] },
    { t: '잉여금 배분 — 40 · 30 · 30', d: '처분대상 잉여금을 조합원 배당 40%, 운영 투자·예치 30%(법정적립금 우선), 운영자금 30%로 나눕니다. 배당은 연 1회 결산 후 손실금 보전·법정적립금 적립 뒤에만 하며, 배당 중 이용실적 배당은 50% 이상입니다.', tags: ['jeonggwan:제24조', 'jeonggwan:제26조'] },
    { t: '총회와 대의원', d: '총회는 최고 의결기관. 조합원 200명 초과 시 대의원총회. 대의원총회는 조합원 중 선출되는 독립 의결기구이며, 대의원 임기 2년, 후보는 후보 등록일 현재 3좌(300,000원) 이상 납입한 조합원입니다.', tags: ['jeonggwan:제28조', 'jeonggwan:제31조', 'jeonggwan:제32조'] },
    { t: '전국 대표단과 임원 — 감사 2인 체제', d: '전국 대표단은 200명 이내(의결권 없는 자문·확산 조직). 이사장을 포함한 이사 7~15명, 감사 2명(이범석 감사 + 공동 감사 1명), 임기는 4년입니다.', tags: ['jeonggwan:제33조', 'jeonggwan:제34조', 'jeonggwan:제35조의2'] },
    { t: '감사 2인 체제 — 자기감사 배제', d: '감사는 이범석 감사와 공동 감사 1명의 2인 체제입니다. 감사가 조합과 외주 용역계약을 맺으면 이사회 사전 의결·본인 심의 배제, 자기감사 전면 제척, 다른 공동 감사의 감사·검수 전담, 정기총회 별도 항목 보고를 거칩니다.', tags: ['jeonggwan:제35조의2'] },
    { t: '지역 모임(지부)과 대의원총회의 분리', d: '지역 모임(지부)·커뮤니티 리더는 의결권·지휘권·인사권이 없는 수평적 커뮤니티입니다. 대의원총회·대의원은 조합원 중 선출되는 독립 의결기구로서 지역 모임의 하위 단계가 아니며, 수직 3단계 편성·표방은 금지됩니다.', tags: ['jeonggwan:제8조의2', 'jeonggwan:제31조'] },
    { t: '매월 배당·모집수당 금지', d: '매월 배당·활동배당·장려금·캐시백과, 하위 모집 인원·CMS 회비 납부액·단계별 실적·추천인 수에 연동한 수당을 일체 지급하지 않습니다. 배당은 연 1회 결산 후 법정적립금을 적립한 뒤에만 하고, 50% 이상을 사업 이용실적 배당으로 합니다.', tags: ['jeonggwan:제26조의2', 'jeonggwan:제26조'] },
    { t: '정관 변경과 규약', d: '정관 변경은 총회 의결 후 관할 행정청(서울특별시 동작구청장)에 신고해야 효력이 생깁니다. 규약은 총회, 세부 규정은 이사회 의결로 정합니다.', tags: ['jeonggwan:제42조', 'jeonggwan:제43조'] }
  ];
  function renderZgCore() {
    var html = '';
    CORE.forEach(function (c, i) {
      html += '<button type="button" class="core" data-i="' + i + '">' +
        '<span class="core-n">' + pad2(i + 1) + '</span>' +
        '<span class="core-b"><span class="core-t">' + esc(c.t) + '</span><span class="core-d">' + esc(c.d) + '</span></span>' + CHEVR + '</button>';
    });
    $('#zgCoreList').innerHTML = html;
    $('#zgCoreList').addEventListener('click', function (e) {
      var b = e.target.closest('.core'); if (!b) return;
      var c = CORE[Number(b.dataset.i)];
      openTagsModal(c.t, c.tags);
    });
  }

  /* 조문 찾기 */
  function findArts(spec) {
    var p = spec.split(':');
    var docKey = p[0], tag = p[1];
    var doc = D[docKey]; if (!doc) return null;
    for (var i = 0; i < doc.chapters.length; i++) {
      var ch = doc.chapters[i];
      if (ch.arts && ch.arts.length) {
        if (/^제\d+조/.test(tag)) {
          for (var j = 0; j < ch.arts.length; j++) {
            var a = ch.arts[j];
            if (a.t.split('(')[0].trim() === tag) return { doc: docKey, ch: ch.t, title: a.t, basis: null, blocks: a.b };
          }
        } else {
          var norm = ch.t.replace(/\s+/g, ' ');
          if (norm.indexOf(tag + ' ') === 0 || norm.indexOf(tag) === 0) {
            var blocks = [];
            ch.arts.forEach(function (ar) { blocks.push(['h3', ar.t]); ar.b.forEach(function (b) { blocks.push(b); }); });
            return { doc: docKey, ch: '', title: ch.t, basis: ch.basis || null, blocks: blocks };
          }
        }
      } else {
        if (ch.t.replace(/\s+/g, ' ').indexOf(tag) === 0) return { doc: docKey, ch: '', title: ch.t, basis: null, blocks: ch.b || [] };
      }
    }
    return null;
  }
  function artViewHTML(found) {
    if (!found) return '';
    return '<div class="art-view"><p class="art-doc">' + esc(D[found.doc].title) + (found.ch ? ' · ' + esc(found.ch) : '') + '</p>' +
      (found.basis ? '<p class="ch-basis">' + esc(found.basis) + '</p>' : '') +
      (found.ch ? '<h4 class="art-t">' + esc(found.title) + '</h4>' : found.doc === 'jeonggwan' ? '<h4 class="art-t">' + esc(found.title) + '</h4>' : '') +
      blocksHTML(found.blocks) + '</div>';
  }
  function openTagsModal(title, specs) {
    var views = '';
    specs.forEach(function (s) {
      var f = findArts(s);
      if (!f) return;
      if (f.doc === 'gyuyak' || /^제\d+편/.test(f.title)) {
        views += '<div class="art-view"><p class="art-doc">' + esc(D[f.doc].title) + '</p><h4 class="art-t">' + esc(f.title) + '</h4>' + (f.basis ? '<p class="ch-basis">' + esc(f.basis) + '</p>' : '') + blocksHTML(f.blocks) + '</div>';
      } else {
        views += artViewHTML(f);
      }
    });
    pushModal({
      title: title,
      body: views || '<p class="hint">조문을 찾지 못했습니다.</p>',
      foot: '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>'
    });
  }

  /* 전문 보기(동의 항목) */
  var READ_MAP = {
    terms: { title: '정관·규약 핵심 조문', specs: ['jeonggwan:제1조', 'jeonggwan:제2조', 'jeonggwan:제4조', 'jeonggwan:제9조', 'jeonggwan:제10조', 'jeonggwan:제11조', 'jeonggwan:제12조', 'jeonggwan:제13조', 'jeonggwan:제14조', 'jeonggwan:제15조', 'jeonggwan:제16조', 'jeonggwan:제17조의2', 'jeonggwan:제18조', 'jeonggwan:제19조', 'jeonggwan:제20조', 'gyuyak:제1편'] },
    duties: { title: '가입비·출자금 납입과 조합원의 의무', specs: ['jeonggwan:제13조', 'jeonggwan:제16조', 'jeonggwan:제17조의2', 'jeonggwan:제18조', 'jeonggwan:제19조', 'jeonggwan:제20조', 'gyuyak:제1편'] },
    privacy: { doc: 'privacy' },
    marketing: { doc: 'privacy', focus: ['제10조'] },
    cms: { doc: 'cms' },
    partner: { doc: 'gyuyak', focus: ['제9편'] }
  };
  function docModalHTML(key, focus) {
    var d = D[key];
    var html = '<p class="hint" style="margin:0 0 12px">' + esc(d.sub) + '</p>';
    d.chapters.forEach(function (ch) {
      if (focus && !focus.some(function (f) { return ch.t.replace(/\s+/g, ' ').indexOf(f) === 0; })) return;
      if (ch.arts && ch.arts.length) {
        html += '<section class="ch"><h3 class="ch-t">' + esc(ch.t) + '</h3>' +
          (ch.basis ? '<p class="ch-basis">' + esc(ch.basis) + '</p>' : '') +
          (ch.pre ? blocksHTML(ch.pre) : '') +
          ch.arts.map(function (a, i) { return accHTML(a.t, blocksHTML(a.b), focus ? i === 0 : false); }).join('') + '</section>';
      } else {
        var open = focus ? true : ch === d.chapters[0];
        html += accHTML(ch.t, blocksHTML(ch.b || ch.pre || []), open);
      }
    });
    return html;
  }
  function focusTitle(key, focus) {
    var matched = D[key].chapters.filter(function (ch) { return focus.some(function (f) { return ch.t.replace(/\s+/g, ' ').indexOf(f) === 0; }); });
    if (matched.length === 1) return matched[0].t.replace(/\s+/g, ' ');
    return D[key].title + ' — 관련 편·조';
  }
  function openRead(kind) {
    var spec = READ_MAP[kind]; if (!spec) return;
    if (spec.doc) {
      pushModal({
        title: spec.focus ? focusTitle(spec.doc, spec.focus) : D[spec.doc].title + ' 전문',
        body: docModalHTML(spec.doc, spec.focus || null),
        foot: '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>'
      });
      return;
    }
    openTagsModal(spec.title, spec.specs);
  }

  /* 검색 */
  var INDEX = null;
  function plainBlocks(b) {
    return (b || []).map(function (x) { return x[0] === 'tbl' ? x[1].map(function (r) { return r.join(' '); }).join(' ') : x[1]; }).join(' ');
  }
  function buildIndex() {
    INDEX = [];
    ['jeonggwan', 'gyuyak', 'privacy', 'cms'].forEach(function (key) {
      var d = D[key];
      d.chapters.forEach(function (ch, ci) {
        if (ch.arts && ch.arts.length) {
          ch.arts.forEach(function (a, ai) {
            INDEX.push({ doc: key, docLabel: d.label, ch: ch.t, title: a.t, text: plainBlocks(a.b), ci: ci, ai: ai, isArt: true });
          });
        } else {
          INDEX.push({ doc: key, docLabel: d.label, ch: '', title: ch.t, text: plainBlocks(ch.b || ch.pre || []), ci: ci, ai: -1, isArt: false });
        }
      });
    });
  }
  function snippet(text, q) {
    var i = text.toLowerCase().indexOf(q.toLowerCase());
    if (i < 0) return esc(text.slice(0, 90)) + (text.length > 90 ? '…' : '');
    var s = Math.max(0, i - 34), e = Math.min(text.length, i + q.length + 70);
    return (s > 0 ? '…' : '') + esc(text.slice(s, i)) + '<mark>' + esc(text.slice(i, i + q.length)) + '</mark>' + esc(text.slice(i + q.length, e)) + (e < text.length ? '…' : '');
  }
  var searchHits = [];
  function runSearch(q) {
    q = (q || '').trim();
    var res = $('#searchResults'), tt = $('#ttabs'), clearBtn = $('#searchClear');
    clearBtn.hidden = !q;
    if (!q) {
      res.hidden = true; res.innerHTML = ''; tt.hidden = false;
      $$('#tab-terms .doc[data-doc]').forEach(function (el) { el.hidden = el.dataset.doc !== termsDoc; });
      return;
    }
    tt.hidden = true;
    $$('#tab-terms .doc[data-doc]').forEach(function (el) { el.hidden = true; });
    res.hidden = false;
    var ql = q.toLowerCase();
    searchHits = INDEX.filter(function (it) { return it.text.toLowerCase().indexOf(ql) >= 0 || it.title.toLowerCase().indexOf(ql) >= 0; });
    var html = '<p class="sr-head">“' + esc(q) + '” 검색 결과 ' + searchHits.length + '건</p>';
    if (!searchHits.length) {
      html += '<div class="empty">검색한 단어가 담긴 조문이 없습니다.<br>다른 단어로 찾아보시거나 문서 탭에서 직접 확인해 보세요.</div>';
    } else {
      html += searchHits.slice(0, 60).map(function (it, i) {
        return '<button type="button" class="sres" data-i="' + i + '"><span class="sres-meta">' + esc(it.docLabel) + (it.ch ? ' · ' + esc(it.ch) : '') + '</span>' +
          '<span class="sres-t">' + esc(it.title) + '</span><span class="sres-x">' + snippet(it.text, q) + '</span></button>';
      }).join('');
      if (searchHits.length > 60) html += '<p class="hint center">상위 60건만 표시합니다. 검색어를 더 구체적으로 입력해 보세요.</p>';
    }
    res.innerHTML = html;
  }
  function openSearchHit(i) {
    var it = searchHits[i]; if (!it) return;
    var d = D[it.doc], ch = d.chapters[it.ci];
    var blocks = it.isArt ? ch.arts[it.ai].b : ch.b;
    var html = '<div class="art-view"><p class="art-doc">' + esc(d.title) + (it.ch ? ' · ' + esc(it.ch) : '') + '</p>' +
      '<h4 class="art-t">' + esc(it.title) + '</h4>' + blocksHTML(blocks) + '</div>';
    pushModal({ title: it.title, body: html, foot: '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>' });
  }

  function initTerms() {
    renderZgCore();
    $$('.ttab').forEach(function (b) {
      b.addEventListener('click', function () {
        var q = $('#termSearch').value;
        if (q.trim()) { $('#termSearch').value = ''; runSearch(''); }
        ensureDoc(b.dataset.doc);
      });
    });
    $('#zgMode').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-v]'); if (!b) return;
      var v = b.dataset.v;
      $$('#zgMode button').forEach(function (x) { var on = x.dataset.v === v; x.classList.toggle('is-on', on); x.setAttribute('aria-selected', on ? 'true' : 'false'); });
      $('#zgCore').hidden = v !== 'core';
      $('#zgFull').hidden = v !== 'full';
      if (v === 'full') ensureDoc('jeonggwan');
    });
    var timer = null;
    $('#termSearch').addEventListener('input', function () {
      var v = this.value;
      clearTimeout(timer);
      timer = setTimeout(function () { runSearch(v); }, 140);
    });
    $('#searchClear').addEventListener('click', function () { $('#termSearch').value = ''; runSearch(''); $('#termSearch').focus(); });
    $('#searchResults').addEventListener('click', function (e) {
      var b = e.target.closest('.sres'); if (b) openSearchHit(Number(b.dataset.i));
    });
  }

  /* =====================================================================
     내 신청 내역
     ===================================================================== */
  function histItemHTML(item) {
    var r = item.rec;
    if (item.kind === 'join') {
      var tag = r.type === 'corporate' ? '법인 회원사 가입' : '개인 조합원 가입';
      return '<div class="hist" data-key="' + esc(item.key) + '">' +
        '<div class="hist-top"><span class="tag terra">' + tag + '</span><span class="hist-date">' + dateStr(r.ts) + '</span></div>' +
        '<div class="hist-name">' + esc(r.name) + '</div>' +
        '<div class="hist-sub">출자 ' + r.shares + '좌 · 총 ' + won(r.total) + '원' + (r.branch ? ' · ' + esc(r.branch) : '') + ' · ' + esc(r.id) + '</div>' +
        histSheetPill(r) +
        '<div class="hist-acts"><button type="button" class="btn btn-soft btn-sm" data-act="detail">확인증·상세</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="copy">복사</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-act="del">삭제</button></div></div>';
    }
    return '<div class="hist" data-key="' + esc(item.key) + '">' +
      '<div class="hist-top"><span class="tag green">CMS 자동이체 동의</span><span class="hist-date">' + dateStr(r.ts) + '</span></div>' +
      '<div class="hist-name">' + esc(r.holder) + '</div>' +
      '<div class="hist-sub">' + esc(r.payKind) + ' · 월 ' + won(r.amount) + '원 · 매월 ' + r.day + '일' + (r.branch ? ' · ' + esc(r.branch) : '') + ' · ' + esc(r.id) + '</div>' +
      histSheetPill(r) +
      '<div class="hist-acts"><button type="button" class="btn btn-soft btn-sm" data-act="detail">확인증·상세</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="copy">복사</button>' +
      '<button type="button" class="btn btn-ghost btn-sm" data-act="del">삭제</button></div></div>';
  }
  function histBodyHTML() {
    var list = getSaved();
    if (!list.length) {
      return '<div class="empty">아직 저장된 신청 내역이 없습니다.<br>가입 신청서나 CMS 동의 신청서를 제출하면 이 기기에 보관되어 여기에서 확인할 수 있습니다.</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-go="join" data-hist-go="join">가입 신청하러 가기</button>';
    }
    return '<p class="hint" style="margin:0 0 10px">이 기기에 저장된 신청서 ' + list.length + '건입니다. ' + (sheetEnabled() ? '제출한 신청서는 구글 시트 신청명부로도 전송됩니다.' : '1단계 앱에서는 조합에 자동으로 접수되지 않습니다.') + '</p>' + list.map(histItemHTML).join('');
  }
  function wireHist(root) {
    var bodyEl = root.querySelector('.sheet-body');
    bodyEl.addEventListener('click', function (e) {
      var goBtn = e.target.closest('[data-hist-go]');
      if (goBtn) { closeAllModals(); go(goBtn.dataset.histGo); return; }
      var btn = e.target.closest('[data-act]'); if (!btn) return;
      var card = btn.closest('.hist'); if (!card) return;
      var key = card.dataset.key;
      var item = getSaved().filter(function (x) { return x.key === key; })[0];
      if (!item) return;
      var act = btn.dataset.act;
      if (act === 'copy') {
        doCopy(item.kind === 'join' ? joinCopyText(item.rec) : cmsCopyText(item.rec), '신청서를 복사했어요.');
      } else if (act === 'detail') {
        openHistDetail(item);
      } else if (act === 'del') {
        confirmDelete(item);
      }
    });
  }
  function openHistory() {
    pushModal({
      title: '내 신청 내역',
      body: histBodyHTML(),
      foot: '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>',
      onMount: wireHist
    });
  }
  function openHistDetail(item) {
    var r = item.rec, body;
    if (item.kind === 'join') {
      body = '<p class="cert-caption">' + CHECK + ' 디지털 가입 신청 확인증</p>' + certJoinHTML(r) + joinSummaryHTML(r) +
        sheetStatusBoxHTML(r) +
        '<p class="hint" style="margin-top:12px">신청일시: ' + dateTimeStr(r.ts) + '</p>';
    } else {
      body = '<p class="cert-caption">' + CHECK + ' 디지털 CMS 동의 신청 확인증</p>' + certCmsHTML(r) + cmsSummaryHTML(r) +
        sheetStatusBoxHTML(r) +
        '<p class="hint" style="margin-top:12px">신청일시: ' + dateTimeStr(r.ts) + '</p>';
    }
    pushModal({
      title: item.kind === 'join' ? '가입 신청 상세' : 'CMS 동의 신청 상세',
      body: body,
      foot: '<button type="button" class="btn btn-primary btn-block" id="hdCopy">신청서 복사하기</button>' +
        '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>',
      onMount: function (root) {
        root.querySelector('#hdCopy').addEventListener('click', function () {
          doCopy(item.kind === 'join' ? joinCopyText(r) : cmsCopyText(r), '신청서를 복사했어요.');
        });
        wireSheetRetry(root, r);
      }
    });
  }
  function confirmDelete(item) {
    var r = item.rec;
    var label = item.kind === 'join' ? ('가입 신청서 · ' + r.name + ' (' + r.id + ')') : ('CMS 동의 신청서 · ' + r.holder + ' (' + r.id + ')');
    pushModal({
      title: '신청 내역을 삭제할까요?',
      body: '<p style="font-size:15.5px; line-height:1.7; margin:0 0 10px"><b>' + esc(label) + '</b></p>' +
        '<p class="hint" style="margin:0">이 기기에 저장된 내역에서 지워지며, 되돌릴 수 없습니다.' + (sheetEnabled() ? ' 구글 시트에 이미 접수된 신청은 시트에서 지워지지 않습니다.' : '') + ' 필요하시면 먼저 “신청서 복사하기”로 내용을 보관해 주세요.</p>',
      foot: '<button type="button" class="btn btn-primary btn-block" id="delNo">취소</button>' +
        '<button type="button" class="btn btn-block" id="delYes" style="background:var(--danger); color:#fff">삭제하기</button>',
      onMount: function (root) {
        root.querySelector('#delNo').addEventListener('click', function () { popModal(); });
        root.querySelector('#delYes').addEventListener('click', function () {
          lsDel(item.key);
          modalStack = [];
          renderModal();
          refreshSavedUI();
          openHistory();
          toast('신청 내역을 삭제했어요.');
        });
      }
    });
  }

  /* =====================================================================
     후원사 · 동행파트너 상담 문의 (v3 · 구글 시트 ‘상담문의’ 탭)
     ---------------------------------------------------------------------
     · 홈의 ‘상담 문의’ 버튼을 누르면 모달(#consult)에서 문의자 구분(개인/법인(단체)),
       성명(법인명), 연락처, 이메일(선택), 문의 내용을 받아
       SHEET_ENDPOINT 로 type:'consult' 를 POST 합니다.
     · 가입·CMS 신청과 달리 응답을 읽어(관리자 모드와 같은 방식) 접수번호 LC-C-… 를
       보여 줍니다. 서버가 아직 v3(상담문의)로 배포되지 않았으면(UNKNOWN_TYPE)
       접수되지 않았음을 정직하게 알리고, 입력한 내용은 그대로 두어 다시 보낼 수 있게 합니다.
     ===================================================================== */
  var CT = { kind: 'personal', busy: false, pendingId: null };

  function consultKindLabel(k) { return k === 'corporate' ? '법인(단체)' : '개인'; }

  function consultPost(payload) {
    if (!sheetEnabled()) return Promise.resolve({ ok: false, error: 'NO_ENDPOINT' });
    if (typeof fetch !== 'function') return Promise.resolve({ ok: false, error: 'NO_FETCH' });
    try {
      return fetch(String(SHEET_ENDPOINT || '').trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res) return { ok: false, error: 'BAD_RESPONSE' };
        return res.text().then(function (txt) {
          var obj = null;
          try { obj = JSON.parse(txt); } catch (e) { obj = null; }
          if (!obj || typeof obj !== 'object') return { ok: false, error: 'BAD_RESPONSE' };
          return obj;
        });
      }).catch(function () {
        return { ok: false, error: 'NETWORK' };
      });
    } catch (e) {
      return Promise.resolve({ ok: false, error: 'NETWORK' });
    }
  }

  function consultErrorText(res) {
    var code = res && res.error;
    if (code === 'UNKNOWN_TYPE') return '아직 상담 문의 접수 서버가 새 버전(상담문의)으로 준비되지 않아 문의가 접수되지 않았어요. 번거롭지만 잠시 후 다시 시도해 주세요.';
    if (code === 'MISSING_NAME') return '성명(법인명)을 입력해 주세요.';
    if (code === 'MISSING_PHONE') return '연락처를 정확히 입력해 주세요. 예: 010-1234-5678';
    if (code === 'MISSING_CONTENT') return '문의 내용을 입력해 주세요.';
    if (code === 'INVALID_EMAIL') return '이메일 형식이 올바르지 않아요. 예: name@example.com';
    if (code === 'INVALID_BODY') return '문의 내용을 서버로 보내지 못했어요. 잠시 후 다시 시도해 주세요.';
    if (code === 'NO_ENDPOINT') return '지금은 상담 문의 접수 창구가 열려 있지 않아요. 잠시 후 다시 시도해 주세요.';
    if (code === 'NO_FETCH') return '이 화면에서는 서버에 연결할 수 없어요.';
    if (code === 'NETWORK') return '서버에 연결하지 못해 문의를 보내지 못했어요. 인터넷 연결을 확인하시고, Pickle 앱 안이라면 브라우저에서 앱 주소(lbsnews4113-boop.github.io/local-consumer-coop)로 열어 다시 시도해 주세요.';
    if (code === 'BAD_RESPONSE') return '서버 응답을 해석하지 못해 접수 여부를 확인하지 못했어요. 잠시 후 다시 시도해 주세요.';
    return (res && res.message) ? String(res.message) : '문의를 보내지 못했어요. 잠시 후 다시 시도해 주세요.';
  }

  function consultCopyText(rec) {
    var L = [];
    L.push('[로컬소비자협동조합 후원사·동행파트너 상담 문의]');
    L.push('문의번호: ' + rec.id);
    L.push('문의자 구분: ' + consultKindLabel(rec.kind));
    L.push((rec.kind === 'corporate' ? '법인명(담당자명)' : '성명') + ': ' + rec.name);
    L.push('연락처: ' + fmtPhone(rec.phone));
    if (rec.email) L.push('이메일: ' + rec.email);
    L.push('문의 내용:');
    L.push(rec.content);
    L.push('접수일시: ' + rec.dateTime);
    return L.join('\n');
  }

  function consultFormHTML() {
    return '<form id="consultForm" novalidate autocomplete="off">' +
      '<div id="consult" class="consult">' +
        '<p class="consult-lead">후원·동행파트너 참여, 기업 제휴, 행사 협력 등 궁금한 내용을 편하게 남겨 주세요. 확인 후 남겨 주신 연락처로 연락드립니다.</p>' +
        '<div class="field">' +
          '<span class="lbl" id="lbl-ct-kind">문의자 구분<span class="req">필수</span></span>' +
          '<div class="seg small" id="ctKind" role="tablist" aria-labelledby="lbl-ct-kind">' +
            '<button type="button" role="tab" data-ctype="personal" class="is-on" aria-selected="true">개인</button>' +
            '<button type="button" role="tab" data-ctype="corporate" aria-selected="false">법인(단체)</button>' +
          '</div>' +
        '</div>' +
        '<div class="field">' +
          '<label for="ct-name" id="lbl-ct-name">성명<span class="req">필수</span></label>' +
          '<input class="input" id="ct-name" name="name" autocomplete="name" placeholder="예: 홍길동" maxlength="60">' +
          '<p class="err" id="err-ct-name" role="alert"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="ct-phone">연락처<span class="req">필수</span></label>' +
          '<input class="input" id="ct-phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="예: 010-1234-5678" maxlength="13">' +
          '<p class="err" id="err-ct-phone" role="alert"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="ct-email">이메일<span class="opt">선택</span></label>' +
          '<input class="input" id="ct-email" type="email" inputmode="email" autocomplete="email" placeholder="예: name@example.com" maxlength="120">' +
          '<p class="err" id="err-ct-email" role="alert"></p>' +
        '</div>' +
        '<div class="field">' +
          '<label for="ct-content">문의 내용<span class="req">필수</span></label>' +
          '<textarea class="input consult-textarea" id="ct-content" rows="5" maxlength="1000" placeholder="후원·동행파트너 참여, 기업 제휴, 행사 협력 등 궁금한 내용을 편하게 남겨 주세요."></textarea>' +
          '<p class="err" id="err-ct-content" role="alert"></p>' +
        '</div>' +
        '<p class="admin-msg is-error" id="consultMsg" role="alert" hidden></p>' +
        '<p class="hint">남겨 주신 연락처와 이메일은 상담 답변 목적으로만 사용합니다.</p>' +
        '<button type="submit" class="btn btn-consult btn-lg btn-block" id="consultSubmit">상담 문의 보내기</button>' +
      '</div>' +
    '</form>';
  }

  function setConsultKind(kind, root) {
    CT.kind = (kind === 'corporate') ? 'corporate' : 'personal';
    if (!root) return;
    var seg = root.querySelector('#ctKind');
    if (seg) $$('button[data-ctype]', seg).forEach(function (b) {
      var on = b.dataset.ctype === CT.kind;
      b.classList.toggle('is-on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    var lbl = root.querySelector('#lbl-ct-name'), inp = root.querySelector('#ct-name');
    if (lbl) lbl.innerHTML = (CT.kind === 'corporate' ? '법인명(담당자명)' : '성명') + '<span class="req">필수</span>';
    if (inp) {
      inp.placeholder = CT.kind === 'corporate' ? '예: 로컬식품 주식회사 (김담당)' : '예: 홍길동';
      inp.setAttribute('autocomplete', CT.kind === 'corporate' ? 'organization' : 'name');
    }
  }

  function wireConsult(root) {
    setConsultKind(CT.kind, root);
    var seg = root.querySelector('#ctKind');
    if (seg) seg.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-ctype]');
      if (b) setConsultKind(b.dataset.ctype, root);
    });
    var phone = root.querySelector('#ct-phone');
    if (phone) phone.addEventListener('input', function () { this.value = fmtPhone(this.value); });
    ['ct-name', 'ct-phone', 'ct-email', 'ct-content'].forEach(function (id) {
      var el = root.querySelector('#' + id); if (!el) return;
      el.addEventListener('input', function () {
        var p = root.querySelector('#err-' + id);
        if (p && p.classList.contains('show')) { p.textContent = ''; p.classList.remove('show'); }
        el.classList.remove('invalid'); el.removeAttribute('aria-invalid');
      });
    });
    var form = root.querySelector('#consultForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); submitConsult(); });
  }

  function openConsult() {
    CT.busy = false; CT.pendingId = null; CT.kind = 'personal';
    pushModal({
      title: '상담 문의',
      body: consultFormHTML(),
      foot: '<button type="button" class="btn btn-ghost btn-block" data-close="1">닫기</button>',
      onMount: wireConsult
    });
  }

  function collectConsult() {
    var v = function (id) { var el = document.getElementById(id); return el ? String(el.value || '').trim() : ''; };
    return {
      kind: CT.kind,
      name: v('ct-name'), phone: digits(v('ct-phone')),
      email: v('ct-email'), content: v('ct-content')
    };
  }

  function submitConsult() {
    if (CT.busy) return;
    var rec = collectConsult();
    var e = {};
    if (!rec.name) e['ct-name'] = CT.kind === 'corporate' ? '법인명(담당자명)을 입력해 주세요.' : '성명을 입력해 주세요.';
    if (rec.phone.length < 9 || rec.phone.charAt(0) !== '0') e['ct-phone'] = '연락처를 정확히 입력해 주세요. 예: 010-1234-5678';
    if (rec.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(rec.email)) e['ct-email'] = '이메일 형식이 올바르지 않아요. 예: name@example.com';
    if (!rec.content) e['ct-content'] = '문의 내용을 입력해 주세요.';
    if (Object.keys(e).length) {
      var first = applyErrors(e);
      toast('입력하신 내용을 확인해 주세요.');
      focusFirst(first);
      return;
    }
    var id = CT.pendingId || newId('LC-C');
    CT.pendingId = id;
    var ts = Date.now();
    var payload = {
      type: 'consult', id: id, ts: ts, dateTime: dateTimeStr(ts),
      kind: rec.kind, name: rec.name, phone: rec.phone, email: rec.email, content: rec.content
    };
    CT.busy = true;
    var btn = document.getElementById('consultSubmit');
    if (btn) { btn.disabled = true; btn.textContent = '보내는 중…'; }
    var msg = document.getElementById('consultMsg');
    if (msg) { msg.hidden = true; msg.textContent = ''; }
    consultPost(payload).then(function (res) {
      CT.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = '상담 문의 보내기'; }
      if (res && res.ok === true) {
        var rid = res.id || id;
        CT.pendingId = null;
        CT.kind = 'personal';
        showConsultDone({
          id: rid, dateTime: payload.dateTime, kind: rec.kind, name: rec.name,
          phone: rec.phone, email: rec.email, content: rec.content
        });
        return;
      }
      if (msg) { msg.textContent = consultErrorText(res); msg.hidden = false; }
      toast('문의를 보내지 못했어요.');
    });
  }

  function consultDoneHTML(rec) {
    var rows = '';
    rows += '<div><dt>문의자 구분</dt><dd>' + consultKindLabel(rec.kind) + '</dd></div>';
    rows += '<div><dt>' + (rec.kind === 'corporate' ? '법인명(담당자명)' : '성명') + '</dt><dd>' + esc(rec.name) + '</dd></div>';
    rows += '<div><dt>연락처</dt><dd>' + esc(fmtPhone(rec.phone)) + '</dd></div>';
    if (rec.email) rows += '<div><dt>이메일</dt><dd>' + esc(rec.email) + '</dd></div>';
    rows += '<div><dt>접수일시</dt><dd>' + esc(rec.dateTime) + '</dd></div>';
    return '<p class="cert-caption">' + CHECK + ' 상담 문의가 접수되었습니다</p>' +
      '<div class="consult-done">' +
        '<p class="consult-done-id"><span>접수번호</span><b id="consultReceiptNo">' + esc(rec.id) + '</b></p>' +
        '<dl class="sum">' + rows + '</dl>' +
        '<div class="consult-done-body"><span class="consult-done-label">문의 내용</span><p>' + esc(rec.content) + '</p></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:12px">확인 후 남겨 주신 연락처로 연락드립니다. 접수 내용은 구글 시트 ‘상담문의’ 명부(소유자 전용)에 저장되었습니다.</p>';
  }

  function showConsultDone(rec) {
    modalStack = [{
      title: '상담 문의 접수 완료',
      body: consultDoneHTML(rec),
      foot: '<button type="button" class="btn btn-consult btn-block" id="consultDoneClose">확인</button>' +
        '<button type="button" class="btn btn-ghost btn-block" id="consultDoneCopy">문의 내용 복사하기</button>',
      onMount: function (root) {
        root.querySelector('#consultDoneClose').addEventListener('click', function () { modalStack = []; renderModal(); });
        root.querySelector('#consultDoneCopy').addEventListener('click', function () { doCopy(consultCopyText(rec), '문의 내용을 복사했어요.'); });
      }
    }];
    renderModal();
  }

  /* =====================================================================
     관리자 모드 (PIN 잠금 · 서버 검증)
     ---------------------------------------------------------------------
     · 비밀번호(PIN)는 이 페이지의 메모리(ADMIN.pin)에만 잠시 두며
       localStorage · sessionStorage 어디에도 저장하지 않습니다.
     · PIN 검증과 상태 변경은 Google Apps Script(admin_list / admin_update)
       서버에서만 합니다. 응답을 읽어야 하므로 no-cors 없이 POST 합니다.
     · [잠그기]를 누르거나 다른 탭으로 이동하면 즉시 PIN 을 지웁니다.
     ===================================================================== */
  var ADMIN = { pin: null, data: null, tab: 'join', busy: false };
  /* v4 알림·관리자 탭 상태 */
  ADMIN.notify = null;        // admin_notify_list 응답
  ADMIN.notifyBusy = false;
  ADMIN.notifyFormOpen = false;
  ADMIN.notifyEditNo = 0;     // 0 이면 신규 추가, 그 외는 수정 중인 순번
  ADMIN.notifyDelNo = 0;      // 삭제 확인 중인 순번
  ADMIN.notifyTest = null;    // admin_notify_test 결과
  ADMIN.notifyMsg = null;     // { text, cls }
  ADMIN.notifyDraft = null;   // 저장 실패 시 입력값 임시 보관
  var ADMIN_APPROVE_LABEL = { '대기': '확인 대기' };
  var ADMIN_DEPOSIT_FALLBACK = ['확인 대기', '입금 확인', '미납'];
  var ADMIN_APPROVE_FALLBACK = ['대기', '승인', '보류', '반려'];
  var ADMIN_CMS_FALLBACK = ['접수 대기', '확인 중', '처리 완료', '보류', '반려'];
  var ADMIN_CONSULT_FALLBACK = ['확인 대기', '상담중', '답변완료', '보류'];

  function adminPost(payload) {
    if (!sheetEnabled()) {
      return Promise.resolve({ ok: false, error: 'NO_ENDPOINT' });
    }
    if (typeof fetch !== 'function') {
      return Promise.resolve({ ok: false, error: 'NO_FETCH' });
    }
    try {
      return fetch(String(SHEET_ENDPOINT || '').trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: JSON.stringify(payload)
      }).then(function (res) {
        if (!res) return { ok: false, error: 'BAD_RESPONSE' };
        return res.text().then(function (txt) {
          var obj = null;
          try { obj = JSON.parse(txt); } catch (e) { obj = null; }
          if (!obj || typeof obj !== 'object') return { ok: false, error: 'BAD_RESPONSE' };
          return obj;
        });
      }).catch(function () {
        return { ok: false, error: 'NETWORK' };
      });
    } catch (e) {
      return Promise.resolve({ ok: false, error: 'NETWORK' });
    }
  }

  function adminErrorText(res) {
    var code = res && res.error;
    if (code === 'ADMIN_PIN_NOT_SET') return '아직 Apps Script에 ADMIN_PIN이 설정되지 않았습니다. 구글 시트 → 확장 프로그램 → Apps Script → 프로젝트 설정(⚙) → 스크립트 속성에 ADMIN_PIN을 추가하고 새 버전으로 배포해 주세요.';
    if (code === 'INVALID_PIN') return '비밀번호가 일치하지 않습니다.' + (res.attemptsLeft != null ? ' (남은 시도 ' + res.attemptsLeft + '회)' : '');
    if (code === 'TOO_MANY_ATTEMPTS') return '비밀번호를 여러 번 잘못 입력해 잠시 잠겼습니다. 5분 뒤 다시 시도해 주세요.';
    if (code === 'UNKNOWN_TYPE') return '아직 Apps Script가 최신 코드로 배포되지 않았습니다. Code_v4.txt 로 코드를 바꾸고 배포 관리 → 새 버전으로 배포해 주세요.';
    if (code === 'MAX_ADMINS_EXCEEDED') return '관리자는 최대 10명까지 등록할 수 있습니다.';
    if (code === 'CANNOT_DELETE_PRIMARY') return '대표 관리자(1번)는 삭제할 수 없습니다. 알림을 잠시 끄려면 [알림 끄기]를 눌러 주세요.';
    if (code === 'NO_ACTIVE_ADMIN') return '활성 상태인 관리자가 없습니다. 관리자를 활성으로 바꾸거나 추가해 주세요.';
    if (code === 'NO_ENDPOINT') return '구글 시트 주소(SHEET_ENDPOINT)가 아직 설정되지 않았습니다.';
    if (code === 'NO_FETCH') return '이 화면에서는 서버에 연결할 수 없습니다.';
    if (code === 'NETWORK') return '서버에 연결하지 못했습니다. 네트워크를 확인해 주세요. Pickle 앱 안에서는 외부 연결이 막혀 있을 수 있으니, 브라우저에서 앱 주소(lbsnews4113-boop.github.io/local-consumer-coop)로 열어 이용해 주세요.';
    if (code === 'BAD_RESPONSE') return '서버 응답을 해석하지 못했습니다. 잠시 후 다시 시도해 주세요.';
    return (res && res.message) ? String(res.message) : '요청을 처리하지 못했습니다.';
  }
  function adminIsAuthError(res) {
    var c = res && res.error;
    return c === 'INVALID_PIN' || c === 'TOO_MANY_ATTEMPTS' || c === 'ADMIN_PIN_NOT_SET';
  }

  function adminShowLock(msg) {
    var lock = $('#adminLock'), dash = $('#adminDash'), m = $('#adminLockMsg');
    if (dash) dash.hidden = true;
    if (lock) lock.hidden = false;
    if (m) {
      if (msg) { m.textContent = msg; m.className = 'admin-msg is-error'; m.hidden = false; }
      else { m.textContent = ''; m.hidden = true; }
    }
    var err = $('#err-adminPin');
    if (err) { err.textContent = ''; err.classList.remove('show'); }
    var btn = $('#adminUnlockBtn');
    if (btn) { btn.disabled = false; btn.textContent = '잠금 해제'; }
  }
  function adminShowDash() {
    var lock = $('#adminLock'), dash = $('#adminDash'), m = $('#adminLockMsg');
    if (lock) lock.hidden = true;
    if (dash) dash.hidden = false;
    if (m) { m.hidden = true; m.textContent = ''; }
    adminRender();
    adminVersionNotice();
  }
  function adminOnEnter() {
    if (ADMIN.pin && ADMIN.data) { adminShowDash(); return; }
    var input = $('#adminPin');
    if (input) input.value = '';
    adminShowLock('');
  }
  function adminLockQuiet() {
    if (!ADMIN.pin && !ADMIN.data) return;
    ADMIN.pin = null; ADMIN.data = null; ADMIN.busy = false;
    adminNotifyReset();
    var input = $('#adminPin'); if (input) input.value = '';
    adminShowLock('');
  }
  function adminLockNow() {
    ADMIN.pin = null; ADMIN.data = null; ADMIN.busy = false;
    adminNotifyReset();
    var input = $('#adminPin'); if (input) input.value = '';
    var list = $('#adminList'); if (list) list.innerHTML = '';
    adminShowLock('');
    toast('관리자를 잠갔어요.');
  }

  function adminNotifyReset() {
    ADMIN.notify = null; ADMIN.notifyBusy = false;
    ADMIN.notifyFormOpen = false; ADMIN.notifyEditNo = 0;
    ADMIN.notifyDelNo = 0; ADMIN.notifyTest = null; ADMIN.notifyMsg = null; ADMIN.notifyDraft = null;
  }

  function adminUnlock() {
    if (ADMIN.busy) return;
    var input = $('#adminPin'), err = $('#err-adminPin');
    var pin = input ? String(input.value || '').trim() : '';
    if (!pin) {
      if (err) { err.textContent = '관리자 비밀번호를 입력해 주세요.'; err.classList.add('show'); }
      if (input) { try { input.focus(); } catch (e) {} }
      return;
    }
    if (err) { err.textContent = ''; err.classList.remove('show'); }
    ADMIN.busy = true;
    var btn = $('#adminUnlockBtn');
    if (btn) { btn.disabled = true; btn.textContent = '확인 중…'; }
    var m = $('#adminLockMsg'); if (m) { m.hidden = true; m.textContent = ''; }
    adminPost({ type: 'admin_list', pin: pin }).then(function (res) {
      ADMIN.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = '잠금 해제'; }
      if (currentTab !== 'admin') return;
      if (res && res.ok === true) {
        ADMIN.pin = pin;
        ADMIN.data = res;
        ADMIN.tab = 'join';
        if (input) input.value = '';
        adminNotifyReset();
        adminShowDash();
        adminNotifyLoad();   // 알림관리자 카운터(1/10) 를 미리 불러 둡니다
        return;
      }
      if (input) input.value = '';
      adminShowLock(adminErrorText(res));
    });
  }

  function adminOpts(key, fallback) {
    var o = ADMIN.data && ADMIN.data.options && ADMIN.data.options[key];
    return (o && o.length) ? o : fallback;
  }
  function adminOptionsHTML(list, current, labels) {
    var a = (list || []).slice();
    current = current == null ? '' : String(current);
    if (current && a.indexOf(current) < 0) a.push(current);
    return a.map(function (v) {
      var lab = (labels && labels[v]) ? labels[v] : v;
      return '<option value="' + esc(v) + '"' + (v === current ? ' selected' : '') + '>' + esc(lab) + '</option>';
    }).join('');
  }
  function depositClass(v) { return v === '입금 확인' ? 'ok' : (v === '미납' ? 'no' : 'wait'); }
  function approveClass(v) { return v === '승인' ? 'ok' : (v === '반려' ? 'no' : (v === '보류' ? 'hold' : 'wait')); }
  function cmsClass(v) { return v === '처리 완료' ? 'ok' : (v === '반려' ? 'no' : (v === '보류' ? 'hold' : 'wait')); }
  function consultClass(v) { return v === '답변완료' ? 'ok' : (v === '보류' ? 'hold' : 'wait'); }
  function adminApproveLabel(v) { return ADMIN_APPROVE_LABEL[v] || v || ''; }

  /* v4 알림관리자 기능으로 아직 배포하지 않은 서버에 붙었을 때 대시보드에 남기는 안내 */
  function adminVersionNotice() {
    var dm = $('#adminDashMsg'); if (!dm) return;
    var v = ADMIN.data && ADMIN.data.version;
    if (!v) return;
    if (String(v).localeCompare('4.0.0') < 0) {
      dm.textContent = '알림·관리자(v4) 기능은 아직 Apps Script에 배포되지 않았습니다. Code_v4.txt 로 코드를 바꾸고 배포 관리 → 새 버전으로 배포해 주세요. (가입신청·CMS신청·상담문의 관리는 지금 그대로 됩니다)';
      dm.className = 'admin-msg';
      dm.hidden = false;
    }
  }

  function adminSummaryHTML(s) {
    s = s || {};
    var cards = [
      { label: '총 신청', val: won(s.totalJoin || 0) + '건', sub: '개인 ' + (s.personal || 0) + ' · 법인 ' + (s.corporate || 0) },
      { label: '확인 대기', val: won(s.pendingDeposit || 0) + '건', sub: '입금 완료 ' + (s.depositPaid || 0) + ' · 미납 ' + (s.unpaid || 0) },
      { label: 'CMS 신청', val: won(s.cmsCount || 0) + '건', sub: '출금이체 동의 신청' },
      { label: '총 납부 예정액', val: won(s.totalDue || 0) + '원', sub: '총 출자 ' + (s.totalShares || 0) + '좌 · 승인 완료 ' + (s.approved || 0) }
    ];
    return cards.map(function (c) {
      return '<div class="asm-card"><span class="asm-label">' + c.label + '</span><b class="asm-val">' + c.val + '</b><span class="asm-sub">' + c.sub + '</span></div>';
    }).join('');
  }

  function adminJoinCardHTML(j, idx) {
    var isCorp = String(j.joinType || '').indexOf('법인') >= 0;
    var phoneD = digits(j.phone);
    var rows = [];
    rows.push(['연락처', phoneD ? '<a href="tel:' + phoneD + '">' + esc(j.phone) + '</a>' : '—']);
    rows.push(['추천인', j.ref ? esc(j.ref) : '—']);
    if (isCorp) {
      if (j.ceo) rows.push(['대표자', esc(j.ceo)]);
      if (j.manager) rows.push(['담당자', esc(j.manager)]);
      if (j.bizno) rows.push(['사업자번호', esc(j.bizno)]);
    }
    if (j.email) rows.push(['이메일', esc(j.email)]);
    if (j.addr) rows.push(['주소', esc(j.addr)]);
    var meta = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
    var saveBtn = j.id
      ? '<button type="button" class="btn btn-primary btn-sm" data-save="join" data-idx="' + idx + '">저장</button>'
      : '<button type="button" class="btn btn-primary btn-sm" disabled>저장</button>';
    return '<article class="acard" data-idx="' + idx + '" data-sheet="가입신청">' +
      '<div class="acard-top">' +
        '<div class="acard-who">' +
          '<div class="acard-tags"><span class="tag ' + (isCorp ? 'green' : 'terra') + '">' + esc(j.joinType || '개인 조합원') + '</span></div>' +
          '<h3 class="acard-name">' + esc(j.name || '(성명 없음)') + '</h3>' +
          '<p class="acard-id">' + esc(j.id || '신청번호 없음') + ' · ' + esc(j.dateTime || '') + '</p>' +
        '</div>' +
        '<div class="acard-amt"><b>' + won(j.total) + '원</b><small>' + esc(j.shares) + '좌</small></div>' +
      '</div>' +
      '<dl class="acard-meta">' + meta + '</dl>' +
      '<div class="acard-state">' +
        '<span class="st-pill ' + depositClass(j.depositStatus) + '">입금 · ' + esc(j.depositStatus) + '</span>' +
        '<span class="st-pill ' + approveClass(j.approveStatus) + '">승인 · ' + esc(adminApproveLabel(j.approveStatus)) + '</span>' +
      '</div>' +
      '<div class="acard-form">' +
        '<div class="acard-row">' +
          '<div class="acard-field"><label for="dep-' + idx + '">입금 상태</label><select class="input" id="dep-' + idx + '" data-f="depositStatus">' + adminOptionsHTML(adminOpts('deposit', ADMIN_DEPOSIT_FALLBACK), j.depositStatus) + '</select></div>' +
          '<div class="acard-field"><label for="apr-' + idx + '">승인 상태</label><select class="input" id="apr-' + idx + '" data-f="approveStatus">' + adminOptionsHTML(adminOpts('approve', ADMIN_APPROVE_FALLBACK), j.approveStatus, ADMIN_APPROVE_LABEL) + '</select></div>' +
        '</div>' +
        '<div class="acard-field"><label for="note-' + idx + '">비고</label><input class="input" id="note-' + idx + '" data-f="note" type="text" maxlength="300" autocomplete="off" value="' + esc(j.note) + '" placeholder="메모 (선택)"></div>' +
        '<div class="acard-save-row"><span class="acard-msg" data-msg aria-live="polite"></span>' + saveBtn + '</div>' +
      '</div>' +
    '</article>';
  }

  function adminCmsCardHTML(c, idx) {
    var rows = [];
    rows.push(['희망이체일', esc(c.day || '—')]);
    rows.push(['은행·계좌', esc(c.bank || '—') + ' · 계좌 끝 ' + esc(c.acctLast4 || '****')]);
    rows.push(['예금주 구분', esc(c.idType || '—') + (c.idNumMasked ? ' · ' + esc(c.idNumMasked) : '')]);
    rows.push(['서명·동의', esc(c.signed || '—') + ' / ' + esc(c.agreed || '—')]);
    var meta = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
    var saveBtn = c.id
      ? '<button type="button" class="btn btn-primary btn-sm" data-save="cms" data-idx="' + idx + '">저장</button>'
      : '<button type="button" class="btn btn-primary btn-sm" disabled>저장</button>';
    return '<article class="acard" data-idx="' + idx + '" data-sheet="CMS신청">' +
      '<div class="acard-top">' +
        '<div class="acard-who">' +
          '<div class="acard-tags"><span class="tag terra">CMS 출금이체</span></div>' +
          '<h3 class="acard-name">' + esc(c.holder || '(예금주 없음)') + '</h3>' +
          '<p class="acard-id">' + esc(c.id || '신청번호 없음') + ' · ' + esc(c.dateTime || '') + '</p>' +
        '</div>' +
        '<div class="acard-amt"><b>월 ' + won(c.amount) + '원</b><small>' + esc(c.payKind || '') + '</small></div>' +
      '</div>' +
      '<dl class="acard-meta">' + meta + '</dl>' +
      '<div class="acard-state"><span class="st-pill ' + cmsClass(c.status) + '">처리 · ' + esc(c.status) + '</span></div>' +
      '<div class="acard-form">' +
        '<div class="acard-field"><label for="st-' + idx + '">처리 상태</label><select class="input" id="st-' + idx + '" data-f="status">' + adminOptionsHTML(adminOpts('cmsStatus', ADMIN_CMS_FALLBACK), c.status) + '</select></div>' +
        '<div class="acard-field"><label for="note-' + idx + '">비고</label><input class="input" id="note-' + idx + '" data-f="note" type="text" maxlength="300" autocomplete="off" value="' + esc(c.note) + '" placeholder="메모 (선택)"></div>' +
        '<div class="acard-save-row"><span class="acard-msg" data-msg aria-live="polite"></span>' + saveBtn + '</div>' +
      '</div>' +
    '</article>';
  }

  function adminConsultCardHTML(c, idx) {
    var isCorp = String(c.kind || '').indexOf('법인') >= 0;
    var phoneD = digits(c.phone);
    var rows = [];
    rows.push(['연락처', phoneD ? '<a href="tel:' + phoneD + '">' + esc(c.phone) + '</a>' : '—']);
    if (c.email) rows.push(['이메일', '<a href="mailto:' + esc(c.email) + '">' + esc(c.email) + '</a>']);
    var meta = rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('');
    var saveBtn = c.id
      ? '<button type="button" class="btn btn-primary btn-sm" data-save="consult" data-idx="' + idx + '">저장</button>'
      : '<button type="button" class="btn btn-primary btn-sm" disabled>저장</button>';
    return '<article class="acard" data-idx="' + idx + '" data-sheet="상담문의">' +
      '<div class="acard-top">' +
        '<div class="acard-who">' +
          '<div class="acard-tags"><span class="tag ' + (isCorp ? 'green' : 'terra') + '">' + esc(c.kind || '개인') + '</span></div>' +
          '<h3 class="acard-name">' + esc(c.name || '(성명 없음)') + '</h3>' +
          '<p class="acard-id">' + esc(c.id || '문의번호 없음') + ' · ' + esc(c.dateTime || '') + '</p>' +
        '</div>' +
      '</div>' +
      '<dl class="acard-meta">' + meta + '</dl>' +
      '<div class="acard-consult-q"><span>문의 내용</span><p>' + esc(c.content) + '</p></div>' +
      '<div class="acard-state"><span class="st-pill ' + consultClass(c.status) + '">처리 · ' + esc(c.status) + '</span></div>' +
      '<div class="acard-form">' +
        '<div class="acard-field"><label for="cst-' + idx + '">처리 상태</label><select class="input" id="cst-' + idx + '" data-f="status">' + adminOptionsHTML(adminOpts('consultStatus', ADMIN_CONSULT_FALLBACK), c.status) + '</select></div>' +
        '<div class="acard-field"><label for="note-' + idx + '">관리자비고</label><input class="input" id="note-' + idx + '" data-f="note" type="text" maxlength="300" autocomplete="off" value="' + esc(c.note) + '" placeholder="메모 (선택)"></div>' +
        '<div class="acard-save-row"><span class="acard-msg" data-msg aria-live="polite"></span>' + saveBtn + '</div>' +
      '</div>' +
    '</article>';
  }

  function adminRenderSummary() {
    var d = ADMIN.data || {};
    var joins = d.joins || [], cms = d.cms || [], consults = d.consults || [];
    var sumEl = $('#adminSummary'); if (sumEl) sumEl.innerHTML = adminSummaryHTML(d.summary || {});
    var cj = $('#adminCntJoin'); if (cj) cj.textContent = String(joins.length);
    var cc = $('#adminCntCms'); if (cc) cc.textContent = String(cms.length);
    var cq = $('#adminCntConsult'); if (cq) cq.textContent = String(consults.length);
    var cn = $('#adminCntNotify');
    if (cn) cn.textContent = (ADMIN.notify && ADMIN.notify.ok === true && ADMIN.notify.admins)
      ? (ADMIN.notify.admins.length + '/' + (ADMIN.notify.maxAdmins || 10)) : '–';
    $$('#adminTabs button').forEach(function (b) {
      var on = b.dataset.atab === ADMIN.tab;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  function adminRenderList() {
    var el = $('#adminList'); if (!el) return;
    var d = ADMIN.data || {};
    if (ADMIN.tab === 'cms') {
      var cms = d.cms || [];
      el.innerHTML = cms.length ? cms.map(function (c, i) { return adminCmsCardHTML(c, i); }).join('')
        : '<div class="admin-empty">아직 접수된 CMS 신청이 없습니다.</div>';
    } else if (ADMIN.tab === 'consult') {
      if (!Array.isArray(d.consults)) {
        el.innerHTML = '<div class="admin-empty">상담문의 목록은 Apps Script를 <b>Code_v4.txt</b>로 새 버전 배포한 뒤부터 불러올 수 있습니다.<br>아직 배포 전이라면 지금은 보이지 않습니다.</div>';
        return;
      }
      var consults = d.consults || [];
      var s = d.summary || {};
      var sumLine = '<p class="admin-consult-sum" id="adminConsultSum">상담 문의 <b>' + won(s.consultCount != null ? s.consultCount : consults.length) + '건</b> · 확인 대기 <b>' + won(s.consultPending || 0) + '건</b></p>';
      el.innerHTML = sumLine + (consults.length ? consults.map(function (c, i) { return adminConsultCardHTML(c, i); }).join('')
        : '<div class="admin-empty">아직 접수된 상담 문의가 없습니다.</div>');
    } else if (ADMIN.tab === 'notify') {
      el.innerHTML = adminNotifyHTML();
      if (ADMIN.notify === null && !ADMIN.notifyBusy) adminNotifyLoad();
    } else {
      var joins = d.joins || [];
      el.innerHTML = joins.length ? joins.map(function (j, i) { return adminJoinCardHTML(j, i); }).join('')
        : '<div class="admin-empty">아직 접수된 가입 신청이 없습니다.</div>';
    }
  }
  function adminRender() {
    adminRenderSummary();
    adminRenderList();
  }

  function adminRefresh() {
    if (!ADMIN.pin || ADMIN.busy) return;
    ADMIN.busy = true;
    var btn = $('#adminRefresh');
    if (btn) { btn.disabled = true; btn.textContent = '불러오는 중…'; }
    var dm = $('#adminDashMsg'); if (dm) { dm.hidden = true; dm.textContent = ''; }
    adminPost({ type: 'admin_list', pin: ADMIN.pin }).then(function (res) {
      ADMIN.busy = false;
      if (btn) { btn.disabled = false; btn.textContent = '새로고침'; }
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        ADMIN.data = res;
        adminRender();
        adminVersionNotice();
        if (ADMIN.notify) adminNotifyLoad();
        toast('최신 내용으로 불러왔어요.');
        return;
      }
      if (adminIsAuthError(res)) {
        ADMIN.pin = null; ADMIN.data = null;
        adminShowLock(adminErrorText(res));
        return;
      }
      if (dm) { dm.textContent = adminErrorText(res); dm.className = 'admin-msg is-error'; dm.hidden = false; }
    });
  }

  function adminSaveCard(btn) {
    if (!ADMIN.pin || ADMIN.busy) return;
    var card = btn.closest('.acard'); if (!card) return;
    var idx = Number(card.dataset.idx);
    var sheetName = card.dataset.sheet || '가입신청';
    var isCms = sheetName === 'CMS신청';
    var isConsult = sheetName === '상담문의';
    var list = isCms ? (ADMIN.data && ADMIN.data.cms) : (isConsult ? (ADMIN.data && ADMIN.data.consults) : (ADMIN.data && ADMIN.data.joins));
    var item = list ? list[idx] : null;
    if (!item || !item.id) return;
    var msgEl = card.querySelector('[data-msg]');
    function say(t, cls) { if (msgEl) { msgEl.textContent = t || ''; msgEl.className = 'acard-msg' + (cls ? ' ' + cls : ''); } }
    function field(name) { var el = card.querySelector('[data-f="' + name + '"]'); return el ? el.value : ''; }
    var payload;
    if (isCms) {
      payload = { type: 'admin_update', pin: ADMIN.pin, sheet: 'CMS신청', id: item.id, status: field('status'), note: field('note') };
    } else if (isConsult) {
      payload = { type: 'admin_update', pin: ADMIN.pin, sheet: '상담문의', id: item.id, status: field('status'), note: field('note') };
    } else {
      payload = { type: 'admin_update', pin: ADMIN.pin, sheet: '가입신청', id: item.id, depositStatus: field('depositStatus'), approveStatus: field('approveStatus'), note: field('note') };
    }
    ADMIN.busy = true;
    var label = btn.textContent;
    btn.disabled = true; btn.textContent = '저장 중…';
    say('', '');
    adminPost(payload).then(function (res) {
      ADMIN.busy = false;
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        if (isCms) ADMIN.data.cms[idx] = res.row;
        else if (isConsult) { if (!ADMIN.data.consults) ADMIN.data.consults = []; ADMIN.data.consults[idx] = res.row; }
        else ADMIN.data.joins[idx] = res.row;
        if (res.summary) ADMIN.data.summary = res.summary;
        adminRenderSummary();
        if (isConsult) {
          var sumEl = $('#adminConsultSum');
          if (sumEl) sumEl.innerHTML = '상담 문의 <b>' + won(res.summary && res.summary.consultCount != null ? res.summary.consultCount : ADMIN.data.consults.length) + '건</b> · 확인 대기 <b>' + won((res.summary && res.summary.consultPending) || 0) + '건</b>';
        }
        card.outerHTML = isCms ? adminCmsCardHTML(res.row, idx) : (isConsult ? adminConsultCardHTML(res.row, idx) : adminJoinCardHTML(res.row, idx));
        var fresh = $('#adminList .acard[data-idx="' + idx + '"]');
        var freshMsg = fresh ? fresh.querySelector('[data-msg]') : null;
        if (freshMsg) {
          var unchanged = res.changed === false;
          freshMsg.textContent = unchanged ? '변경된 내용이 없습니다.' : '저장했어요.';
          freshMsg.className = 'acard-msg' + (unchanged ? '' : ' is-ok');
        }
        if (res.changed !== false) toast('저장했어요.');
        return;
      }
      if (adminIsAuthError(res)) {
        ADMIN.pin = null; ADMIN.data = null;
        adminShowLock(adminErrorText(res));
        return;
      }
      btn.disabled = false; btn.textContent = label || '저장';
      say(adminErrorText(res), 'is-error');
    });
  }

  function initAdmin() {
    var form = $('#adminLoginForm');
    if (form) form.addEventListener('submit', function (e) { e.preventDefault(); adminUnlock(); });
    var pin = $('#adminPin');
    if (pin) pin.addEventListener('input', function () {
      var err = $('#err-adminPin');
      if (err && err.classList.contains('show')) { err.textContent = ''; err.classList.remove('show'); }
    });
    var lockBtn = $('#adminLockBtn');
    if (lockBtn) lockBtn.addEventListener('click', adminLockNow);
    var ref = $('#adminRefresh');
    if (ref) ref.addEventListener('click', adminRefresh);
    var tabs = $('#adminTabs');
    if (tabs) tabs.addEventListener('click', function (e) {
      var b = e.target.closest('[data-atab]'); if (!b || ADMIN.tab === b.dataset.atab) return;
      ADMIN.tab = b.dataset.atab;
      adminRender();
    });
    var list = $('#adminList');
    if (list) list.addEventListener('click', function (e) {
      var nbtn = e.target.closest('[data-nact]');
      if (nbtn) { adminNotifyAction(nbtn); return; }
      var btn = e.target.closest('[data-save]'); if (!btn) return;
      adminSaveCard(btn);
    });
  }

  /* =====================================================================
     v4 알림·관리자 탭 (알림관리자 · 최대 10명)
     ---------------------------------------------------------------------
     · admin_notify_list / admin_notify_save / admin_notify_delete / admin_notify_test
     · 채널: 이메일 즉시 + 무료 푸시(ntfy) + 카카오톡 알림(연동 대기)
     ===================================================================== */
  function adminNotifyLoad() {
    if (!ADMIN.pin || ADMIN.notifyBusy) return;
    ADMIN.notifyBusy = true;
    adminPost({ type: 'admin_notify_list', pin: ADMIN.pin }).then(function (res) {
      ADMIN.notifyBusy = false;
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        ADMIN.notify = res;
      } else if (adminIsAuthError(res)) {
        ADMIN.pin = null; ADMIN.data = null;
        adminShowLock(adminErrorText(res));
        return;
      } else {
        ADMIN.notify = { ok: false, error: (res && res.error) || 'ERROR', message: (res && res.message) || '' };
      }
      if (ADMIN.tab === 'notify') adminRenderList();
      adminRenderSummary();
    });
  }

  function adminNotifyEventsOf(a) {
    var s = String((a && a.events) || '전체');
    return s === '전체' ? ['전체'] : s.split(',');
  }

  function adminNotifyItemHTML(a) {
    var isPrimary = (a.no === 1) || String(a.role || '').indexOf('대표') >= 0;
    var on = a.active === 'Y';
    var topic = a.ntfyTopic ? esc(a.ntfyTopic) : '미설정';
    var delRow = '';
    if (ADMIN.notifyDelNo === a.no && !isPrimary) {
      delRow = '<div class="anotify-confirm"><span>「' + esc(a.name) + '」 관리자를 삭제할까요?</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-nact="delok" data-no="' + a.no + '">삭제 확인</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-nact="delcancel">취소</button></div>';
    }
    return '<article class="anotify-item' + (isPrimary ? ' is-primary' : '') + (on ? '' : ' is-off') + '" data-no="' + a.no + '">' +
      '<div class="anotify-item-top">' +
        '<div>' +
          '<div class="anotify-tags"><span class="tag ' + (isPrimary ? 'amber' : 'green') + '">' + esc(a.role || '관리자') + '</span></div>' +
          '<h3 class="anotify-name">' + esc(a.name || '(이름 없음)') + '</h3>' +
          '<p class="anotify-sub">' + esc(a.phone || '') + (a.email ? ' · ' + esc(a.email) : '') + '</p>' +
        '</div>' +
        '<span class="st-pill ' + (on ? 'ok' : 'hold') + '">' + (on ? '알림 켜짐' : '알림 꺼짐') + '</span>' +
      '</div>' +
      '<dl class="anotify-meta">' +
        '<dt>알림채널</dt><dd>' + esc(a.channels || '이메일+푸시') + '</dd>' +
        '<dt>ntfy 토픽</dt><dd>' + topic + '</dd>' +
        '<dt>수신항목</dt><dd>' + esc(a.events || '전체') + '</dd>' +
        (a.note ? '<dt>비고</dt><dd>' + esc(a.note) + '</dd>' : '') +
      '</dl>' +
      '<div class="anotify-actions">' +
        '<button type="button" class="btn btn-ghost btn-sm" data-nact="toggle" data-no="' + a.no + '">' + (on ? '알림 끄기' : '알림 켜기') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-nact="edit" data-no="' + a.no + '">수정</button>' +
        (isPrimary ? '' : '<button type="button" class="btn btn-ghost btn-sm" data-nact="del" data-no="' + a.no + '">삭제</button>') +
      '</div>' +
      delRow +
    '</article>';
  }

  function adminNotifyFormHTML(n) {
    var edit = null;
    if (ADMIN.notifyEditNo > 0) {
      for (var i = 0; i < n.admins.length; i++) if (n.admins[i].no === ADMIN.notifyEditNo) edit = n.admins[i];
    }
    var e = edit || { name: '', phone: '', email: '', ntfyTopic: '', channels: '이메일+푸시', events: '전체', active: 'Y', note: '' };
    if (ADMIN.notifyDraft) e = ADMIN.notifyDraft;
    var evs = adminNotifyEventsOf(e);
    var allOn = evs.indexOf('전체') >= 0;
    var opts = n.events || ['가입신청', 'CMS신청', '상담문의', '상태변경'];
    var evHTML = '<label class="' + (allOn ? 'is-on' : '') + '"><input type="checkbox" data-nf="ev" value="전체"' + (allOn ? ' checked' : '') + '>전체</label>' +
      opts.map(function (o) {
        var ck = !allOn && evs.indexOf(o) >= 0;
        return '<label class="' + (ck ? 'is-on' : '') + '"><input type="checkbox" data-nf="ev" value="' + esc(o) + '"' + (ck ? ' checked' : '') + '>' + esc(o) + '</label>';
      }).join('');
    var chEmail = String(e.channels || '').indexOf('이메일') >= 0;
    var chPush = String(e.channels || '').indexOf('푸시') >= 0;
    var chHTML = '<label class="' + (chEmail ? 'is-on' : '') + '"><input type="checkbox" data-nf="ch" value="이메일"' + (chEmail ? ' checked' : '') + '>이메일</label>' +
      '<label class="' + (chPush ? 'is-on' : '') + '"><input type="checkbox" data-nf="ch" value="푸시"' + (chPush ? ' checked' : '') + '>푸시(ntfy)</label>';
    var isEdit = ADMIN.notifyEditNo > 0;
    return '<div class="anotify-form" id="notifyForm">' +
      '<h3>' + (isEdit ? '관리자 수정' : '관리자 추가') + '</h3>' +
      '<div class="anotify-row">' +
        '<div class="anotify-field"><label for="nfName">이름 *</label><input class="input" id="nfName" data-nf="name" type="text" maxlength="30" autocomplete="off" value="' + esc(e.name || '') + '" placeholder="예: 김알림"></div>' +
        '<div class="anotify-field"><label for="nfPhone">휴대폰번호 *</label><input class="input" id="nfPhone" data-nf="phone" type="tel" inputmode="tel" maxlength="20" autocomplete="off" value="' + esc(e.phone || '') + '" placeholder="010-1234-5678"></div>' +
      '</div>' +
      '<div class="anotify-field"><label for="nfEmail">이메일</label><input class="input" id="nfEmail" data-nf="email" type="email" inputmode="email" maxlength="80" autocomplete="off" value="' + esc(e.email || '') + '" placeholder="name@example.com"></div>' +
      '<div class="anotify-field"><label for="nfTopic">ntfy 푸시 토픽 (무료)</label><input class="input" id="nfTopic" data-nf="topic" type="text" maxlength="64" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(e.ntfyTopic || '') + '" placeholder="예: mabeul-coop-7k3q">' +
        '<p class="hint">휴대폰 ntfy 앱에서 같은 토픽 이름을 구독하면 무료 푸시가 옵니다. 영문·숫자·-·_ 만. <button type="button" class="btn btn-ghost btn-sm" data-nact="topicgen">토픽 이름 만들기</button></p></div>' +
      '<div class="anotify-field"><label>받는 방법</label><div class="anotify-checks">' + chHTML + '</div></div>' +
      '<div class="anotify-field"><label>수신항목</label><div class="anotify-checks">' + evHTML + '</div></div>' +
      '<label class="anotify-switch"><input type="checkbox" data-nf="active"' + (e.active === 'Y' ? ' checked' : '') + '> 알림 받기 (활성)</label>' +
      '<div class="anotify-field"><label for="nfNote">비고 (선택)</label><input class="input" id="nfNote" data-nf="note" type="text" maxlength="300" autocomplete="off" value="' + esc(e.note || '') + '" placeholder="예: 운영팀"></div>' +
      '<div class="anotify-form-actions"><button type="button" class="btn btn-primary btn-sm" data-nact="save">' + (isEdit ? '수정 저장' : '추가 저장') + '</button>' +
        '<button type="button" class="btn btn-ghost btn-sm" data-nact="cancel">취소</button></div>' +
    '</div>';
  }

  function adminNotifyTestHTML() {
    var t = ADMIN.notifyTest;
    if (!t) return '';
    if (t.ok !== true) return '<p class="anotify-msg is-error" id="notifyTestResult">' + esc(adminErrorText(t)) + '</p>';
    var rs = t.results || [];
    var rows = rs.map(function (r) {
      var bits = [];
      if (r.email && r.email.sent) bits.push('이메일 ✓');
      else if (r.email && r.email.skipped) bits.push('이메일 –');
      else bits.push('이메일 ✗');
      if (r.push && r.push.sent) bits.push('푸시 ✓');
      else if (r.push && r.push.skipped) bits.push('푸시 –');
      else if (r.push && r.push.error === 'ntfy 토픽 미설정') bits.push('푸시(토픽 없음)');
      else bits.push('푸시 ✗');
      if (r.kakao) bits.push(r.kakao.sent ? '카카오톡 ✓' : '카카오톡(연동 대기)');
      return '<div class="tr"><b>' + esc(r.name || ('#' + r.no)) + '</b><span>' + esc(bits.join(' · ')) + '</span></div>';
    }).join('');
    var d = t.delivered || {};
    return '<div class="anotify-test" id="notifyTestResult"><div class="tr"><b>테스트 알림 결과</b><span>' + (t.tested || 0) + '명 · 이메일 ' + (d.email || 0) + ' · 푸시 ' + (d.push || 0) + ' · 카카오톡 ' + (d.kakao || 0) + '</span></div>' + rows + '</div>';
  }

  function adminNotifyHTML() {
    var n = ADMIN.notify;
    if (!n) return '<div class="admin-empty">알림 관리자 정보를 불러오는 중입니다…</div>';
    if (n.ok !== true) {
      if (n.error === 'UNKNOWN_TYPE') {
        return '<div class="admin-empty">알림·관리자 기능은 Apps Script를 <b>Code_v4.txt</b>로 새 버전 배포한 뒤부터 쓸 수 있습니다.<br>아직 배포 전이라면 지금은 보이지 않습니다.</div>';
      }
      return '<div class="admin-empty">' + esc(adminErrorText(n)) + '</div>';
    }
    var admins = n.admins || [];
    var count = admins.length, max = n.maxAdmins || 10;
    var activeCount = n.activeCount != null ? n.activeCount : admins.filter(function (a) { return a.active === 'Y'; }).length;
    var h = [];
    h.push('<div class="anotify">');
    h.push('<div class="anotify-card anotify-top">' +
      '<div class="anotify-head">' +
        '<div><p class="anotify-kicker">알림 관리자</p><p class="anotify-count"><b id="notifyCount">' + count + '</b>/' + max + '명<span>활성 ' + activeCount + '명</span></p></div>' +
        '<button type="button" class="btn btn-primary btn-sm" data-nact="new"' + (count >= max || ADMIN.notifyFormOpen ? ' disabled' : '') + '>+ 관리자 추가</button>' +
      '</div>' +
      '<p class="anotify-channels">' + esc(n.channelsText || '이메일 즉시 + 무료 푸시(ntfy) + 카카오톡 알림(연동 대기)') + '</p>' +
      '<p class="anotify-kakao">카카오톡 알림 상태: ' + esc(n.kakaoStatus || 'API 미설정(이메일·푸시로 발송됨)') + '</p>' +
    '</div>');
    if (count >= max) {
      h.push('<p class="anotify-msg">관리자는 최대 ' + max + '명까지 등록할 수 있습니다. 새로 추가하려면 기존 관리자를 삭제해 주세요.</p>');
    }
    if (ADMIN.notifyMsg) {
      h.push('<p class="anotify-msg ' + (ADMIN.notifyMsg.cls || '') + '" id="notifyMsg" role="status">' + esc(ADMIN.notifyMsg.text) + '</p>');
    }
    for (var i = 0; i < admins.length; i++) h.push(adminNotifyItemHTML(admins[i]));
    if (ADMIN.notifyFormOpen) h.push(adminNotifyFormHTML(n));
    else h.push('<button type="button" class="btn btn-ghost btn-block" data-nact="new"' + (count >= max ? ' disabled' : '') + '>+ 관리자 추가 (최대 ' + max + '명)</button>');
    h.push('<div class="anotify-card">' +
      '<button type="button" class="btn btn-forest btn-block" data-nact="test"' + (ADMIN.notifyBusy ? ' disabled' : '') + '>테스트 알림 보내기</button>' +
      '<p class="hint">활성 상태인 관리자에게 지금 바로 이메일·푸시(·카카오톡) 테스트 알림을 보내고 결과를 알려 줍니다.</p>' +
      adminNotifyTestHTML() +
    '</div>');
    h.push('<div class="anotify-guide">' +
      '<h3>즉시 폰 알림 이렇게 옵니다</h3>' +
      '<ul>' +
        '<li><b>이메일 즉시</b> — 등록한 이메일로 새 가입신청·CMS신청·상담문의·상태변경을 바로 보냅니다.</li>' +
        '<li><b>무료 푸시(ntfy)</b> — 휴대폰에 ntfy 앱을 설치하고 <code>ntfy토픽</code>과 같은 이름을 구독하면 무료로 휴대폰 알림이 옵니다.</li>' +
        '<li><b>카카오톡 알림(연동 대기)</b> — 대표 본인은 무료 「카카오톡 나에게 보내기」 연동 시 카카오톡으로도 받고, 최대 10명 대상 「카카오 알림톡」은 대행사 API 연동 후 활성됩니다.</li>' +
      '</ul>' +
      '<p class="anotify-guide-note">현재 카카오톡 상태: ' + esc(n.kakaoStatus || 'API 미설정(이메일·푸시로 발송됨)') + '</p>' +
    '</div>');
    h.push('</div>');
    return h.join('');
  }

  function focusNotifyForm() {
    var f = $('#notifyForm'); if (!f) return;
    try { f.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
    var first = f.querySelector('[data-nf="name"]');
    if (first) { try { first.focus(); } catch (e2) {} }
  }

  function adminNotifyAction(btn) {
    if (!ADMIN.pin) return;
    var act = btn.getAttribute('data-nact');
    var no = Number(btn.getAttribute('data-no') || 0);
    if (act === 'new') {
      var max = (ADMIN.notify && ADMIN.notify.maxAdmins) || 10;
      if (ADMIN.notify && (ADMIN.notify.admins || []).length >= max) { toast('관리자는 최대 ' + max + '명까지 등록할 수 있어요.'); return; }
      ADMIN.notifyEditNo = 0; ADMIN.notifyFormOpen = true; ADMIN.notifyMsg = null; ADMIN.notifyDelNo = 0; ADMIN.notifyDraft = null;
      adminRenderList(); focusNotifyForm(); return;
    }
    if (act === 'edit') {
      ADMIN.notifyEditNo = no; ADMIN.notifyFormOpen = true; ADMIN.notifyMsg = null; ADMIN.notifyDelNo = 0; ADMIN.notifyDraft = null;
      adminRenderList(); focusNotifyForm(); return;
    }
    if (act === 'cancel') { ADMIN.notifyFormOpen = false; ADMIN.notifyEditNo = 0; ADMIN.notifyMsg = null; ADMIN.notifyDraft = null; adminRenderList(); return; }
    if (act === 'topicgen') {
      var el = $('#nfTopic');
      if (el) {
        var chars = 'abcdefghjkmnpqrstuvwxyz23456789';
        var r = '';
        for (var i = 0; i < 6; i++) r += chars.charAt(Math.floor(Math.random() * chars.length));
        el.value = 'mabeul-coop-' + r;
        try { el.focus(); } catch (e) {}
      }
      return;
    }
    if (act === 'del') { ADMIN.notifyDelNo = no; ADMIN.notifyMsg = null; adminRenderList(); return; }
    if (act === 'delcancel') { ADMIN.notifyDelNo = 0; adminRenderList(); return; }
    if (act === 'delok') { adminNotifyDelete(no); return; }
    if (act === 'toggle') { adminNotifyToggle(no); return; }
    if (act === 'save') { adminNotifySave(); return; }
    if (act === 'test') { adminNotifyTest(); return; }
  }

  function adminNotifySave() {
    if (!ADMIN.pin || ADMIN.notifyBusy) return;
    var f = $('#notifyForm'); if (!f) return;
    function val(k) { var el = f.querySelector('[data-nf="' + k + '"]'); return el ? String(el.value || '').trim() : ''; }
    var name = val('name'), phone = val('phone'), email = val('email'), topic = val('topic'), note = val('note');
    if (!name) { toast('관리자 이름을 입력해 주세요.'); var n1 = f.querySelector('[data-nf="name"]'); if (n1) n1.focus(); return; }
    if (digits(phone).length < 9) { toast('휴대폰번호를 입력해 주세요.'); var p1 = f.querySelector('[data-nf="phone"]'); if (p1) p1.focus(); return; }
    var chs = $$('input[data-nf="ch"]:checked', f).map(function (x) { return x.value; });
    if (!chs.length) chs = ['이메일'];
    var evs = $$('input[data-nf="ev"]:checked', f).map(function (x) { return x.value; });
    if (!evs.length) evs = ['전체'];
    var activeEl = f.querySelector('[data-nf="active"]');
    var active = (activeEl && activeEl.checked) ? 'Y' : 'N';
    var payload = { type: 'admin_notify_save', pin: ADMIN.pin, name: name, phone: phone, email: email, ntfyTopic: topic, channels: chs, events: evs, active: active, note: note };
    if (ADMIN.notifyEditNo > 0) payload.no = ADMIN.notifyEditNo;
    ADMIN.notifyDraft = { name: name, phone: phone, email: email, ntfyTopic: topic, channels: chs.indexOf('이메일') >= 0 && chs.indexOf('푸시') >= 0 ? '이메일+푸시' : (chs.indexOf('푸시') >= 0 ? '푸시' : '이메일'), events: (evs.indexOf('전체') >= 0 ? '전체' : evs.join(',')), active: active, note: note };
    ADMIN.notifyBusy = true;
    adminPost(payload).then(function (res) {
      ADMIN.notifyBusy = false;
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        ADMIN.notify = Object.assign({}, ADMIN.notify || {}, res, { ok: true });
        ADMIN.notifyFormOpen = false; ADMIN.notifyEditNo = 0; ADMIN.notifyDraft = null;
        ADMIN.notifyMsg = { text: (res.created ? '관리자를 추가했어요.' : '관리자 정보를 저장했어요.') + (res.warning ? ' ' + res.warning : ''), cls: res.warning ? '' : 'is-ok' };
        adminRenderList(); adminRenderSummary(); toast('저장했어요.');
        return;
      }
      if (adminIsAuthError(res)) { ADMIN.pin = null; ADMIN.data = null; adminShowLock(adminErrorText(res)); return; }
      ADMIN.notifyMsg = { text: adminErrorText(res), cls: 'is-error' };
      adminRenderList();
    });
  }

  function adminNotifyToggle(no) {
    if (!ADMIN.pin || ADMIN.notifyBusy) return;
    var a = null, list = (ADMIN.notify && ADMIN.notify.admins) || [];
    for (var i = 0; i < list.length; i++) if (list[i].no === no) a = list[i];
    if (!a) return;
    var payload = { type: 'admin_notify_save', pin: ADMIN.pin, no: a.no, name: a.name, phone: a.phone, email: a.email, ntfyTopic: a.ntfyTopic, channels: a.channels, events: a.events, active: a.active === 'Y' ? 'N' : 'Y', note: a.note };
    ADMIN.notifyBusy = true;
    adminPost(payload).then(function (res) {
      ADMIN.notifyBusy = false;
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        ADMIN.notify = Object.assign({}, ADMIN.notify || {}, res, { ok: true });
        var nowOn = res.admin && res.admin.active === 'Y';
        ADMIN.notifyMsg = { text: res.warning ? res.warning : ((a.name || '관리자') + ' 님 알림을 ' + (nowOn ? '켰어요.' : '껐어요.')), cls: res.warning ? '' : 'is-ok' };
        adminRenderList(); adminRenderSummary();
        return;
      }
      if (adminIsAuthError(res)) { ADMIN.pin = null; ADMIN.data = null; adminShowLock(adminErrorText(res)); return; }
      ADMIN.notifyMsg = { text: adminErrorText(res), cls: 'is-error' };
      adminRenderList();
    });
  }

  function adminNotifyDelete(no) {
    if (!ADMIN.pin || ADMIN.notifyBusy) return;
    ADMIN.notifyBusy = true;
    adminPost({ type: 'admin_notify_delete', pin: ADMIN.pin, no: no }).then(function (res) {
      ADMIN.notifyBusy = false;
      if (!ADMIN.pin) return;
      ADMIN.notifyDelNo = 0;
      if (res && res.ok === true) {
        ADMIN.notify = Object.assign({}, ADMIN.notify || {}, res, { ok: true });
        ADMIN.notifyMsg = { text: '관리자(순번 ' + res.deletedNo + ')를 삭제했어요.', cls: 'is-ok' };
        adminRenderList(); adminRenderSummary(); toast('삭제했어요.');
        return;
      }
      if (adminIsAuthError(res)) { ADMIN.pin = null; ADMIN.data = null; adminShowLock(adminErrorText(res)); return; }
      ADMIN.notifyMsg = { text: adminErrorText(res), cls: 'is-error' };
      adminRenderList();
    });
  }

  function adminNotifyTest() {
    if (!ADMIN.pin || ADMIN.notifyBusy) return;
    ADMIN.notifyBusy = true;
    ADMIN.notifyTest = null;
    adminPost({ type: 'admin_notify_test', pin: ADMIN.pin }).then(function (res) {
      ADMIN.notifyBusy = false;
      if (!ADMIN.pin) return;
      if (res && res.ok === true) {
        ADMIN.notifyTest = res;
        if (res.kakaoStatus && ADMIN.notify) ADMIN.notify.kakaoStatus = res.kakaoStatus;
        adminRenderList();
        toast('테스트 알림을 보냈어요.');
        return;
      }
      if (adminIsAuthError(res)) { ADMIN.pin = null; ADMIN.data = null; adminShowLock(adminErrorText(res)); return; }
      ADMIN.notifyTest = res || { ok: false };
      adminRenderList();
    });
  }

  /* =====================================================================
     초기화
     ===================================================================== */
  function init() {
    SIG = initSig();
    window.SIG = SIG;
    applySheetModeTexts();
    buildIndex();
    initJoin();
    initCms();
    initTransfer();
    initTerms();
    initAdmin();
    renderDoc('jeonggwan');
    setShares(1);
    refreshSavedUI();
    $('#homeSaved').addEventListener('click', openHistory);
    $('#footerSaved').addEventListener('click', openHistory);
    var consultBtn = $('#openConsult');
    if (consultBtn) consultBtn.addEventListener('click', openConsult);
    go('home');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
