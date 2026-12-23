/**
 * JEFE — MÒDUL · Nutrició
 *
 * Ve de FitFat, que vivia sola amb les dades a `localStorage` d'un sol mòbil.
 * Cap línia del nucli s'ha tocat per afegir aquest fitxer.
 *
 * QUÈ CANVIA I QUÈ NO
 *   Els càlculs són EXACTAMENT els de FitFat. Si el número que surt aquí no
 *   coincideix amb el de l'app d'abans, és un error, no una millora.
 *   El que canvia és on viuen les dades: al full de càlcul, no al telèfon.
 *
 * DECISIONS DE CÀLCUL (les de FitFat, escrites perquè no es perdin)
 *
 *   1. Les cremades són EL QUE ESCRIU EN POL i, si no hi escriu res, una
 *      estimació marcada com a tal (vegeu 45_Cremades.gs). FitFat hi sumava un
 *      metabolisme basal calculat amb Mifflin–St Jeor, però ell ja entra el
 *      total del dia que li dona el rellotge. Sumar-hi un basal el comptaria
 *      dues vegades. El càlcul s'ha tret, no amagat.
 *
 *   2. El dia no es tanca fins que hi ha cremades introduïdes. Sense
 *      cremades no hi ha balanç: un dia en blanc no és un dia de dèficit zero.
 *
 *   3. Balanç = cremades − ingerides. POSITIU vol dir dèficit.
 *
 *   4. Cada ingesta desa les kcal i proteïnes per 100 g del moment. Si demà
 *      corregeixes la fitxa d'un aliment, l'històric no es mou. Ha de ser així:
 *      el que vas menjar dimarts no canvia perquè avui rectifiquis una etiqueta.
 *
 *   5. RES S'ESBORRA. Treure un aliment del dia li posa data a `esborrat_el`
 *      i deixa de comptar. La fila es queda.
 */
