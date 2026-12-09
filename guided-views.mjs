import { esc, icon, choices, radar, legend } from './view-kit.mjs';
import { yearArt, worker } from './doodles.mjs';
import { DOMAINS, WEATHER, STRENGTHS, LESSONS, CONTROLS, TRIGGERS, hasInput, domainName, buildReport } from './core.mjs';
import { archiveFacts, ACHIEVEMENT_MARKS, MARK_LABELS, MOMENT_TAGS, NEXT_WORDS } from './archive-data.mjs';
import { photoSource } from './photo-store.mjs';
import { CHAPTERS, MEMORY_CUES, DOMAIN_PROMPTS, activeMoment, carryMoment, activeDomain, completedChapters, hasMoment } from './journey-model.mjs';

const button = (label, action, variant = 'primary', attrs = '') => `<button type="button" class="button ${variant}" data-action="${action}" ${attrs}>${label}</button>`;
const uiButton = (label, key, value, active = false, cls = '') => `<button type="button" class="book-select ${active ? 'selected' : ''} ${cls}" data-action="ui" data-key="${key}" data-value="${value}" aria-pressed="${active}">${label}</button>`;
const trim = (text, max = 58) => Array.from(text || '').length > max ? Array.from(text).slice(0, max - 1).join('') + '…' : text || '';
function photo(m, cls = '') {
  const src = photoSource(m);
  return src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(m.text || '这一年的照片')}" loading="lazy">` : m.photo ? `<img class="${cls}" data-photo-id="${esc(m.photo)}" alt="已保存的照片" hidden>` : '';
}
function heading(step, title, hint = '') {
  return `<header class="book-question">${worker(CHAPTERS[step-1].pose,'question-worker')}<p class="book-kicker">${CHAPTERS[step - 1].detail}</p><h1 data-page-title tabindex="-1">${esc(title).replace(/\n/g, '<br>')}</h1>${hint ? `<p class="book-hint">${esc(hint)}</p>` : ''}</header>`;
}
function trace(m, caption = '刚才，你留下了这个瞬间') {
  return m ? `<aside class="story-trace">${photo(m, 'trace-photo')}<div><span>${caption}</span><p>${esc(trim(m.text, 66) || '一张想留下的照片。')}</p></div></aside>` : '';
}
function chapterNav(s, step, report) {
  const complete = completedChapters(s);
  return CHAPTERS.map((c, i) => `<button type="button" class="${i + 1 === step ? 'current' : ''} ${complete[i] ? 'has-record' : ''}" data-action="${report ? 'ui' : 'step'}" ${report ? `data-key="report" data-value="${i + 1}"` : `data-step="${i + 1}"`} ${i + 1 === step ? 'aria-current="step"' : ''}><span class="chapter-number">0${i + 1}</span><span>${c.label}<small>${c.detail}</small></span><i aria-hidden="true">${complete[i] ? '·' : ''}</i></button>`).join('');
}
function dock(left, main, side = '') {
  return `<footer class="book-dock"><div><div class="book-dock-left">${left}</div>${side ? `<span class="dock-side">${side}</span>` : ''}${main}</div></footer>`;
}
function shell(s, step, content, footer, { report = false, sample = false } = {}) {
  return `<div class="annual-book ${report ? 'book-report' : ''}">
    <aside class="book-spine"><p class="spine-edition">见年 · 私人年度小册</p><div class="spine-year" aria-hidden="true">${yearArt()}</div><p class="spine-line">${CHAPTERS[step - 1].line}</p>
      <nav class="spine-chapters" aria-label="${report ? '回顾详情章节' : '年度回顾章节'}">${chapterNav(s, step, report)}</nav>
      <div class="spine-scene" aria-hidden="true">${worker(CHAPTERS[step - 1].pose)}<span>每一页，都算数。</span></div>
      <div class="book-utilities">${button(sample ? '写我的2026' : '看一份示例', sample ? 'start' : 'example', 'ghost')}<details><summary>我的记录</summary><div>${button('备份文字与评分', 'backup', 'ghost')}${button('导入备份', 'import', 'ghost')}${button('重新开始', 'reset', 'ghost')}</div></details></div>
    </aside><div class="book-main"><nav class="book-progress" aria-label="${report ? '回顾详情章节' : '年度回顾章节'}">${chapterNav(s, step, report)}</nav>
      <div class="page-marker"><span>${report ? '回看' : '我的2026'} · 第${['一', '二', '三', '四'][step - 1]}章</span><details class="book-mobile-menu"><summary aria-label="更多操作">···</summary><div>${button(sample?'写我的2026':'看一份示例',sample?'start':'example','ghost')}${button('备份文字与评分','backup','ghost')}${button('导入备份','import','ghost')}${button('重新开始','reset','ghost')}</div></details><span>0${step} / 04</span></div>
      ${sample ? '<div class="book-sample">虚构示例 · 照片为演示素材，不会改动你的记录</div>' : ''}<div class="book-page">${content}</div>
    </div>${footer}</div>`;
}
function monthOptions(m) {
  return `<option value="">不记得月份，也可以</option>${Array.from({ length: 12 }, (_, i) => `<option value="${i + 1}" ${m === i + 1 ? 'selected' : ''}>${i + 1}月</option>`).join('')}`;
}
function memoryDetails(s, m, i) {
  return `<details class="book-details"><summary>为这件记忆补一点细节</summary><div class="book-details-body">
    <div class="detail-pair"><label>发生的月份<select data-archive-input="moments.${i}.month">${monthOptions(m.month)}</select></label><label>给它一个标签<select data-archive-input="moments.${i}.tag">${MOMENT_TAGS.map(v => `<option ${m.tag === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div>
    <label>我做了什么<input data-archive-input="moments.${i}.how" maxlength="60" value="${esc(m.how)}" placeholder="做了什么准备，试了什么办法？"></label>
    <label>谁或什么支持了我<input data-archive-input="moments.${i}.supported" maxlength="60" value="${esc(m.supported)}" placeholder="只留在自己的完整回顾里"></label>
    <label class="book-check"><input type="checkbox" data-archive-input="moments.${i}.share" ${m.share ? 'checked' : ''}>允许这件记忆出现在回顾长图里</label>
    ${s.archive.moments.length ? button('移除这件记忆', 'archive-remove-moment', 'ghost', `data-index="${i}"`) : ''}</div></details>`;
}
function legacyMemories(s, readonly=false) {
  const hasLegacy=s.bright.text||s.rain.text||s.bright.strengths.length||s.rain.lessons.length||s.supportNote||s.supports.length;
  if(readonly)return hasLegacy?`<details class="book-details"><summary>以前留下的微光与风雨</summary><div class="book-details-body">${s.bright.text?`<p><strong>微光</strong> ${esc(s.bright.text)}</p>`:''}${s.rain.text?`<p><strong>风雨（仅自己可见）</strong> ${esc(s.rain.text)}</p>`:''}${s.bright.strengths.length?`<p>我认出的力量：${s.bright.strengths.map(esc).join(' · ')}</p>`:''}${s.rain.lessons.length?`<p>想带走的体会：${s.rain.lessons.map(esc).join(' · ')}</p>`:''}${s.supportNote?`<p>想感谢的（仅自己可见）：${esc(s.supportNote)}</p>`:''}</div></details>`:'';
  return hasLegacy ? `<details class="book-details"><summary>以前留下的微光与风雨</summary><div class="book-details-body">${['bright', 'rain'].filter(k => s[k].text).map(k => `<label>${k === 'bright' ? '微光片段' : '风雨片段（仅自己可见）'}<textarea data-input="${k}.text" maxlength="160" rows="2">${esc(s[k].text)}</textarea></label>`).join('')}
    <h3>我认出的力量</h3>${choices(s, 'bright.strengths', STRENGTHS, { max: 3 })}<h3>想带走的体会</h3>${choices(s, 'rain.lessons', LESSONS, { max: 3 })}<label>一句具体的感谢<input data-input="supportNote" maxlength="60" value="${esc(s.supportNote)}"></label></div></details>` : '';
}
function memoryCollection(s, u, report = false) {
  const f = archiveFacts(s), wall = u.memoryView === 'achievements', list = wall ? f.achievements : f.moments;
  const size = wall ? 3 : 1, page = Math.max(0, Math.min(Number(u.memoryPage) || 0, Math.max(0, Math.ceil(list.length / size) - 1))), items = list.slice(page * size, page * size + size);
  return `<div class="book-tabs">${uiButton('记忆簿', 'memoryView', 'memories', !wall)}${uiButton(`成就墙${f.achievements.length ? ' · ' + f.achievements.length : ''}`, 'memoryView', 'achievements', wall)}</div>
    ${wall ? `<section class="book-achievements"><p class="collection-note">这是你亲手标记的认可。</p>${items.map(m => `<div class="book-achievement"><span>${m.month ? String(m.month).padStart(2, '0') + '月' : '这一年'}</span><div><p>${esc(m.text || '一张记下成就的照片')}</p><small>${m.marks.map(k => esc(MARK_LABELS[k])).join(' · ')}</small></div></div>`).join('') || '<p class="book-empty">给记忆标上“第一次、完成、坚持或跨过难关”，这里就会留下你的认可。</p>'}</section>`
      : items.map(m => `<figure class="book-memory ${photoSource(m) || m.photo ? 'with-photo' : ''}">${photo(m, 'collected-photo')}<figcaption><span>${m.month ? String(m.month).padStart(2, '0') + '月 / ' : ''}${esc(m.tag)}${m.share ? '' : ' · 仅自己可见'}</span><p>${esc(m.text || '一张想留下的照片。')}</p>${m.how ? `<small>我做了：${esc(m.how)}</small>` : ''}${m.supported ? `<small>支持我的：${esc(m.supported)}</small>` : ''}${report?'':`<button type="button" class="book-link" data-action="memory-edit" data-index="${s.archive.moments.findIndex(v => v.id === m.id)}">再看看这一件 ↗</button>`}</figcaption></figure>`).join('') || '<p class="book-empty">这里还没有记忆。只留一件小事，也很好。</p>'}
    ${list.length > size ? `<div class="book-pagination">${uiButton('←', 'memoryPage', Math.max(0, page - 1), false, page === 0 ? 'unavailable' : '')}<span>${page + 1} / ${Math.ceil(list.length / size)} ${wall ? '页' : '件记忆'}</span>${uiButton('→', 'memoryPage', Math.min(Math.ceil(list.length / size) - 1, page + 1), false, (page + 1) * size >= list.length ? 'unavailable' : '')}</div>` : ''}
    ${!report && s.archive.moments.length < 12 ? button('+ 再留一个瞬间', 'archive-add-moment', 'secondary') : ''}${legacyMemories(s,report)}`;
}
function memoryPage(s, u) {
  const { moment: m, index: i } = activeMoment(s, u), stage = u.memoryStage || 'write';
  const collectionButton = s.archive.moments.some(hasMoment) ? uiButton('打开我的记忆簿 ↗', 'memoryStage', 'collection') : '';
  if (stage === 'collection') return {
    html: heading(1, '原来，这一年\n留下了这么多。', '喜欢的日子、不容易的时刻，都有它的位置。') + memoryCollection(s, u),
    footer: dock(uiButton('继续写这一件', 'memoryStage', 'write'), button('接着，看看我的生活 →', 'next'), '一件也好，不用凑满一年'),
  };
  if (stage === 'honor' && hasMoment(m)) return {
    html: heading(1, '这件事里，\n你想认可自己什么？', '成就不一定很大。愿意尝试、认真坚持，都值得被记下。') + trace(m, '这一刻，已经留下了') + `<fieldset class="recognition"><legend>给这件事一个你认可的标记，可以多选</legend>${ACHIEVEMENT_MARKS.map(v => `<label class="recognition-choice ${(m.marks || []).includes(v.id) ? 'selected' : ''}"><input type="checkbox" data-archive-input="moments.${i}.marks" data-mark="${v.id}" ${(m.marks || []).includes(v.id) ? 'checked' : ''}><span>${{ first: '这是我的第一次', done: '我完成了一件事', kept: '我坚持了下来', crossed: '我跨过了一个难关' }[v.id]}</span><b aria-hidden="true">${(m.marks || []).includes(v.id) ? '✓' : '+'}</b></label>`).join('')}</fieldset><div class="memory-after">${s.archive.moments.length < 12 ? button('+ 再留一个瞬间', 'archive-add-moment', 'ghost') : ''}${collectionButton}</div>${memoryDetails(s, m, i)}`,
    footer: dock(uiButton('← 修改这件记忆', 'memoryStage', 'write'), button('接着，看看我的生活 →', 'next')),
  };
  const cue = MEMORY_CUES[(Number(u.cue) || 0) % MEMORY_CUES.length];
  return {
    html: heading(1, cue.question, cue.hint) + `<div class="memory-writing single-memory-editor"><label class="memory-sentence"><span class="sr-only">我想留下的这一刻</span><textarea id="moment-text-${i}" data-archive-input="moments.${i}.text" maxlength="160" rows="4" placeholder="${esc(cue.placeholder)}">${esc(m.text)}</textarea><span class="writing-note">不用写成一篇总结。记下一件真事就好。</span></label><button type="button" class="memory-photo-pick ${photoSource(m) || m.photo ? 'has-photo' : ''}" data-action="archive-photo" data-index="${i}">${photo(m)}<span>${icon('photo')}<b>${photoSource(m) || m.photo ? '换一张照片' : '从相册里找找'}</b><small>选填</small></span></button></div><div class="memory-cues"><button type="button" class="book-link" data-action="memory-cue">想不起来？换个回忆线索 ↻</button>${collectionButton}</div><input id="archive-photo-input" type="file" accept="image/*" hidden>${legacyMemories(s)}`,
    footer: dock(button('先跳过这一章', 'next', 'ghost'), button('把这一刻留下 →', 'memory-keep'), '文字或照片，留一个就好'),
  };
}

function scoreTable(s) {
  return `<div class="book-score-table"><div><span>生活领域</span><span>满意度</span><span>重要程度</span></div>${DOMAINS.map(d => {
    const r = s.ratings[d.id];
    return `<div><strong>${esc(domainName(s, d.id))}</strong><span>${r.excluded ? '不适用' : r.satisfaction === null ? '未填' : r.satisfaction + ' / 10'}</span><span>${r.excluded ? '—' : ['未填', '一般', '重要', '很重要'][r.importance || 0]}</span></div>`;
  }).join('')}</div>`;
}
function mapOverview(s, editing = false) {
  const f = archiveFacts(s);
  return `<div class="book-map-overview"><div class="book-radar">${radar(s)}${legend}<p>留白的地方是还没填，没有当作零分。</p></div><div class="map-reading">
    ${editing ? `<h2>哪一块，明年想多留一点空间？</h2><p>选择一个想照顾的领域，也可以先不选。</p><div class="choices focus-choices">${DOMAINS.filter(d => !s.ratings[d.id].excluded).map(d => `<button type="button" class="chip ${s.focus === d.id ? 'selected' : ''}" data-action="choice" data-field="focus" data-value="${d.id}" data-max="1" aria-pressed="${s.focus === d.id}">${esc(domainName(s, d.id))}</button>`).join('')}</div>`
      : s.focus ? `<p class="map-focus-caption">我想多照顾的，是</p><h2>${esc(domainName(s, s.focus))}</h2>` : '<p>没有标准的形状，也没有人生总分。<br>这些分数，是你此刻对生活的感受。</p>'}
    <details class="book-details"><summary>查看六个领域的评分与依据</summary><div class="book-details-body">${scoreTable(s)}${DOMAINS.filter(d => s.archive.evidence[d.id]).map(d => `<p><strong>${esc(domainName(s, d.id))}</strong> · ${esc(s.archive.evidence[d.id])}</p>`).join('')}</div></details>
    ${f.role || f.numbers.length ? `<details class="book-details"><summary>以前留下的称号与数字</summary><div class="book-details-body">${f.role ? `<p>${esc(f.role)}</p>` : ''}${f.numbers.map(n => `<p>${esc(n.name)} ${esc(n.headline)} · ${esc(n.conversion)}</p>`).join('')}</div></details>` : ''}</div></div>`;
}
function mapPage(s, u) {
  if (u.mapStage === 'overview') return {
    html: heading(2, '这些日子，\n拼出了这样的生活。', '看看这个轮廓。哪里给了你支撑，哪里需要一点空间？') + mapOverview(s, true) + `<details class="book-details"><summary>再留几个年度词与能量感受</summary><div class="book-details-body">${choices(s, 'weather', WEATHER, { max: 3, label: '年度关键词' })}<label>回看这一年，我的能量<select data-input="energy"><option value="">先不选</option>${['有些透支', '时高时低', '还算充足'].map((v, i) => `<option value="${i + 1}" ${s.energy === i + 1 ? 'selected' : ''}>${v}</option>`).join('')}</select></label></div></details>`,
    footer: dock(uiButton('← 回到评分', 'mapStage', 'rate'), button('接着，看看想法的变化 →', 'next')),
  };
  const d = activeDomain(s, u), r = s.ratings[d.id], n = DOMAINS.findIndex(v => v.id === d.id);
  const [title, hint] = r.label ? [`回看这一年，\n你对「${r.label}」的感受怎样？`, '想起几件与它有关的真事，再凭自己的感受选择。'] : DOMAIN_PROMPTS[d.id];
  return {
    html: `<p class="chapter-bridge">${carryMoment(s, u) ? '刚才留下了几个瞬间，现在把视线拉远一点。' : '从这里开始也很好。先看看日常生活的感受。'}</p><div class="domain-bookmarks" role="group" aria-label="选择一个生活领域">${DOMAINS.map((v, i) => uiButton(`<span>${String(i + 1).padStart(2, '0')}</span>${esc(domainName(s, v.id))}`, 'domain', v.id, d.id === v.id, s.ratings[v.id].excluded ? 'is-excluded' : (s.ratings[v.id].satisfaction !== null ? 'has-answer' : ''))).join('')}</div>
      ${heading(2, title, hint)}<section class="domain-question">
      ${r.excluded ? '<p class="book-empty">这个领域本次不适用。可以继续看下一个，也可以在下面恢复。</p>' : `<fieldset class="feeling-question"><legend>你对这个领域的满意程度</legend><div class="feeling-scale" role="group" aria-label="${esc(domainName(s, d.id))}满意度">${Array.from({ length: 11 }, (_, v) => `<button type="button" class="${r.satisfaction === v ? 'selected' : ''}" data-action="score" data-domain="${d.id}" data-value="${v}" data-focuskey="score-${d.id}-${v}" aria-pressed="${r.satisfaction === v}">${v}</button>`).join('')}</div><div class="feeling-endpoints"><span>很不满意</span><span>${r.satisfaction === null ? '还没选，也可以先留白' : `你的感受：${r.satisfaction} / 10`}</span><span>很满意</span></div></fieldset>
        <fieldset class="importance-question"><legend>这个领域，对你有多重要？</legend><div>${['一般', '重要', '很重要'].map((v, i) => `<button type="button" class="${r.importance === i + 1 ? 'selected' : ''}" data-action="importance" data-domain="${d.id}" data-value="${i + 1}" data-focuskey="importance-${d.id}-${i}" aria-pressed="${r.importance === i + 1}">${v}</button>`).join('')}</div></fieldset>`}
      <details class="book-details"><summary>记一句依据，或调整这个领域</summary><div class="book-details-body"><label>什么事，让你想到这个分数？<input data-archive-input="evidence.${d.id}" maxlength="60" value="${esc(s.archive.evidence[d.id])}" placeholder="一句具体的经历，选填"></label><label>换个更适合你的名称<input data-input="ratings.${d.id}.label" maxlength="12" value="${esc(r.label)}" placeholder="选填"></label>${button(r.excluded ? '恢复这个领域' : '这个领域暂不适用', 'exclude', 'ghost', `data-domain="${d.id}"`)}</div></details></section>
      <p class="domain-page-count">生活的六个侧面 · ${n + 1} / 6 <button type="button" class="book-link" data-action="map-overview">先看看雷达图 ↗</button></p>`,
    footer: dock(button(n ? '← 上一个领域' : '← 回到记忆', n ? 'domain-previous' : 'previous', 'ghost'), button(n === 5 ? '看看我的生活雷达 →' : '看下一个领域 →', 'domain-next'), '每个领域都可以留白'),
  };
}
function reflectionPage(s, u) {
  const i = Math.max(0, Math.min(Number(u.shift) || 0, s.archive.shifts.length - 1)), p = s.archive.shifts[i], source = s.archive.moments.find(m => m.id === p.momentId);
  return {
    html: heading(3, '经历这些之后，\n你的想法变了吗？', source ? '从刚才这件事开始想想。那时怎么想，现在呢？' : '想想一件改变了你看法的事。也可以暂时还没有答案。') + (source ? trace(source, '从你留下的这件事说起') : '') + `<div class="reflection-source"><label><span>从哪件事开始想</span><select data-archive-input="shifts.${i}.momentId"><option value="">一个独立的发现，不关联记忆</option>${s.archive.moments.filter(hasMoment).map(m => `<option value="${esc(m.id)}" ${p.momentId === m.id ? 'selected' : ''}>${esc(trim(m.text || '一张留下的照片', 35))}</option>`).join('')}</select></label></div>
      <section class="belief-pair"><label><span>以前我以为</span><textarea data-archive-input="shifts.${i}.before" maxlength="60" rows="2" placeholder="那时，你怎么理解这件事？">${esc(p.before)}</textarea></label><label><span>现在我发现</span><textarea data-archive-input="shifts.${i}.after" maxlength="60" rows="2" placeholder="现在，有什么不同的理解？">${esc(p.after)}</textarea></label></section>
      <div class="reflection-bottom"><div class="reflection-status">${['还在尝试', '暂时没有答案'].map(v => `<button type="button" class="book-select ${p.status === v ? 'selected' : ''}" data-action="reflection-status" data-value="${v}" data-index="${i}" aria-pressed="${p.status === v}">${v}</button>`).join('')}</div><div class="reflection-pages">${s.archive.shifts.map((_, n) => uiButton('发现 ' + (n + 1), 'shift', n, n === i)).join('')}${s.archive.shifts.length < 3 ? button('+ 再记一个', 'archive-add-shift', 'ghost') : ''}${s.archive.shifts.length > 1 ? button('移除', 'archive-remove-shift', 'ghost', `data-index="${i}"`) : ''}</div></div>`,
    footer: dock(button('← 看看生活', 'previous', 'ghost'), button('带着发现，写下一章 →', 'next'), '还没想通，也可以继续'),
  };
}
function planPage(s) {
  const r = buildReport(s), change = r.facts.changes[0];
  return {
    html: heading(4, '带着这些发现，\n明年先做什么？', '不急着列一整年的计划。先留一件，小到能开始的事。') + (change ? `<aside class="story-trace thought-trace"><div><span>你刚才写下的发现</span><p>${esc(change.after)}</p></div></aside>` : '') + `<div class="plan-focus">${r.focusName ? `<span>${r.focusSource === 'chosen' ? '你想多照顾的是' : '从评分里，可考虑的一个方向'}</span><strong>${esc(r.focusName)}</strong>` : '<p>想先把一点空间留给哪里？</p>'}<details><summary>${r.focusName ? '换个方向' : '选择一个方向'}</summary><div class="choices">${DOMAINS.filter(d => !s.ratings[d.id].excluded).map(d => `<button type="button" class="chip ${s.focus === d.id ? 'selected' : ''}" data-action="choice" data-field="focus" data-value="${d.id}" data-max="1" aria-pressed="${s.focus === d.id}">${esc(domainName(s, d.id))}</button>`).join('')}</div></details></div>
      <label class="next-sentence"><span>接下来七天，我愿意先…</span><textarea data-input="action" rows="3" maxlength="100" placeholder="写一个具体的小动作。什么时候、做什么？">${esc(s.action)}</textarea></label>
      ${!s.action && r.action ? `<div class="plan-suggestion"><span>一个可参考的小实验</span><p>${esc(r.action)}</p>${button('用这一个建议', 'use-suggestion', 'ghost')}<details><summary>为什么是这个建议？</summary><p>${r.focusName ? `根据${r.focusSource === 'chosen' ? '你主动选择的' : '满意度和重要程度都已填写的'}「${esc(r.focusName)}」${s.energy === 1 ? '，并考虑到你目前的低能量' : ''}，先从一件小事开始。` : '信息还少，这是一个可以自行修改的小实验。'}</p></details></div>` : ''}
      <details class="book-details"><summary>给这一步留个开始时机</summary><div class="book-details-body">${choices(s, 'trigger', TRIGGERS, { label: '开始时机' })}<h3>眼下，更适合怎样开始？</h3>${choices(s, 'control', CONTROLS, { label: '开始条件' })}</div></details>
      <details class="book-details"><summary>给年度小册起个名字</summary><div class="book-details-body"><label>怎么称呼你<input data-archive-input="nickname" maxlength="12" value="${esc(s.archive.nickname)}" placeholder="昵称，选填"></label><label>给2026起个名字<input data-input="title" maxlength="30" value="${esc(s.title)}" placeholder="比如：走得慢，也在向前"></label><h3>带给2027的三个词</h3><div class="choices">${NEXT_WORDS.map(v => `<button type="button" class="chip ${s.archive.nextWords.includes(v) ? 'selected' : ''}" data-action="archive-next-word" data-value="${v}" aria-pressed="${s.archive.nextWords.includes(v)}">${v}</button>`).join('')}</div></div></details>`,
    footer: dock(button('← 回看想法的变化', 'previous', 'ghost'), button('翻开我的年度小册 →', 'report')),
  };
}
export function renderStep(s, step, u = {}) {
  const page = [null, memoryPage, mapPage, reflectionPage, planPage][step](s, u);
  return shell(s, step, page.html, page.footer);
}
export function renderHome(s) { return renderStep(s, 1); }
function emptyChapter(step, title, hint) {
  return heading(step, title, hint) + `<div class="chapter-empty">${worker(CHAPTERS[step - 1].pose)}<p>这一页，随时可以回来补。</p>${button('在这一页留点什么', 'edit-report', 'secondary', `data-step="${step}"`)}</div>`;
}
export function renderReport(s, sample = false, u = {}) {
  const r = buildReport(s), step = Math.max(1, Math.min(4, Number(u.report) || 1));
  if (r.empty) return shell(s, 1, heading(1, '先留一个瞬间，\n再慢慢回看。', '现在还没有记录。写一句经历，或选一个生活分数，都可以作为开始。'), dock(button('看一份示例', 'example', 'ghost'), button('从一件记忆开始', 'start')));
  let content;
  if (step === 1) content = heading(1, s.title || '这些瞬间，\n我想好好留住。', s.archive.nickname ? s.archive.nickname + '的2026 · 我的记忆簿与成就墙' : '我的2026 · 记忆簿与成就墙') + memoryCollection(s, u, true);
  if (step === 2) content = heading(2, '这些日子里的我，\n原来是这个模样。', '角色面板 · 看见生活的全貌，也为自己的选择留一点理解。') + mapOverview(s);
  if (step === 3) content = r.facts.changes.length ? heading(3, '这一年，\n我的想法慢慢变了。', '想法变了 · 先留下现在的理解。') + `<div class="belief-reading">${r.facts.changes.map(p => `<section>${p.momentId ? trace(s.archive.moments.find(m => m.id === p.momentId), '来自这个瞬间') : ''}<p><span>以前我以为</span>${esc(p.before)}</p><p><span>现在我发现</span><strong>${esc(p.after)}</strong></p>${p.status ? `<small>${esc(p.status)}</small>` : ''}</section>`).join('')}</div>` : emptyChapter(3, '有些答案，\n还在慢慢形成。', '你留下的片段仍然在这里，不急着给它们下结论。');
  if (step === 4) content = heading(4, '把这一页，\n留给明年的自己。', s.archive.nextWords.join(' · ') || '2027 · 下一章') + `<section class="book-next-result">${r.focusName ? `<span>${r.focusSource === 'chosen' ? '我想多照顾' : '一个可以考虑的方向'} · ${esc(r.focusName)}</span>` : ''}<p>${esc(r.action || '还没有决定，也可以慢慢来。')}</p>${r.action ? `<small>${r.actionIsSuggested ? '建议的小实验' : '我选定的一小步'} · ${esc(r.trigger)}</small>` : ''}</section><div class="book-advice"><h2>从这一年，带走一点线索</h2>${r.insights.map(it => `<details><summary>${esc(it.title)}</summary><p>${esc(it.body)}</p><small>这条线索来自：${esc(it.evidence)}</small></details>`).join('') || '<p>记录还少，先留一点空间给以后的发现。</p>'}</div><div class="book-closing">${worker('grow')}<p>今年的你，已经走到了这里。<br>下一章，慢慢写。</p></div>`;
  return shell(s, step, content, dock(sample ? button('写我的2026', 'start', 'ghost') : button('修改这一章', 'edit-report', 'ghost', `data-step="${step}"`), step < 4 ? button(['', '再看看生活 →', '再看看想法的变化 →', '翻到2027 →'][step], 'report-next') : button('保存成一张回顾长图', 'card')), { report: true, sample });
}
export function renderCardPage(s, sample = false, options = { map: true }) {
  if (!hasInput(s)) return renderReport(s, sample);
  return shell(s, 4, heading(4, '把这一年，\n好好留住。', '照片、原话和下一章，已经排成了一张长图。底部附上回顾入口二维码。') + `<label class="book-check image-map-option"><input type="checkbox" data-long-option="map" ${options.map ? 'checked' : ''}>长图包含评分与依据</label><div class="long-preview-wrap" aria-busy="true"><p class="long-preview-placeholder">正在把你的这一年，慢慢装订成册…</p><img id="long-image-preview" alt="我的2026完整年度回顾长图，底部附网页入口二维码" hidden></div><p class="long-image-status" role="status">正在生成…</p><p class="image-privacy-note">仅自己可见的经历、旧风雨原文、单独填写的感谢与支持者姓名不自动出图。保存前，请看看预览。</p>`, dock(button('← 回到年度小册', 'back-report', 'ghost'), button(`${icon('download')} 保存回顾长图`, 'save-long')), { report: true, sample });
}
