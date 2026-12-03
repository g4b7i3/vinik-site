/* Corretor de português do capítulo: vírgulas, pontuação, concordância, crase, ortografia e estilo.
   Usa o LanguageTool (API pública e gratuita, regras abertas para pt-BR). Não precisa de chave.
   Limite da API: uns 20 KB de texto por pedido e 75 KB por minuto, por isso vai por partes. */
const Corretor = {
  URL: 'https://api.languagetool.org/v2/check',
  ign() { try { return JSON.parse(localStorage.getItem('mv_lt_ign') || '{"regras":[],"palavras":[]}'); } catch (e) { return { regras: [], palavras: [] }; } },
  salvarIgn(o) { try { localStorage.setItem('mv_lt_ign', JSON.stringify(o)); } catch (e) { } },
  GRUPOS: { virgula: 'Vírgula e pontuação', gramatica: 'Gramática', ortografia: 'Ortografia', estilo: 'Estilo' },
  grupo(m) {
    const c = m.rule?.category?.id || '', id = m.rule?.id || '', tipo = m.rule?.issueType || '';
    if (tipo === 'misspelling' || c === 'TYPOS' || /MORFOLOGIK|HUNSPELL|SPELL/.test(id)) return 'ortografia';
    if (c === 'PUNCTUATION' || /VIRGULA|COMMA|PONTUA|PUNCT/.test(id) || c === 'TYPOGRAPHY') return 'virgula';
    if (c === 'STYLE' || c === 'REDUNDANCY' || c === 'REPETITIONS' || c === 'REPETITIONS_STYLE' || c === 'PLAIN_ENGLISH' || c === 'CREATIVE_WRITING' || tipo === 'style') return 'estilo';
    return 'gramatica';
  },
  /* regras que brigam com o padrão do livro (travessão, aspas curvas, reticências) */
  ruim(m, trecho) {
    const id = m.rule?.id || '';
    if (/QUOTE|APOSTROPH|DASH|HYPHEN|TRAVESS|ELLIPSIS|RETICENC|UNPAIRED|EN_DASH|EM_DASH|DOUBLE_PUNCTUATION/.test(id) && /[—–…“”‘’"']/.test(trecho + (m.replacements?.[0]?.value || ''))) return true;
    if (this.grupo(m) === 'ortografia' && /^\p{Lu}/u.test(trecho)) return true; /* nomes próprios */
    const ig = this.ign();
    if (ig.regras.includes(id)) return true;
    if (this.grupo(m) === 'ortografia' && ig.palavras.includes(trecho.toLowerCase())) return true;
    return false;
  },
  async pedir(texto) {
    const corpo = new URLSearchParams({ text: texto, language: 'pt-BR', motherTongue: 'pt-BR', level: 'default' }).toString();
    const ler = async r => { if (r.status === 429) throw new Error('O corretor pediu uma pausa (muitas verificações em um minuto). Espere um minuto e tente de novo.'); if (!r.ok) throw new Error('O corretor não respondeu (' + r.status + ').'); return r.json(); };
    try { return await ler(await fetch(this.URL, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo })); }
    catch (e) {
      if (/pausa|respondeu/.test(e.message)) throw e;
      try { return await ler(await fetch('api/corretor', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: corpo })); }
      catch (e2) { throw new Error(/pausa|respondeu/.test(e2.message) ? e2.message : 'Sem conexão com o corretor. Ele precisa de internet.'); }
    }
  },
  blocos() { return $$('#ed > p, #ed > h1, #ed > h2, #ed > h3, #ed > blockquote, #ed > li, #ed > ul > li, #ed > ol > li').filter(b => !b.classList.contains('cena')); },
  /* acha o nó de texto e a posição dentro de um bloco */
  ponto(bloco, off) {
    const w = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT); let n, soma = 0;
    while ((n = w.nextNode())) { const L = n.textContent.length; if (off <= soma + L) return { n, o: off - soma }; soma += L; }
    return null;
  },
  marcar(it) {
    const b = this.blocos()[it.bloco]; if (!b) return false;
    const a = this.ponto(b, it.off), z = this.ponto(b, it.off + it.len);
    if (!a || !z || a.n !== z.n || a.n.parentElement.closest('mark, sup.fnote')) return false;
    if (a.n.textContent.slice(a.o, z.o) !== it.trecho) return false;
    const r = document.createRange(); r.setStart(a.n, a.o); r.setEnd(z.n, z.o);
    const mk = document.createElement('mark'); mk.className = 'lt lt-' + it.g; mk.dataset.lt = it.id;
    try { r.surroundContents(mk); } catch (e) { return false; }
    return true;
  },
  async checar() {
    const M = Manuscrito, res = $('#ltres'); if (!res) return;
    await M.saveNow(); M.clearMarks();
    const blocos = this.blocos(); const textos = blocos.map(b => b.textContent);
    const partes = []; let atual = { ini: 0, txt: '', mapa: [] };
    textos.forEach((t, i) => {
      if (atual.txt.length + t.length > 17000 && atual.txt) { partes.push(atual); atual = { ini: i, txt: '', mapa: [] }; }
      atual.mapa.push({ bloco: i, off: atual.txt.length, len: t.length }); atual.txt += t + '\n\n';
    });
    if (atual.txt.trim()) partes.push(atual);
    if (!partes.length) { res.innerHTML = '<p class="small muted">O capítulo está vazio.</p>'; return; }
    const bt = $('#ltgo'); if (bt) bt.disabled = true;
    const itens = [];
    try {
      for (let k = 0; k < partes.length; k++) {
        res.innerHTML = `<p class="small muted">Corrigindo ${partes.length > 1 ? `parte ${k + 1} de ${partes.length}` : 'o capítulo'}…</p>`;
        if (k && partes.reduce((s, p, j) => j < k ? s + p.txt.length : s, 0) > 60000) await new Promise(r => setTimeout(r, 30000));
        const d = await this.pedir(partes[k].txt);
        for (const m of d.matches || []) {
          const pos = partes[k].mapa.find(x => m.offset >= x.off && m.offset + m.length <= x.off + x.len); if (!pos) continue;
          const off = m.offset - pos.off, trecho = textos[pos.bloco].substr(off, m.length);
          if (this.ruim(m, trecho)) continue;
          itens.push({ id: DB.uid(), bloco: pos.bloco, off, len: m.length, trecho, g: this.grupo(m), msg: m.message, curta: m.shortMessage || '', regra: m.rule?.id || '', sug: (m.replacements || []).slice(0, 6).map(r => r.value), ctx: textos[pos.bloco] });
        }
      }
    } catch (e) { res.innerHTML = `<div class="warnbox">${esc(e.message)}</div>`; if (bt) bt.disabled = false; return; }
    if (bt) bt.disabled = false;
    M.lt = { cap: M.cur.id, html: M.cleanHTML(), itens };
    itens.forEach(it => it.achou = this.marcar(it));
    this.lista();
  },
  /* volta a marcar depois de trocar de aba, se o texto não mudou */
  remarcar() {
    const M = Manuscrito; if (!M.lt || M.lt.cap !== M.cur?.id) return false;
    if (M.cleanHTML() !== M.lt.html) { M.lt = null; return false; }
    M.lt.itens.filter(i => !i.feito).forEach(it => it.achou = this.marcar(it)); this.lista(); return true;
  },
  trocar(it, valor) {
    const M = Manuscrito; const mk = $(`#ed mark.lt[data-lt="${it.id}"]`);
    if (mk) { mk.replaceWith(document.createTextNode(valor)); $('#ed').normalize(); }
    it.feito = true; M.save(); M.liveCount();
    this.depoisDeMudar(); this.lista();
  },
  /* o texto mudou: guarda o novo estado para as outras marcas continuarem valendo */
  depoisDeMudar() { const M = Manuscrito; if (M.lt) { const vivos = M.lt.itens.filter(i => !i.feito); this.recalcular(vivos); M.lt.html = M.cleanHTML(); } },
  recalcular(vivos) {
    const blocos = this.blocos();
    vivos.forEach(it => {
      const mk = $(`#ed mark.lt[data-lt="${it.id}"]`); if (!mk) return;
      const b = mk.closest('p,h1,h2,h3,blockquote,li'); const i = blocos.indexOf(b); if (i < 0) return;
      const r = document.createRange(); r.selectNodeContents(b); r.setEndBefore(mk);
      it.bloco = i; it.off = r.toString().length; it.trecho = mk.textContent;
    });
  },
  ignorar(it, sempre) {
    const mk = $(`#ed mark.lt[data-lt="${it.id}"]`); if (mk) { mk.replaceWith(...mk.childNodes); $('#ed').normalize(); }
    it.feito = true;
    if (sempre) {
      const o = this.ign();
      if (it.g === 'ortografia') { o.palavras.push(it.trecho.toLowerCase()); Manuscrito.lt?.itens.forEach(x => { if (!x.feito && x.g === 'ortografia' && x.trecho.toLowerCase() === it.trecho.toLowerCase()) { const m2 = $(`#ed mark.lt[data-lt="${x.id}"]`); if (m2) m2.replaceWith(...m2.childNodes); x.feito = true; } }); }
      else { o.regras.push(it.regra); Manuscrito.lt?.itens.forEach(x => { if (!x.feito && x.regra === it.regra) { const m2 = $(`#ed mark.lt[data-lt="${x.id}"]`); if (m2) m2.replaceWith(...m2.childNodes); x.feito = true; } }); }
      this.salvarIgn(o); $('#ed').normalize();
    }
    this.depoisDeMudar(); this.lista();
  },
  contexto(it) {
    const t = it.ctx || ''; const a = Math.max(0, t.lastIndexOf(' ', Math.max(0, it.off - 45))), z = t.indexOf(' ', Math.min(t.length, it.off + it.len + 45));
    const fim = z < 0 ? t.length : z;
    return `${a > 0 ? '…' : ''}${esc(t.slice(a, it.off))}<b class="lt-${it.g}">${esc(t.substr(it.off, it.len)) || '␣'}</b>${esc(t.slice(it.off + it.len, fim))}${fim < t.length ? '…' : ''}`;
  },
  /* mostra a troca com as palavras em volta: "devolução, Cícero" em vez de só "," */
  rotulo(it, v) {
    const t = it.ctx || '';
    if (/[\p{L}]{3}/u.test(v) && it.len > 2) return esc(v) || 'apagar';
    const antes = (t.slice(0, it.off).match(/(\S+)\s*$/) || ['', ''])[0];
    const depois = (t.slice(it.off + it.len).match(/^\s*(\S+)/) || ['', ''])[0];
    return esc((antes + v + depois).trim()) || 'apagar';
  },
  lista() {
    const M = Manuscrito, res = $('#ltres'); if (!res || !M.lt) return;
    const vivos = M.lt.itens.filter(i => !i.feito);
    if (!vivos.length) { res.innerHTML = `<p class="small" style="color:var(--ok)">${M.lt.itens.length ? 'Tudo resolvido neste capítulo.' : 'O corretor não achou nada neste capítulo.'}</p>`; return; }
    const ordem = ['virgula', 'gramatica', 'ortografia', 'estilo'];
    const filtro = M.ltFiltro && vivos.some(i => i.g === M.ltFiltro) ? M.ltFiltro : null;
    const contar = g => vivos.filter(i => i.g === g).length;
    res.innerHTML = `<div class="ltfiltros"><button class="chip ${!filtro ? 'on' : ''}" data-f="">Tudo ${vivos.length}</button>${ordem.filter(contar).map(g => `<button class="chip lt-c-${g} ${filtro === g ? 'on' : ''}" data-f="${g}">${this.GRUPOS[g]} ${contar(g)}</button>`).join('')}</div>
      ${vivos.filter(i => !filtro || i.g === filtro).sort((a, b) => a.bloco - b.bloco || a.off - b.off).slice(0, 80).map(it => `<div class="revcard ltcard" data-id="${it.id}">
        <span class="chip lt-c-${it.g}" style="font-size:11px">${this.GRUPOS[it.g]}</span>
        <div class="ltctx">${this.contexto(it)}</div>
        <div class="small">${esc(it.msg)}</div>
        <div class="row" style="margin-top:8px;gap:6px">${it.achou ? it.sug.map((s, k) => `<button class="btn sm pri" data-s="${k}">${this.rotulo(it, s)}</button>`).join('') : '<span class="small muted">Não consegui marcar no texto; corrija à mão.</span>'}${it.achou ? `<button class="btn sm" data-ver>Ver</button>` : ''}<button class="btn sm ghost" data-no>Ignorar</button><button class="btn sm ghost" data-sempre>${it.g === 'ortografia' ? 'Está certa' : 'Não mostrar mais'}</button></div></div>`).join('')}`;
    $$('[data-f]', res).forEach(b => b.onclick = () => { M.ltFiltro = b.dataset.f || null; this.lista(); });
    $$('.ltcard', res).forEach(card => {
      const it = M.lt.itens.find(x => x.id === card.dataset.id);
      $$('[data-s]', card).forEach(b => b.onclick = () => this.trocar(it, it.sug[+b.dataset.s]));
      $('[data-ver]', card) && ($('[data-ver]', card).onclick = () => { const mk = $(`#ed mark.lt[data-lt="${it.id}"]`); mk?.scrollIntoView({ block: 'center', behavior: 'smooth' }); mk && setTimeout(() => this.pop(mk), 350); });
      $('[data-no]', card).onclick = () => this.ignorar(it, false);
      $('[data-sempre]', card).onclick = () => this.ignorar(it, true);
    });
  },
  pop(mk) {
    const M = Manuscrito; const it = M.lt?.itens.find(x => x.id === mk.dataset.lt); if (!it) return;
    $('.pop')?.remove();
    const pop = document.createElement('div'); pop.className = 'pop'; pop.style.width = '320px';
    pop.innerHTML = `<div class="row" style="justify-content:space-between"><span class="chip lt-c-${it.g}" style="font-size:11px">${this.GRUPOS[it.g]}</span><button class="iconbtn" data-x>${ic('x')}</button></div>
      <p class="small" style="margin:8px 0">${esc(it.msg)}</p>
      ${it.sug.length ? `<div class="row" style="gap:6px">${it.sug.map((s, k) => `<button class="chip" data-s="${k}">${this.rotulo(it, s)}</button>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:10px;gap:6px"><button class="btn sm ghost" data-no>Ignorar</button><button class="btn sm ghost" data-sempre>${it.g === 'ortografia' ? 'Está certa' : 'Não mostrar mais'}</button></div>`;
    App.flutua(pop, mk.getBoundingClientRect());
    const fechar = () => { pop.remove(); removeEventListener('mousedown', fora); };
    const fora = e => { if (!pop.contains(e.target)) fechar(); };
    setTimeout(() => addEventListener('mousedown', fora), 10);
    $('[data-x]', pop).onclick = fechar;
    $$('[data-s]', pop).forEach(b => b.onclick = () => { fechar(); this.trocar(it, it.sug[+b.dataset.s]); });
    $('[data-no]', pop).onclick = () => { fechar(); this.ignorar(it, false); };
    $('[data-sempre]', pop).onclick = () => { fechar(); this.ignorar(it, true); };
  }
};
