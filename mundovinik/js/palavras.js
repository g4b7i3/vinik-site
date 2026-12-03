/* Banco de palavras: ideias afins tiradas do dicionário analógico do Vinik.
   O arquivo fica na parte privada do site e numa cópia em cada aparelho. */
const Banco = {
  dados: null, carregando: null,
  async ler(buf) {
    const ds = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    return JSON.parse(await new Response(ds).text());
  },
  async carregar() {
    if (this.dados) return this.dados;
    if (this.carregando) return this.carregando;
    this.carregando = (async () => {
      try { const l = await DB.get('meta', 'banco'); if (l?.data) { this.dados = await this.ler(l.data); return this.dados; } } catch (e) { }
      try {
        const r = await fetch('api/dados?op=banco', { cache: 'no-store' });
        if (r.ok && (r.headers.get('content-type') || '').includes('gzip')) {
          const buf = await r.arrayBuffer(); this.dados = await this.ler(buf);
          try { await DB.putRaw('meta', { id: 'banco', data: buf, em: Date.now() }); } catch (e) { }
          return this.dados;
        }
      } catch (e) { }
      return null;
    })();
    const d = await this.carregando; this.carregando = null; return d;
  },
  async subir() {
    const f = await App.pickFile('.gz,application/gzip'); if (!f) return false;
    const buf = await f.arrayBuffer();
    try { this.dados = await this.ler(buf); } catch (e) { App.toast('Esse arquivo não é o banco de palavras (.json.gz)'); return false; }
    try { await DB.putRaw('meta', { id: 'banco', data: buf, em: Date.now() }); } catch (e) { }
    try {
      const r = await fetch('api/dados?op=banco', { method: 'PUT', headers: { 'Content-Type': 'application/gzip' }, body: buf });
      App.toast(r.ok ? 'Banco de palavras carregado neste aparelho e no site' : 'Carregado neste aparelho (o site não recebeu: ' + r.status + ')', 4000);
    } catch (e) { App.toast('Carregado neste aparelho; o site recebe quando houver internet'); }
    return true;
  },
  IRREG: { vinha: 'vir', vinham: 'vir', veio: 'vir', vieram: 'vir', vem: 'vir', tinha: 'ter', tinham: 'ter', teve: 'ter', tem: 'ter', era: 'ser', eram: 'ser', foi: 'ir', foram: 'ir', fez: 'fazer', fazia: 'fazer', fizeram: 'fazer', disse: 'dizer', dizia: 'dizer', disseram: 'dizer', viu: 'ver', via: 'ver', viram: 'ver', pôs: 'pôr', punha: 'pôr', deu: 'dar', dava: 'dar', quis: 'querer', queria: 'querer', pôde: 'poder', podia: 'poder', soube: 'saber', sabia: 'saber', trouxe: 'trazer', trazia: 'trazer', ouviu: 'ouvir', ouvia: 'ouvir', saiu: 'sair', saía: 'sair', caiu: 'cair', caía: 'cair', riu: 'rir', ria: 'rir', perdeu: 'perder', disseste: 'dizer' },
  formas(w) {
    w = w.toLowerCase().trim(); const out = this.IRREG[w] ? [this.IRREG[w], w] : [w];
    const add = x => { if (x && x.length > 2 && !out.includes(x)) out.push(x); };
    const r = (re, ...subs) => { if (re.test(w)) subs.forEach(s => add(w.replace(re, s))); };
    r(/mente$/, ''); if (/mente$/.test(w)) { const b = w.replace(/mente$/, ''); add(b.replace(/a$/, 'o')); }
    r(/ões$/, 'ão'); r(/ães$/, 'ão'); r(/is$/, 'l'); r(/eis$/, 'el'); r(/ns$/, 'm'); r(/es$/, ''); r(/s$/, '');
    const w0 = out[out.length - 1]; if (/as?$/.test(w)) add(w.replace(/as?$/, 'o'));
    r(/ou$/, 'ar'); r(/aram$/, 'ar'); r(/ava(m)?$/, 'ar'); r(/ando$/, 'ar'); r(/ad[oa]s?$/, 'ar'); r(/ara(m)?$/, 'ar'); r(/ei$/, 'ar'); r(/amos$/, 'ar'); r(/(a|e|o)u$/, '$1r');
    r(/eu$/, 'er'); r(/iu$/, 'ir'); r(/eram$/, 'er'); r(/iram$/, 'ir'); r(/ia(m)?$/, 'er', 'ir'); r(/endo$/, 'er'); r(/indo$/, 'ir'); r(/id[oa]s?$/, 'er', 'ir'); r(/era(m)?$/, 'er'); r(/ira(m)?$/, 'ir');
    r(/(a|e|i)$/, '$1r'); r(/o$/, 'ar');
    r(/ou-se$/, 'ar-se'); r(/eu-se$/, 'er-se'); r(/iu-se$/, 'ir-se');
    return out;
  },
  /* ---------- flexão: põe a sugestão no mesmo tempo, número e gênero da palavra do texto ---------- */
  TEMPOS: [
    ['ou', 'eu', 'iu'], ['ava', 'ia', 'ia'], ['avas', 'ias', 'ias'], ['avam', 'iam', 'iam'], ['ávamos', 'íamos', 'íamos'], ['aram', 'eram', 'iram'], ['ara', 'era', 'ira'],
    ['ando', 'endo', 'indo'], ['ado', 'ido', 'ido'], ['ada', 'ida', 'ida'], ['ados', 'idos', 'idos'], ['adas', 'idas', 'idas'],
    ['ará', 'erá', 'irá'], ['arão', 'erão', 'irão'], ['arei', 'erei', 'irei'], ['aria', 'eria', 'iria'], ['ariam', 'eriam', 'iriam'], ['aríamos', 'eríamos', 'iríamos'],
    ['asse', 'esse', 'isse'], ['assem', 'essem', 'issem'], ['ássemos', 'êssemos', 'íssemos'], ['arem', 'erem', 'irem'], ['ares', 'eres', 'ires'],
    ['amos', 'emos', 'imos'], ['ei', 'i', 'i'], ['aste', 'este', 'iste'], ['am', 'em', 'em'], ['as', 'es', 'es'], ['a', 'e', 'e'], ['o', 'o', 'o'], ['ar', 'er', 'ir']
  ],
  IRREGULARES: new Set('ser estar ir vir ter haver fazer dizer ver pôr dar poder querer saber trazer caber ler crer ouvir pedir medir sair cair rir valer perder dormir subir fugir sentir mentir seguir servir vestir ferir preferir repetir conseguir advertir divertir convir intervir manter conter deter obter reter compor dispor expor impor propor supor opor prever rever desfazer satisfazer refazer perfazer requerer prover destruir construir possuir influir atribuir concluir excluir incluir'.split(' ')),
  conjugar(inf, fim, classe) {
    if (/[\s-]/.test(inf) || !/(ar|er|ir|ôr)$/.test(inf) || this.IRREGULARES.has(inf)) return null;
    const linha = this.TEMPOS.find(t => t[classe] === fim); if (!linha) return null;
    const c2 = { a: 0, e: 1, i: 2 }[inf.slice(-2, -1)]; if (c2 === undefined) return null;
    let raiz = inf.slice(0, -2), fim2 = linha[c2];
    const v = fim2[0] || '';
    if (/[eéê]/.test(v) && c2 === 0) { raiz = raiz.replace(/c$/, 'qu').replace(/g$/, 'gu').replace(/ç$/, 'c'); }
    if (/[aáoó]/.test(v) && c2 > 0) { raiz = raiz.replace(/c$/, 'ç').replace(/g$/, 'j').replace(/gu$/, 'g'); }
    return raiz + fim2;
  },
  plural(w) {
    if (/[\s-]/.test(w)) return w;
    if (/ão$/.test(w)) return w.replace(/ão$/, 'ões');
    if (/al$/.test(w)) return w.replace(/al$/, 'ais');
    if (/el$/.test(w)) return w.replace(/el$/, 'éis');
    if (/ol$/.test(w)) return w.replace(/ol$/, 'óis');
    if (/ul$/.test(w)) return w.replace(/ul$/, 'uis');
    if (/il$/.test(w)) return w.replace(/il$/, 'is');
    if (/m$/.test(w)) return w.replace(/m$/, 'ns');
    if (/[rzs]$/.test(w)) return /s$/.test(w) && w.length > 4 ? w : w + 'es';
    return w + 's';
  },
  /* como a palavra do texto se relaciona com a forma de dicionário encontrada */
  analisar(w, f) {
    w = w.toLowerCase();
    if (w === f) return { tipo: 'igual' };
    const verbo = /(ar|er|ir)$/.test(f) && w.startsWith(f.slice(0, -2));
    if (verbo) { const fim = w.slice(f.length - 2), classe = { a: 0, e: 1, i: 2 }[f.slice(-2, -1)]; if (this.TEMPOS.some(t => t[classe] === fim)) return { tipo: 'verbo', fim, classe }; }
    const pl = this.plural(f) === w || f + 's' === w;
    const fem = f.endsWith('o') && (w === f.slice(0, -1) + 'a' || w === f.slice(0, -1) + 'as');
    if (pl || fem) return { tipo: 'nome', plural: w.endsWith('s'), fem };
    return { tipo: 'outra' };
  },
  flexionar(sug, a) {
    if (a.tipo === 'verbo') return this.conjugar(sug, a.fim, a.classe);
    if (a.tipo === 'nome') { if (/[\s-]/.test(sug)) return null; let x = sug; if (a.fem) { if (!/o$/.test(x)) return null; x = x.slice(0, -1) + 'a'; } return a.plural ? this.plural(x) : x; }
    return sug;
  },
  buscar(palavra) {
    const d = this.dados; if (!d) return [];
    const out = [];
    for (const f of this.formas(palavra)) {
      const hits = d.idx[f]; if (!hits) continue;
      const a = this.analisar(palavra, f);
      const quer = a.tipo === 'verbo' ? ['V'] : a.tipo === 'nome' ? ['S', 'A'] : null;
      const vistos = new Set();
      for (const [ci, tipo] of hits.slice().sort((x, y) => x[2] - y[2])) {
        if (quer && !quer.includes(tipo)) continue;
        if (vistos.has(ci + tipo)) continue; vistos.add(ci + tipo);
        const c = d.cats[ci];
        const lista = (c[tipo] || []).filter(x => x.toLowerCase() !== f).map(x => this.flexionar(x, a)).filter(Boolean).filter((x, i, arr) => arr.indexOf(x) === i).slice(0, 16);
        if (lista.length) out.push({ forma: f, titulo: c.t || '', tipo: { S: 'substantivos', V: 'verbos', A: 'adjetivos', D: 'advérbios' }[tipo], palavras: lista });
        if (out.length >= 3) break;
      }
      if (out.length) break;
    }
    return out;
  },
  /* a frase em volta da palavra, para o Claude entender o sentido */
  frase(no, palavra) {
    let el = no && (no.nodeType === 3 ? no.parentElement : no);
    while (el && el.id !== 'ed' && !/^(P|H[1-6]|LI|BLOCKQUOTE|DIV)$/.test(el.tagName)) el = el.parentElement;
    const t = (el && el.id !== 'ed' ? el.textContent : (no?.textContent || '')).replace(/\s+/g, ' ').trim();
    const frases = t.match(/[^.!?…]+[.!?…]*["”»]?\s*/g) || [t];
    const i = frases.findIndex(f => f.toLowerCase().includes(palavra.toLowerCase()));
    if (i < 0) return t.slice(0, 500);
    return frases.slice(Math.max(0, i - 1), i + 2).join('').trim().slice(0, 700);
  },
  SYS_CTX: `Você ajuda um escritor brasileiro a trocar uma palavra do texto dele por outra melhor. Você recebe o trecho e a palavra marcada.
Sugira de 4 a 8 trocas que caibam EXATAMENTE no lugar da palavra, sem mudar o resto da frase: mesmo tempo verbal, mesma pessoa, mesmo número, mesmo gênero, mesma regência. Se a palavra estiver no meio de uma locução, a troca vale só para ela.
Prefira palavras concretas e precisas, de uso real no português do Brasil, que mantenham o sentido da frase (ou o tornem mais exato). Nada de palavras arcaicas, rebuscadas ou de dicionário sem uso. Se o trecho for fala de personagem, mantenha o registro oral.
Responda SOMENTE com um array JSON: [{"troca":"palavra já flexionada","nota":"diferença de sentido em até 6 palavras"}]`,
  async contexto(box, palavra, frase, escolher) {
    box.innerHTML = '<p class="small muted" style="margin:4px 0">Procurando trocas que cabem nesta frase…</p>';
    try {
      const out = await Claude.chamar({ system: this.SYS_CTX, max: 500, texto: `Trecho: ${frase}\nPalavra a trocar: ${palavra}` });
      const lista = Claude.json(out).filter(x => x && x.troca && x.troca.toLowerCase() !== palavra.toLowerCase()).slice(0, 8);
      if (!lista.length) { box.innerHTML = '<p class="small muted" style="margin:4px 0">O Claude não achou troca melhor para esta frase.</p>'; return; }
      box.innerHTML = `<div class="ctxlista">${lista.map((x, i) => `<button class="ctxop" data-c="${i}"><b>${esc(x.troca)}</b>${x.nota ? `<span>${esc(x.nota)}</span>` : ''}</button>`).join('')}</div>`;
      $$('[data-c]', box).forEach(b => b.onclick = () => escolher(lista[+b.dataset.c].troca, true));
    } catch (e) {
      box.innerHTML = e.message === 'SEM_CHAVE' ? '<p class="small muted" style="margin:4px 0">As sugestões pela frase usam o Claude, que ainda não foi ligado no site (veja a aba Revisão).</p>' : `<p class="small muted" style="margin:4px 0">${esc(e.message)}</p>`;
    }
  },
  /* popover de trocas para uma palavra marcada ou selecionada */
  async pop(alvo, palavra, aoEscolher, no) {
    $('.pop')?.remove();
    const r = alvo.getBoundingClientRect();
    const pop = document.createElement('div'); pop.className = 'pop'; pop.style.width = '340px';
    const vaga = OFICIO.VAGAS[palavra.toLowerCase()];
    const sin = SINONIMOS[palavra.toLowerCase()];
    const frase = this.frase(no || (alvo instanceof Element ? alvo : null), palavra);
    pop.innerHTML = `<div class="row" style="justify-content:space-between"><b style="font-family:var(--disp);font-size:18px">${esc(palavra)}</b><button class="iconbtn" data-x aria-label="Fechar">${ic('x')}</button></div>${vaga ? `<p class="small" style="margin:4px 0 8px;color:var(--coral)">${esc(vaga)}</p>` : ''}
      ${frase ? `<div class="small muted" style="margin-top:6px">${ic('spark')} Cabem nesta frase</div><div id="ctxTrocas"></div>` : ''}
      <div id="bancoTrocas"><p class="small muted">Procurando no banco…</p></div>`;
    App.flutua(pop, r);
    const fechar = () => { pop.remove(); removeEventListener('mousedown', fora); };
    const fora = e => { if (!pop.contains(e.target)) fechar(); };
    $('[data-x]', pop).onclick = fechar;
    setTimeout(() => addEventListener('mousedown', fora), 10);
    const escolher = (t, pronta) => {
      if (!pronta && palavra[0] === palavra[0].toUpperCase() && palavra[0] !== palavra[0].toLowerCase()) t = t[0].toUpperCase() + t.slice(1);
      if (pronta && palavra[0] === palavra[0].toUpperCase() && palavra[0] !== palavra[0].toLowerCase()) t = t[0].toUpperCase() + t.slice(1);
      aoEscolher(t); fechar();
    };
    if (frase) this.contexto($('#ctxTrocas', pop), palavra, frase, escolher);
    const d = await this.carregar();
    const grupos = this.buscar(palavra);
    const box = $('#bancoTrocas', pop); if (!box) return;
    let html = '';
    if (sin) html += `<div class="small muted" style="margin-top:10px">Sinônimos de uso frequente</div><div class="row" style="gap:6px;margin:4px 0 8px">${sin.map(x => `<button class="chip" data-s="${esc(x)}">${esc(x)}</button>`).join('')}</div>`;
    if (grupos.length) html += `<div class="small muted" style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px">Ideias afins do dicionário analógico</div>`;
    grupos.forEach(g => { html += `<div class="small muted" style="margin-top:6px">${g.titulo ? esc(g.titulo) + ' · ' + g.tipo : g.tipo[0].toUpperCase() + g.tipo.slice(1)}</div><div class="row" style="gap:6px;margin:4px 0">${g.palavras.map(x => `<button class="chip" data-s="${esc(x)}">${esc(x)}</button>`).join('')}</div>`; });
    if (!d) html += `<p class="small muted">O banco de palavras ainda não foi carregado. <button class="btn sm" data-sobe>Carregar banco</button></p>`;
    else if (!grupos.length && !sin) html += '<p class="small muted" style="margin-top:8px">O dicionário não tem ideias afins para esta palavra.</p>';
    if (grupos.length) html += '<p class="small muted" style="margin:8px 0 0">O dicionário agrupa ideias, não só sinônimos: algumas palavras servem para outra construção da frase. Verbos e plurais já vêm ajustados quando dá; confira antes de trocar.</p>';
    box.innerHTML = html;
    $('[data-sobe]', pop) && ($('[data-sobe]', pop).onclick = async () => { if (await this.subir()) this.pop(alvo, palavra, aoEscolher, no); });
    $$('[data-s]', pop).forEach(b => b.onclick = () => escolher(b.dataset.s));
  }
};
