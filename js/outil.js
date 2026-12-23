/* Arc-en-syllabes — outil en ligne : coller un texte, obtenir une fiche colorée. */
(function () {
  'use strict';
  var A = self.ArcSyllabes, R = self.ArcRendu;
  var $ = function (id) { return document.getElementById(id); };
  var CASES = ['couleurs', 'muettes', 'arcs', 'sons', 'efinal', 'lignes'];
  var CLE = 'arc-site';
  var DEMO_TITRE = 'Le petit hérisson';
  var DEMO_TEXTE = [
    'Ce matin, le petit hérisson se réveille dans son nid de feuilles. Il a très faim ! Il trottine dans le jardin et cherche des escargots sous les fraisiers.',
    'Soudain, il entend un bruit. Deux oiseaux chantent sur une branche du vieux pommier. Le hérisson lève son museau pointu et écoute.',
    'Ce soir, il rentrera chez lui, la tête pleine de chansons.'
  ].join('\n\n');

  var style = document.createElement('style');
  style.textContent = R.css(function (f) { return 'fonts/' + f; });
  document.head.appendChild(style);

  /* ---------- État et mémoire ---------- */
  var memo = {};
  try { memo = JSON.parse(localStorage.getItem(CLE) || '{}') || {}; } catch (e) { memo = {}; }
  var reglages = R.completer(memo.reglages);
  reglages.regle = false;
  $('titre').value = typeof memo.titre === 'string' ? memo.titre : DEMO_TITRE;
  $('texte').value = typeof memo.texte === 'string' ? memo.texte : DEMO_TEXTE;
  if (memo.taille) $('taille').value = memo.taille;
  $('cahier').checked = memo.cahier !== false;

  var minuterie = null;
  function memoriser() {
    clearTimeout(minuterie);
    minuterie = setTimeout(function () {
      try {
        localStorage.setItem(CLE, JSON.stringify({
          titre: $('titre').value, texte: $('texte').value, taille: Number($('taille').value), cahier: $('cahier').checked, reglages: reglages
        }));
      } catch (e) { /* stockage indisponible : l'outil marche quand même */ }
    }, 300);
  }

  /* ---------- Dessin de la fiche ---------- */
  function colore(texte, ctx) {
    var env = document.createElement('span');
    env.className = 'arc-txt';
    env.appendChild(R.fragment(document, texte, ctx));
    return env;
  }

  function dessiner() {
    var titre = $('titre').value.trim();
    var h = $('feuilleTitre');
    h.textContent = '';
    h.hidden = !titre;
    if (titre) h.appendChild(colore(titre, { mots: [] }));

    var zone = $('feuilleTexte');
    zone.textContent = '';
    var paras = $('texte').value.replace(/\r/g, '').split(/\n\s*\n/).filter(function (p) { return p.trim(); });
    if (!paras.length && !titre) {
      var vide = document.createElement('p');
      vide.className = 'vide';
      vide.textContent = 'Votre fiche apparaîtra ici dès que vous aurez collé un texte.';
      zone.appendChild(vide);
    }
    paras.forEach(function (para) {
      var p = document.createElement('p');
      p.className = 'arc-bloc';
      var ctx = { mots: [] };
      para.split('\n').forEach(function (ligne, i) {
        if (i) p.appendChild(document.createElement('br'));
        p.appendChild(colore(ligne, ctx));
      });
      zone.appendChild(p);
    });
    var taille = Number($('taille').value), feuille = $('feuille');
    feuille.style.setProperty('--taille', taille + 'px');
    feuille.style.setProperty('--ligne', (taille * (reglages.interligne || 1.6)).toFixed(2) + 'px');
    feuille.classList.toggle('cahier', $('cahier').checked);
    $('tailleVal').textContent = taille + ' px';
    $('noteExemple').hidden = $('texte').value !== DEMO_TEXTE;
    R.appliquer(document.documentElement, reglages, false);
    aligner(feuille, feuille.querySelector('h1:not([hidden]), p'));
  }

  /* Place la grande ligne du cahier exactement sous les lettres. */
  function aligner(el, bloc) {
    var cible = bloc || el;
    var sonde = document.createElement('span');
    sonde.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    cible.insertBefore(sonde, cible.firstChild);
    var y = sonde.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientTop;
    sonde.remove();
    var l = parseFloat(getComputedStyle(el).lineHeight) || 38;
    el.style.setProperty('--base', (((y % l) + l) % l - 0.75).toFixed(2) + 'px');
  }

  /* ---------- Réglages ---------- */
  Object.keys(R.POLICES).forEach(function (k) {
    var o = document.createElement('option');
    o.value = k;
    o.textContent = k === 'page' ? 'Andika' : R.POLICES[k].nom;
    $('police').appendChild(o);
  });

  Object.keys(R.PALETTES).forEach(function (k) {
    var pal = R.PALETTES[k], b = document.createElement('button');
    b.type = 'button';
    b.dataset.palette = k;
    var pastilles = document.createElement('span');
    pastilles.className = 'pastilles';
    pastilles.setAttribute('aria-hidden', 'true');
    pal.c.forEach(function (c) { var i = document.createElement('i'); i.style.background = c; pastilles.appendChild(i); });
    b.appendChild(pastilles);
    b.appendChild(document.createTextNode(pal.nom));
    $('palettes').appendChild(b);
  });

  function remplir() {
    CASES.forEach(function (k) { $(k).checked = !!reglages[k]; });
    $('police').value = reglages.police;
    $('interligne').value = reglages.interligne || 1.1;
    $('interligneVal').textContent = reglages.interligne ? String(reglages.interligne).replace('.', ',') : 'normal';
    Array.prototype.forEach.call($('nbCouleurs').children, function (b) {
      b.setAttribute('aria-pressed', String(Number(b.dataset.nb) === reglages.nbCouleurs));
    });
    Array.prototype.forEach.call($('palettes').children, function (b) {
      var c = R.PALETTES[b.dataset.palette].c;
      b.setAttribute('aria-pressed', String(c[0] === reglages.c0 && c[1] === reglages.c1 && c[2] === reglages.c2));
    });
  }
  function changer() { remplir(); dessiner(); memoriser(); }

  CASES.forEach(function (k) { $(k).addEventListener('change', function () { reglages[k] = $(k).checked; changer(); }); });
  $('police').addEventListener('change', function () { reglages.police = $('police').value; changer(); });
  $('cahier').addEventListener('change', function () { dessiner(); memoriser(); });
  $('interligne').addEventListener('input', function () {
    var v = Number($('interligne').value);
    reglages.interligne = v <= 1.1 ? 0 : v;
    changer();
  });
  $('taille').addEventListener('input', function () { dessiner(); memoriser(); });
  $('nbCouleurs').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    reglages.nbCouleurs = Number(b.dataset.nb); changer();
  });
  $('palettes').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var c = R.PALETTES[b.dataset.palette].c;
    reglages.c0 = c[0]; reglages.c1 = c[1]; reglages.c2 = c[2]; changer();
  });

  var attente = null;
  ['titre', 'texte'].forEach(function (id) {
    $(id).addEventListener('input', function () { clearTimeout(attente); attente = setTimeout(dessiner, 120); memoriser(); });
  });

  /* ---------- Actions ---------- */
  function annoncer(msg) {
    $('statut').textContent = msg;
    clearTimeout(annoncer.t);
    annoncer.t = setTimeout(function () { $('statut').textContent = ''; }, 6000);
  }

  $('effacer').addEventListener('click', function () {
    $('titre').value = ''; $('texte').value = '';
    dessiner(); memoriser(); $('texte').focus();
  });
  $('exemple').addEventListener('click', function () {
    $('titre').value = DEMO_TITRE; $('texte').value = DEMO_TEXTE;
    dessiner(); memoriser();
  });
  $('imprimer').addEventListener('click', function () {
    try { window.print(); } catch (e) { annoncer('L’impression n’est pas disponible ici.'); }
  });

  function versHex(css) {
    var m = /rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?/.exec(css || '');
    if (!m) return null;
    var a = m[4] === undefined ? 1 : parseFloat(m[4]);
    if (a < 0.05) return null;
    return '#' + [m[1], m[2], m[3]].map(function (x) {
      var v = Math.round(255 - (255 - parseFloat(x)) * a);
      return (v < 16 ? '0' : '') + v.toString(16);
    }).join('');
  }
  function echapper(t) {
    return t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function bloc(el, taillePt, gras) {
    var morceaux = [], courant = null;
    (function parcourir(n) {
      n.childNodes.forEach(function (c) {
        if (c.nodeType === 3) {
          if (!c.data) return;
          var cs = getComputedStyle(c.parentElement);
          var st = 'color:' + (versHex(cs.color) || '#1b1f2a');
          var fond = versHex(cs.backgroundColor);
          if (fond && fond !== '#ffffff') st += ';background:' + fond;
          if (courant && courant.st === st) courant.t += c.data;
          else { courant = { st: st, t: c.data }; morceaux.push(courant); }
        } else if (c.nodeName === 'BR') { courant = null; morceaux.push({ br: true }); }
        else if (c.nodeType === 1) parcourir(c);
      });
    })(el);
    var police = (R.POLICES[reglages.police] || {}).css || 'Andika, Verdana, sans-serif';
    var interligne = reglages.interligne || 1.5;
    return '<p style="font-family:' + echapper(police.replace(/"/g, "'")) + ';font-size:' + taillePt + 'pt;line-height:' + interligne +
      ';margin:0 0 10pt' + (gras ? ';font-weight:bold' : '') + '">' +
      morceaux.map(function (m) { return m.br ? '<br>' : '<span style="' + m.st + '">' + echapper(m.t) + '</span>'; }).join('') + '</p>';
  }

  $('copier').addEventListener('click', function () {
    var pt = Math.round(Number($('taille').value) * 0.75);
    var parties = [];
    if (!$('feuilleTitre').hidden) parties.push(bloc($('feuilleTitre'), Math.round(pt * 1.35), true));
    $('feuilleTexte').querySelectorAll('p.arc-bloc').forEach(function (p) { parties.push(bloc(p, pt, false)); });
    if (!parties.length) { annoncer('Collez d’abord un texte.'); return; }
    var html = '<div>' + parties.join('') + '</div>';
    var brut = [$('titre').value.trim(), $('texte').value.trim()].filter(Boolean).join('\n\n');
    var reussi = function () { annoncer('Copié ! Collez maintenant dans Word, LibreOffice ou Google Docs.'); };
    var secours = function () {
      var d = document.createElement('div');
      d.contentEditable = 'true';
      d.style.cssText = 'position:fixed;left:-9999px;top:0;background:#fff';
      d.innerHTML = html;
      document.body.appendChild(d);
      var r = document.createRange(); r.selectNodeContents(d);
      var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      sel.removeAllRanges(); d.remove();
      if (ok) reussi(); else annoncer('La copie a été refusée par le navigateur. Sélectionnez la fiche à la souris, puis Ctrl+C.');
    };
    try {
      if (!navigator.clipboard || !window.ClipboardItem) throw new Error('indisponible');
      navigator.clipboard.write([new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([brut], { type: 'text/plain' })
      })]).then(reussi, secours);
    } catch (e) { secours(); }
  });

  /* ---------- Exemples de la section « aides » ---------- */
  var COUL = ['#d32f2f', '#1565c0'];
  var SONS = {
    ou: 'rgba(255,152,0,.34)', on: 'rgba(141,110,99,.36)', an: 'rgba(244,67,54,.26)', 'in': 'rgba(156,39,176,.26)',
    oin: 'rgba(0,150,136,.28)', oi: 'rgba(76,175,80,.32)', eu: 'rgba(0,188,212,.30)', o: 'rgba(255,235,59,.55)',
    ai: 'rgba(233,30,99,.20)', ill: 'rgba(96,125,139,.30)'
  };
  function exemple(el) {
    var mode = el.dataset.mode, texte = el.dataset.demo;
    el.textContent = '';
    A.segmenter(texte, []).forEach(function (seg) {
      if (!seg.analyse) { el.appendChild(document.createTextNode(seg.texte)); return; }
      var an = seg.analyse, gi = 0;
      an.syllabes.forEach(function (sy, k) {
        var y = document.createElement('span');
        if (mode !== 'sons') y.style.color = COUL[k % 2];
        if (mode === 'arcs') y.style.cssText += ';border-bottom:.09em solid currentColor;border-radius:0 0 .7em .7em/0 0 .32em .32em;padding:0 .02em .07em;margin:0 .015em';
        while (gi < an.graphemes.length && an.graphemes[gi].d < sy.f) {
          var g = an.graphemes[gi], s = document.createElement('span');
          s.textContent = seg.texte.slice(g.d, g.f);
          if ((mode === 'muettes' && g.muet) || (mode === 'efinal' && (g.ef || g.muet))) s.style.color = '#a3a3a3';
          if (mode === 'sons' && g.son) {
            if (SONS[g.son]) s.style.background = SONS[g.son];
            else if (/doux/.test(g.son)) s.style.textDecoration = 'underline dotted';
            else s.style.background = 'rgba(63,81,181,.20)';
            s.style.borderRadius = '.22em';
          }
          y.appendChild(s); gi++;
        }
        if (!an.graphemes.length) y.textContent = seg.texte.slice(sy.d, sy.f);
        el.appendChild(y);
      });
    });
  }
  document.querySelectorAll('[data-demo]').forEach(exemple);
  function alignerExemples() { document.querySelectorAll('.demo.seyes').forEach(function (d) { aligner(d); }); }

  remplir();
  dessiner();
  alignerExemples();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dessiner(); alignerExemples(); });
  var redim = null;
  addEventListener('resize', function () { clearTimeout(redim); redim = setTimeout(function () { dessiner(); alignerExemples(); }, 150); });
})();