function MODUL_NUTRICIO() {
  return {
    id: 'nutricio',
    nom: 'Nutrició',
    icona: 'nutricio',
    ordre: 20,
    versioEsquema: 1,

    fulls: [
      {
        nom: 'Aliments',
        columnes: [
          { nom: 'id',              tipus: 'text' },
          { nom: 'nom',             tipus: 'text' },
          { nom: 'kcal100',         tipus: 'num'  },
          { nom: 'prot100',         tipus: 'num'  },
          { nom: 'esborrat_el',     tipus: 'iso'  },
          { nom: 'creat_el',        tipus: 'iso'  },
          { nom: 'actualitzat_el',  tipus: 'iso'  }
        ]
      },
      {
        nom: 'Ingestes',
        columnes: [
          { nom: 'id',              tipus: 'text' },
          { nom: 'data',            tipus: 'data' },
          { nom: 'apat',            tipus: 'text', valors: ['dinar', 'berenar', 'sopar'] },
          { nom: 'nom',             tipus: 'text' },
          { nom: 'grams',           tipus: 'num'  },
          { nom: 'kcal100',         tipus: 'num'  },
          { nom: 'prot100',         tipus: 'num'  },
          { nom: 'origen',          tipus: 'text', valors: ['app', 'fitfat', 'conversa', 'foto'] },
          { nom: 'esborrat_el',     tipus: 'iso'  },
          { nom: 'creat_el',        tipus: 'iso'  },
          { nom: 'actualitzat_el',  tipus: 'iso'  }
        ]
      },
      {
        nom: 'NutricioDies',
        columnes: [
          { nom: 'id',              tipus: 'text' },
          { nom: 'data',            tipus: 'data' },
          { nom: 'activitat',       tipus: 'num'  },
          { nom: 'origen',          tipus: 'text', valors: ['app', 'fitfat', 'conversa', 'estimat'] },
          { nom: 'creat_el',        tipus: 'iso'  },
          { nom: 'actualitzat_el',  tipus: 'iso'  }
        ]
      }
    ],

    accions: {
      /* Tot el que necessita una pantalla, en una sola crida. Cada petició a
         Apps Script costa 1,2 s abans de fer res i mig segon més per obrir el
         full; demanar el dia, els aliments i els objectius per separat volia
         dir obrir-lo tres vegades. */
      /* Desada: porta el dia, la taula d'aliments i els objectius. Apuntar
         qualsevol cosa la tomba tota sola. */
      pantalla:       function (p) {
        return Memoria.recorda('nutricio', 'pantalla:' + (p.periode || 'dia') + ':' + (p.data || ''),
                               function () { return Nutricio.pantalla(p); });
      },
      dia:            function (p) { return Nutricio.dia(p.data || Utils.avui()); },
      setmana:        function (p) { return Nutricio.periode(p.data || Utils.avui(), 'setmana'); },
      mes:            function (p) { return Nutricio.periode(p.data || Utils.avui(), 'mes'); },
      afegeix:        function (p) { return Nutricio.afegeix(p); },
      /* La foto viatja en base64 i, si alguna cosa falla, el registre d'errors
         desa els paràmetres de la petició: sense treure-la abans, cada error
         ompliria una cel·la del full amb dos-cents mil caràcters. */
      llegeixFoto:    function (p) {
        try { return Nutricio.llegeixFoto(p); } finally { p.imatge = '[foto]'; }
      },
      afegeixPlat:    function (p) { return Nutricio.afegeixPlat(p); },
      treu:           function (p) { return Nutricio.treu(p.id); },
      activitat:      function (p) { return Nutricio.desaActivitat(p.data, p.kcal); },
      aliments:       function ()  { return Nutricio.aliments(); },
      desaAliment:    function (p) { return Nutricio.desaAliment(p); },
      treuAliment:    function (p) { return Nutricio.treuAliment(p.id); },
      ajustos:        function ()  { return Nutricio.ajustos(); },
      desaAjustos:    function (p) { return Nutricio.desaAjustos(p); },
      importaFitFat:  function (p) { return Nutricio.importaFitFat(p.dades, p.simulacio); }
    },

    resumInici: function () {
      var d = Nutricio.dia(Utils.avui());
      var falta = d.objectius.proteina > 0 ? Math.max(0, d.objectius.proteina - d.totals.proteina) : 0;
      return {
        etiqueta: falta > 0 ? 'Proteïna pendent' : 'Proteïna al dia',
        valor: falta > 0 ? Math.round(falta) + ' g' : Math.round(d.totals.proteina) + ' g',
        urgent: falta > 0,
        accio: 'nutricio'
      };
    },

    elDia: function (data) {
      var d = Nutricio.dia(data);
      if (!d.totals.ingerides && !d.teCremades) return null;

      var coses = [{ text: Math.round(d.totals.ingerides) + ' kcal · ' +
                           Nutricio.r1(d.totals.proteina) + ' g de proteïna',
                     menut: d.objectius.proteina > 0
                       ? 'objectiu ' + d.objectius.proteina + ' g' : '' }];
      coses.push(d.teCremades
        ? { text: d.verdicte.text, menut: 'cremades ' + Math.round(d.cremades) + (d.estimades ? ' (estimades)' : ''), fet: true }
        : { text: d.falta ? 'Falta apuntar ' + d.falta : 'Falten les calories cremades', menut: 'sense això no hi ha balanç',
            urgent: true });
      return { titol: 'Nutrició', urgent: !d.teCremades, accio: 'nutricio', coses: coses };
    },

    resumPeriode: function (desde, fins) { return Nutricio.resumPeriode(desde, fins); },

    /* Aquí l'absència SÍ que vol dir «no ho sé»: un dia sense apuntar res no
       és un dia de zero calories. Per això només hi van els dies apuntats, i
       es demanen quatre per setmana perquè la setmana compti. */
    seriesDiaries: function (desde, fins) { return Nutricio.seriesDiaries(desde, fins); },

    /**
     * ELS DIES QUE NO HAS APUNTAT RES.
     *
     * No és per renyar: un registre que es deixa dos dies no es reprèn mai, i
     * quan tornes a obrir-lo has perdut la comparació que el feia servir per a
     * res. Tres dies és el punt on encara es recupera.
     */
    senyals: function () { return Nutricio.senyals(); },

    contextIA: function () {
      var d = Nutricio.dia(Utils.avui());
      if (!d.totals.ingerides && !d.teCremades) return 'Nutrició: avui encara no hi ha res apuntat.';

      var l = ['Nutrició d\'avui (' + d.data + '):'];
      l.push('- Ingerides: ' + Math.round(d.totals.ingerides) + ' kcal');
      l.push('- Proteïna: ' + Nutricio.r1(d.totals.proteina) + ' g' +
             (d.objectius.proteina > 0 ? ' (objectiu ' + d.objectius.proteina + ' g)' : ''));
      if (d.teCremades) {
        l.push('- Cremades: ' + Math.round(d.cremades) + ' kcal' + (d.estimades ? ' (estimades)' : ''));
        l.push('- Balanç: ' + d.verdicte.text);
      } else {
        l.push(d.falta ? '- Falta apuntar ' + d.falta + ', o sigui que el dia no es pot tancar.'
          : '- Encara no has introduït l\'activitat del rellotge, o sigui que el dia no es pot tancar.');
      }
      return l.join('\n');
    },

    einesIA: [{
      nom: 'consulta_nutricio',
      descripcio: 'Calories i proteïnes de l\'usuari en un dia concret o en un rang de dates. ' +
                  'Retorna ingerides, cremades, balanç i proteïna, amb el detall dels àpats ' +
                  'si es demana un sol dia.',
      esquema: {
        type: 'object',
        properties: {
          data:  { type: 'string', description: 'Dia concret AAAA-MM-DD. Si s\'omet i no hi ha rang, avui.' },
          desde: { type: 'string', description: 'Data inicial AAAA-MM-DD' },
          fins:  { type: 'string', description: 'Data final AAAA-MM-DD' }
        }
      },
      executa: function (a) { return Nutricio.consultaIA(a); }
    }, {
      nom: 'registra_ingesta',
      descripcio: 'Apunta un aliment a un àpat. Si l\'aliment és a la llista guardada de l\'usuari, ' +
                  'no cal donar kcal ni proteïnes: es fan servir les seves. ' +
                  'NO s\'executa directament: genera una proposta que en Pol ha de confirmar.',
      escriu: true,
      esquema: {
        type: 'object',
        properties: {
          aliment: { type: 'string', description: 'Nom de l\'aliment' },
          grams:   { type: 'number', description: 'Quantitat en grams' },
          apat:    { type: 'string', description: 'dinar, berenar o sopar' },
          data:    { type: 'string', description: 'Data AAAA-MM-DD. Si s\'omet, avui.' },
          kcal100: { type: 'number', description: 'kcal per 100 g. Només si l\'aliment no és a la llista.' },
          prot100: { type: 'number', description: 'Proteïnes per 100 g. Només si l\'aliment no és a la llista.' }
        },
        required: ['aliment', 'grams']
      },
      etiqueta: function (a) {
        return 'Apuntar ' + (a.grams || '?') + ' g de «' + (a.aliment || '?') + '»' +
               (a.apat ? ' al ' + a.apat : '') + (a.data ? ' del ' + a.data : ' d\'avui');
      },
      executa: function (a) { return Nutricio.registraPerNom(a); }
    }, {
      nom: 'registra_cremades',
      descripcio: 'Anota les calories cremades del dia, les que dona el rellotge. És el que ' +
                  'tanca el dia i permet calcular el balanç. NO s\'executa directament.',
      escriu: true,
      esquema: {
        type: 'object',
        properties: {
          kcal: { type: 'number', description: 'Calories cremades en total aquell dia' },
          data: { type: 'string', description: 'Data AAAA-MM-DD. Si s\'omet, avui.' }
        },
        required: ['kcal']
      },
      etiqueta: function (a) {
        return 'Anotar ' + Math.round(a.kcal || 0) + ' kcal cremades' +
               (a.data ? ' el ' + a.data : ' avui');
      },
      executa: function (a) { return Nutricio.cremadesPerNom(a); }
    }, {
      nom: 'treu_ingesta',
      descripcio: 'Treu un aliment que has apuntat. S\'identifica pel nom. ' +
                  'NO s\'executa directament: genera una proposta a confirmar.',
      escriu: true,
      esquema: {
        type: 'object',
        properties: {
          aliment: { type: 'string', description: 'Nom de l\'aliment apuntat' },
          data:    { type: 'string', description: 'Data AAAA-MM-DD. Si s\'omet, avui.' }
        },
        required: ['aliment']
      },
      etiqueta: function (a) {
        return 'TREURE «' + (a.aliment || '?') + '»' + (a.data ? ' del ' + a.data : ' d\'avui');
      },
      executa: function (a) { return Nutricio.treuPerNom(a); }
    }],

    vista: 'vista_nutricio'
  };
}

