/* Maiúscula no começo de frase e de fala.
   Regras: começo de parágrafo (com ou sem travessão); depois de ponto, ! ou ? seguidos de espaço;
   depois de ". — " (nova fala do mesmo personagem).
   Não mexe: depois de "? —" e "! —" (vem o verbo de fala: "— Vem? — perguntou ela"), depois de reticências
   e depois de abreviaturas (Sr., Dr., etc.). */
const Maiusculas = {
  ABREV: /(?:^|[\s(])(sr|sra|srta|dr|dra|prof|profa|av|etc|pág|pag|cap|nº|n|p|pp|ex|vs|obs|tel|cia|ltda|séc|vol|ed|dep|gen|cel|ten|sto|sta)\.["”»)]?[\s ]+["“«(]?$/i,
  deve(antes) {
    if (!antes.replace(/[\s —–\-"“«(]/g, '')) return true;
    const cauda = antes.slice(-24);
    if (/(\.\.\.|…)["”»)]?[\s ]+([—–-][\s ]*)?["“«(]?$/.test(cauda)) return false;
    if (this.ABREV.test(cauda)) return false;
    if (/\.["”»)]?[\s ]+[—–-][\s ]*["“«(]?$/.test(cauda)) return true;
    if (/[.!?]["”»)]?[\s ]+["“«(]?$/.test(cauda)) return true;
    return false;
  },
  /* enquanto digita: devolve true se trocou a letra */
  aoDigitar(e) {
    if (e.inputType !== 'insertText' || !e.data || e.data.length !== 1 || !/\p{Ll}/u.test(e.data)) return false;
    const sel = getSelection(); if (!sel.rangeCount) return false;
    const r = sel.getRangeAt(0); const node = r.startContainer; if (node.nodeType !== 3) return false;
    const bloco = node.parentElement.closest('p,h1,h2,h3,li,blockquote,div'); if (!bloco || !$('#ed').contains(bloco)) return false;
    const pre = document.createRange(); pre.selectNodeContents(bloco); pre.setEnd(node, r.startOffset);
    const antes = pre.toString().slice(0, -1);
    if (!this.deve(antes)) return false;
    const rr = document.createRange(); rr.setStart(node, r.startOffset - 1); rr.setEnd(node, r.startOffset);
    sel.removeAllRanges(); sel.addRange(rr); document.execCommand('insertText', false, e.data.toUpperCase());
    return true;
  },
  /* conserta um HTML inteiro; devolve { html, trocas } */
  consertar(html) {
    const d = document.createElement('div'); d.innerHTML = html; let trocas = 0;
    d.querySelectorAll('p,h1,h2,h3,li,blockquote').forEach(bloco => {
      if (bloco.classList.contains('cena') || bloco.querySelector('p')) return;
      const w = document.createTreeWalker(bloco, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('sup.fnote') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      let antes = '', n;
      while ((n = w.nextNode())) {
        const t = n.textContent; let novo = '';
        for (const ch of t) {
          if (/\p{Ll}/u.test(ch) && this.deve(antes)) { novo += ch.toUpperCase(); trocas++; } else novo += ch;
          antes += ch; if (antes.length > 200) antes = antes.slice(-60) + ' x';
        }
        if (novo !== t) n.textContent = novo;
      }
    });
    return { html: d.innerHTML, trocas };
  }
};
