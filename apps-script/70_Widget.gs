/**
 * Nutrició — EL RESUM PER AL WIDGET
 *
 * El widget del mòbil no pot fer servir la clau de l'app: aquella també deixa
 * escriure. Té la seva, que només serveix per a una cosa: llegir aquest resum.
 *
 *   enllacWidget()   → a l'editor: escriu l'enllaç al registre. Es pot repetir;
 *                      sempre és el mateix.
 *
 * Per anul·lar un enllaç, esborra la propietat CLAU_WIDGET i torna a executar
 * enllacWidget(): el vell deixa de respondre de seguida.
 */

var PROP_CLAU_WIDGET = 'CLAU_WIDGET';

/** NO TORNA RES, a posta: l'enllaç només ha de sortir al registre de l'editor. */
function enllacWidget() {
  var props = PropertiesService.getScriptProperties();
  var clau = props.getProperty(PROP_CLAU_WIDGET);
  if (!clau) {
    clau = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    props.setProperty(PROP_CLAU_WIDGET, clau);
  }
  var adreca = typeof URL_APP === 'string' && /\/exec$/.test(URL_APP)
    ? URL_APP : 'ENGANXA_AQUÍ_L_ADREÇA_QUE_ACABA_EN_/exec';
  Logger.log('L\'enllaç del widget (només deixa llegir el resum):\n\n' +
             adreca + '?resum=' + clau + '\n');
}

/** El que respon l'enllaç. Sense la clau bona, no obre ni el full. */
function respostaWidget_(clau) {
  var bona = PropertiesService.getScriptProperties().getProperty(PROP_CLAU_WIDGET);
  if (!bona || !clausIguals_(String(clau || ''), bona)) return { ok: false };
  try {
    return dadesWidget_();
  } catch (err) {
    Log.error('widget', err);
    return { ok: false };
  }
}

/** El dia d'avui i el balanç dels darrers set. Sense els noms del que has menjat. */
function dadesWidget_() {
  var avui = Utils.avui();
  var d = Nutricio.dia(avui);
  var desde = Utils.sumaDies(avui, -6);

  /* Set dies seguits acostumen a caure en dues setmanes de calendari. */
  var dies = Nutricio.periode(desde, 'setmana').dies;
  if (Utils.dillunsDe(desde) !== Utils.dillunsDe(avui)) {
    dies = dies.concat(Nutricio.periode(avui, 'setmana').dies);
  }

  return {
    ok: true,
    dia: avui,
    menjat: Math.round(d.totals.ingerides),
    cremat: d.teCremades ? Math.round(d.cremades) : null,
    estimat: d.estimades,
    objDef: d.objectius.deficit,
    prot: Math.round(d.totals.proteina),
    objProt: d.objectius.proteina,
    setmana: dies.filter(function (x) { return x.data >= desde && x.data <= avui; })
      .map(function (x) { return { d: x.data, net: x.net === null ? null : Math.round(x.net) }; })
  };
}
