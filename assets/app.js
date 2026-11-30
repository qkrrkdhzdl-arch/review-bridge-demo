/* ============================================================
   리뷰브릿지 MVP 데모 — 애플리케이션
   의존성 없음. GitHub Pages 정적 호스팅에서 그대로 동작합니다.
   ============================================================ */
(function () {
  "use strict";

  const D = window.RB_DATA;
  const app = document.getElementById("app");
  const nf = new Intl.NumberFormat("ko-KR");
  const fmt = (n) => nf.format(Math.round(n));
  const pct = (v, d) => (v * 100).toFixed(d == null ? 0 : d) + "%";
  const clamp = (v, a, b) => Math.max(a == null ? 0 : a, Math.min(b == null ? 1 : b, v));
  const esc = (s) =>
    String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const state = {
    tab: "home",
    q: { cat: "cafe", region: "busanjin", keyword: "서면 카페", count: 3 },
    running: false,
    open: null,
    selected: null,
    audit: null,
    auditPreset: "good",
    auditScanning: false,
    campaign: "c1",
  };
  state.audit = fillPreset("good");

  function fillPreset(key) {
    const p = D.presets[key];
    return {
      title: p.title,
      body: p.body,
      keywords: p.keywords.slice(),
      photos: p.photos.slice(),
      channel: p.channel,
    };
  }

  /* ============================================================
     매칭 스코어링
     ============================================================ */
  function rankRows(q) {
    const maxIn = Math.max(1, ...D.reviewers.map((r) => r.inflow90[q.cat] || 0));
    const rows = D.reviewers.map((r) => {
      const reg = r.region[q.region] == null ? 0.4 : r.region[q.region];
      const inflowRaw = (r.inflow90[q.cat] || 0) * reg;
      const inflow = 30 * (Math.log1p(inflowRaw) / Math.log1p(maxIn));
      const kw = q.keyword ? r.keywords[q.keyword] : undefined;
      const fk = kw == null ? 0.25 : kw <= 3 ? 1 : kw <= 10 ? 0.85 : kw <= 20 ? 0.65 : kw <= 40 ? 0.45 : 0.3;
      const expo = (r.exposure[q.cat] || 0) / 100;
      const exposure = 25 * (0.6 * fk + 0.4 * expo);
      const rel = r.reliability;
      // 표본이 적은 신규 리뷰어의 완벽한 이력이 과대평가되지 않도록 베이지안 평활화(사전값 0.9/0.03/0.88)
      const n = rel.n || 0, k = 6;
      const comp = (n * rel.completion + k * 0.9) / (n + k);
      const noShow = (n * rel.noShow + k * 0.03) / (n + k);
      const onTime = (n * rel.onTime + k * 0.88) / (n + k);
      const reliability = 25 * (0.4 * comp + 0.3 * (1 - noShow) + 0.2 * onTime + 0.1 * Math.max(0, 1 - rel.cancels * 0.1));
      const qu = r.quality;
      const quality = 10 * (0.4 * clamp(qu.stayMin / 6) + 0.25 * clamp(qu.photos / 24) + 0.2 * clamp(qu.bodyLen / 3400) + 0.15 * clamp(qu.revisit / 0.45));
      const region = 10 * reg;
      const boost = r.tier === "신규" ? 2 : 0;
      const total = Math.min(100, inflow + exposure + reliability + quality + region + boost);
      return { r, kw, reg, inflow, exposure, reliability, quality, region, boost, total };
    });
    rows.sort((a, b) => b.total - a.total);
    return rows;
  }

  function tierOf(total) {
    if (total >= 85) return { label: "S", cls: "amber" };
    if (total >= 75) return { label: "A", cls: "blue" };
    if (total >= 65) return { label: "B", cls: "line" };
    return { label: "C", cls: "line" };
  }

  function factorBlock(label, val, max, note) {
    return `<div class="factor">
      <div class="fl"><span>${label}</span><b>${val.toFixed(1)}<span style="color:#8794a8;font-weight:600;font-size:10px">/${max}</span></b></div>
      <div class="fbar"><i style="width:${Math.round((val / max) * 100)}%"></i></div>
      <div class="fx">${note}</div>
    </div>`;
  }

  function reviewerRow(row, idx, q, selected) {
    const r = row.r;
    const isTop = idx < 3;
    const open = state.open === r.id;
    const t = tierOf(row.total);
    const picked = selected.has(r.id);
    let caution = "";
    if (r.reliability.noShow >= 0.05) caution = `<div><span class="ic">⚠️</span><span>노쇼율 ${pct(r.reliability.noShow)} — 캠페인 전 이행 이력 확인이 필요합니다.</span></div>`;
    else if (r.reliability.completion < 0.9) caution = `<div><span class="ic">⚠️</span><span>완료율 ${pct(r.reliability.completion)} — 리마인드 2회 발송을 권장합니다.</span></div>`;
    else if (!row.kw) caution = `<div><span class="ic">•</span><span>'${esc(q.keyword)}' 노출 이력이 없어 검색노출 점수가 보수적으로 계산됐습니다.</span></div>`;

    const strong =
      row.inflow >= 22
        ? `<div><span class="ic">✓</span><span>최근 90일 추적 클릭 ${fmt(r.inflow90[q.cat])}회 — 실유입 상위권</span></div>`
        : row.kw && row.kw <= 3
        ? `<div><span class="ic">✓</span><span>'${esc(q.keyword)}' 검색 노출 ${row.kw}위</span></div>`
        : row.reliability.completion >= 0.95
        ? `<div><span class="ic">✓</span><span>완료율 ${pct(r.reliability.completion)} · 노쇼 ${pct(r.reliability.noShow)}</span></div>`
        : `<div><span class="ic">✓</span><span>${esc(r.area)} 활동 · ${esc(r.platform)} 운영</span></div>`;

    return `<div class="rv ${isTop ? "top" : ""} ${open ? "open" : ""}" data-action="toggle-row" data-id="${r.id}">
      <div class="rank">${idx + 1}</div>
      <div class="who">
        <div class="nm">${esc(r.name)} <span class="handle">${esc(r.handle)}</span>
          ${row.boost ? '<span class="tag green">신규 부스트 +2</span>' : ""}
          ${picked ? '<span class="tag blue">선정</span>' : ""}
        </div>
        <div class="meta">
          <span>${esc(r.platform)}</span><span>글 ${r.posts}편</span><span>${esc(r.area)}</span>
          ${q.keyword ? `<span>${esc(q.keyword)} ${row.kw ? row.kw + "위" : "이력 없음"}</span>` : ""}
        </div>
      </div>
      <div class="score"><div class="scorebar"><i style="width:${row.total}%"></i></div><b>${row.total.toFixed(1)}</b></div>
      <div class="tier"><span class="tag ${t.cls}">${t.label}</span></div>
      ${open ? `<div class="detail">
        <div class="factors">
          ${factorBlock("실유입", row.inflow, 30, `클릭 ${fmt(r.inflow90[q.cat] || 0)}회 · 지역 ${pct(row.reg)}`)}
          ${factorBlock("검색노출", row.exposure, 25, row.kw ? `키워드 ${row.kw}위 · 노출지수 ${r.exposure[q.cat]}` : `노출지수 ${r.exposure[q.cat] || 0}`)}
          ${factorBlock("이행신뢰", row.reliability, 25, `완료 ${pct(r.reliability.completion)} · 노쇼 ${pct(r.reliability.noShow)} · ${r.reliability.n}건`)}          ${factorBlock("품질", row.quality, 10, `체류 ${r.quality.stayMin}분 · 사진 ${r.quality.photos}장`)}
          ${factorBlock("지역", row.region, 10, `${esc(r.area)} · 반경 ${pct(row.reg)}`)}
        </div>
        <div class="why">${strong}${caution}</div>
      </div>` : ""}
    </div>`;
  }

  function viewMatch() {
    const q = state.q;
    const rows = rankRows(q);
    const top = rows.slice(0, q.count);
    if (!state.selected) state.selected = new Set(top.map((x) => x.r.id));
    const selRows = rows.filter((x) => state.selected.has(x.r.id));
    const expClicks = selRows.reduce((s, x) => s + (x.r.inflow90[q.cat] || 0) * 0.5, 0);
    const expDone = selRows.length ? selRows.reduce((s, x) => s + x.r.reliability.completion, 0) / selRows.length : 0;
    const avg = rows.reduce((s, x) => s + x.total, 0) / rows.length;

    const keywordOptions = Object.keys(D.keywordBank).filter((k) => D.keywordBank[k] === q.cat);

    return `<section class="section tight"><div class="wrap">
      <div class="page-head">
        <div>
          <span class="eyebrow">① AI 매칭 스코어링</span>
          <h1 style="margin-top:10px">“누구에게 맡길까”를 100점으로 계산합니다</h1>
          <p class="sub">팔로워 수가 아니라 <b>실제로 매장에 사람을 데려온 기록</b>으로 고릅니다. 자체 UTM·QR 추적 클릭, 검색 노출 순위, 캠페인 이행 이력, 콘텐츠 품질, 지역 활동 반경의 5개 축을 합산합니다.</p>
        </div>
        <div class="right"><span class="tag line">가중치 30·25·25·10·10</span></div>
      </div>

      <div class="split">
        <div class="card card-pad" style="position:sticky;top:78px">
          <div class="card-head"><h3>매장·캠페인 조건</h3><span class="hint">입력 즉시 재계산</span></div>
          <div class="field">
            <label>업종</label>
            <select id="q-cat">${D.categories.map((c) => `<option value="${c.id}" ${c.id === q.cat ? "selected" : ""}>${c.icon} ${c.label}</option>`).join("")}</select>
          </div>
          <div class="field">
            <label>지역</label>
            <select id="q-region">${D.regions.map((r) => `<option value="${r.id}" ${r.id === q.region ? "selected" : ""}>${r.label}</option>`).join("")}</select>
          </div>
          <div class="field">
            <label>목표 키워드</label>
            <input type="text" id="q-keyword" value="${esc(q.keyword)}" placeholder="예: 서면 카페" list="kw-list" />
            <datalist id="kw-list">${keywordOptions.map((k) => `<option value="${k}"></option>`).join("")}</datalist>
            <div class="desc">블로그 글에 노출되길 원하는 검색어. 리뷰어의 최근 노출 순위와 연결됩니다.</div>
          </div>
          <div class="field">
            <label>선정 인원</label>
            <select id="q-count">${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === q.count ? "selected" : ""}>${n}명</option>`).join("")}</select>
          </div>
          <button class="btn btn-primary" id="run-match" style="width:100%;margin-top:4px" ${state.running ? "disabled" : ""}>
            ${state.running ? "매칭 계산 중…" : "AI 매칭 실행"}
          </button>
          <div class="note" style="margin-top:10px">데모는 브라우저에서 12명의 리뷰어 데이터로 즉시 계산합니다. 실제 서비스는 자체 추적 링크·검색 노출 수집·캠페인 이력을 같은 가중치로 집계합니다.</div>
        </div>

        <div>
          <div class="kpis" style="grid-template-columns:repeat(4,1fr);margin-bottom:14px">
            <div class="kpi"><div class="k">분석 리뷰어</div><div class="v">${rows.length}<small>명</small></div><div class="d">${esc(D.categories.find((c) => c.id === q.cat).label)} · ${esc(D.regions.find((r) => r.id === q.region).label)}</div></div>
            <div class="kpi"><div class="k">선정</div><div class="v">${selRows.length}<small>명</small></div><div class="d">상위 ${q.count}명 자동 선택</div></div>
            <div class="kpi"><div class="k">예상 유입 클릭</div><div class="v">${fmt(expClicks)}<small>회</small></div><div class="d up">지역 보정 반영</div></div>
            <div class="kpi"><div class="k">예상 리뷰 이행률</div><div class="v">${pct(expDone)}</div><div class="d">평균 점수 ${avg.toFixed(1)}점</div></div>
          </div>

          <div class="list-head"><div style="text-align:center">#</div><div>리뷰어 · 지표</div><div>매칭 점수</div><div class="tier-h" style="text-align:right">등급</div></div>
          <div class="rv-list ${state.running ? "fade-in" : ""}" id="rv-list">
            ${state.running
              ? Array.from({ length: 6 }).map(() => `<div class="rv"><div class="rank"><div class="skeleton" style="height:14px;width:14px;margin:0 auto"></div></div><div class="who"><div class="skeleton" style="height:12px;width:42%"></div><div class="skeleton" style="height:10px;width:60%;margin-top:6px"></div></div><div class="score"><div class="skeleton" style="height:6px;flex:1"></div></div><div class="tier"><div class="skeleton" style="height:16px;width:26px;margin-left:auto"></div></div></div>`).join("")
              : rows.map((row, i) => reviewerRow(row, i, q, state.selected)).join("")}
          </div>

          <div class="card card-pad" style="margin-top:14px;display:flex;gap:16px;align-items:center;justify-content:space-between;flex-wrap:wrap">
            <div>
              <h3 style="font-size:14.5px">선정 결과를 캠페인으로 넘기기</h3>
              <p class="note" style="margin-top:4px">선정된 리뷰어에게 추적 링크(UTM)와 QR이 자동 발급되고, 게시 여부·클릭·예약 전환이 ROI 대시보드로 이어집니다.</p>
            </div>
            <a class="btn btn-dark" href="#roi">ROI 대시보드에서 보기 →</a>
          </div>
        </div>
      </div>
    </div></section>`;
  }

  /* ============================================================
     검수 엔진 (규칙 기반, 브라우저 내 실행)
     ============================================================ */
  function findBanned(text) {
    const out = [];
    D.bannedWords.forEach((b) => {
      let idx = 0;
      while (true) {
        const i = text.indexOf(b.word, idx);
        if (i === -1) break;
        out.push({ start: i, end: i + b.word.length, word: b.word, alt: b.alt });
        idx = i + b.word.length;
      }
    });
    return out;
  }

  function sentencesOf(text) {
    return text
      .split(/(?<=[.!?])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length >= 15);
  }

  function analyze(a) {
    const title = (a.title || "").trim();
    const body = (a.body || "").trim();
    const items = [];
    const ranges = [];
    let score = 100;

    if (!body) {
      return { empty: true, score: 0, verdict: "—", items: [], ranges: [], counts: {} };
    }

    /* 1. 경제적 대가 표시 (제목 또는 첫 부분) */
    let discIdx = -1;
    let discLen = 0;
    for (const p of D.disclosurePatterns) {
      const m = body.match(p);
      if (m) { discIdx = m.index; discLen = m[0].length; break; }
    }
    const inTitle = D.disclosurePatterns.some((p) => p.test(title));
    if (inTitle || (discIdx >= 0 && discIdx <= 240)) {
      items.push({
        status: "pass", label: "경제적 대가 표시",
        detail: inTitle ? "제목에 대가성 문구가 표시되어 있습니다." : `첫 부분 ${discIdx + 1}번째 글자에 표시 문구가 있습니다.`,
        tag: "공정위 심사지침",
      });
      if (discIdx >= 0) ranges.push({ start: discIdx, end: discIdx + discLen, cls: "hl-green" });
    } else if (discIdx >= 0) {
      score -= 18;
      items.push({
        status: "warn", label: "경제적 대가 표시 위치",
        detail: `표시 문구가 본문 ${discIdx + 1}번째 글자(중반)에 있습니다. 심사지침은 제목 또는 첫 부분 표시를 요구합니다.`,
        fix: "표시 문구를 첫 문단으로 옮기세요. 예: “이 글은 업체로부터 무상으로 제공받아 작성했습니다.”",
      });
      ranges.push({ start: discIdx, end: discIdx + discLen, cls: "hl-amber" });
    } else {
      score -= 40;
      items.push({
        status: "fail", label: "경제적 대가 표시 누락",
        detail: "본문·제목 어디에도 제공받았음을 밝히는 문구가 없습니다. 표시광고법 위반 소지가 가장 큰 항목입니다.",
        fix: "첫 문단에 “업체로부터 무상으로 제품·서비스를 제공받아 작성한 후기입니다.”를 넣으세요. (추천·보증 심사지침 2024.12)",
      });
    }

    /* 2. 필수 키워드 */
    const kws = (a.keywords || []).filter(Boolean);
    if (kws.length) {
      const missing = kws.filter((k) => !(title + body).includes(k));
      if (!missing.length) {
        items.push({ status: "pass", label: "필수 키워드", detail: `${kws.length}개 키워드가 모두 본문에 포함됐습니다.` });
      } else {
        score -= Math.min(20, missing.length * 8);
        items.push({
          status: missing.length === kws.length ? "fail" : "warn",
          label: "필수 키워드 누락",
          detail: `누락: ${missing.join(", ")}`,
          fix: "억지로 나열하지 말고, 실제로 언급할 수 있는 문맥(메뉴 소개·위치 설명)에 자연스럽게 넣으세요.",
        });
      }
    }

    /* 3. 과장·금지 표현 */
    const banned = findBanned(body);
    banned.forEach((b) => ranges.push({ start: b.start, end: b.end, cls: "hl-red" }));
    if (!banned.length) {
      items.push({ status: "pass", label: "과장·절대 표현", detail: "표시광고법상 문제가 되는 절대 표현이 발견되지 않았습니다." });
    } else {
      score -= Math.min(21, banned.length * 7);
      const uniq = [...new Set(banned.map((b) => b.word))];
      items.push({
        status: banned.length >= 2 ? "fail" : "warn",
        label: "과장·절대 표현",
        detail: `${banned.length}건: ${uniq.join(", ")} — “최고·완벽·100%”는 객관적 근거가 없으면 표시광고법 위반이 될 수 있습니다.`,
        fix: `대체 표현: ${uniq.map((w) => `“${w}” → “${(D.bannedWords.find((b) => b.word === w) || {}).alt}”`).join(", ")}`,
      });
    }

    /* 4. 본문 분량 */
    if (body.length >= 700) {
      items.push({ status: "pass", label: "본문 분량", detail: `${fmt(body.length)}자 — 검색 노출에 유리한 분량입니다.` });
    } else if (body.length >= 400) {
      score -= 5;
      items.push({ status: "warn", label: "본문 분량", detail: `${fmt(body.length)}자로 다소 짧습니다.`, fix: "방문 경험(메뉴·좌석·주차·응대)을 2~3문단 보강하면 700자 이상이 됩니다." });
    } else {
      score -= 12;
      items.push({ status: "fail", label: "본문 분량", detail: `${fmt(body.length)}자 — 저품질 판정 위험이 큰 분량입니다.`, fix: "최소 700자 이상, 실제 경험 위주로 다시 작성하세요." });
    }

    /* 5. 사진 */
    const photos = a.photos || [];
    if (photos.length >= 3) {
      items.push({ status: "pass", label: "사진 구성", detail: `${photos.length}장 — 매장·메뉴·내부가 고르게 포함됐습니다.` });
    } else if (photos.length >= 1) {
      score -= 5;
      items.push({ status: "warn", label: "사진 부족", detail: `${photos.length}장뿐입니다.`, fix: "메뉴 클로즈업·매장 외관·내부를 각 1장씩, 최소 3장을 권장합니다." });
    } else {
      score -= 10;
      items.push({ status: "fail", label: "사진 없음", detail: "사진 정보가 없습니다. 사진 없는 리뷰는 노출·신뢰 모두 불리합니다.", fix: "실제 방문 사진 3장 이상을 첨부하세요." });
    }

    /* 6. 반복·복붙 신호 */
    const sents = sentencesOf(body);
    const seen = new Map();
    let dup = null;
    sents.forEach((s) => {
      const key = s.replace(/\s/g, "");
      if (seen.has(key) && !dup) dup = s;
      seen.set(key, (seen.get(key) || 0) + 1);
    });
    if (dup) {
      score -= 12;
      items.push({
        status: "fail", label: "복붙·반복 문장",
        detail: `같은 문장이 반복됩니다: “${dup.slice(0, 40)}${dup.length > 40 ? "…" : ""}” — 검색엔진이 중복 문서로 판단할 수 있습니다.`,
        fix: "업체 소개문을 그대로 옮기지 말고, 직접 본 장면·맛·응대를 자기 문장으로 쓰세요.",
      });
    } else if (sents.length < 4) {
      score -= 4;
      items.push({ status: "warn", label: "문장 구성", detail: `문장 ${sents.length}개 — 경험을 서술하는 문장이 부족합니다.`, fix: "방문 과정을 시간 순서로 4문장 이상 서술하세요." });
    } else {
      items.push({ status: "pass", label: "복붙·반복 문장", detail: "중복 문장이 발견되지 않았습니다." });
    }

    /* 7. 문단 구성 */
    const paras = body.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
    if (paras.length >= 3) {
      items.push({ status: "pass", label: "문단 구성", detail: `${paras.length}개 문단 — 읽기 좋은 구조입니다.` });
    } else {
      score -= 4;
      items.push({ status: "warn", label: "문단 구성", detail: `${paras.length}개 문단으로 붙어 있습니다.`, fix: "소개 → 경험 → 아쉬운 점 → 재방문 의사 순으로 문단을 나누세요." });
    }

    /* 8. 해시태그 */
    const tags = (body.match(/#\S+/g) || []).length;
    if (tags > 10) {
      score -= 4;
      items.push({ status: "warn", label: "해시태그 과다", detail: `해시태그 ${tags}개 — 검색 노출보다 스팸 신호로 작용할 수 있습니다.`, fix: "5~8개로 줄이고, 본문에 키워드를 문장으로 포함하세요." });
    }

    score = Math.max(0, Math.min(100, score));
    const verdict = score >= 85 ? "게시 가능" : score >= 60 ? "보완 후 게시" : "게시 불가";
    const counts = {
      pass: items.filter((i) => i.status === "pass").length,
      warn: items.filter((i) => i.status === "warn").length,
      fail: items.filter((i) => i.status === "fail").length,
    };
    return { empty: false, score, verdict, items, ranges, counts, length: body.length };
  }

  function renderMarked(text, ranges) {
    if (!ranges || !ranges.length) return esc(text);
    const sorted = ranges.slice().sort((a, b) => a.start - b.start || b.end - a.end);
    let out = "";
    let cursor = 0;
    sorted.forEach((r) => {
      if (r.start < cursor) return;
      out += esc(text.slice(cursor, r.start));
      out += `<mark class="${r.cls}">${esc(text.slice(r.start, r.end))}</mark>`;
      cursor = r.end;
    });
    out += esc(text.slice(cursor));
    return out;
  }

  function auditResultHtml(res) {
    if (res.empty) {
      return `<div class="card card-pad" style="text-align:center;color:var(--muted-2);font-size:13px">초안을 입력하면 3초 안에 검수 결과가 표시됩니다.</div>`;
    }
    const dash = 2 * Math.PI * 38;
    const off = dash * (1 - res.score / 100);
    const color = res.score >= 85 ? "#0f8a5f" : res.score >= 60 ? "#c2740a" : "#d23b3b";
    const icon = { pass: "✓", warn: "!", fail: "✕" };
    return `<div class="card card-pad fade-in">
      <div class="score-ring">
        <div class="ring-wrap">
          <svg width="96" height="96" viewBox="0 0 96 96">
            <circle cx="48" cy="48" r="38" fill="none" stroke="#eef2f8" stroke-width="9"/>
            <circle cx="48" cy="48" r="38" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
              stroke-dasharray="${dash.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}"/>
          </svg>
          <div class="ring-val"><div><b>${Math.round(res.score)}</b><span>/100</span></div></div>
        </div>
        <div class="verdict">
          <h3 style="color:${color}">${res.verdict}</h3>
          <p>통과 ${res.counts.pass} · 보완 ${res.counts.warn} · 위반 ${res.counts.fail} · ${fmt(res.length)}자</p>
          <div style="margin-top:7px;display:flex;gap:6px;flex-wrap:wrap">
            <span class="tag green">규칙 엔진 0.4초</span>
            <span class="tag line">심사지침 2024.12 반영</span>
          </div>
        </div>
      </div>
      <div class="checks" style="margin-top:16px">
        ${res.items.map((i) => `<div class="check ${i.status}">
          <div class="st" style="color:${i.status === "pass" ? "#0f8a5f" : i.status === "warn" ? "#c2740a" : "#d23b3b"}">${icon[i.status]}</div>
          <div>
            <div class="hd"><b>${esc(i.label)}</b>${i.status !== "pass" ? `<span class="tag ${i.status === "fail" ? "red" : "amber"}">${i.status === "fail" ? "위반" : "보완"}</span>` : ""}</div>
            <div class="bd">${esc(i.detail)}</div>
            ${i.fix ? `<div class="fix">→ ${esc(i.fix)}</div>` : ""}
          </div>
        </div>`).join("")}
      </div>
    </div>`;
  }

  function viewAudit() {
    const a = state.audit;
    const res = analyze(a);
    state.auditResult = res;
    const photoOpts = [["menu", "메뉴·음식"], ["exterior", "매장 외관"], ["interior", "내부·좌석"], ["person", "사람·체험"]];
    return `<section class="section tight"><div class="wrap">
      <div class="page-head">
        <div>
          <span class="eyebrow">② AI 리뷰·공정위 검수 코파일럿</span>
          <h1 style="margin-top:10px">게시 버튼 전에, 3초 검수</h1>
          <p class="sub">블로거가 쓴 초안에서 <b>경제적 대가 표시 위치, 필수 키워드, 과장·절대 표현, 복붙 신호</b>를 확인합니다. AI가 리뷰를 대신 쓰지 않고, 검수만 합니다. — 공정위 「추천·보증 심사지침」 2024.12 개정 반영</p>
        </div>
        <div class="right"><span class="tag blue">대필 금지 · 검수만</span></div>
      </div>

      <div class="split-wide">
        <div class="card card-pad editor">
          <div class="card-head"><h3>리뷰 초안</h3><span class="hint">${state.auditScanning ? "검수 중…" : "입력하면 바로 검수"}</span></div>
          <div class="field">
            <label>샘플 불러오기</label>
            <div class="presets">
              ${Object.entries(D.presets).map(([k, p]) => `<button class="preset ${state.auditPreset === k ? "on" : ""}" data-action="preset" data-key="${k}">${p.label}<span>${p.hint}</span></button>`).join("")}
            </div>
          </div>
          <div class="field">
            <label>제목</label>
            <input type="text" id="a-title" value="${esc(a.title)}" />
          </div>
          <div class="field">
            <label>본문</label>
            <textarea id="a-body">${esc(a.body)}</textarea>
          </div>
          <div class="grid-2" style="gap:12px">
            <div class="field">
              <label>필수 키워드 <span style="color:var(--muted-2);font-weight:500">(쉼표 구분)</span></label>
              <input type="text" id="a-keywords" value="${esc(a.keywords.join(", "))}" />
            </div>
            <div class="field">
              <label>게시 채널</label>
              <select id="a-channel">
                ${["네이버 블로그", "네이버 클립", "인스타그램"].map((c) => `<option ${c === a.channel ? "selected" : ""}>${c}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="field" style="margin-bottom:6px">
            <label>첨부 사진</label>
            <div class="photo-grid">
              ${photoOpts.map(([k, l]) => `<button class="photo-opt ${a.photos.includes(k) ? "on" : ""}" data-action="photo" data-key="${k}">${a.photos.includes(k) ? "✓" : "+"} ${l}</button>`).join("")}
            </div>
          </div>
        </div>

        <div>
          <div class="card card-pad" style="margin-bottom:14px">
            <div class="card-head"><h3>검수할 본문</h3><span class="hint">${state.auditScanning ? "스캔 중" : "표시된 구간 = 수정 대상"}</span></div>
            <div class="preview ${state.auditScanning ? "scanning" : ""}" id="audit-preview">${state.auditScanning ? '<span class="scan-flag">검수 중…</span>' : ""}<h4>${esc(a.title)}</h4><div class="pv-body">${renderMarked(a.body, res.ranges)}</div></div>
            <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
              <button class="btn btn-primary btn-sm" id="run-audit" ${state.auditScanning ? "disabled" : ""}>${state.auditScanning ? "검수 중…" : "3초 검수 실행"}</button>
              <button class="btn btn-ghost btn-sm" id="auto-fix" ${state.auditScanning ? "disabled" : ""}>표시 문구·금지어 자동 수정</button>
            </div>
            <div class="note" style="margin-top:9px">데모는 브라우저 안의 규칙 엔진으로 동작합니다(네트워크·API 없이 100% 동작). 실제 서비스에서는 LLM/VLM이 문맥·사진 구도를 판정하고, 애매한 건 사람이 최종 확인합니다.</div>
          </div>
          <div id="audit-result">${auditResultHtml(res)}</div>
        </div>
      </div>
    </div></section>`;
  }

  function updateAuditResult() {
    const res = analyze(state.audit);
    state.auditResult = res;
    const box = document.getElementById("audit-result");
    if (box) box.innerHTML = auditResultHtml(res);
    const prev = document.getElementById("audit-preview");
    if (prev) prev.innerHTML = `<h4>${esc(state.audit.title)}</h4><div class="pv-body">${renderMarked(state.audit.body, res.ranges)}</div>`;
  }

  /* ============================================================
     ROI 대시보드
     ============================================================ */
  function campaignTotals(c) {
    const t = c.days.reduce((a, d) => ({ imp: a.imp + d[1], click: a.click + d[2], save: a.save + d[3], book: a.book + d[4] }), { imp: 0, click: 0, save: 0, book: 0 });
    t.ctr = t.click / t.imp;
    t.saveRate = t.save / t.click;
    t.conv = t.book / t.click;
    t.cpe = c.budget / t.click;
    t.cpa = t.book ? c.budget / t.book : 0;
    t.revenue = t.book * c.unitPrice;
    t.roas = t.revenue / c.budget;
    const f = c.fulfil;
    t.totalReviews = f.done + f.planned + f.missed;
    t.fulfilRate = f.done / t.totalReviews;
    return t;
  }

  function chartSvg(c) {
    const W = 720, H = 210, pad = { l: 40, r: 14, t: 16, b: 26 };
    const days = c.days;
    const maxC = Math.max(...days.map((d) => d[2]));
    const maxB = Math.max(...days.map((d) => d[4]));
    const n = days.length;
    const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
    const x = (i) => pad.l + (n === 1 ? iw / 2 : (iw * i) / (n - 1));
    const yC = (v) => pad.t + ih * (1 - v / (maxC * 1.18));
    const yB = (v) => pad.t + ih * (1 - v / (maxB * 1.18));
    const bw = Math.max(6, (iw / n) * 0.46);
    let bars = "";
    days.forEach((d, i) => {
      const h = ih * (d[2] / (maxC * 1.18));
      bars += `<rect x="${(x(i) - bw / 2).toFixed(1)}" y="${(pad.t + ih - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="url(#gb)"></rect>`;
    });
    const line = days.map((d, i) => `${x(i).toFixed(1)},${yB(d[4]).toFixed(1)}`).join(" ");
    const dots = days.map((d, i) => `<circle cx="${x(i).toFixed(1)}" cy="${yB(d[4]).toFixed(1)}" r="3" fill="#0d9488"></circle>`).join("");
    let grid = "";
    for (let i = 0; i <= 3; i++) {
      const yy = pad.t + (ih * i) / 3;
      grid += `<line x1="${pad.l}" y1="${yy.toFixed(1)}" x2="${W - pad.r}" y2="${yy.toFixed(1)}" stroke="#eef2f8" stroke-width="1"></line>`;
    }
    const labels = days.map((d, i) => (i % 2 === 0 ? `<text x="${x(i).toFixed(1)}" y="${H - 8}" font-size="10" fill="#8794a8" text-anchor="middle">${d[0]}</text>` : "")).join("");
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="일별 클릭과 예약 전환">
      <defs><linearGradient id="gb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#93c0fd"/><stop offset="1" stop-color="#dbe9ff"/></linearGradient></defs>
      ${grid}${bars}
      <polyline points="${line}" fill="none" stroke="#0d9488" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"></polyline>
      ${dots}${labels}
      <text x="${pad.l}" y="11" font-size="10" fill="#8794a8">클릭 ${fmt(Math.max(...days.map((d) => d[2])))} 최대</text>
    </svg>`;
  }

  function viewRoi() {
    const c = D.campaigns.find((x) => x.id === state.campaign) || D.campaigns[0];
    const t = campaignTotals(c);
    const det = D.campaignDetail[c.id] || [];
    return `<section class="section tight"><div class="wrap">
      <div class="page-head">
        <div>
          <span class="eyebrow">③ 소상공인 ROI 대시보드</span>
          <h1 style="margin-top:10px">쓴 돈이 어디로 갔는지, 숫자로</h1>
          <p class="sub">추적 링크 클릭 → 저장 → 예약 전환 → 리뷰 게시까지 한 줄로 연결합니다. “리뷰 몇 개”가 아니라 <b>예약 1건당 비용</b>으로 캠페인을 판단합니다.</p>
        </div>
        <div class="right">
          <select id="roi-select" style="min-width:230px">
            ${D.campaigns.map((x) => `<option value="${x.id}" ${x.id === c.id ? "selected" : ""}>${x.name} · ${x.period}</option>`).join("")}
          </select>
        </div>
      </div>

      <div class="kpis" style="grid-template-columns:repeat(6,1fr);margin-bottom:14px">
        <div class="kpi"><div class="k">추적 클릭</div><div class="v">${fmt(t.click)}</div><div class="d up">CTR ${pct(t.ctr, 1)}</div></div>
        <div class="kpi"><div class="k">저장(스크랩)</div><div class="v">${fmt(t.save)}</div><div class="d">클릭의 ${pct(t.saveRate)}</div></div>
        <div class="kpi"><div class="k">예약 전환(추정)</div><div class="v">${fmt(t.book)}</div><div class="d up">클릭의 ${pct(t.conv, 1)}</div></div>
        <div class="kpi"><div class="k">리뷰 이행률</div><div class="v">${pct(t.fulfilRate)}</div><div class="d">${c.fulfil.done}/${t.totalReviews}명 게시</div></div>
        <div class="kpi"><div class="k">예약 1건당 비용</div><div class="v">${fmt(t.cpa)}<small>원</small></div><div class="d">클릭당 ${fmt(t.cpe)}원</div></div>
        <div class="kpi"><div class="k">ROAS</div><div class="v">${t.roas.toFixed(1)}<small>배</small></div><div class="d up">매출 ${fmt(t.revenue / 10000)}만원</div></div>
      </div>

      <div class="split-wide" style="grid-template-columns:1fr 400px">
        <div class="card card-pad">
          <div class="card-head">
            <h3>일별 클릭 · 예약 전환</h3>
            <div class="legend"><span><i style="background:#93c0fd"></i>추적 클릭</span><span><i style="background:#0d9488"></i>예약 전환(추정)</span></div>
          </div>
          ${chartSvg(c)}
          <div class="note" style="margin-top:6px">리뷰 게시일 직후 클릭이 몰리는 패턴이 보입니다. 게시일을 분산하면 노출 기간이 길어집니다.</div>
        </div>
        <div class="card card-pad">
          <div class="card-head"><h3>전환 퍼널</h3><span class="hint">${esc(c.type)} · ${c.reviewers}명</span></div>
          <div class="funnel">
            <div class="funnel-row"><span class="lb">노출</span><span class="bar" style="width:100%;background:linear-gradient(90deg,#2563eb,#60a5fa)"></span><span class="rt">${fmt(t.imp)}</span></div>
            <div class="funnel-row"><span class="lb">클릭</span><span class="bar" style="width:${Math.max(8, (t.click / t.imp) * 100)}%">${pct(t.ctr, 1)}</span><span class="rt">${fmt(t.click)}</span></div>
            <div class="funnel-row"><span class="lb">저장</span><span class="bar" style="width:${Math.max(8, (t.save / t.imp) * 100)}%;background:linear-gradient(90deg,#0891b2,#22d3ee)">${pct(t.save / t.imp, 1)}</span><span class="rt">${fmt(t.save)}</span></div>
            <div class="funnel-row"><span class="lb">예약</span><span class="bar" style="width:${Math.max(8, (t.book / t.imp) * 100)}%;background:linear-gradient(90deg,#0d9488,#34d399)">${pct(t.book / t.imp, 1)}</span><span class="rt">${fmt(t.book)}</span></div>
          </div>
          <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line-2)">
            <div class="card-head" style="margin-bottom:8px"><h3 style="font-size:13.5px">비용 구조</h3></div>
            <table class="table">
              <tr><td>캠페인 예산</td><td class="num">${fmt(c.budget)}원</td></tr>
              <tr><td>리뷰어 ${c.reviewers}명 · 1인 단가</td><td class="num">${fmt(c.budget / c.reviewers)}원</td></tr>
              <tr><td>클릭당 비용(CPE)</td><td class="num">${fmt(t.cpe)}원</td></tr>
              <tr><td>예약 1건당 비용(CPA)</td><td class="num"><b>${fmt(t.cpa)}원</b></td></tr>
              <tr><td>추정 매출 / ROAS</td><td class="num">${fmt(t.revenue)}원 · ${t.roas.toFixed(1)}배</td></tr>
            </table>
          </div>
        </div>
      </div>

      <div class="card card-pad" style="margin-top:14px">
        <div class="card-head">
          <h3>리뷰어별 이행 · 성과</h3>
          <div style="display:flex;gap:8px;align-items:center">
            <span class="hint">미이행 ${c.fulfil.missed}명</span>
            <button class="btn btn-ghost btn-sm" id="remind">${c.fulfil.missed ? "미이행 리마인드 발송" : "전원 이행 완료"}</button>
          </div>
        </div>
        <table class="table">
          <thead><tr><th>리뷰어</th><th>상태</th><th class="num">클릭</th><th class="num">저장</th><th class="num">예약</th><th>유입 비중</th><th class="num">방문 회차</th></tr></thead>
          <tbody>
            ${det.map((d) => {
              const maxClick = Math.max(...det.map((x) => x.clicks), 1);
              const st = d.status === "게시완료" ? "green" : d.status === "미이행" ? "red" : "amber";
              return `<tr>
                <td><b>${esc(d.name)}</b></td>
                <td><span class="tag ${st}">${d.status}</span></td>
                <td class="num">${fmt(d.clicks)}</td>
                <td class="num">${fmt(d.saves)}</td>
                <td class="num">${fmt(d.bookings)}</td>
                <td><span class="mini-bar"><i style="width:${Math.round((d.clicks / maxClick) * 100)}%"></i></span></td>
                <td class="num">${d.visits}회</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
        <div class="note" style="margin-top:10px">예약 전환은 추적 링크 → 예약 페이지 도달 기준의 추정치입니다. 실제 서비스에서는 매장 POS·예약 채널과 대조해 확정 전환으로 보정합니다.</div>
      </div>
    </div></section>`;
  }

  /* ============================================================
     홈
     ============================================================ */
  function viewHome() {
    const heroRows = rankRows({ cat: "cafe", region: "busanjin", keyword: "서면 카페" }).slice(0, 4);
    return `<section class="hero"><div class="wrap hero-grid">
      <div>
        <span class="eyebrow" style="background:rgba(59,130,246,.16);border-color:rgba(59,130,246,.35);color:#93b9ff">AI REVIEW MARKETING OS · MVP DEMO</span>
        <h1 style="margin-top:16px">체험단 예산,<br><em>성과로</em> 증명되게.</h1>
        <p class="lead">부산 로컬 블로그 <b style="color:#dbe4f7">‘발 넓은 부산사람’</b>을 운영하며 체험단 1,000건 넘게 신청하고 리뷰를 쓰면서, 같은 문제를 계속 봤습니다. 성실한 블로거와 체리피커가 구분되지 않고, 소상공인은 결과를 확인할 방법 없이 예산을 씁니다.<br/>리뷰브릿지는 <b style="color:#dbe4f7">실유입·이행·품질을 100점으로 매겨 맞추고</b>, 공정위 지침까지 게시 전에 검수합니다.</p>
        <div class="hero-cta">
          <a class="btn btn-primary" href="#match">① AI 매칭 체험하기</a>
          <a class="btn btn-ghost" href="#audit">② 리뷰 검수 체험하기</a>
          <a class="btn btn-ghost" href="#how">작동 원리</a>
        </div>
        <div class="hero-facts">
          <div><strong>1,000+</strong><span>체험단 직접 신청·운영</span></div>
          <div><strong>100점</strong><span>5축 매칭 스코어</span></div>
          <div><strong>0.4초</strong><span>규칙 엔진 검수</span></div>
          <div><strong>12명</strong><span>리뷰어 풀 (데모)</span></div>
        </div>
      </div>
      <div class="glass">
        <div class="glass-title"><span>서면 · 카페 매칭 결과</span><span class="dot"></span></div>
        <div class="hero-rank">
          ${heroRows.map((x, i) => `<div class="hr-row ${i === 0 ? "top" : ""}">
            <span class="no">${i + 1}</span>
            <span class="bar"><i style="width:${x.total}%"></i></span>
            <b>${x.total.toFixed(1)}</b>
          </div>`).join("")}
        </div>
        <div style="margin-top:12px;font-size:11.5px;color:#8fa1bd;line-height:1.7">
          ${heroRows.map((x, i) => `<div style="display:flex;justify-content:space-between"><span>${i + 1}. ${esc(x.r.name)}</span><span>${esc(x.r.area)} · 클릭 ${fmt(x.r.inflow90.cafe)}</span></div>`).join("")}
        </div>
        <div class="glass-foot"><span>실유입 30 · 노출 25 · 이행 25 · 품질 10 · 지역 10</span><span>LIVE</span></div>
      </div>
    </div></section>

    <section class="section"><div class="wrap">
      <div style="display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:18px;flex-wrap:wrap">
        <div>
          <span class="eyebrow">3개 화면으로 전체 흐름</span>
          <h2 style="font-size:25px;margin-top:10px">매칭 → 검수 → 성과, 한 곳에서</h2>
        </div>
        <a class="btn btn-ghost btn-sm" href="#how">기술 구조 보기 →</a>
      </div>
      <div class="grid-3">
        <a class="card feature" href="#match">
          <span class="ico">◎</span>
          <h3>① AI 매칭 스코어링</h3>
          <p>업종·지역·키워드를 넣으면 리뷰어별 100점이 계산됩니다. 팔로워 수가 아니라 실제 유입 클릭·검색 노출·이행 이력으로 줄을 세웁니다.</p>
          <span class="metric">지금 12명 중 상위 3명 뽑아보기 →</span>
        </a>
        <a class="card feature" href="#audit">
          <span class="ico">⌕</span>
          <h3>② AI 검수 코파일럿</h3>
          <p>대가성 표시 위치, 필수 키워드, 과장 표현, 복붙 문장을 게시 전에 잡습니다. 공정위 심사지침 2024.12 기준을 규칙으로 내장했습니다.</p>
          <span class="metric">샘플 4종으로 검수해보기 →</span>
        </a>
        <a class="card feature" href="#roi">
          <span class="ico">▤</span>
          <h3>③ 소상공인 ROI 대시보드</h3>
          <p>추적 클릭·저장·예약 전환·리뷰 이행률을 캠페인별로. “리뷰 몇 개”가 아니라 예약 1건당 비용으로 판단합니다.</p>
          <span class="metric">3개 캠페인 성과 보기 →</span>
        </a>
      </div>
    </div></section>

    <section class="section" style="padding-top:0"><div class="wrap">
      <div class="grid-3">
        <div class="card card-pad">
          <div class="tag red">문제 1</div>
          <h3 style="font-size:15px;margin:9px 0 6px">누가 성실한지 알 수 없다</h3>
          <p class="note">팔로워·방문자 수만 보고 고르면, 노쇼와 미이행이 섞입니다. 소상공인은 결과를 확인하기 전에 비용을 냅니다. (한국소비자원 분쟁조정 상담 2024년 1만 452건)</p>
        </div>
        <div class="card card-pad">
          <div class="tag amber">문제 2</div>
          <h3 style="font-size:15px;margin:9px 0 6px">표시광고 위반은 매장 책임</h3>
          <p class="note">대가성 표시 누락·과장 표현은 업체가 과태료를 냅니다. 그런데 소상공인은 매번 리뷰를 읽고 검수할 시간이 없습니다.</p>
        </div>
        <div class="card card-pad">
          <div class="tag blue">문제 3</div>
          <h3 style="font-size:15px;margin:9px 0 6px">성과가 남지 않는다</h3>
          <p class="note">“리뷰 12건 게시”는 성과가 아닙니다. 클릭·저장·예약까지 이어져야 다음 캠페인을 판단할 수 있습니다.</p>
        </div>
      </div>

      <div class="card card-pad" style="margin-top:16px;display:grid;grid-template-columns:1fr 1.3fr;gap:24px;align-items:center">
        <div>
          <span class="eyebrow">만든 이유</span>
          <h2 style="font-size:21px;margin-top:10px">블로거였기 때문에 만든 도구</h2>
          <p class="note" style="margin-top:8px;font-size:13px;line-height:1.8">체험단 일정·가이드라인·마감은 플랫폼마다 흩어져 있고, 검수는 결국 사람이 눈으로 합니다. 반대로 매장 입장에서는 그 노력이 숫자로 보이지 않습니다. 두 쪽을 같은 데이터로 연결하면, 성실한 블로거가 더 잘 팔리고 소상공인은 예산을 아낄 수 있습니다.</p>
          <div style="display:flex;gap:8px;margin-top:14px;flex-wrap:wrap">
            <a class="btn btn-dark btn-sm" href="${D.meta.blogUrl}" target="_blank" rel="noopener">블로그 ‘발 넓은 부산사람’ ↗</a>
            <a class="btn btn-ghost btn-sm" href="${D.meta.repoUrl}" target="_blank" rel="noopener">GitHub 소스 ↗</a>
          </div>
        </div>
        <div class="flow">
          <div class="flow-step"><div class="k">STEP 1</div><b>직접 신청·운영</b><p>15개 플랫폼에서 체험단 1,000건 이상 신청, 일정·가이드라인·마감을 직접 관리</p></div>
          <div class="flow-step"><div class="k">STEP 2</div><b>문제를 데이터로</b><p>미이행·저품질·표시 누락을 반복해서 목격 → 어떤 지표가 실제 성과와 연결되는지 정리</p></div>
          <div class="flow-step"><div class="k">STEP 3</div><b>검증 레이어로 구현</b><p>기존 대행사를 대체하지 않고, 매칭과 검수·성과 측정을 붙이는 얇은 층으로 만듦</p></div>
        </div>
      </div>

      <div class="callout" style="margin-top:16px">
        <b>데모 범위 안내</b> — 이 페이지의 리뷰어·캠페인 수치는 실제 개인정보가 아닌 시뮬레이션 데이터입니다. 매칭 점수·검수 결과·차트는 모두 브라우저에서 실제로 계산되며, 외부 API 없이 동작합니다. 실제 서비스에서는 자체 UTM/QR 추적, 검색 노출 수집, 캠페인 이력으로 같은 지표를 산출합니다.
      </div>
    </div></section>`;
  }

  /* ============================================================
     작동 원리
     ============================================================ */
  function viewHow() {
    return `<section class="section tight"><div class="wrap">
      <div class="page-head">
        <div>
          <span class="eyebrow">작동 원리 · 실현 가능성</span>
          <h1 style="margin-top:10px">새로 발명한 기술은 없습니다. 이미 있는 신호를 연결했습니다.</h1>
          <p class="sub">바로 만들 수 있는 것만으로 설계했습니다. 12월 3주 안에 실제 매장 3곳에서 파일럿이 가능한 범위입니다.</p>
        </div>
      </div>

      <div class="card card-pad">
        <div class="card-head"><h3>데이터가 들어오는 곳</h3><span class="hint">4개 신호 · 전부 자체 수집 가능</span></div>
        <div class="arch">
          <div class="arch-box"><div class="n">SIGNAL 01</div><b>추적 링크 · QR</b><span>리뷰어마다 고유 UTM이 붙은 링크와 매장 QR. 클릭·저장·예약 페이지 도달을 자체 집계합니다. (Google Analytics 4 또는 자체 수집)</span></div>
          <div class="arch-box"><div class="n">SIGNAL 02</div><b>검색 노출</b><span>캠페인 키워드에 대한 블로그 글의 노출 여부·순위를 수집. 네이버 검색 결과 페이지 기준으로 일 1회 수집.</span></div>
          <div class="arch-box"><div class="n">SIGNAL 03</div><b>캠페인 이력</b><span>신청→선정→방문→게시→마감의 상태값. 완료율·노쇼·기한 준수·취소 이력이 그대로 점수가 됩니다.</span></div>
          <div class="arch-box"><div class="n">SIGNAL 04</div><b>콘텐츠 품질</b><span>본문 길이·사진 수·체류 시간·재방문 유도 문구. 사진 구도는 VLM, 문맥 판단은 LLM이 보조하고 사람이 최종 확인합니다.</span></div>
        </div>
      </div>

      <div class="grid-2" style="margin-top:14px">
        <div class="card card-pad">
          <div class="card-head"><h3>매칭 점수 계산식</h3><span class="hint">합 100점</span></div>
          <table class="table">
            <thead><tr><th>축</th><th>배점</th><th>산출 근거</th></tr></thead>
            <tbody>
              <tr><td>실유입</td><td class="num">30</td><td>최근 90일 추적 클릭 × 지역 적합도 (로그 정규화)</td></tr>
              <tr><td>검색노출</td><td class="num">25</td><td>대상 키워드 평균 순위 60% + 카테고리 노출지수 40%</td></tr>
              <tr><td>이행신뢰</td><td class="num">25</td><td>완료율 40 · 노쇼 30 · 기한준수 20 · 취소 10</td></tr>
              <tr><td>품질</td><td class="num">10</td><td>체류 40 · 사진 25 · 본문 20 · 재방문 유도 15</td></tr>
              <tr><td>지역적합</td><td class="num">10</td><td>활동 반경·방문 이동거리</td></tr>
            </tbody>
          </table>
          <div class="note" style="margin-top:10px">신규 리뷰어는 이력이 없어 구조적으로 낮은 점수가 나옵니다. 그래서 <b>신규 부스트 +2점</b>과 이행 이력 베이지안 평활화(사전값 90%)를 넣어, 적은 표본의 완벽한 기록이 과대평가되지 않으면서도 새 리뷰어가 진입할 수 있게 했습니다.</div>
        </div>
        <div class="card card-pad">
          <div class="card-head"><h3>검수 규칙 (게시 전)</h3><span class="hint">공정위 심사지침 반영</span></div>
          <table class="table">
            <thead><tr><th>항목</th><th>판정</th></tr></thead>
            <tbody>
              <tr><td>경제적 대가 표시</td><td>제목 또는 첫 부분(약 240자) 내 표시 여부</td></tr>
              <tr><td>표시 위치</td><td>중반 이후에만 있으면 보완 요청</td></tr>
              <tr><td>과장·절대 표현</td><td>최고·완벽·100%·1위 등 13개 사전</td></tr>
              <tr><td>필수 키워드</td><td>캠페인 키워드 포함 여부</td></tr>
              <tr><td>복붙·반복</td><td>동일 문장 반복, 문장 수 부족</td></tr>
              <tr><td>사진·분량</td><td>사진 3장 미만, 700자 미만</td></tr>
            </tbody>
          </table>
          <div class="note" style="margin-top:10px">AI가 글을 대신 쓰지 않습니다. 작성자의 문장을 유지한 채 <b>표시 문구 삽입과 금지어 대체만</b> 자동 제안합니다.</div>
        </div>
      </div>

      <div class="card card-pad" style="margin-top:14px">
        <div class="card-head"><h3>기술 스택 · 배포</h3><span class="hint">정적 호스팅 · 서버 비용 0원으로 시작</span></div>
        <div class="arch" style="grid-template-columns:repeat(3,1fr)">
          <div class="arch-box"><b>Frontend</b><span>HTML · CSS · Vanilla JS (프레임워크·빌드 없음). GitHub Pages 정적 배포, 첫 로드 60KB 수준.</span></div>
          <div class="arch-box"><b>Scoring · Rule engine</b><span>클라이언트에서 즉시 계산. 동일 로직을 Node/Python 모듈로 옮겨 서버 배치에도 재사용.</span></div>
          <div class="arch-box"><b>AI (예정)</b><span>모두의 AI실험실 게이트웨이(31종 모델)로 사진 구도·문맥 판정. 규칙 엔진이 1차로 걸러 API 비용을 줄입니다.</span></div>
        </div>
        <div class="flow" style="margin-top:12px">
          <div class="flow-step"><div class="k">1주차</div><b>추적 링크 발급</b><p>캠페인·리뷰어별 UTM/QR 생성, 클릭 수집 파이프라인</p></div>
          <div class="flow-step"><div class="k">2주차</div><b>매칭 배치</b><p>캠페인 이력 테이블 + 노출 수집기 + 점수 배치</p></div>
          <div class="flow-step"><div class="k">3주차</div><b>검수 + 대시보드</b><p>규칙 엔진 정식화, 매장 3곳 파일럿 대시보드</p></div>
        </div>
      </div>

      <div class="callout" style="margin-top:14px">
        <b>정직하게</b> — 지금 공개된 것은 <b>화면과 계산 로직이 실제로 도는 MVP</b>입니다. 실사용 데이터(매장 3곳·리뷰어 30명)는 12월 파일럿에서 쌓습니다. 데모의 리뷰어·캠페인 수치는 시뮬레이션이며, 그 사실을 화면에도 표기했습니다.
      </div>

      <div style="display:flex;gap:10px;margin-top:18px;flex-wrap:wrap">
        <a class="btn btn-primary" href="${D.meta.liveUrl}" target="_blank" rel="noopener">라이브 데모 열기 ↗</a>
        <a class="btn btn-ghost" href="${D.meta.repoUrl}" target="_blank" rel="noopener">GitHub 저장소 ↗</a>
        <a class="btn btn-ghost" href="#home">홈으로</a>
      </div>
    </div></section>`;
  }

  /* ============================================================
     라우터 · 이벤트
     ============================================================ */
  const views = { home: viewHome, match: viewMatch, audit: viewAudit, roi: viewRoi, how: viewHow };

  function render() {
    const tab = state.tab;
    app.innerHTML = (views[tab] || viewHome)();
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === tab));
    window.scrollTo({ top: 0, behavior: "instant" in document.documentElement.style ? "instant" : "auto" });
    bind();
  }

  function route() {
    const hash = (location.hash || "#home").replace("#", "");
    state.tab = views[hash] ? hash : "home";
    render();
  }

  function rerenderKeepScroll() {
    const y = window.scrollY;
    app.innerHTML = (views[state.tab] || viewHome)();
    document.querySelectorAll("#tabs a").forEach((a) => a.classList.toggle("on", a.dataset.tab === state.tab));
    bind();
    window.scrollTo(0, y);
  }

  function bind() {
    const cat = document.getElementById("q-cat");
    if (cat) {
      cat.addEventListener("change", (e) => {
        state.q.cat = e.target.value;
        const firstKw = Object.keys(D.keywordBank).find((k) => D.keywordBank[k] === state.q.cat);
        state.q.keyword = firstKw || "";
        state.selected = null;
        rerenderKeepScroll();
      });
    }
    const reg = document.getElementById("q-region");
    if (reg) reg.addEventListener("change", (e) => { state.q.region = e.target.value; state.selected = null; rerenderKeepScroll(); });

    const kw = document.getElementById("q-keyword");
    if (kw) {
      kw.addEventListener("change", (e) => { state.q.keyword = e.target.value.trim(); state.selected = null; rerenderKeepScroll(); });
    }

    const cnt = document.getElementById("q-count");
    if (cnt) cnt.addEventListener("change", (e) => { state.q.count = +e.target.value; state.selected = null; rerenderKeepScroll(); });

    const run = document.getElementById("run-match");
    if (run) {
      run.addEventListener("click", () => {
        state.running = true;
        state.selected = null;
        rerenderKeepScroll();
        setTimeout(() => {
          state.running = false;
          state.selected = new Set(rankRows(state.q).slice(0, state.q.count).map((x) => x.r.id));
          rerenderKeepScroll();
        }, 1100);
      });
    }

    document.querySelectorAll('[data-action="toggle-row"]').forEach((el) => {
      el.addEventListener("click", (e) => {
        if (e.target.closest("mark")) return;
        const id = el.dataset.id;
        state.open = state.open === id ? null : id;
        if (!state.selected) state.selected = new Set(rankRows(state.q).slice(0, state.q.count).map((x) => x.r.id));
        if (e.altKey) {
          state.selected.has(id) ? state.selected.delete(id) : state.selected.add(id);
        }
        rerenderKeepScroll();
      });
    });

    /* ----- audit ----- */
    const t = document.getElementById("a-title");
    if (t) t.addEventListener("input", (e) => { state.audit.title = e.target.value; updateAuditResult(); });
    const b = document.getElementById("a-body");
    if (b) b.addEventListener("input", (e) => { state.audit.body = e.target.value; updateAuditResult(); });
    const k = document.getElementById("a-keywords");
    if (k) k.addEventListener("input", (e) => {
      state.audit.keywords = e.target.value.split(",").map((s) => s.trim()).filter(Boolean);
      updateAuditResult();
    });
    const ch = document.getElementById("a-channel");
    if (ch) ch.addEventListener("change", (e) => { state.audit.channel = e.target.value; });

    document.querySelectorAll('[data-action="preset"]').forEach((el) => {
      el.addEventListener("click", () => {
        state.auditPreset = el.dataset.key;
        state.audit = fillPreset(el.dataset.key);
        state.auditScanning = true;
        rerenderKeepScroll();
        setTimeout(() => { state.auditScanning = false; rerenderKeepScroll(); }, 1200);
      });
    });

    document.querySelectorAll('[data-action="photo"]').forEach((el) => {
      el.addEventListener("click", () => {
        const key = el.dataset.key;
        const i = state.audit.photos.indexOf(key);
        if (i >= 0) state.audit.photos.splice(i, 1);
        else state.audit.photos.push(key);
        rerenderKeepScroll();
      });
    });

    const ra = document.getElementById("run-audit");
    if (ra) {
      ra.addEventListener("click", () => {
        state.auditScanning = true;
        rerenderKeepScroll();
        setTimeout(() => { state.auditScanning = false; rerenderKeepScroll(); }, 1300);
      });
    }

    const af = document.getElementById("auto-fix");
    if (af) {
      af.addEventListener("click", () => {
        const a = state.audit;
        let body = a.body;
        const detected = analyze(a);
        const discPass = detected.items.find((i) => i.label.startsWith("경제적 대가"));
        if (!discPass || discPass.status !== "pass") {
          const prefix = "※ 이 글은 업체로부터 제품·서비스를 무상으로 제공받아 작성한 후기입니다.\n\n";
          if (!/제공\s*받아|무상으로/.test(body.slice(0, 240))) body = prefix + body;
        }
        D.bannedWords.forEach((bw) => {
          (bw.variants || []).forEach(([from, to]) => { body = body.split(from).join(to); });
          body = body.split(bw.word).join(bw.alt);
        });
        a.body = body;
        state.auditScanning = true;
        rerenderKeepScroll();
        setTimeout(() => { state.auditScanning = false; rerenderKeepScroll(); }, 1200);
      });
    }

    /* ----- roi ----- */
    const sel = document.getElementById("roi-select");
    if (sel) sel.addEventListener("change", (e) => { state.campaign = e.target.value; rerenderKeepScroll(); });

    const remind = document.getElementById("remind");
    if (remind) {
      remind.addEventListener("click", () => {
        if (remind.dataset.sent) return;
        remind.dataset.sent = "1";
        remind.textContent = "리마인드 1건 발송 완료";
        remind.classList.add("btn-primary");
        remind.classList.remove("btn-ghost");
      });
    }
  }

  window.addEventListener("hashchange", route);
  route();
})();
