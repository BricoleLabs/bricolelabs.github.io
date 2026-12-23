/*
 * Arc-en-syllabes — rendu : transforme un texte en éléments colorés, et applique
 * les réglages (couleurs, arcs, lettres muettes…) au moyen de classes sur <html>.
 * Partagé par la page web (content/content.js) et l'Atelier.
 */
(function (racine) {
  'use strict';
  var A = racine.ArcSyllabes;

  var DEFAUTS = {
    couleurs: true, arcs: false, muettes: true, efinal: false, sons: false, lignes: false, regle: false,
    nbCouleurs: 2, c0: '#d32f2f', c1: '#1565c0', c2: '#2e7d32',
    police: 'page', espLettres: 0, espMots: 0, interligne: 0
  };

  var PALETTES = {
    classique: { nom: 'Classique', c: ['#d32f2f', '#1565c0', '#2e7d32'] },
    douce: { nom: 'Douce', c: ['#c2185b', '#00838f', '#7b1fa2'] },
    contraste: { nom: 'Contrastée', c: ['#111111', '#d50000', '#0d47a1'] }
  };

  var POLICES = {
    page: { nom: 'Police de la page', css: '' },
    opendyslexic: { nom: 'OpenDyslexic', css: '"Arc OpenDyslexic", sans-serif' },
    arial: { nom: 'Arial', css: 'Arial, Helvetica, sans-serif' },
    verdana: { nom: 'Verdana', css: 'Verdana, Geneva, sans-serif' },
    comic: { nom: 'Comic Sans', css: '"Comic Sans MS", "Comic Neue", cursive' },
    tahoma: { nom: 'Tahoma', css: 'Tahoma, Verdana, sans-serif' }
  };

  /* ---------- Rendu d'un texte ---------- */

  function majContexte(ctx, segs) {
    if (!ctx) return;
    segs.forEach(function (s) {
      if (s.type === 'autre') { if (/[.!?;:]/.test(s.texte)) ctx.mots = []; return; }
      ctx.mots.push(s.analyse && s.analyse.v3pl ? A.V3PL : s.texte.replace(/['’]$/, '').toLowerCase());
      if (ctx.mots.length > 6) ctx.mots.shift();
    });
  }

  function fragment(doc, texte, ctx) {
    var frag = doc.createDocumentFragment();
    var segs = A.segmenter(texte, ctx ? ctx.mots : null);
    for (var i = 0; i < segs.length; i++) {
      var seg = segs[i];
      if (seg.type === 'autre') { frag.appendChild(doc.createTextNode(seg.texte)); continue; }
      if (seg.type === 'elision') {
        var el = doc.createElement('span'); el.className = 'arc-el'; el.textContent = seg.texte;
        frag.appendChild(el); continue;
      }
      var mot = doc.createElement('span'); mot.className = 'arc-w';
      var an = seg.analyse, gs = an.graphemes, gi = 0;
      for (var k = 0; k < an.syllabes.length; k++) {
        var sy = an.syllabes[k];
        var y = doc.createElement('span');
        y.className = 'arc-y arc-a' + (k % 2) + ' arc-b' + (k % 3);
        if (!gs.length) { y.textContent = seg.texte.slice(sy.d, sy.f); mot.appendChild(y); continue; }
        var tampon = '';
        while (gi < gs.length && gs[gi].d < sy.f) {
          var g = gs[gi], txt = seg.texte.slice(g.d, g.f), cls = '';
          if (g.muet) cls += ' arc-m';
          if (g.ef) cls += ' arc-ef';
          if (g.son) cls += ' arc-son arc-son-' + g.son;
          if (cls) {
            if (tampon) { y.appendChild(doc.createTextNode(tampon)); tampon = ''; }
            var s = doc.createElement('span'); s.className = 'arc-g' + cls; s.textContent = txt;
            y.appendChild(s);
          } else tampon += txt;
          gi++;
        }
        if (tampon) y.appendChild(doc.createTextNode(tampon));
        mot.appendChild(y);
      }
      frag.appendChild(mot);
    }
    majContexte(ctx, segs);
    return frag;
  }

  /* ---------- Feuille de style ---------- */

  function css(urlPolice) {
    var R = urlPolice('OpenDyslexic-Regular.woff2'), B = urlPolice('OpenDyslexic-Bold.woff2');
    var c = function (n) { return 'color:var(--arc-c' + n + ')!important;-webkit-text-fill-color:var(--arc-c' + n + ')!important'; };
    var k = function (n) { return 'color:var(--arc-k' + n + ')!important;-webkit-text-fill-color:var(--arc-k' + n + ')!important'; };
    return [
      '@font-face{font-family:"Arc OpenDyslexic";src:url("' + R + '") format("woff2");font-weight:400;font-display:swap}',
      '@font-face{font-family:"Arc OpenDyslexic";src:url("' + B + '") format("woff2");font-weight:700;font-display:swap}',
      '.arc-txt,.arc-w,.arc-y,.arc-g,.arc-el{display:inline!important;margin:0!important;padding:0!important;border:0!important;' +
        'background:none!important;box-shadow:none!important;font:inherit!important;letter-spacing:inherit!important;' +
        'word-spacing:inherit!important;text-transform:inherit!important;float:none!important;position:static!important}',
      'html.arc-on.arc-coul .arc-y.arc-a0{' + c(0) + '}',
      'html.arc-on.arc-coul .arc-y.arc-a1{' + c(1) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-y.arc-b0{' + c(0) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-y.arc-b1{' + c(1) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-y.arc-b2{' + c(2) + '}',
      'html.arc-on.arc-coul .arc-inv .arc-y.arc-a0{' + k(0) + '}',
      'html.arc-on.arc-coul .arc-inv .arc-y.arc-a1{' + k(1) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-inv .arc-y.arc-b0{' + k(0) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-inv .arc-y.arc-b1{' + k(1) + '}',
      'html.arc-on.arc-coul.arc-3c .arc-inv .arc-y.arc-b2{' + k(2) + '}',
      'html.arc-on.arc-arcs .arc-y{border-bottom:.09em solid currentColor!important;border-radius:0 0 .7em .7em/0 0 .32em .32em!important;' +
        'padding:0 .02em .07em!important;margin:0 .015em!important}',
      'html.arc-on.arc-muettes .arc-g.arc-m,html.arc-on.arc-efinal .arc-g.arc-ef{color:var(--arc-muet)!important;-webkit-text-fill-color:var(--arc-muet)!important}',
      'html.arc-on.arc-muettes .arc-inv .arc-g.arc-m,html.arc-on.arc-efinal .arc-inv .arc-g.arc-ef{color:var(--arc-muetk)!important;-webkit-text-fill-color:var(--arc-muetk)!important}',
      'html.arc-on.arc-sons .arc-son{border-radius:.22em!important;-webkit-box-decoration-break:clone}',
      'html.arc-on.arc-sons .arc-son-ou{background:rgba(255,152,0,.34)!important}',
      'html.arc-on.arc-sons .arc-son-on{background:rgba(141,110,99,.36)!important}',
      'html.arc-on.arc-sons .arc-son-an{background:rgba(244,67,54,.26)!important}',
      'html.arc-on.arc-sons .arc-son-in{background:rgba(156,39,176,.26)!important}',
      'html.arc-on.arc-sons .arc-son-oin{background:rgba(0,150,136,.28)!important}',
      'html.arc-on.arc-sons .arc-son-oi{background:rgba(76,175,80,.32)!important}',
      'html.arc-on.arc-sons .arc-son-eu{background:rgba(0,188,212,.30)!important}',
      'html.arc-on.arc-sons .arc-son-o{background:rgba(255,235,59,.55)!important}',
      'html.arc-on.arc-sons .arc-son-ai{background:rgba(233,30,99,.20)!important}',
      'html.arc-on.arc-sons .arc-son-ill{background:rgba(96,125,139,.30)!important}',
      'html.arc-on.arc-sons .arc-son-ch,html.arc-on.arc-sons .arc-son-ph,html.arc-on.arc-sons .arc-son-gn,' +
        'html.arc-on.arc-sons .arc-son-qu,html.arc-on.arc-sons .arc-son-gu,html.arc-on.arc-sons .arc-son-ge{background:rgba(63,81,181,.20)!important}',
      'html.arc-on.arc-sons .arc-son-c-doux,html.arc-on.arc-sons .arc-son-g-doux{text-decoration:underline dotted .12em!important;text-underline-offset:.16em!important}',
      'html.arc-on.arc-lignes .arc-bloc{background-image:repeating-linear-gradient(to bottom,transparent 0 1lh,var(--arc-ligne) 1lh 2lh)!important;background-origin:content-box!important}',
      'html.arc-on.arc-interl .arc-bloc{line-height:var(--arc-lh)!important}',
      'html.arc-on.arc-police .arc-txt{font-family:var(--arc-police)!important}',
      'html.arc-on.arc-esp .arc-txt{letter-spacing:var(--arc-ls)!important;word-spacing:var(--arc-ws)!important}',
      '#arc-regle-h,#arc-regle-b{position:fixed!important;left:0!important;right:0!important;z-index:2147483646!important;' +
        'pointer-events:none!important;background:rgba(15,23,42,.30)!important;display:none!important;margin:0!important;border:0!important}',
      'html.arc-on.arc-regle #arc-regle-h,html.arc-on.arc-regle #arc-regle-b{display:block!important}',
      '@media print{html.arc-on .arc-y,html.arc-on .arc-g,html.arc-on .arc-bloc{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}' +
        '#arc-regle-h,#arc-regle-b{display:none!important}}'
    ].join('\n');
  }

  /* ---------- Application des réglages ---------- */

  function eclaircir(hex, part) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return hex;
    var v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    var f = function (x) { return Math.round(x + (255 - x) * part); };
    return 'rgb(' + f(r) + ',' + f(g) + ',' + f(b) + ')';
  }

  function luminance(rgb) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(rgb || '');
    if (!m) return null;
    if (m[4] !== undefined && parseFloat(m[4]) < 0.1) return null;
    return (0.2126 * m[1] + 0.7152 * m[2] + 0.0722 * m[3]) / 255;
  }

  function estSombre(doc) {
    var vue = doc.defaultView;
    var corps = doc.body || doc.documentElement;
    var texte = luminance(vue.getComputedStyle(corps).color);
    var fond = luminance(vue.getComputedStyle(corps).backgroundColor);
    if (fond === null) fond = luminance(vue.getComputedStyle(doc.documentElement).backgroundColor);
    if (fond !== null) return fond < 0.4;
    return texte !== null && texte > 0.6;
  }

  var CLASSES = ['arc-on', 'arc-coul', 'arc-3c', 'arc-arcs', 'arc-muettes', 'arc-efinal', 'arc-sons', 'arc-lignes',
    'arc-regle', 'arc-police', 'arc-esp', 'arc-interl', 'arc-sombre'];

  function appliquer(html, r, sombre) {
    var cl = html.classList, st = html.style;
    var choix = {
      'arc-on': true, 'arc-coul': r.couleurs, 'arc-3c': r.nbCouleurs === 3, 'arc-arcs': r.arcs, 'arc-muettes': r.muettes,
      'arc-efinal': r.efinal, 'arc-sons': r.sons, 'arc-lignes': r.lignes, 'arc-regle': r.regle,
      'arc-police': r.police && r.police !== 'page', 'arc-esp': r.espLettres > 0 || r.espMots > 0,
      'arc-interl': r.interligne > 0, 'arc-sombre': !!sombre
    };
    CLASSES.forEach(function (k) { cl.toggle(k, !!choix[k]); });
    [r.c0, r.c1, r.c2].forEach(function (col, n) {
      st.setProperty('--arc-c' + n, sombre ? eclaircir(col, 0.42) : col);
      st.setProperty('--arc-k' + n, sombre ? col : eclaircir(col, 0.5));
    });
    st.setProperty('--arc-muet', sombre ? '#767676' : '#a3a3a3');
    st.setProperty('--arc-muetk', sombre ? '#a3a3a3' : 'rgba(255,255,255,.55)');
    st.setProperty('--arc-ligne', sombre ? 'rgba(255,255,255,.08)' : 'rgba(255,214,79,.28)');
    st.setProperty('--arc-police', (POLICES[r.police] || POLICES.page).css || 'inherit');
    st.setProperty('--arc-ls', (r.espLettres || 0) + 'em');
    st.setProperty('--arc-ws', (r.espMots || 0) + 'em');
    st.setProperty('--arc-lh', String(r.interligne || 1.5));
  }

  function retirer(html) {
    CLASSES.forEach(function (k) { html.classList.remove(k); });
    ['--arc-c0', '--arc-c1', '--arc-c2', '--arc-k0', '--arc-k1', '--arc-k2', '--arc-muet', '--arc-muetk', '--arc-ligne', '--arc-police', '--arc-ls', '--arc-ws', '--arc-lh']
      .forEach(function (v) { html.style.removeProperty(v); });
    if (html.getAttribute('style') === '') html.removeAttribute('style');
  }

  function completer(r) {
    var o = {};
    Object.keys(DEFAUTS).forEach(function (k) { o[k] = r && r[k] !== undefined ? r[k] : DEFAUTS[k]; });
    return o;
  }

  racine.ArcRendu = {
    DEFAUTS: DEFAUTS, PALETTES: PALETTES, POLICES: POLICES,
    fragment: fragment, css: css, appliquer: appliquer, retirer: retirer, estSombre: estSombre, completer: completer,
    luminance: luminance
  };
})(typeof self !== 'undefined' ? self : globalThis);
