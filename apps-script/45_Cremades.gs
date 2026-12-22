/**
 * LES CREMADES — el dia es tanca sol.
 *
 * PER QUÈ. Copiar cada vespre la xifra del rellotge és la feina que es deixa
 * de fer, i sense ella no hi ha balanç. Intervals.icu no diu que rebi de
 * Huawei les calories del dia, però sí els passos: amb els passos, els
 * entrenaments i el pes se'n pot treure una estimació.
 *
 * COM ES CALCULA
 *   cremades = base del dia + passos + entrenaments
 *   · La BASE s'aprèn dels dies que vas escriure la xifra del rellotge: és el
 *     que en queda un cop trets els passos i els entrenaments (la mediana).
 *     Així l'estimació s'assembla al TEU rellotge i no a una taula.
 *   · Si encara no hi ha prou dies per aprendre-la, 1,1 kcal per quilo i hora.
 *   · Passos: 0,5 kcal per quilo i quilòmetre, amb passes de 75 cm. Els que ja
 *     són dins d'una sortida no es compten dues vegades.
 *   · Entrenaments: les seves kcal, menys el que hauries cremat igualment.
 *
 * QUATRE REGLES
 *   1. MANA EL QUE ESCRIUS TU. Una xifra teva no es toca mai.
 *   2. Es desa amb `origen` «estimat», i la pantalla ho diu.
 *   3. SENSE PASSOS NO S'ESTIMA. Un dia que el rellotge no ha enviat res no
 *      és un dia de zero passos: et queda l'avís del vespre, com sempre.
 *   4. El dia d'avui no s'estima fins a les nou del vespre: al matí, el
 *      balanç diria que vas de dèficit perquè encara no has dinat.
 *
 * LES PROPIETATS DE L'SCRIPT: `INTERVALS_CLAU` (la mateixa que a El cos) i
 * `ID_FULL_COS` (l'adreça o l'identificador del full d'El cos, que aquí només
 * es llegeix). Si en falta una, no s'estima res i tot segueix com abans.
 */

var PROP_INTERVALS = 'INTERVALS_CLAU';
var PROP_FULL_COS = 'ID_FULL_COS';

