/*
 * Arc-en-syllabes — moteur de découpage du français en syllabes écrites.
 *
 * Tout est calculé localement, sans dictionnaire ni réseau :
 *   1. le mot est découpé en graphèmes (ou, an, ch, eau, ill…) ;
 *   2. chaque graphème est classé voyelle (V) ou consonne (C) ;
 *   3. les syllabes sont coupées entre les noyaux vocaliques selon les règles
 *      scolaires (V-CV, VC-CV, V-CCV pour bl/br/cl/cr…, etc.) ;
 *   4. les lettres muettes (s du pluriel, t final, h, -ent des verbes…) sont repérées.
 *
 * Utilisable dans le navigateur (self.ArcSyllabes) et dans Node (module.exports).
 */
(function (racine) {
  'use strict';

  var VOY = 'aeiouyàâäéèêëîïôöûüùœæ';
  function estVoy(c) { return !!c && VOY.indexOf(c) >= 0; }

  function ens(liste) { var s = new Set(); liste.split(/\s+/).forEach(function (m) { if (m) s.add(m); }); return s; }

  // « ill » prononcé [il] et non [ij]
  var ILL_IL = ens('ville villes village villages villageois villageoise villa villas mille milles million millions ' +
    'milliard milliards millier milliers millionnaire millionnaires tranquille tranquilles tranquillement ' +
    'tranquillité bacille bacilles pupille pupilles distiller osciller instiller lille gilles achille codicille');

  // Consonnes finales prononcées malgré la règle générale
  var S_PRON = ens('as os bus ours mars fils lys lis tennis autobus terminus virus cactus campus bonus rhinocéros ' +
    'hélas atlas maïs jadis oasis iris vis bis sens albatros abribus minibus aloès cassis tournevis papyrus chorus ' +
    'consensus cosmos pathos blocus détritus prospectus sinus humus lotus mérinos palmarès processus rébus tonus ' +
    'plexus hiatus laps biceps triceps forceps gratis myosotis mœurs moeurs ananas express');
  var X_PRON = ens('six dix index lynx silex thorax box fax relax sphinx larynx pharynx coccyx latex réflex phénix ' +
    'inox intox anthrax borax onyx codex vortex cortex apex télex max félix alex ajax');
  var T_PRON = ens('net brut dot chut zut mat rapt scout compost test toast ouest huit kit bit flirt short sprint ' +
    'transat granit déficit transit accessit coït prurit cobalt yaourt fat foot input output rut knout mazout ' +
    'internet basket exit');
  var CT_PRON = ens('contact intact exact tact compact impact verdict district correct direct strict infect abject ' +
    'select incorrect indirect artefact');
  var D_PRON = ens('sud bled raid stand lad caïd oued plaid end kid david alfred fjord');
  var P_SIL = ens('trop sirop galop drap sparadrap corp');
  var P_PRON = ens('cap stop slip top cep handicap ketchup hip hop gallup croup');
  var Z_PRON = ens('gaz quiz fez oz');
  var C_SIL = ens('blanc banc franc tabac estomac porc flanc tronc caoutchouc accroc croc escroc clerc jonc ajonc marc');
  var F_SIL = ens('clef cerf nerf');
  var L_SIL = ens('gentil fusil outil sourcil persil nombril saoul soûl cul');
  var ER_PRON = ens('mer fer ver hier cher fier amer hiver enfer super cancer laser hamster revolver poker cuiller ' +
    'éther cocker docker boxer starter joker leader bulldozer scooter master gangster polder jupiter lucifer ' +
    'esther peter walter cutter poster bunker hamburger reporter bitter');
  var G_PRON = ens('gong bang boomerang gang mustang slang pong ping');
  var SPECIAL = {
    'est': [1, 2], 'sept': [2], 'fils': [2], 'œufs': [2, 3], 'oeufs': [3, 4], 'bœufs': [3, 4], 'boeufs': [4, 5],
    'monsieur': [7], 'et': [1], 'aujourd': [6], 'tabacs': [4, 5]
  };
  var SON_SPECIAL = { 'les': 'é', 'des': 'é', 'mes': 'é', 'tes': 'é', 'ses': 'é', 'ces': 'é', 'et': 'é', 'est': 'ai' };

  // Mots en -ent qui ne sont pas des verbes (jamais muets)
  var ENT_NOMS = ens('souvent comment moment vraiment argent parent dent vent cent lent gent content présent absent ' +
    'président accident client serpent talent urgent agent sergent régent évident différent excellent ' +
    'intelligent prudent violent récent patient silent souvent fréquent éloquent conséquent');
  var CLITIQUES = ens('ne n se s me m te t nous vous le la les l lui leur y en');
  var DETERMINANTS_PL = ens('les des ces mes tes ses nos vos leurs plusieurs certains certaines quelques deux trois ' +
    'quatre cinq six sept huit neuf dix tous toutes');

  var V3PL = '<v3pl>';               // marqueur : le mot précédent était un verbe au pluriel
  var COORD = ens('et puis ou mais');
  function finPluriel(m) { return !!m && /[sx]$/.test(m) && m !== V3PL; }

  function verbe3pl(w, avant) {
    var n = w.length;
    if (n < 4 || !/ent$/.test(w)) return false;
    if (/(aient|oient|ouent|éent)$/.test(w)) return true;
    // On saute les petits mots entre le sujet et le verbe (ne, se, les, leur…)
    var j = avant.length - 1, sautes = 0;
    while (j >= 0 && CLITIQUES.has(avant[j]) && sautes < 4) { j--; sautes++; }
    var p = avant[j];
    if (p === 'ils' || p === 'elles') return true;
    // « ils dansent et chantent »
    if (COORD.has(p) && avant[j - 1] === V3PL) return true;
    if (ENT_NOMS.has(w) || (/ment$/.test(w) && n >= 7)) return false;
    // « Les (petits) oiseaux (qui) chantent »
    if (p === 'qui' && finPluriel(avant[j - 1])) return true;
    if (finPluriel(p)) {
      if (DETERMINANTS_PL.has(avant[j - 1])) return true;
      if (finPluriel(avant[j - 1]) && DETERMINANTS_PL.has(avant[j - 2])) return true;
    }
    return false;
  }

  /*
   * Lettres muettes en fin de mot.
   * Renvoie { muet: Set(indices), coeur: indice } : les graphèmes sont analysés
   * jusqu'à « coeur », puis les lettres muettes finales sont ajoutées une à une.
   */
  function muettesFinales(w, avant) {
    var n = w.length, m = new Set(), i;
    if (!n) return { muet: m, coeur: 0 };
    if (SPECIAL[w]) {
      SPECIAL[w].forEach(function (k) { m.add(k); });
      var min = n; m.forEach(function (k) { if (k < min) min = k; });
      return { muet: m, coeur: w === 'fils' ? n : min };
    }
    if (verbe3pl(w, avant)) {
      m.add(n - 3); m.add(n - 2); m.add(n - 1);
      return { muet: m, coeur: n - 2 };
    }
    var fin = n;
    var c = w[fin - 1];
    if (c === 's' && n > 1 && !S_PRON.has(w) && !/ss$/.test(w) && !(n <= 2 && w !== 'es')) {
      m.add(fin - 1); fin--;
    } else if (c === 'x' && n > 1 && !X_PRON.has(w)) {
      m.add(fin - 1); fin--;
    }
    if (fin > 0) {
      var base = w.slice(0, fin);
      c = base[fin - 1];
      var prec = base[fin - 2] || '';
      switch (c) {
        case 't':
          if (/ct$/.test(base)) {
            if (!CT_PRON.has(base)) { m.add(fin - 1); m.add(fin - 2); }
          } else if (!T_PRON.has(base) && base.length > 1) {
            m.add(fin - 1);
            if (prec === 'g' || (prec === 'p' && base !== 'sept')) m.add(fin - 2); // doigt, vingt, prompt
          }
          break;
        case 'd':
          if (!D_PRON.has(base) && base.length > 1) m.add(fin - 1);
          break;
        case 'p':
          if (!P_PRON.has(base) && (prec === 'm' || /oup$/.test(base) || P_SIL.has(base))) m.add(fin - 1);
          break;
        case 'z':
          if (!Z_PRON.has(base) && !/(zz|tz)$/.test(base) && base.length > 1) m.add(fin - 1);
          break;
        case 'r':
          if (/er$/.test(base) && base.length >= 4 && !ER_PRON.has(base)) m.add(fin - 1);
          break;
        case 'c':
          if (C_SIL.has(base)) m.add(fin - 1);
          break;
        case 'f':
          if (F_SIL.has(base)) m.add(fin - 1);
          break;
        case 'l':
          if (L_SIL.has(base)) m.add(fin - 1);
          break;
        case 'g':
          if (/oing$/.test(base)) m.add(fin - 1);
          else if (/ing$/.test(base)) { /* parking, camping : prononcé */ }
          else if (/[nr]g$/.test(base) && !G_PRON.has(base)) m.add(fin - 1);
          break;
        case 'b':
          if (base === 'plomb' || base === 'aplomb') m.add(fin - 1);
          break;
        case 'h':
          if (base.length > 1 && !/(ch|sh|ph|th)$/.test(base)) m.add(fin - 1);
          break;
      }
    }
    var coeur = n;
    for (i = n - 1; i >= 0 && m.has(i); i--) coeur = i;
    return { muet: m, coeur: coeur };
  }

  // n/m nasal ? (bon, temps, pain) — pas devant voyelle, n, m ou h
  function nasalOK(w, pos) {
    if (pos >= w.length) return true;
    var c = w[pos];
    return !estVoy(c) && c !== 'n' && c !== 'm' && c !== 'h';
  }

  // l mouillé : « ail », « eil »… en fin de mot ou devant consonne
  function lFinal(w, pos) {
    if (w[pos] !== 'l') return false;
    var c = w[pos + 1];
    return !c || (!estVoy(c) && c !== 'l');
  }

  function sonNasal(dig, w, i, prec) {
    var a = dig[0];
    if (a === 'o') return 'on';
    if (a === 'i' || a === 'y' || a === 'u') return 'in';
    // en / em après i, é, y : bien, européen, moyen
    if (a === 'e' && prec && (prec.t === 'i' || prec.t === 'é' || prec.t === 'y')) {
      var suite = w.slice(i);
      if (/^en(t|ts|ce|ces)$/.test(suite) && !/(vient|vients|tient|tients)$/.test(w) || /^(patient|quotient|impatient)/.test(w)) return 'an';
      return 'in';
    }
    return 'an';
  }

  var C_PALATAL = 'eiyéèêë';

  /* Découpe en graphèmes de w (minuscules) jusqu'à « coeur » ; la suite est ajoutée lettre par lettre. */
  function graphemes(w, coeur, motEntier) {
    var g = [], i = 0, n = coeur;
    function prec() { return g.length ? g[g.length - 1] : null; }
    function ajout(len, k, son) { g.push({ d: i, f: i + len, k: k, t: w.substr(i, len), son: son || null }); i += len; }
    while (i < n) {
      var c = w[i], s2 = w.substr(i, 2), s3 = w.substr(i, 3), s4 = w.substr(i, 4), s5 = w.substr(i, 5);
      if (s2.length === 2 && i + 2 > n) s2 = '';
      if (i + 3 > n) s3 = '';
      if (i + 4 > n) s4 = '';
      if (i + 5 > n) s5 = '';
      var p = prec();
      var yConsonne = c === 'y' && ((i === 0 && estVoy(w[1])) || (i > 0 && estVoy(w[i - 1]) && estVoy(w[i + 1]) && i + 1 < n));

      if (estVoy(c) && !yConsonne) {
        if (s3 === 'eau') { ajout(3, 'V', 'o'); continue; }
        if (s3 === 'oeu') { ajout(3, 'V', 'eu'); continue; }
        if (s2 === 'œu') { ajout(2, 'V', 'eu'); continue; }
        // familles du « l mouillé »
        if ((s5 === 'euill' || s5 === 'ouill') && estVoy(w[i + 5])) { ajout(3, 'V', 'ill'); continue; }
        if ((s4 === 'euil' || s4 === 'ouil') && lFinal(w, i + 3)) { ajout(4, 'V', 'ill'); continue; }
        if (s5 === 'ueill' && p && p.t === 'c' && estVoy(w[i + 5])) { ajout(3, 'V', 'ill'); continue; }
        if (s4 === 'ueil' && p && (p.t === 'c' || p.t === 'gu') && lFinal(w, i + 3)) { ajout(4, 'V', 'ill'); continue; }
        if (s3 === 'œil') { ajout(3, 'V', 'ill'); continue; }
        if ((s4 === 'aill' || s4 === 'eill') && estVoy(w[i + 4])) { ajout(2, 'V', 'ill'); continue; }
        if ((s3 === 'ail' || s3 === 'eil') && lFinal(w, i + 2)) { ajout(3, 'V', 'ill'); continue; }
        // nasales à trois lettres
        if ((s3 === 'ain' || s3 === 'aim' || s3 === 'ein' || s3 === 'eim' || s3 === 'oin') && nasalOK(w, i + 3)) {
          ajout(3, 'V', s3 === 'oin' ? 'oin' : 'in'); continue;
        }
        if (s2 === 'ou' || s2 === 'où' || s2 === 'oû') { ajout(2, 'V', 'ou'); continue; }
        if (s2 === 'oi' || s2 === 'oî') { ajout(2, 'V', 'oi'); continue; }
        if (s2 === 'au') { ajout(2, 'V', 'o'); continue; }
        if (s2 === 'ai' || s2 === 'aî' || s2 === 'ei') { ajout(2, 'V', 'ai'); continue; }
        if (s2 === 'eu' || s2 === 'eû') { ajout(2, 'V', 'eu'); continue; }
        if (c === 'œ') { ajout(1, 'V', 'eu'); continue; }
        // ennui, emmener
        if (i === 0 && (s3 === 'enn' || s3 === 'emm') && motEntier !== 'ennemi' && motEntier !== 'ennemis') {
          ajout(2, 'V', 'an'); continue;
        }
        if (s2 && /^(an|am|en|em|in|im|on|om|un|um|yn|ym)$/.test(s2) && nasalOK(w, i + 2)) {
          ajout(2, 'V', sonNasal(s2, w, i, p)); continue;
        }
        ajout(1, 'V', null);
        continue;
      }

      // Consonnes
      if (s3 === 'sch') { ajout(3, 'C', 'ch'); continue; }
      if (s2 === 'ch' || s2 === 'sh') { ajout(2, 'C', 'ch'); continue; }
      if (s2 === 'ph') { ajout(2, 'C', 'ph'); continue; }
      if (s2 === 'th' || s2 === 'gh') { ajout(2, 'C', null); continue; }
      if (s2 === 'gn') { ajout(2, 'C', 'gn'); continue; }
      if (s2 === 'qu') { ajout(2, 'C', 'qu'); continue; }
      if (s2 === 'gu' && i + 2 < n && 'eiyéèê'.indexOf(w[i + 2]) >= 0) { ajout(2, 'C', 'gu'); continue; }
      if (s2 === 'ge' && i + 2 < n && 'aoâôu'.indexOf(w[i + 2]) >= 0) { ajout(2, 'C', 'ge'); continue; }
      if (s2 === 'ck') { ajout(2, 'C', null); continue; }
      if (s2 === 'll' && p && p.k === 'V' && (p.son === 'ill' || (p.t === 'i' && p.d > 0 && !ILL_IL.has(motEntier)))) {
        if (p.t === 'i') p.son = 'ill';
        ajout(2, 'C', 'ill'); continue;
      }
      if (c === 'y') { ajout(1, 'C', 'ill'); continue; }
      if (c === 'ç') { ajout(1, 'C', 'c-doux'); continue; }
      if (c === 'c' && i + 1 < n && C_PALATAL.indexOf(w[i + 1]) >= 0) { ajout(1, 'C', 'c-doux'); continue; }
      if (c === 'g' && i + 1 < n && C_PALATAL.indexOf(w[i + 1]) >= 0) { ajout(1, 'C', 'g-doux'); continue; }
      ajout(1, 'C', null);
    }
    // Lettres muettes finales, une par une
    for (; i < w.length;) {
      var l = w[i];
      g.push({ d: i, f: i + 1, k: estVoy(l) ? 'V' : 'C', t: l, son: null });
      i++;
    }
    return g;
  }

  var LIQUIDE_AVANT = ens('b c d f g k p t v ch ph th');
  function inseparables(a, b) {
    return (b.t === 'l' || b.t === 'r') && LIQUIDE_AVANT.has(a.t) && !(a.t === 'd' && b.t === 'l');
  }

  /*
   * Analyse d'un mot.
   *   mot    : le mot tel qu'il est écrit (majuscules conservées)
   *   avant  : mots précédents de la phrase, en minuscules (pour « ils chantent »)
   * Renvoie { syllabes: [{d, f}], graphemes: [{d, f, k, t, son, muet, ef}] }
   */
  function analyser(mot, avant) {
    avant = avant || [];
    var w = mot.toLowerCase();
    if (w.length !== mot.length) return { syllabes: [{ d: 0, f: mot.length }], graphemes: [] };
    var mf = muettesFinales(w, avant);
    var g = graphemes(w, mf.coeur, w);

    // Lettres muettes
    g.forEach(function (x) {
      var tout = true;
      for (var k = x.d; k < x.f; k++) if (!mf.muet.has(k)) { tout = false; break; }
      if (tout && x.f > x.d && mf.muet.size) x.muet = true;
      if (x.t === 'h') x.muet = true;
    });
    if (SON_SPECIAL[w]) { for (var q = 0; q < g.length; q++) if (g[q].k === 'V') { g[q].son = SON_SPECIAL[w]; break; } }

    var noyaux = [];
    g.forEach(function (x, k) { if (x.k === 'V' && !(x.muet && x.t !== 'e')) noyaux.push(k); });

    // e final caduc (table, tables, ils chantent) — seulement si le mot a une autre voyelle
    if (noyaux.length >= 2) {
      var dern = g[noyaux[noyaux.length - 1]];
      if (dern.t === 'e') {
        var reste = w.slice(dern.f);
        var verbal = mf.muet.has(dern.d);
        if (reste === '' || reste === 's' || verbal) dern.ef = true;
      }
    }

    // Coupes entre noyaux
    var coupes = [];
    for (var a = 0; a < noyaux.length - 1; a++) {
      var ia = noyaux[a], ib = noyaux[a + 1], nb = ib - ia - 1, s;
      var A = g[ia], B = g[ib];
      if (nb === 0) {
        if (B.ef) continue;                                     // joue, idée, pluie
        if ((A.t === 'u' || A.t === 'ou') && B.t[0] === 'i') continue;   // nuit, oui, pingouin
        if ((A.t === 'i' || A.t === 'y') && !A.son) {
          var c1 = g[ia - 1], c0 = g[ia - 2];
          var apresGroupe = c1 && c0 && c1.k === 'C' && c0.k === 'C' && inseparables(c0, c1);
          if (!apresGroupe && ia > 0) continue;                // pied, avion, ciel
        }
        s = ib;
      } else if (nb === 1) {
        s = ia + 1;
      } else if (nb === 2) {
        s = inseparables(g[ia + 1], g[ia + 2]) ? ia + 1 : ia + 2;
      } else {
        s = inseparables(g[ib - 2], g[ib - 1]) ? ib - 2 : ib - 1;
      }
      coupes.push(s);
    }

    var syllabes = [], debut = 0;
    coupes.forEach(function (s) { syllabes.push({ d: g[debut].d, f: g[s].d }); debut = s; });
    syllabes.push({ d: g.length ? g[debut].d : 0, f: w.length });
    if (!noyaux.length) syllabes = [{ d: 0, f: w.length }];
    return { syllabes: syllabes, graphemes: g, v3pl: verbe3pl(w, avant) };
  }

  var ELISIONS = ens("l d j m t s c n qu jusqu lorsqu puisqu presqu quelqu");
  var RE_MOT = /[A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]+/g;

  /*
   * Découpe un texte en segments : { type: 'mot' | 'elision' | 'autre', texte, analyse? }
   * Le contexte (mots précédents) est remis à zéro à chaque fin de phrase.
   */
  function segmenter(texte, contexte) {
    var segs = [], avant = contexte ? contexte.slice(-4) : [], dernier = 0, m;
    RE_MOT.lastIndex = 0;
    while ((m = RE_MOT.exec(texte))) {
      var mot = m[0], debut = m.index;
      if (debut > dernier) {
        var entre = texte.slice(dernier, debut);
        segs.push({ type: 'autre', texte: entre });
        if (/[.!?;:]/.test(entre)) avant = [];
      }
      var suivant = texte[debut + mot.length];
      var lw = mot.toLowerCase();
      if ((suivant === "'" || suivant === '’') && ELISIONS.has(lw)) {
        segs.push({ type: 'elision', texte: mot + suivant });
        dernier = debut + mot.length + 1;
        RE_MOT.lastIndex = dernier;
        avant.push(lw);
        continue;
      }
      // Sigles en capitales (SNCF, CP) : laissés tels quels
      if (mot.length >= 2 && mot.length <= 4 && mot === mot.toUpperCase() && mot !== mot.toLowerCase()) {
        segs.push({ type: 'autre', texte: mot });
      } else {
        var an = analyser(mot, avant);
        segs.push({ type: 'mot', texte: mot, analyse: an });
        if (an.v3pl) lw = V3PL;
      }
      avant.push(lw);
      if (avant.length > 6) avant.shift();
      dernier = debut + mot.length;
    }
    if (dernier < texte.length) segs.push({ type: 'autre', texte: texte.slice(dernier) });
    return segs;
  }

  // Aide pour les tests : « papillon » → « pa-pi-llon »
  function enSyllabes(mot, avant) {
    var a = analyser(mot, avant);
    return a.syllabes.map(function (s) { return mot.slice(s.d, s.f); }).join('-');
  }
  function lettresMuettes(mot, avant) {
    var a = analyser(mot, avant), r = '';
    a.graphemes.forEach(function (x) { if (x.muet) r += mot.slice(x.d, x.f); });
    return r;
  }

  var api = { V3PL: V3PL, analyser: analyser, segmenter: segmenter, enSyllabes: enSyllabes, lettresMuettes: lettresMuettes };
  racine.ArcSyllabes = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof self !== 'undefined' ? self : globalThis);
