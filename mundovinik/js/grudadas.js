/* Palavras grudadas: "ficavanoite" → "ficava noite", "aí.Isso" → "aí. Isso".
   Clique com o botão direito (ou toque longo) numa palavra sublinhada para ver as opções.
   A lista de palavras vem do wordfreq (Robyn Speer, CC BY-SA 4.0) e é carregada só quando precisa. */
const Grudadas = {
  lista: null, carregando: null,
  async carregar() {
    if (this.lista) return true;
    if (!this.carregando) this.carregando = fetch('dados/lista-pt.txt').then(r => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then(t => { const m = new Map(); t.split('\n').forEach((w, i) => m.set(w, i)); this.lista = m; return true; })
      .catch(() => { this.carregando = null; return false; });
    return this.carregando;
  },
  /* palavras curtas que costumam grudar na seguinte */
  CURTAS: new Set(['a', 'e', 'o', 'é', 'à', 'ao', 'as', 'os', 'da', 'de', 'do', 'das', 'dos', 'em', 'no', 'na', 'nos', 'nas', 'um', 'se', 'me', 'te', 'lhe', 'ou', 'eu', 'tu', 'já', 'só', 'há', 'lá', 'aí', 'cá', 'vá', 'pé', 'fé', 'nó', 'pó', 'dó', 'só', 'mas', 'que', 'por', 'sem', 'com', 'ele', 'ela', 'uma', 'não', 'meu', 'seu', 'sua', 'teu', 'tua', 'nem', 'pra', 'pro', 'até', 'num', 'vou', 'vai', 'foi', 'era', 'tem', 'ter', 'ser', 'dia', 'mão', 'pão', 'boy', 'sol', 'mar', 'céu', 'chá', 'rua', 'tão', 'bem', 'mal']),
  rank(p) {
    const r = this.lista.get(p); if (r === undefined) return null;
    if (p.length <= 3) return this.CURTAS.has(p) ? r : null;
    return r < (p.length >= 7 ? 150000 : p.length >= 5 ? 60000 : 25000) ? r : null;
  },
  /* forma flexionada de uma palavra que existe? (meneou → menear, sacolejava → sacolejar) */
  REGRAS: [
    [/(ou|ava|avas|ávamos|avam|aram|ará|arão|aria|ariam|aríamos|ando|ado|ada|ados|adas|amos|ei|aste|emos|asse|assem|ássemos|arei|arem|ares|aremos)$/, ['ar']],
    [/(eu|eram|erá|erão|eria|eriam|eríamos|endo|esse|essem|êssemos|emos|erei|erem)$/, ['er']],
    [/(iu|iram|irá|irão|iria|iriam|iríamos|indo|isse|issem|íssemos|imos|irei|irem)$/, ['ir']],
    [/(ia|ias|iam|íamos|ido|ida|idos|idas)$/, ['er', 'ir']],
    [/(o|a|as|am|e|es|em)$/, ['ar', 'er', 'ir']],
    [/(inho|inha|inhos|inhas|zinho|zinha|ão|ões|zão)$/, ['o', 'a', 'e', '']],
    [/mente$/, ['', 'o']],
    [/(s|es)$/, ['']], [/ões$/, ['ão']], [/ães$/, ['ão']], [/ais$/, ['al']], [/eis$/, ['el']], [/óis$/, ['ol']], [/is$/, ['il', 'l']], [/ns$/, ['m']]
  ],
  existe(w) {
    if (this.lista.has(w)) return true;
    for (const [re, fins] of this.REGRAS) {
      const m = w.match(re); if (!m) continue;
      const base = w.slice(0, -m[0].length); if (base.length < 3) continue;
      for (const f of fins) if (this.lista.has(base + f)) return true;
    }
    return false;
  },
  /* melhores divisões em 2 ou 3 palavras comuns */
  dividir(w) {
    if (!this.lista || w.length < 5) return [];
    const rw = this.lista.get(w), rara = rw !== undefined && rw > 180000;
    if (this.existe(w) && !rara) return [];
    const custo = r => Math.log(r + 50);
    const res = [];
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i), b = w.slice(i); const ra = this.rank(a), rb = this.rank(b);
      if (ra !== null && rb !== null) res.push({ partes: [a, b], c: custo(ra) + custo(rb) });
      if (ra === null) continue;
      for (let j = i + 1; j < w.length; j++) {
        const b2 = w.slice(i, j), c2 = w.slice(j); const r2 = this.rank(b2), r3 = this.rank(c2);
        if (r2 !== null && r3 !== null) res.push({ partes: [a, b2, c2], c: custo(ra) + custo(r2) + custo(r3) + 4 });
      }
    }
    if (rara) { const fortes = res.filter(x => x.partes.length === 2 && x.partes[0].length <= 4 && this.CURTAS.has(x.partes[0]) && x.partes[1].length >= 3 && this.lista.get(x.partes[1]) < 3000); res.length = 0; res.push(...fortes); }
    if (!res.length) return [];
    res.sort((x, y) => x.c - y.c);
    const duas = res.some(x => x.partes.length === 2);
    return res.filter(x => x.c <= res[0].c + 2.5 && (!duas || x.partes.length === 2)).slice(0, 3).map(x => x.partes.join(' '));
  },
  /* opções para um trecho (palavra, ou palavras com pontuação no meio) */
  opcoes(trecho) {
    const out = [];
    const pont = trecho.replace(/([\p{L}]+)([.,;:!?…]+)(?=([\p{L}]+))/gu, (m0, x, p, y) => x.length > 1 && y.length > 1 && this.existe(x.toLowerCase()) && this.existe(y.toLowerCase()) ? x + p + ' ' : m0);
    if (pont !== trecho) out.push({ t: pont, rot: 'Pôr espaço depois da pontuação' });
    if (/^[\p{L}]+$/u.test(trecho)) {
      const base = trecho.toLowerCase();
      for (const d of this.dividir(base)) {
        let t = d; if (/^\p{Lu}/u.test(trecho)) t = t[0].toUpperCase() + t.slice(1);
        if (trecho === trecho.toUpperCase() && trecho.length > 1) t = t.toUpperCase();
        out.push({ t, rot: 'Separar' });
      }
    }
    return out;
  },
  /* palavra (com pontuação interna) em volta de um ponto do texto */
  trechoEm(node, off) {
    if (!node || node.nodeType !== 3) return null;
    const s = node.textContent; let a = off, b = off;
    const dentro = (i) => /[\p{L}\d]/u.test(s[i] || '') || (/[.,;:!?…]/.test(s[i] || '') && /[\p{L}]/u.test(s[i - 1] || '') && /[\p{L}]/u.test(s[i + 1] || ''));
    while (a > 0 && dentro(a - 1)) a--;
    while (b < s.length && dentro(b)) b++;
    if (a === b) return null;
    const r = document.createRange(); r.setStart(node, a); r.setEnd(node, b);
    return { range: r, texto: s.slice(a, b) };
  },
  /* menu próprio com as correções; quem chama decide se ele substitui o do navegador */
  menu(range, texto, x, y, aoTrocar) {
    $('.gpop')?.remove();
    const ops = this.opcoes(texto);
    const pop = document.createElement('div'); pop.className = 'pop gpop';
    pop.innerHTML = `<div class="row" style="justify-content:space-between;gap:8px"><b style="font-family:var(--disp);font-size:17px;word-break:break-all">${esc(texto)}</b><button class="iconbtn" data-x>${ic('x')}</button></div>
      ${ops.length ? `<p class="small muted" style="margin:4px 0 8px">Parece que faltou um espaço. Trocar por:</p><div class="gops">${ops.map((o, i) => `<button class="chip" data-i="${i}">${esc(o.t)}</button>`).join('')}</div>` : '<p class="small muted" style="margin:4px 0 8px">Não achei nenhuma correção para esta palavra.</p>'}
      <div class="row" style="margin-top:10px;gap:6px"><button class="btn sm ghost" data-sin>${ic('book')} Sinônimos</button><button class="btn sm ghost" data-ig>Está certa</button></div>`;
    App.flutua(pop, { left: x, top: y - 4, bottom: y + 4 });
    const fechar = () => { pop.remove(); removeEventListener('pointerdown', fora, true); };
    const fora = e => { if (!pop.contains(e.target)) fechar(); };
    setTimeout(() => addEventListener('pointerdown', fora, true), 0);
    $('[data-x]', pop).onclick = fechar;
    $$('[data-i]', pop).forEach(b => b.onclick = () => { fechar(); aoTrocar(range, ops[+b.dataset.i].t); });
    $('[data-ig]', pop).onclick = () => { this.ignorar(texto); fechar(); };
    $('[data-sin]', pop).onclick = () => {
      fechar(); const rect = range.getBoundingClientRect();
      Banco.pop({ getBoundingClientRect: () => rect }, texto.replace(/[.,;:!?…].*$/, ''), t => aoTrocar(range, t), range.startContainer);
    };
  },
  ignoradas() { try { return new Set(JSON.parse(localStorage.getItem('mv_ignoradas') || '[]')); } catch (e) { return new Set(); } },
  ignorar(w) { const s = this.ignoradas(); s.add(w.toLowerCase()); try { localStorage.setItem('mv_ignoradas', JSON.stringify([...s])); } catch (e) { } },
  /* procura grudadas no texto inteiro do editor */
  achar(texto) {
    if (!this.lista) return [];
    const ig = this.ignoradas(), vistos = new Map();
    for (const m of texto.matchAll(/[\p{L}]+(?:[.,;:!?…]+[\p{L}]+)*/gu)) {
      const t = m[0]; if (vistos.has(t) || ig.has(t.toLowerCase())) continue;
      if (/[.,;:!?…]/.test(t)) { const o = this.opcoes(t); if (o.length && !/^(?:www|http)/i.test(t)) vistos.set(t, o); continue; }
      if (t.length < 5 || /^\p{Lu}/u.test(t)) continue;
      const d = this.dividir(t.toLowerCase()); if (d.length) vistos.set(t, d);
    }
    return [...vistos.keys()];
  }
};