var Cremades = (function () {

  var DIES_ENRERE = 3;       // els passos arriben tard: els últims dies es repassen
  /* UN ANY, i no quatre mesos: amb el teu rellotge copiat només de tant en
     tant, una finestra curta es quedava sense dies i l'estimació queia de cop
     quatre-centes kcal, que és el que li falta a la base general. */
  var DIES_APRENDRE = 365;
  var MINIM_APRENDRE = 5;
  var HORA_AVUI = 21;
  var KM_PER_PAS = 0.00075;

  function num_(v) {
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : 0;
  }

  function prop_(nom) {
    return String(PropertiesService.getScriptProperties().getProperty(nom) || '').trim();
  }

  /** Què falta per poder estimar, o null si hi és tot. */
  function falta() {
    var f = [PROP_INTERVALS, PROP_FULL_COS].filter(function (n) { return !prop_(n); });
    return f.length ? 'Falta ' + f.join(' i ') + ' a Propietats de l\'script.' : null;
  }

  // ------------------------------------------------------------------ fonts

  /** Els passos de cada dia: {'2026-12-21': 8123}. */
  function passos_(desde, fins) {
    var r = UrlFetchApp.fetch('https://intervals.icu/api/v1/athlete/0/wellness?oldest=' +
                              desde + '&newest=' + fins, {
      headers: { Authorization: 'Basic ' + Utilities.base64Encode('API_KEY:' + prop_(PROP_INTERVALS)),
                 Accept: 'application/json' },
      muteHttpExceptions: true
    });
    var codi = r.getResponseCode();
    if (codi === 401 || codi === 403) throw new Error('Intervals.icu no accepta la clau (' + codi + ').');
    if (codi !== 200) throw new Error('Intervals.icu ha respost ' + codi + '.');
    var m = {};
    (Utils.desJson(r.getContentText(), null) || []).forEach(function (d) {
      if (d && d.id && num_(d.steps) > 0) m[String(d.id)] = num_(d.steps);
    });
    return m;
  }

  /** Les files d'una pestanya d'El cos que tenen dia. Només es llegeix. */
  function filesCos_(ss, nom) {
    var full = ss.getSheetByName(nom);
    if (!full) throw new Error('Al full d\'El cos no hi ha la pestanya «' + nom + '».');
    var v = full.getDataRange().getValues();
    var cap = v[0].map(String);
    return v.slice(1).map(function (fila) {
      var o = {};
      cap.forEach(function (c, i) { o[c] = fila[i]; });
      /* Segons com estigui formatada la cel·la, arriba com a text o com a data. */
      o.data = o.data && typeof o.data.getTime === 'function' ? Utils.aText(o.data) : String(o.data);
      return o;
    }).filter(function (o) { return /^\d{4}-\d{2}-\d{2}$/.test(o.data); });
  }

  function cos_() {
    var posat = prop_(PROP_FULL_COS);
    var m = /\/d\/([\w-]+)/.exec(posat);
    var ss = SpreadsheetApp.openById(m ? m[1] : posat);
    var sessions = {};
    filesCos_(ss, 'Entrenaments').forEach(function (s) {
      (sessions[s.data] = sessions[s.data] || []).push(s);
    });
    var pesos = filesCos_(ss, 'Seguiment').filter(function (p) { return num_(p.pes) > 0; })
      .map(function (p) { return { data: p.data, pes: num_(p.pes) }; })
      .sort(function (a, b) { return a.data < b.data ? -1 : 1; });
    return { sessions: sessions, pesos: pesos };
  }

  // ----------------------------------------------------------------- càlcul

  /** El pes d'aquell dia: l'últim control que hi havia, o el primer de tots. */
  function pesDe_(pesos, data) {
    var p = pesos.length ? pesos[0].pes : 0;
    pesos.forEach(function (x) { if (x.data <= data) p = x.pes; });
    return p;
  }

  /** El que s'ha mogut: passos i entrenaments, sense la base. */
  function moviment(passos, sessions, pes) {
    var kcal = 0, passosFora = passos;
    (sessions || []).forEach(function (s) {
      var km = num_(s.km), hores = num_(s.minuts) / 60;
      var brut = num_(s.kcal);
      if (brut > 0) kcal += Math.max(0, brut - pes * hores);
      else if (s.mena === 'trail' && km > 0) kcal += pes * (km + num_(s.desnivell) / 100);
      else kcal += pes * hores * 4;
      if (s.mena === 'trail') passosFora -= km / KM_PER_PAS;
    });
    return kcal + Math.max(0, passosFora) * KM_PER_PAS * 0.5 * pes;
  }

  function mediana_(l) {
    var o = l.slice().sort(function (a, b) { return a - b; }), m = Math.floor(o.length / 2);
    return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2;
  }

  /** La base per quilo, apresa dels dies amb la xifra del rellotge. */
  function aprenBase(reals, passos, cos) {
    var bases = [];
    Object.keys(reals).forEach(function (d) {
      var pes = pesDe_(cos.pesos, d);
      if (!passos[d] || !pes) return;
      var b = (reals[d] - moviment(passos[d], cos.sessions[d], pes)) / pes;
      /* Fora d'aquí no és un cos, és un dit de més o un dia a mitges. */
      if (b >= 15 && b <= 45) bases.push(b);
    });
    return bases.length >= MINIM_APRENDRE
      ? { perQuilo: mediana_(bases), dies: bases.length }
      : { perQuilo: 26.4, dies: 0 };
  }

  function estima(data, passos, cos, base) {
    var pes = pesDe_(cos.pesos, data);
    if (!passos[data] || !pes) return null;
    return Math.round((base.perQuilo * pes + moviment(passos[data], cos.sessions[data], pes)) / 10) * 10;
  }

  // ----------------------------------------------------------------- públic

  function esReal_(f) { return f.origen !== 'estimat' && num_(f.activitat) > 0; }

  /** Tot el que cal per estimar. No escriu res. */
  function prepara() {
    var avui = Utils.avui(), desde = Utils.sumaDies(avui, -DIES_APRENDRE);
    var reals = {};
    Dades.llegeix('NutricioDies').forEach(function (f) {
      if (String(f.data) >= desde && String(f.data) < avui && esReal_(f)) reals[String(f.data)] = num_(f.activitat);
    });
    var passos = passos_(desde, avui), cos = cos_();
    return { reals: reals, passos: passos, cos: cos, base: aprenBase(reals, passos, cos) };
  }

  /** Omple els últims dies que tenen menjar apuntat i no tenen la teva xifra. */
  function fes() {
    var motiu = falta();
    if (motiu) return { omplerts: 0, motiu: motiu };

    var avui = Utils.avui();
    var hora = Number(Utilities.formatDate(new Date(), Config.zonaHoraria(), 'H'));
    var dies = Utils.rangDates(Utils.sumaDies(avui, -DIES_ENRERE), avui)
      .filter(function (d) { return d !== avui || hora >= HORA_AVUI; });

    var ambMenjar = {}, files = {};
    Dades.llegeix('Ingestes').forEach(function (f) { if (!f.esborrat_el) ambMenjar[String(f.data)] = true; });
    Dades.llegeix('NutricioDies').forEach(function (f) { files[String(f.data)] = f; });
    dies = dies.filter(function (d) { return ambMenjar[d] && !(files[d] && esReal_(files[d])); });
    if (!dies.length) return { omplerts: 0, motiu: 'no hi ha cap dia per omplir' };

    var p = prepara(), omplerts = 0;
    dies.forEach(function (d) {
      var kcal = estima(d, p.passos, p.cos, p.base);
      if (kcal === null) return;
      if (files[d] && files[d].origen === 'estimat' && num_(files[d].activitat) === kcal) return;
      if (Nutricio.desaEstimada(d, kcal)) omplerts++;
    });
    return { omplerts: omplerts, motiu: '' };
  }

  return { falta: falta, moviment: moviment, aprenBase: aprenBase, estima: estima,
           prepara: prepara, fes: fes };
})();