var Nutricio = (function () {

  var APATS = [
    { clau: 'dinar',   nom: 'Dinar'   },
    { clau: 'berenar', nom: 'Berenar' },
    { clau: 'sopar',   nom: 'Sopar'   }
  ];

  // ---------------------------------------------------------------- intern

  function num_(v) {
    var n = parseFloat(String(v === undefined || v === null ? '' : v).replace(',', '.'));
    return isFinite(n) ? n : 0;
  }

  /** Les vives: les que no s'han tret. */
  function ingestes_(filtre) {
    return Dades.llegeix('Ingestes', function (f) {
      if (f.esborrat_el) return false;
      return !filtre || filtre(f);
    });
  }

  function totalsDe_(files) {
    var kcal = 0, prot = 0;
    for (var i = 0; i < files.length; i++) {
      var g = num_(files[i].grams);
      kcal += g * num_(files[i].kcal100) / 100;
      prot += g * num_(files[i].prot100) / 100;
    }
    return { ingerides: kcal, proteina: prot };
  }

  // ---------------------------------------------------------------- ajustos

  /**
   * Només els dos objectius. Van a `_Config` amb prefix `nutri_`, que és un
   * magatzem clau-valor del nucli pensat justament per això: no cal cap full
   * nou ni tocar cap fitxer del nucli.
   */
  function ajustos() {
    return {
      objectiuDeficit:  Config.getNum('nutri_objectiu_deficit', 0),
      objectiuProteina: Config.getNum('nutri_objectiu_proteina', 0)
    };
  }

  function desaAjustos(p) {
    var mapa = {
      objectiuDeficit:  'nutri_objectiu_deficit',
      objectiuProteina: 'nutri_objectiu_proteina'
    };
    for (var k in mapa) {
      if (p[k] !== undefined && p[k] !== null) Config.set(mapa[k], p[k]);
    }
    return ajustos();
  }

  // -------------------------------------------------------------------- dia

  function dia(data) {
    data = data || Utils.avui();
    var a = ajustos();

    var files = ingestes_(function (f) { return String(f.data) === String(data); });

    var apats = APATS.map(function (m) {
      var items = files.filter(function (f) { return String(f.apat) === m.clau; })
        .map(function (f) {
          var g = num_(f.grams);
          return {
            id: f.id, nom: f.nom, grams: g,
            kcal100: num_(f.kcal100), prot100: num_(f.prot100),
            kcal: g * num_(f.kcal100) / 100,
            prot: g * num_(f.prot100) / 100
          };
        });
      var t = totalsDe_(files.filter(function (f) { return String(f.apat) === m.clau; }));
      return { clau: m.clau, nom: m.nom, items: items, kcal: t.ingerides, proteina: t.proteina };
    });

    var totals = totalsDe_(files);

    var fd = Dades.un('NutricioDies', { data: data });
    var teActivitat = !!(fd && String(fd.activitat).trim() !== '');
    var cremades = fd ? num_(fd.activitat) : 0;
    var estimades = !!(fd && fd.origen === 'estimat');
    /* UNA ESTIMACIÓ NO TANCA UN DIA A MITGES. El primer que es va omplir sol
       només tenia el sopar i deia «Objectiu assolit» amb 2.158 kcal de
       dèficit: hi faltava el dinar. Si un dia de debò no has dinat, escriure
       la xifra del rellotge el tanca igualment. */
    var falta = estimades ? faltaApat_(apats) : null;
    var teCremades = teActivitat && cremades > 0 && !falta;

    var net = cremades - totals.ingerides;   // positiu = dèficit

    return {
      data: data,
      apats: apats,
      totals: totals,
      activitat: cremades,
      teActivitat: teActivitat,
      cremades: cremades,
      teCremades: teCremades,
      estimades: teCremades && estimades,
      falta: falta && files.length ? falta : '',
      net: teCremades ? net : null,
      objectius: { deficit: a.objectiuDeficit, proteina: a.objectiuProteina },
      verdicte: falta && files.length
        ? { estat: 'sense_dades', text: 'Falta apuntar ' + falta + '. Quan hi sigui, el balanç surt sol. ' +
                                        'Si no n\'hi va haver, posa-hi les calories del rellotge.' }
        : verdicte_(teCremades, net, a.objectiuDeficit)
    };
  }

  /** Quin dels dos àpats forts falta: «el dinar», «el sopar»… El berenar no compta. */
  function faltaApat_(apats) {
    var f = apats.filter(function (m) { return m.clau !== 'berenar' && !m.items.length; })
      .map(function (m) { return 'el ' + m.nom.toLowerCase(); });
    return f.length ? f.join(' i ') : null;
  }

  /** El mateix criteri, i el mateix redactat, que FitFat. */
  function verdicte_(teCremades, net, objectiu) {
    if (!teCremades) {
      return { estat: 'sense_dades', text: 'Introdueix les calories cremades per tancar el dia.' };
    }
    if (net > 0 && objectiu > 0 && net >= objectiu) {
      return { estat: 'deficit_assolit', text: 'Dèficit de ' + Math.round(net) + ' kcal — objectiu assolit' };
    }
    if (net > 0) {
      return {
        estat: 'deficit',
        text: objectiu > 0
          ? 'En dèficit de ' + Math.round(net) + ' kcal · falten ' + Math.round(objectiu - net) + ' per l\'objectiu'
          : 'En dèficit de ' + Math.round(net) + ' kcal'
      };
    }
    if (net === 0) {
      return { estat: 'equilibri', text: 'En equilibri: has cremat el mateix que has ingerit.' };
    }
    return {
      estat: 'superavit',
      text: 'En superàvit de ' + Math.round(-net) + ' kcal · avui has menjat més del que has cremat'
    };
  }

  // ------------------------------------------------------------- escriptura

  function afegeix(p) {
    var nom = String(p.nom || '').trim();
    if (!nom) throw new Error('Falta el nom de l\'aliment.');
    var grams = num_(p.grams);
    if (grams <= 0) throw new Error('Els grams han de ser més grans que zero.');

    var apat = String(p.apat || 'dinar');
    if (['dinar', 'berenar', 'sopar'].indexOf(apat) === -1) apat = 'dinar';

    return Dades.insereix('Ingestes', {
      data: p.data || Utils.avui(),
      apat: apat,
      nom: nom,
      grams: grams,
      kcal100: num_(p.kcal100),
      prot100: num_(p.prot100),
      origen: p.origen || 'app'
    }, 'ing');
  }

  /** No esborra la fila: la marca. L'històric és intocable. */
  function treu(id) {
    if (!id) throw new Error('Falta l\'identificador.');
    var r = Dades.actualitza('Ingestes', id, { esborrat_el: Utils.ara() });
    if (!r) throw new Error('Aquesta ingesta no existeix.');
    return { tret: true };
  }

  function desaActivitat(data, kcal) {
    data = data || Utils.avui();
    return Dades.desa('NutricioDies', {
      data: data,
      activitat: num_(kcal),
      origen: 'app'
    }, ['data'], 'nud');
  }

  /** Una estimació no trepitja mai una xifra teva, encara que arribi alhora. */
  function desaEstimada(data, kcal) {
    return ambBloqueig_(function () {
      Dades.invalida('NutricioDies');
      var f = Dades.un('NutricioDies', { data: data });
      if (f && f.origen !== 'estimat' && num_(f.activitat) > 0) return false;
      Dades.desa('NutricioDies', { data: data, activitat: kcal, origen: 'estimat' }, ['data'], 'nud');
      return true;
    });
  }

  // --------------------------------------------------------------- aliments

  /**
   * EL DE SEMPRE: què menges més sovint a cada àpat, amb els últims grams.
   *
   * Es compten DIES i no vegades, i amb un de sol no n'hi ha prou: una cosa
   * que has menjat un cop no és un costum. Dos mesos, perquè el d'aquest estiu
   * no tapi el d'ara.
   */
  function habituals(data) {
    var desde = Utils.sumaDies(data, -60);
    var per = {};
    ingestes_(function (f) { return String(f.data) >= desde && String(f.data) <= String(data); })
      .forEach(function (f) {
        var nom = String(f.nom || '').trim();
        if (!nom || num_(f.grams) <= 0) return;
        var apat = per[f.apat] = per[f.apat] || {};
        var k = nom.toLowerCase();
        var h = apat[k] = apat[k] || { dies: {}, ultim: '' };
        h.dies[f.data] = true;
        var quan = String(f.data) + ' ' + String(f.creat_el || '');
        if (quan >= h.ultim) {
          h.ultim = quan;
          h.fila = { nom: nom, grams: num_(f.grams), kcal100: num_(f.kcal100), prot100: num_(f.prot100) };
        }
      });
    var r = {};
    APATS.forEach(function (m) {
      var l = per[m.clau] || {};
      r[m.clau] = Object.keys(l).map(function (k) {
        return { n: Object.keys(l[k].dies).length, ultim: l[k].ultim, fila: l[k].fila };
      }).filter(function (h) { return h.n >= 2; })
        .sort(function (a, b) { return b.n - a.n || (a.ultim < b.ultim ? 1 : -1); })
        .slice(0, 6).map(function (h) { return h.fila; });
    });
    return r;
  }

  function aliments() {
    var f = Dades.llegeix('Aliments', function (x) { return !x.esborrat_el; });
    f.sort(function (a, b) { return String(a.nom).localeCompare(String(b.nom), 'ca'); });
    return f.map(function (x) {
      return { id: x.id, nom: x.nom, kcal100: num_(x.kcal100), prot100: num_(x.prot100) };
    });
  }

  /** Un aliment per nom, sense distingir majúscules. Com feia FitFat. */
  function alimentPerNom_(nom) {
    var clau = String(nom || '').trim().toLowerCase();
    if (!clau) return null;
    var tots = Dades.llegeix('Aliments', function (x) { return !x.esborrat_el; });
    for (var i = 0; i < tots.length; i++) {
      if (String(tots[i].nom).trim().toLowerCase() === clau) return tots[i];
    }
    return null;
  }

  function desaAliment(p) {
    var nom = String(p.nom || '').trim();
    if (!nom) throw new Error('Falta el nom de l\'aliment.');

    var ex = alimentPerNom_(nom);
    if (ex) {
      return Dades.actualitza('Aliments', ex.id, {
        kcal100: num_(p.kcal100), prot100: num_(p.prot100)
      });
    }
    return Dades.insereix('Aliments', {
      nom: nom, kcal100: num_(p.kcal100), prot100: num_(p.prot100)
    }, 'ali');
  }

  function treuAliment(id) {
    if (!id) throw new Error('Falta l\'identificador.');
    var r = Dades.actualitza('Aliments', id, { esborrat_el: Utils.ara() });
    if (!r) throw new Error('Aquest aliment no existeix.');
    return { tret: true };
  }

  // -------------------------------------------------------------- períodes

  function diesDe_(data, tipus) {
    if (tipus === 'setmana') {
      var dl = Utils.dillunsDe(data);
      return Utils.rangDates(dl, Utils.sumaDies(dl, 6));
    }
    var t = String(data);
    var ultim = new Date(Number(t.slice(0, 4)), Number(t.slice(5, 7)), 0).getDate();
    return Utils.rangDates(t.slice(0, 8) + '01',
                           t.slice(0, 8) + (ultim < 10 ? '0' + ultim : String(ultim)));
  }

  /**
   * Resum d'un període. Fa UNA lectura de cada full i reparteix, en comptes de
   * cridar dia() trenta vegades: amb un mes sencer, la diferència és entre
   * respondre i esgotar el temps d'execució.
   */
  function periode(data, tipus) {
    var r = agregat_(diesDe_(data, tipus));
    r.tipus = tipus;
    r.data = data;
    return r;
  }

  /** El mateix càlcul per a qualsevol llista de dies, vingui d'on vingui. */
  function agregat_(dies) {
    var a = ajustos();
    var dins = {};
    for (var i = 0; i < dies.length; i++) dins[dies[i]] = true;

    var perDia = {};
    ingestes_(function (f) { return dins[String(f.data)]; }).forEach(function (f) {
      var k = String(f.data);
      if (!perDia[k]) perDia[k] = { ingerides: 0, proteina: 0, apats: {} };
      perDia[k].apats[f.apat] = true;
      var g = num_(f.grams);
      perDia[k].ingerides += g * num_(f.kcal100) / 100;
      perDia[k].proteina  += g * num_(f.prot100) / 100;
    });

    var activitats = {};
    Dades.llegeix('NutricioDies', function (f) { return dins[String(f.data)]; }).forEach(function (f) {
      if (f.origen === 'estimat') {        // el mateix que a dia(): a mitges no tanca
        var ap = (perDia[String(f.data)] || { apats: {} }).apats;
        if (!ap.dinar || !ap.sopar) return;
      }
      if (String(f.activitat).trim() !== '') activitats[String(f.data)] = num_(f.activitat);
    });

    var files = dies.map(function (d) {
      var t = perDia[d] || { ingerides: 0, proteina: 0 };
      var teAct = activitats[d] !== undefined;
      var cremades = teAct ? activitats[d] : 0;
      var teCremades = teAct && cremades > 0;
      return {
        data: d,
        ingerides: t.ingerides,
        proteina: t.proteina,
        cremades: teCremades ? cremades : null,
        net: teCremades ? cremades - t.ingerides : null,
        apuntat: t.ingerides > 0 || teCremades
      };
    });

    var ambNet = files.filter(function (f) { return f.net !== null; });
    var apuntats = files.filter(function (f) { return f.apuntat; });
    var suma = function (arr, camp) {
      return arr.reduce(function (s, f) { return s + (f[camp] || 0); }, 0);
    };

    return {
      desde: dies[0],
      fins: dies[dies.length - 1],
      dies: files,
      diesApuntats: apuntats.length,
      diesAmbBalanc: ambNet.length,
      mitjanaIngerides: apuntats.length ? suma(apuntats, 'ingerides') / apuntats.length : 0,
      mitjanaProteina:  apuntats.length ? suma(apuntats, 'proteina')  / apuntats.length : 0,
      mitjanaNet:       ambNet.length   ? suma(ambNet, 'net')         / ambNet.length   : 0,
      netAcumulat:      suma(ambNet, 'net'),
      objectius: { deficit: a.objectiuDeficit, proteina: a.objectiuProteina }
    };
  }

  /**
   * Què ha passat entre dues dates. Per a la revisió setmanal.
   *
   * Els dies sense res apuntat no entren a cap mitjana: si dijous no vas
   * apuntar res, la mitjana de la setmana no ha de dir que vas menjar zero.
   * Sí que es diu quants dies han quedat sense tancar, que és el que et
   * convé saber.
   */
  /**
   * Les quatre coses que d'aquí es poden creuar amb la resta.
   *
   * `net` són les cremades menys les ingerides, o sigui el dèficit: només hi
   * és els dies que tens totes dues xifres, i per això va a part i no dins de
   * la mateixa família que les calories. Un dia amb les ingerides i sense les
   * cremades no diu res del dèficit i no s'inventa.
   *
   * LES CREMADES SOLES TAMBÉ SURTEN, i abans no. Hi eren només dins del
   * dèficit, i el dèficit barreja dues coses ben diferents: el que has menjat i
   * el que t'has mogut. Un dia de sortida llarga i un dia de menjar poc donen
   * el mateix dèficit i no són el mateix dia. Les cremades soles són l'única
   * mesura diària del que s'ha mogut de debò que hi ha a l'app, i la va
   * escrivint cada dia: és la que es pot creuar amb el pes, amb la cintura,
   * amb el son o amb l'energia i dir alguna cosa.
   *
   * Van a la família del balanç i no a una de pròpia a posta: amb el dèficit
   * comparteixen la meitat de la xifra, i «els dies que cremes més tens més
   * dèficit» no és cap troballa, és aritmètica.
   */
  function seriesDiaries(desde, fins) {
    var r = agregat_(Utils.rangDates(desde, fins));
    var kcal = {}, prot = {}, net = {}, crem = {};

    r.dies.forEach(function (d) {
      if (!d.apuntat) return;                    // no apuntat no és zero
      if (d.ingerides > 0) {
        kcal[d.data] = Math.round(d.ingerides);
        prot[d.data] = Math.round(d.proteina);
      }
      if (d.net !== null) net[d.data] = Math.round(d.net);
      if (d.cremades !== null) crem[d.data] = Math.round(d.cremades);
    });

    var fes = function (id, nom, unitat, dies, familia) {
      if (Object.keys(dies).length < 14) return null;
      return { id: id, nom: nom, unitat: unitat, agrega: 'mitjana',
               familia: familia, minimDies: 4, dies: dies };
    };

    return [
      fes('kcal', 'calories', 'kcal al dia', kcal, 'menjar'),
      fes('proteina', 'proteïna', 'g al dia', prot, 'menjar'),
      fes('cremades', 'calories cremades', 'kcal al dia', crem, 'balanc'),
      fes('deficit', 'dèficit', 'kcal al dia', net, 'balanc')
    ].filter(Boolean);
  }

  function resumPeriode(desde, fins) {
    var r = agregat_(Utils.rangDates(desde, fins));
    if (!r.diesApuntats) return null;

    var linies = [r.diesApuntats + ' de ' + r.dies.length + ' dies apuntats'];

    if (r.diesAmbBalanc) {
      var net = Math.round(r.mitjanaNet);
      linies.push(net >= 0
        ? 'Dèficit mitjà de ' + net + ' kcal (' + r.diesAmbBalanc + ' dies amb balanç)'
        : 'Superàvit mitjà de ' + Math.abs(net) + ' kcal (' + r.diesAmbBalanc + ' dies amb balanç)');
      linies.push('Acumulat de la setmana: ' + Math.round(r.netAcumulat) + ' kcal');
    }
    var senseTancar = r.diesApuntats - r.diesAmbBalanc;
    if (senseTancar > 0) {
      linies.push(senseTancar + (senseTancar === 1 ? ' dia sense les cremades' : ' dies sense les cremades'));
    }

    linies.push('Proteïna mitjana ' + Math.round(r.mitjanaProteina) + ' g' +
      (r.objectius.proteina > 0 ? ' (objectiu ' + r.objectius.proteina + ')' : ''));

    return { titol: 'Nutrició', linies: linies };
  }

  // ------------------------------------------------------------ la foto

  /* ==========================================================================
     LA FOTO DEL PLAT

     Fas una foto, el model de visió hi mira què hi ha i en quina quantitat, i
     torna una llista d'aliments amb grams, calories i proteïna. NO S'APUNTA
     SOL: la pantalla l'ensenya, la pots corregir i un toc l'apunta. Una foto
     no sap si l'arròs porta oli ni quant pesa el plat; el número que surt és
     una estimació, i una estimació apuntada sense mirar-la és un error que
     ja no veus.

     EL MODEL ES TRIA SOL. Google retira els models sense gaire avís —el
     2.5 Flash, que és el que hi havia per defecte, plega el 16 d'octubre del
     2026—. Per això no n'hi ha cap clavat aquí: es demana a la clau quins pot
     fer servir, es tria el Flash més nou i es desa a `model_foto`. Si un dia
     contesta que ja no existeix, es torna a triar i es repeteix la pregunta.
     Si vols un model concret, escriu-lo a `model_foto` del full `_Config`.
     ========================================================================== */

  var MIDA_MAX_FOTO = 4 * 1024 * 1024;   // en caràcters de base64: una foto reduïda en fa uns 200.000

  function triaModelFoto_(nou) {
    var desat = String(Config.get('model_foto', '') || '').trim();
    if (desat && !nou) return desat;
    var bons = modelsFoto_();
    if (bons[0] !== desat) Config.set('model_foto', bons[0]);
    return bons[0];
  }

  /** Els models que saben mirar fotos, el més nou primer. */
  function modelsFoto_() {
    var models = IA.models().map(function (m) { return m.id; });
    var versio = function (id) {
      var m = /gemini-(\d+(?:\.\d+)?)/.exec(id);
      return m ? parseFloat(m[1]) : 0;
    };
    var bons = models.filter(function (id) {
      return /^gemini-[\d.]+-flash(-latest)?$/.test(id);
    });
    if (!bons.length) {
      bons = models.filter(function (id) {
        return /flash/.test(id) && !/lite|image|tts|live|audio|embed|thinking/.test(id);
      });
    }
    if (!bons.length) throw new Error('La teva clau de Gemini no té cap model que sàpiga mirar fotos.');
    bons.sort(function (a, b) {
      return versio(b) - versio(a) ||
             (/preview|exp/.test(a) ? 1 : 0) - (/preview|exp/.test(b) ? 1 : 0);
    });
    return bons;
  }

  var INSTRUCCIONS_FOTO =
    'Ets un dietista que estima el que hi ha en un plat a partir d\'una foto. ' +
    'Identifica cada aliment que es veu i estima\'n els grams que hi ha al plat (pes cuit, tal com ' +
    'es menja), les kilocalories i els grams de proteïna d\'aquella quantitat. Compta l\'oli, les ' +
    'salses i el pa si es veuen o si el plat normalment en porta. Fes servir mides de referència ' +
    '(plat de 26 cm, coberts, mans) per calcular les quantitats. Si un aliment és a la llista del ' +
    'rebost de l\'usuari, fes servir el seu nom i els seus valors per 100 g. Noms curts en català, ' +
    'en minúscula, sense marques. Si a la foto no hi ha menjar, torna la llista buida i explica-ho ' +
    'a la nota. Contesta NOMÉS amb JSON: {"plat": "descripció de 2 a 5 paraules", "aliments": ' +
    '[{"nom": "...", "grams": número, "kcal": número, "proteina": número}], "nota": "una frase ' +
    'curta sobre el que és més incert, o buit"}';

  function ambUnAltre_(pregunta, model, err) {
    var altres = modelsFoto_().filter(function (m) { return m !== model; }).slice(0, 2);
    for (var i = 0; i < altres.length; i++) {
      var r = null;
      try { r = pregunta(altres[i]); } catch (e) { /* el següent; si no n'hi ha cap més, es diu el primer error */ }
      if (!r) continue;
      Log.avis('nutricio.foto', model + ' no responia: ho ha llegit ' + altres[i]);
      return r;
    }
    if (!err.quota) {
      throw new Error('El servei que mira les fotos va ple ara mateix. No és cosa teva: ' +
                      'torna-ho a provar d\'aquí a un minut.');
    }
    throw err;
  }

  /** Mira la foto i torna la llista proposada. No escriu res. */
  function llegeixFoto(p) {
    var imatge = String(p.imatge || '');
    var mime = String(p.mime || 'image/jpeg');
    if (!imatge) throw new Error('No ha arribat cap foto.');
    if (imatge.length > MIDA_MAX_FOTO) throw new Error('La foto és massa grossa. Torna-la a fer.');
    if (!/^image\/(jpeg|png|webp)$/.test(mime)) throw new Error('Aquest format de foto no el sé llegir.');

    if (!PropertiesService.getScriptProperties().getProperty(PROP_CLAU_IA)) {
      throw new Error('Per llegir fotos falta la clau de Gemini: posa-la a les propietats de ' +
                      'l\'script amb el nom CLAU_IA.');
    }
    /* La capa d'IA té un interruptor al full —`ia_activa`— que ve apagat. Si
       hi ha clau i demanes llegir una foto, és que la vols encesa. */
    if (!Config.esSi('ia_activa')) Config.set('ia_activa', 'SI');

    var rebost = aliments().slice(0, 200).map(function (a) {
      return a.nom + ': ' + Math.round(a.kcal100) + ' kcal, ' + r1(a.prot100) + ' g prot /100 g';
    });
    var text = 'Estima el que hi ha en aquest plat.' +
      (p.pista ? '\nEl que diu l\'usuari del plat: ' + Utils.talla(String(p.pista), 300) : '') +
      (rebost.length ? '\nRebost de l\'usuari (valors per 100 g):\n' + rebost.join('\n') : '');

    var pregunta = function (model) {
      return IA.genera({
        sistema: INSTRUCCIONS_FOTO,
        missatges: [{ role: 'user', parts: [
          { inlineData: { mimeType: mime, data: imatge } },
          { text: text }
        ] }],
        model: model,
        json: true,
        temperatura: 0.2,
        maxTokens: 1500
      });
    };

    var model = triaModelFoto_(false);
    var r;
    try {
      r = pregunta(model);
    } catch (err) {
      var jaNoHiEs = /codi 404|not found|is not supported/i.test(err.message || '');
      if (jaNoHiEs) {
        // El model desat ja no existeix: se'n tria un altre i es torna a preguntar, un cop.
        var altre = triaModelFoto_(true);
        if (altre === model) throw err;
        r = pregunta(altre);
      } else if (err.quota || /no respon ara mateix/.test(err.message || '')) {
        /* PLE O SENSE QUOTA, PERÒ NOMÉS AQUELL. El primer sopar de debò va
           topar amb un 503: el model nou anava ple. La capacitat i la quota
           van model a model, o sigui que es prova amb els dos següents. No es
           desa: demà el bo torna a ser el primer. */
        r = ambUnAltre_(pregunta, model, err);
      } else throw err;
    }

    var net = String(r.text || '').replace(/^```(?:json)?\s*|\s*```$/g, '');
    var d = Utils.desJson(net, null);
    if (!d || !Array.isArray(d.aliments)) {
      throw new Error('No he sabut llegir el plat. Torna-ho a provar amb una foto més de prop.');
    }

    var llista = d.aliments.map(function (a) {
      var g = Math.round(num_(a.grams));
      var k = Math.max(0, num_(a.kcal));
      var pt = Math.max(0, num_(a.proteina));
      return {
        nom: Utils.talla(String(a.nom || '').trim(), 60),
        grams: g,
        kcal100: g > 0 ? Math.round(k / g * 1000) / 10 : 0,
        prot100: g > 0 ? Math.round(pt / g * 1000) / 10 : 0
      };
    }).filter(function (a) {
      return a.nom && a.grams > 0 && a.grams <= 5000 && a.kcal100 <= 1000 && a.prot100 <= 100;
    });

    return {
      plat: Utils.talla(String(d.plat || ''), 80),
      nota: Utils.talla(String(d.nota || ''), 200),
      aliments: llista,
      model: r.model || model
    };
  }

  /** Apunta d'un cop tot el que s'ha llegit del plat (i corregit, si cal). */
  function afegeixPlat(p) {
    var apat = String(p.apat || '');
    if (['dinar', 'berenar', 'sopar'].indexOf(apat) === -1) throw new Error('Tria a quin àpat va.');
    var items = Array.isArray(p.aliments) ? p.aliments : [];
    var files = items.map(function (a) {
      var nom = String(a.nom || '').trim();
      var g = num_(a.grams);
      if (!nom) throw new Error('Hi ha un aliment sense nom.');
      if (g <= 0) throw new Error('Els grams de «' + nom + '» han de ser més grans que zero.');
      return {
        data: p.data || Utils.avui(),
        apat: apat,
        nom: nom,
        grams: g,
        kcal100: Math.max(0, num_(a.kcal100)),
        prot100: Math.max(0, num_(a.prot100)),
        origen: 'foto'
      };
    });
    if (!files.length) throw new Error('No hi ha res per apuntar.');
    Dades.insereixMoltes('Ingestes', files, 'ing');
    return { apuntats: files.length };
  }

  // ------------------------------------------------------------- pantalles

  /**
   * Tot el que una pantalla necessita, d'una tirada.
   * Dins d'UNA execució cada full es llegeix un sol cop; demanar-ho per
   * separat volia dir tres execucions i tres obertures del mateix full.
   */
  function pantalla(p) {
    p = p || {};
    var quin = p.periode || 'dia';
    var elDia = null;
    if (quin === 'dia') {
      elDia = dia(p.data);
      elDia.habituals = habituals(elDia.data);
    }
    return {
      periode: quin,
      dades: elDia || periode(p.data || Utils.avui(), quin),
      // Els aliments només fan falta on hi ha el formulari d'afegir.
      aliments: quin === 'dia' ? aliments() : [],
      ajustos: ajustos()
    };
  }

  // -------------------------------------------------------------------- IA

  function consultaIA(a) {
    a = a || {};
    if (a.desde || a.fins) {
      var desde = a.desde || a.fins;
      var fins = a.fins || a.desde;
      var files = ingestes_(function (f) {
        return String(f.data) >= String(desde) && String(f.data) <= String(fins);
      });
      var t = totalsDe_(files);
      var dies = {};
      files.forEach(function (f) { dies[String(f.data)] = true; });
      var n = Object.keys(dies).length;
      return {
        desde: desde, fins: fins,
        diesAmbRegistre: n,
        ingeridesTotal: Math.round(t.ingerides),
        proteinaTotal: Nutricio.r1(t.proteina),
        ingeridesMitjana: n ? Math.round(t.ingerides / n) : 0,
        proteinaMitjana: n ? Nutricio.r1(t.proteina / n) : 0
      };
    }

    var d = dia(a.data || Utils.avui());
    return {
      data: d.data,
      ingerides: Math.round(d.totals.ingerides),
      proteina: Nutricio.r1(d.totals.proteina),
      objectiuProteina: d.objectius.proteina,
      cremades: d.teCremades ? Math.round(d.cremades) : null,
      cremadesEstimades: d.estimades,
      balanc: d.net === null ? null : Math.round(d.net),
      verdicte: d.verdicte.text,
      apats: d.apats.map(function (m) {
        return {
          apat: m.nom,
          kcal: Math.round(m.kcal),
          items: m.items.map(function (i) { return i.nom + ' ' + Math.round(i.grams) + ' g'; })
        };
      })
    };
  }

  /** Ve d'una proposta confirmada. Si l'aliment és a la llista, n'agafa les dades. */
  function registraPerNom(a) {
    var nom = String(a.aliment || '').trim();
    if (!nom) throw new Error('No has dit quin aliment.');

    var kcal100 = num_(a.kcal100), prot100 = num_(a.prot100);
    if (!kcal100) {
      var guardat = alimentPerNom_(nom);
      if (guardat) {
        kcal100 = num_(guardat.kcal100);
        prot100 = num_(guardat.prot100);
      } else {
        throw new Error('No tinc «' + nom + '» a la llista d\'aliments i no m\'has dit les kcal per 100 g.');
      }
    }

    var r = afegeix({
      data: a.data || Utils.avui(),
      apat: a.apat,
      nom: nom,
      grams: a.grams,
      kcal100: kcal100,
      prot100: prot100,
      origen: 'conversa'
    });

    return {
      apuntat: true,
      aliment: nom,
      grams: num_(a.grams),
      kcal: Math.round(num_(a.grams) * kcal100 / 100),
      proteina: Nutricio.r1(num_(a.grams) * prot100 / 100),
      data: r.data
    };
  }

  function cremadesPerNom(a) {
    var k = num_(a.kcal);
    if (k <= 0) throw new Error('Les calories cremades han de ser més grans que zero.');
    var data = a.data || Utils.avui();
    desaActivitat(data, k);

    // Es retorna el balanç perquè pugui dir-te com ha quedat el dia sense
    // haver de fer una segona consulta.
    var d = dia(data);
    return {
      anotat: true, data: data, cremades: k,
      ingerides: Math.round(d.totals.ingerides),
      balanc: d.net === null ? null : Math.round(d.net),
      verdicte: d.verdicte.text
    };
  }

  /** Un aliment concret d'un dia. Si n'hi ha dos que encaixen, no se'n tria cap. */
  function treuPerNom(a) {
    var data = a.data || Utils.avui();
    var q = String(a.aliment || '').trim().toLowerCase();
    if (!q) throw new Error('No has dit quin aliment.');

    var files = ingestes_(function (f) { return String(f.data) === String(data); });
    var exactes = files.filter(function (f) { return String(f.nom).toLowerCase() === q; });
    var cand = exactes.length ? exactes
      : files.filter(function (f) { return String(f.nom).toLowerCase().indexOf(q) !== -1; });

    if (!cand.length) throw new Error('El ' + data + ' no hi ha cap «' + a.aliment + '» apuntat.');
    if (cand.length > 1) {
      throw new Error('N\'hi ha ' + cand.length + ' que hi encaixen: ' +
        cand.map(function (f) { return f.nom + ' (' + num_(f.grams) + ' g)'; }).join(', ') +
        '. Digues quin exactament.');
    }

    treu(cand[0].id);
    return { tret: true, aliment: cand[0].nom, grams: num_(cand[0].grams), data: data };
  }

  // -------------------------------------------------------- migració FitFat

  /**
   * Porta les dades de FitFat cap aquí.
   *
   * TRES GARANTIES, i són el motiu pel qual està escrita així:
   *   1. No esborra ni sobreescriu res. Només afegeix el que falta.
   *   2. Es pot repetir. Els identificadors es deriven dels de FitFat, o sigui
   *      que una fila ja importada es reconeix i s'ignora. Importar dos cops
   *      dona el mateix resultat que importar-ne un.
   *   3. Amb `simulacio` a cert no escriu res i et diu què faria.
   *
   * Espera el JSON tal com el treu «⚙ → Còpia de seguretat → Exporta»:
   * un objecte amb `data`, i dins les claus `fitfat:day:AAAA-MM-DD`,
   * `fitfat:foods` i `fitfat:settings` amb el valor com a TEXT JSON.
   */
  function importaFitFat(dades, simulacio) {
    if (typeof dades === 'string') dades = Utils.desJson(dades, null);
    if (!dades) throw new Error('El fitxer no és JSON vàlid.');

    var magatzem = dades.data || dades;
    var claus = Object.keys(magatzem).filter(function (k) { return k.indexOf('fitfat:') === 0; });
    if (!claus.length) throw new Error('Aquest fitxer no sembla una còpia de FitFat: no hi ha cap clau «fitfat:».');

    function valor_(clau) {
      var v = magatzem[clau];
      if (v === undefined) return null;
      return typeof v === 'string' ? Utils.desJson(v, null) : v;
    }

    var informe = { dies: 0, ingestes: 0, aliments: 0, activitats: 0, ajustos: false,
                    jaHiEren: 0, avisos: [], simulacio: !!simulacio };

    // Els ids que ja hi ha, llegits UN cop. Amb centenars de files, comprovar-ho
    // fila a fila multiplicaria les lectures i esgotaria el temps d'execució.
    var idsIngesta = {}, idsAliment = {}, datesDia = {};
    Dades.llegeix('Ingestes').forEach(function (f) { idsIngesta[String(f.id)] = true; });
    Dades.llegeix('Aliments').forEach(function (f) { idsAliment[String(f.id)] = true; });
    Dades.llegeix('NutricioDies').forEach(function (f) { datesDia[String(f.data)] = f; });

    // ---- aliments guardats
    var novaAliments = [];
    (valor_('fitfat:foods') || []).forEach(function (f) {
      var id = 'ali_ff_' + String(f.id);
      if (idsAliment[id]) { informe.jaHiEren++; return; }
      idsAliment[id] = true;
      novaAliments.push({
        id: id, nom: String(f.name || '').trim(),
        kcal100: num_(f.kcal100), prot100: num_(f.prot100)
      });
    });

    // ---- dies
    var novaIngestes = [], novaDies = [], actualitzaDies = [];
    claus.filter(function (k) { return k.indexOf('fitfat:day:') === 0; }).sort().forEach(function (clau) {
      var data = clau.slice('fitfat:day:'.length);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) { informe.avisos.push('Data estranya, saltada: ' + clau); return; }

      var d = valor_(clau);
      if (!d) { informe.avisos.push('No he pogut llegir ' + clau); return; }
      informe.dies++;

      var apats = d.meals || {};
      ['dinar', 'berenar', 'sopar'].forEach(function (apat) {
        (apats[apat] || []).forEach(function (i) {
          var id = 'ing_ff_' + data + '_' + String(i.id);
          if (idsIngesta[id]) { informe.jaHiEren++; return; }
          idsIngesta[id] = true;
          novaIngestes.push({
            id: id, data: data, apat: apat,
            nom: String(i.name || '').trim(),
            grams: num_(i.grams), kcal100: num_(i.kcal100), prot100: num_(i.prot100),
            origen: 'fitfat'
          });
        });
      });

      // L'activitat del rellotge. Cadena buida vol dir "no introduïda",
      // que no és el mateix que zero: sense això, tots els dies en blanc
      // passarien a tenir balanç i el mes quedaria fals.
      if (d.burned !== undefined && String(d.burned).trim() !== '') {
        if (datesDia[data]) {
          informe.jaHiEren++;
        } else {
          datesDia[data] = true;
          novaDies.push({ id: 'nud_ff_' + data, data: data, activitat: num_(d.burned), origen: 'fitfat' });
        }
      }
    });

    informe.aliments = novaAliments.length;
    informe.ingestes = novaIngestes.length;
    informe.activitats = novaDies.length;

    // ---- objectius i cos
    var s = valor_('fitfat:settings');
    var canvis = null;
    if (s) {
      canvis = {};
      if (String(s.targetDeficit || '').trim() !== '')  canvis.objectiuDeficit  = num_(s.targetDeficit);
      if (String(s.targetProtein || '').trim() !== '')  canvis.objectiuProteina = num_(s.targetProtein);
      // El sexe, l'edat, l'alçada i el pes de FitFat no s'importen: només
      // servien per calcular el basal, i el basal s'ha tret.
      informe.ajustos = Object.keys(canvis).length > 0;
    }

    if (simulacio) return informe;

    if (novaAliments.length) Dades.insereixMoltes('Aliments', novaAliments, 'ali');
    if (novaIngestes.length) Dades.insereixMoltes('Ingestes', novaIngestes, 'ing');
    if (novaDies.length)     Dades.insereixMoltes('NutricioDies', novaDies, 'nud');
    if (canvis && informe.ajustos) desaAjustos(canvis);

    Log.info('nutricio.importa', 'Importació de FitFat', informe);
    return informe;
  }

  /** Un decimal, com feia FitFat. */
  function r1(n) { return Math.round(Number(n || 0) * 10) / 10; }

  /**
   * TRES DIES SENSE APUNTAR RES.
   *
   * No és per renyar: un registre que es deixa dos dies no es reprèn mai, i el
   * valor d'això és la comparació —què menjaves quan baixaves de pes—, que es
   * perd amb els forats. Tres dies és el punt on encara es recupera.
   */
  function senyals() {
    var avui = Utils.avui();
    var buits = 0;
    for (var i = 1; i <= 5; i++) {
      var d = Utils.sumaDies(avui, -i);
      var q = dia(d);
      if (q && q.totals && q.totals.ingerides > 0) break;
      buits++;
    }
    if (buits < 3) return [];
    return [{
      id: 'nutri_sense_registre',
      /* Sense títol a posta: la notificació ja s'encapçala «Nutrició» i posar
         «Menjar» a la primera línia del cos seria dir dues vegades de què va.
         El títol d'un senyal només val la pena quan afegeix alguna cosa que
         el nom de l'apartat no diu —«Vençuda», «Encallada». */
      text: 'Fa ' + buits + ' dies que no hi ha res apuntat. Amb forats, la ' +
            'comparació amb el pes deixa de dir res: apunta el d\'avui i ja està.',
      urgencia: 2,
      accio: 'nutricio'
    }];
  }

  return {
    senyals: senyals,
    r1: r1,
    dia: dia,
    resumPeriode: resumPeriode,
    seriesDiaries: seriesDiaries,
    periode: periode,
    pantalla: pantalla,
    afegeix: afegeix,
    llegeixFoto: llegeixFoto,
    afegeixPlat: afegeixPlat,
    treu: treu,
    desaActivitat: desaActivitat,
    desaEstimada: desaEstimada,
    habituals: habituals,
    aliments: aliments,
    desaAliment: desaAliment,
    treuAliment: treuAliment,
    ajustos: ajustos,
    desaAjustos: desaAjustos,
    consultaIA: consultaIA,
    registraPerNom: registraPerNom,
    cremadesPerNom: cremadesPerNom,
    treuPerNom: treuPerNom,
    importaFitFat: importaFitFat
  };
})();