/** Per als automatismes: si falla ho apunta, però no s'endú el que ve darrere. */
function ompleCremades_() {
  try {
    var r = Cremades.fes();
    if (r.omplerts) Log.info('cremades', 'Dies omplerts: ' + r.omplerts);
  } catch (err) {
    Log.avis('cremades', 'No s\'han pogut estimar: ' + err.message);
  }
}

/**
 * PROVA — executa-la després de posar les dues propietats. NO ESCRIU RES.
 * Posa de costat el que deia el rellotge i el que hauria dit l'estimació.
 */
function provaCremades() {
  var l = ['=== LES CREMADES, SOLES ==='];
  var motiu = Cremades.falta();
  if (motiu) {
    l.push('  ✗ ' + motiu);
  } else {
    var p = Cremades.prepara();
    l.push('Dies amb passos: ' + Object.keys(p.passos).length + ' · controls de pes: ' + p.cos.pesos.length);
    l.push(p.base.dies ? 'Base apresa de ' + p.base.dies + ' dies del teu rellotge.'
                       : 'Encara no hi ha prou dies del rellotge per aprendre la base: es fa servir la general.');
    var errors = [];
    Object.keys(p.reals).sort().forEach(function (d) {
      /* Cada dia s'estima SENSE ell mateix: si no, seria fer trampa. */
      var altres = {};
      for (var k in p.reals) if (k !== d) altres[k] = p.reals[k];
      var e = Cremades.estima(d, p.passos, p.cos, Cremades.aprenBase(altres, p.passos, p.cos));
      if (e === null) return;
      errors.push(Math.abs(e - p.reals[d]));
      l.push('  ' + d + ' · rellotge ' + Math.round(p.reals[d]) + ' · estimat ' + e);
    });
    if (errors.length) {
      l.push('Diferència mitjana: ' +
             Math.round(errors.reduce(function (a, b) { return a + b; }, 0) / errors.length) + ' kcal.');
    } else {
      l.push('Cap dia té alhora la xifra del rellotge i els passos: no es pot comparar.');
    }
  }
  l.push('', 'No s\'ha escrit res.');
  var text = l.join('\n');
  Logger.log(text);
  return text;
}
