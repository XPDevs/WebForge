/* WebForge Studio interface languages.
   The studio UI can be shown in British English (default), American English
   and 25 other major languages. The website being built keeps its own language
   in state.meta.lang and exports that value as the html lang attribute.

   Translations are stored as a map from the English phrase to the translated
   phrase. Static interface text, placeholders, titles and aria labels are
   translated by matching whole strings, and a mutation observer keeps dynamic
   interface text in the chosen language. Canvas content, code editors and
   previews are never changed. */
(function () {
  'use strict';

  var LANGS = [
    { code: 'en-GB', name: 'English (United Kingdom)', native: 'English (United Kingdom)' },
    { code: 'en-US', name: 'English (United States)', native: 'English (United States)' },
    { code: 'fr', name: 'French', native: 'Français' },
    { code: 'es', name: 'Spanish', native: 'Español' },
    { code: 'de', name: 'German', native: 'Deutsch' },
    { code: 'it', name: 'Italian', native: 'Italiano' },
    { code: 'pt', name: 'Portuguese', native: 'Português' },
    { code: 'nl', name: 'Dutch', native: 'Nederlands' },
    { code: 'sv', name: 'Swedish', native: 'Svenska' },
    { code: 'nb', name: 'Norwegian Bokmål', native: 'Norsk bokmål' },
    { code: 'da', name: 'Danish', native: 'Dansk' },
    { code: 'fi', name: 'Finnish', native: 'Suomi' },
    { code: 'pl', name: 'Polish', native: 'Polski' },
    { code: 'ru', name: 'Russian', native: 'Русский' },
    { code: 'uk', name: 'Ukrainian', native: 'Українська' },
    { code: 'tr', name: 'Turkish', native: 'Türkçe' },
    { code: 'ar', name: 'Arabic', native: 'العربية' },
    { code: 'he', name: 'Hebrew', native: 'עברית' },
    { code: 'hi', name: 'Hindi', native: 'हिन्दी' },
    { code: 'id', name: 'Indonesian', native: 'Bahasa Indonesia' },
    { code: 'vi', name: 'Vietnamese', native: 'Tiếng Việt' },
    { code: 'th', name: 'Thai', native: 'ไทย' },
    { code: 'zh-CN', name: 'Chinese (Simplified)', native: '简体中文' },
    { code: 'zh-TW', name: 'Chinese (Traditional)', native: '繁體中文' },
    { code: 'ja', name: 'Japanese', native: '日本語' },
    { code: 'ko-KR', name: 'Korean (South Korea)', native: '한국어 (대한민국)' },
    { code: 'ko-KP', name: 'Korean (North Korea)', native: '조선말 (조선민주주의인민공화국)' }
  ];

  var DICT = {};
  function add(code, map) {
    if (!map) return;
    DICT[code] = Object.assign(DICT[code] || {}, map);
  }

  var RTL = { ar: true, he: true };
  var ATTRS = ['placeholder', 'title', 'aria-label'];
  var SKIP_SEL = '#canvas .cel, #canvas .el-tools, #canvas [contenteditable="true"], iframe, textarea, pre, code, script, style, noscript, [data-i18n-skip], [translate="no"]';
  var active = 'en-GB';
  var observer = null;
  var busy = false;
  var textRec = new WeakMap();
  var attrRec = new WeakMap();

  function norm(s) {
    return String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
  }
  function isRtl(code) {
    return !!RTL[code];
  }
  function tableFor(code) {
    return code && code !== 'en-GB' ? DICT[code] || null : null;
  }
  function lookup(src) {
    var table = tableFor(active);
    if (table && Object.prototype.hasOwnProperty.call(table, src)) return table[src];
    return null;
  }
  function skipped(el) {
    if (!el || el.nodeType !== 1 || !el.closest) return true;
    try { return !!el.closest(SKIP_SEL); } catch (e) { return true; }
  }

  function localizeText(node) {
    var p = node.parentElement;
    if (!p || skipped(p)) return;
    var raw = node.nodeValue;
    if (!raw || !/\S/.test(raw)) return;
    var key = norm(raw);
    var rec = textRec.get(node);
    if (!rec || raw !== rec.out) {
      rec = { src: key, pre: raw.match(/^\s*/)[0], post: raw.match(/\s*$/)[0], out: raw };
      textRec.set(node, rec);
    }
    var tr = lookup(rec.src);
    var out = rec.pre + (tr == null ? rec.src : tr) + rec.post;
    rec.out = out;
    if (raw !== out) node.nodeValue = out;
  }

  function localizeAttrs(el) {
    if (skipped(el)) return;
    var recs = attrRec.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var name = ATTRS[i];
      if (!el.hasAttribute || !el.hasAttribute(name)) continue;
      var raw = el.getAttribute(name);
      if (!raw || !/\S/.test(raw)) continue;
      var key = norm(raw);
      var rec = recs && recs[name];
      if (!rec || raw !== rec.out) {
        rec = { src: key, out: raw };
        if (!recs) { recs = {}; attrRec.set(el, recs); }
        recs[name] = rec;
      }
      var tr = lookup(rec.src);
      var out = tr == null ? rec.src : tr;
      rec.out = out;
      if (raw !== out) el.setAttribute(name, out);
    }
  }

  function localizeTree(root) {
    if (!root) return;
    if (root.nodeType === 3) { localizeText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && skipped(root)) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    var n = w.currentNode;
    if (n && n.nodeType === 1) localizeAttrs(n);
    while (w.nextNode()) {
      n = w.currentNode;
      if (n.nodeType === 1) localizeAttrs(n);
      else localizeText(n);
    }
  }

  function observe() {
    if (!observer || !document.body) return;
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ATTRS
    });
  }
  function stopObserver() {
    if (observer) { try { observer.disconnect(); } catch (e) {} }
  }
  function startObserver() {
    if (!observer && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(function (muts) {
        if (busy) return;
        busy = true;
        try {
          for (var i = 0; i < muts.length; i++) {
            var m = muts[i];
            if (m.type === 'characterData') localizeText(m.target);
            else if (m.type === 'attributes') localizeAttrs(m.target);
            else {
              for (var j = 0; j < m.addedNodes.length; j++) {
                var n = m.addedNodes[j];
                if (n.nodeType === 3) localizeText(n);
                else if (n.nodeType === 1) localizeTree(n);
              }
            }
          }
        } finally {
          busy = false;
        }
      });
    }
    observe();
  }

  function applyAll() {
    if (!document.body) return;
    stopObserver();
    busy = true;
    try {
      localizeTree(document.body);
    } finally {
      busy = false;
    }
    if (active !== 'en-GB') startObserver();
  }

  function setLang(code) {
    var ok = false;
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) { ok = true; break; }
    active = ok ? code : 'en-GB';
    var html = document.documentElement;
    if (html) {
      html.setAttribute('lang', active);
      html.setAttribute('dir', isRtl(active) ? 'rtl' : 'ltr');
    }
    if (active === 'en-GB') stopObserver();
    applyAll();
    try { window.dispatchEvent(new CustomEvent('wf-lang', { detail: { code: active } })); } catch (e) {}
    return active;
  }

  function t(text, vars) {
    var src = String(text == null ? '' : text);
    var tr = lookup(src);
    var out = tr == null ? src : tr;
    if (vars) out = out.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
    return out;
  }

  function langInfo(code) {
    for (var i = 0; i < LANGS.length; i++) if (LANGS[i].code === code) return LANGS[i];
    return LANGS[0];
  }

  window.WFi18n = {
    langs: LANGS,
    add: add,
    setLang: setLang,
    getLang: function () { return active; },
    t: t,
    apply: applyAll,
    isRtl: isRtl,
    norm: norm,
    info: langInfo
  };

  /* Language dictionaries. Each key is the English (United Kingdom) phrase. */
  add('en-US', {
    'Theme colour': 'Theme color',
    'Accent colour': 'Accent color',
    'Saved locally': 'Saved locally'
  });

  add('fr', {
    'Studio settings': 'Paramètres du studio',
    'Project name': 'Nom du projet',
    'Saved locally': 'Enregistré localement',
    'Save now': 'Enregistrer maintenant',
    'Switch page': 'Changer de page',
    'Current page': 'Page actuelle',
    'Visual': 'Visuel',
    'Code': 'Code',
    'Search actions': 'Rechercher des actions',
    'Websites': 'Sites',
    'Templates': 'Modèles',
    'Shortcuts': 'Raccourcis',
    'Guide': 'Guide',
    'Export': 'Exporter',
    'About WebForge Studio': 'À propos de WebForge Studio',
    'More actions': 'Plus d’actions',
    'Review this site': 'Vérifier ce site',
    'Code builder': 'Éditeur de code',
    'Code and scripts': 'Code et scripts',
    'Keyboard shortcuts': 'Raccourcis clavier',
    'Undo, Ctrl Z': 'Annuler, Ctrl Z',
    'Redo, Ctrl Y': 'Rétablir, Ctrl Y',
    'Insert': 'Insérer',
    'Style': 'Style',
    'Components': 'Composants',
    'Nothing selected': 'Aucun élément sélectionné',
    'Layers': 'Calques',
    'Pages': 'Pages',
    'Page': 'Page',
    'Theme': 'Thème',
    'Assets': 'Ressources',
    'Check': 'Vérifier',
    'New page': 'Nouvelle page',
    'Duplicate': 'Dupliquer',
    'Find and replace': 'Rechercher et remplacer',
    'Load the college project': 'Charger le projet scolaire',
    'Desktop': 'Ordinateur',
    'Tablet': 'Tablette',
    'Mobile': 'Mobile',
    'Fit': 'Ajuster',
    'Preview': 'Aperçu',
    'Inspector': 'Inspecteur',
    'Studio tools': 'Outils du studio',
    'Publishing': 'Publication',
    'Actions': 'Actions',
    'Start with a section': 'Commencez par une section',
    'Save selection': 'Enregistrer la sélection',
    'Forward': 'Avancer',
    'Backward': 'Reculer',
    'Lock': 'Verrouiller',
    'Filter layers': 'Filtrer les calques',
    'Upload files': 'Importer des fichiers',
    'Show unused': 'Afficher les éléments inutilisés',
    'Filter media': 'Filtrer les médias',
    'This page': 'Cette page',
    'Page name': 'Nom de la page',
    'Address slug': 'Adresse de la page',
    'Page title': 'Titre de la page',
    'Description': 'Description',
    'Site': 'Site',
    'Language': 'Langue',
    'Theme colour': 'Couleur du thème',
    'Project details': 'Détails du projet',
    'Author': 'Auteur',
    'Version': 'Version',
    'Date': 'Date',
    'History': 'Historique',
    'Named versions': 'Versions nommées',
    'Backup': 'Sauvegarde',
    'Project file': 'Fichier du projet',
    'Import file': 'Importer un fichier',
    'Reset this page': 'Réinitialiser cette page',
    'Advanced': 'Avancé',
    'Custom head tags': 'Balises head personnalisées',
    'Custom site CSS': 'CSS personnalisé du site',
    'CSS for this page only': 'CSS pour cette page seulement',
    'Site check': 'Vérification du site',
    'Run checks': 'Lancer les vérifications',
    'Fix titles': 'Corriger les titres',
    'Accent colour': 'Couleur d’accent',
    'Page background': 'Fond de la page',
    'Content width': 'Largeur du contenu',
    'Design tokens': 'Variables de design',
    'Style presets': 'Styles prédéfinis',
    'General': 'Général',
    'Appearance': 'Apparence',
    'Editor': 'Éditeur',
    'Data': 'Données',
    'Studio theme': 'Thème du studio',
    'Light': 'Clair',
    'Dark': 'Sombre',
    'System': 'Système',
    'Layout density': 'Densité de l’interface',
    'Comfortable': 'Confortable',
    'Compact': 'Compacte',
    'Reduce motion': 'Réduire les animations',
    'Layout grid': 'Grille de mise en page',
    'Smart guides': 'Guides intelligents',
    'Canvas dots': 'Points du canevas',
    'Reset the view': 'Réinitialiser la vue',
    'Heading font': 'Police des titres',
    'Body font': 'Police du texte',
    'Corner radius': 'Rayon des angles',
    'Open': 'Ouvrir',
    'Close': 'Fermer',
    'Done': 'Terminé',
    'Cancel': 'Annuler',
    'Delete': 'Supprimer',
    'Edit': 'Modifier',
    'File name': 'Nom du fichier',
    'Download': 'Télécharger',
    'Clear': 'Effacer',
    'Reset': 'Réinitialiser',
    'Import': 'Importer',
    'Studio language': 'Langue du studio',
    'Site language': 'Langue du site',
    'Extra languages': 'Langues supplémentaires',
    'Manage languages': 'Gérer les langues',
    'No other languages yet.': 'Aucune autre langue pour le moment.',
    'Site language in the export': 'Langue du site dans l’export',
    'Changes the language of the WebForge interface. Your website can use a different language.': 'Change la langue de l’interface WebForge. Votre site peut utiliser une autre langue.',
    'The site language sets the html lang value in every export. Extra languages hold translated text for each block.': 'La langue du site définit la valeur html lang dans chaque export. Les langues supplémentaires contiennent le texte traduit de chaque bloc.',
    'Choose the language for WebForge and the default language for your website.': 'Choisissez la langue de WebForge et la langue par défaut de votre site.',
    'Export a finished site': 'Exporter un site terminé',
    'ZIP package': 'Archive ZIP',
    'Website file': 'Fichier du site',
    'Separate files': 'Fichiers séparés',
    'Elements': 'Éléments',
    'Total size': 'Taille totale',
    'Copy': 'Copier',
    'Refresh': 'Actualiser',
    'Open in a tab': 'Ouvrir dans un onglet',
    'Print': 'Imprimer',
    'Close preview': 'Fermer l’aperçu',
    'Previous': 'Précédent',
    'Next': 'Suivant',
    'Review': 'Vérification',
    'Table builder': 'Créateur de tableau',
    'Insert table': 'Insérer le tableau',
    'Add language': 'Ajouter une langue',
    'Search': 'Rechercher',
    'Replace every result': 'Tout remplacer',
    'Desktop 1440': 'Ordinateur 1440',
    'Laptop 1280': 'Portable 1280',
    'Tablet 834': 'Tablette 834',
    'Phone 390': 'Téléphone 390',
    'Untitled project': 'Projet sans titre',
    'Search elements, blocks and templates': 'Rechercher éléments, blocs et modèles',
    'Type a command or an element name': 'Tapez une commande ou le nom d’un élément',
    'Text to find': 'Texte à rechercher',
    'New text': 'Nouveau texte',
    'Add token': 'Ajouter une variable',
    'Download ZIP': 'Télécharger le ZIP',
    'Download HTML': 'Télécharger le HTML'
  });

  add('es', {
    'Studio settings': 'Ajustes del estudio',
    'Project name': 'Nombre del proyecto',
    'Saved locally': 'Guardado localmente',
    'Save now': 'Guardar ahora',
    'Switch page': 'Cambiar de página',
    'Current page': 'Página actual',
    'Visual': 'Visual',
    'Code': 'Código',
    'Search actions': 'Buscar acciones',
    'Websites': 'Sitios',
    'Templates': 'Plantillas',
    'Shortcuts': 'Atajos',
    'Guide': 'Guía',
    'Export': 'Exportar',
    'About WebForge Studio': 'Acerca de WebForge Studio',
    'More actions': 'Más acciones',
    'Review this site': 'Revisar este sitio',
    'Code builder': 'Editor de código',
    'Code and scripts': 'Código y scripts',
    'Keyboard shortcuts': 'Atajos de teclado',
    'Undo, Ctrl Z': 'Deshacer, Ctrl Z',
    'Redo, Ctrl Y': 'Rehacer, Ctrl Y',
    'Insert': 'Insertar',
    'Style': 'Estilo',
    'Components': 'Componentes',
    'Nothing selected': 'Nada seleccionado',
    'Layers': 'Capas',
    'Pages': 'Páginas',
    'Page': 'Página',
    'Theme': 'Tema',
    'Assets': 'Recursos',
    'Check': 'Revisar',
    'New page': 'Página nueva',
    'Duplicate': 'Duplicar',
    'Find and replace': 'Buscar y reemplazar',
    'Load the college project': 'Cargar el proyecto escolar',
    'Desktop': 'Escritorio',
    'Tablet': 'Tableta',
    'Mobile': 'Móvil',
    'Fit': 'Ajustar',
    'Preview': 'Vista previa',
    'Inspector': 'Inspector',
    'Studio tools': 'Herramientas del estudio',
    'Publishing': 'Publicación',
    'Actions': 'Acciones',
    'Start with a section': 'Empieza con una sección',
    'Save selection': 'Guardar selección',
    'Forward': 'Adelante',
    'Backward': 'Atrás',
    'Lock': 'Bloquear',
    'Filter layers': 'Filtrar capas',
    'Upload files': 'Subir archivos',
    'Show unused': 'Mostrar sin usar',
    'Filter media': 'Filtrar medios',
    'This page': 'Esta página',
    'Page name': 'Nombre de la página',
    'Address slug': 'Dirección de la página',
    'Page title': 'Título de la página',
    'Description': 'Descripción',
    'Site': 'Sitio',
    'Language': 'Idioma',
    'Theme colour': 'Color del tema',
    'Project details': 'Detalles del proyecto',
    'Author': 'Autor',
    'Version': 'Versión',
    'Date': 'Fecha',
    'History': 'Historial',
    'Named versions': 'Versiones con nombre',
    'Backup': 'Copia de seguridad',
    'Project file': 'Archivo del proyecto',
    'Import file': 'Importar archivo',
    'Reset this page': 'Restablecer esta página',
    'Advanced': 'Avanzado',
    'Custom head tags': 'Etiquetas head personalizadas',
    'Custom site CSS': 'CSS personalizado del sitio',
    'CSS for this page only': 'CSS solo para esta página',
    'Site check': 'Revisión del sitio',
    'Run checks': 'Ejecutar revisiones',
    'Fix titles': 'Corregir títulos',
    'Accent colour': 'Color de acento',
    'Page background': 'Fondo de la página',
    'Content width': 'Ancho del contenido',
    'Design tokens': 'Variables de diseño',
    'Style presets': 'Estilos predefinidos',
    'General': 'General',
    'Appearance': 'Apariencia',
    'Editor': 'Editor',
    'Data': 'Datos',
    'Studio theme': 'Tema del estudio',
    'Light': 'Claro',
    'Dark': 'Oscuro',
    'System': 'Sistema',
    'Layout density': 'Densidad de la interfaz',
    'Comfortable': 'Cómoda',
    'Compact': 'Compacta',
    'Reduce motion': 'Reducir animaciones',
    'Layout grid': 'Cuadrícula de diseño',
    'Smart guides': 'Guías inteligentes',
    'Canvas dots': 'Puntos del lienzo',
    'Reset the view': 'Restablecer la vista',
    'Heading font': 'Fuente de títulos',
    'Body font': 'Fuente del texto',
    'Corner radius': 'Radio de esquinas',
    'Open': 'Abrir',
    'Close': 'Cerrar',
    'Done': 'Listo',
    'Cancel': 'Cancelar',
    'Delete': 'Eliminar',
    'Edit': 'Editar',
    'File name': 'Nombre del archivo',
    'Download': 'Descargar',
    'Clear': 'Borrar',
    'Reset': 'Restablecer',
    'Import': 'Importar',
    'Studio language': 'Idioma del estudio',
    'Site language': 'Idioma del sitio',
    'Extra languages': 'Idiomas adicionales',
    'Manage languages': 'Gestionar idiomas',
    'No other languages yet.': 'Aún no hay otros idiomas.',
    'Site language in the export': 'Idioma del sitio en la exportación',
    'Changes the language of the WebForge interface. Your website can use a different language.': 'Cambia el idioma de la interfaz de WebForge. Tu sitio puede usar otro idioma.',
    'The site language sets the html lang value in every export. Extra languages hold translated text for each block.': 'El idioma del sitio define el valor html lang en cada exportación. Los idiomas adicionales guardan el texto traducido de cada bloque.',
    'Choose the language for WebForge and the default language for your website.': 'Elige el idioma de WebForge y el idioma predeterminado de tu sitio.',
    'Export a finished site': 'Exportar un sitio terminado',
    'ZIP package': 'Paquete ZIP',
    'Website file': 'Archivo del sitio',
    'Separate files': 'Archivos separados',
    'Elements': 'Elementos',
    'Total size': 'Tamaño total',
    'Copy': 'Copiar',
    'Refresh': 'Actualizar',
    'Open in a tab': 'Abrir en una pestaña',
    'Print': 'Imprimir',
    'Close preview': 'Cerrar vista previa',
    'Previous': 'Anterior',
    'Next': 'Siguiente',
    'Review': 'Revisión',
    'Table builder': 'Creador de tablas',
    'Insert table': 'Insertar tabla',
    'Add language': 'Añadir idioma',
    'Search': 'Buscar',
    'Replace every result': 'Reemplazar todo',
    'Desktop 1440': 'Escritorio 1440',
    'Laptop 1280': 'Portátil 1280',
    'Tablet 834': 'Tableta 834',
    'Phone 390': 'Teléfono 390',
    'Untitled project': 'Proyecto sin título',
    'Search elements, blocks and templates': 'Buscar elementos, bloques y plantillas',
    'Type a command or an element name': 'Escribe un comando o el nombre de un elemento',
    'Text to find': 'Texto a buscar',
    'New text': 'Texto nuevo',
    'Add token': 'Añadir variable',
    'Download ZIP': 'Descargar ZIP',
    'Download HTML': 'Descargar HTML'
  });

  add('de', {
    'Studio settings': 'Studio-Einstellungen',
    'Project name': 'Projektname',
    'Saved locally': 'Lokal gespeichert',
    'Save now': 'Jetzt speichern',
    'Switch page': 'Seite wechseln',
    'Current page': 'Aktuelle Seite',
    'Visual': 'Visuell',
    'Code': 'Code',
    'Search actions': 'Aktionen suchen',
    'Websites': 'Websites',
    'Templates': 'Vorlagen',
    'Shortcuts': 'Tastenkürzel',
    'Guide': 'Anleitung',
    'Export': 'Exportieren',
    'About WebForge Studio': 'Über WebForge Studio',
    'More actions': 'Weitere Aktionen',
    'Review this site': 'Diese Website prüfen',
    'Code builder': 'Code-Editor',
    'Code and scripts': 'Code und Skripte',
    'Keyboard shortcuts': 'Tastaturkürzel',
    'Undo, Ctrl Z': 'Rückgängig, Strg Z',
    'Redo, Ctrl Y': 'Wiederholen, Strg Y',
    'Insert': 'Einfügen',
    'Style': 'Stil',
    'Components': 'Komponenten',
    'Nothing selected': 'Nichts ausgewählt',
    'Layers': 'Ebenen',
    'Pages': 'Seiten',
    'Page': 'Seite',
    'Theme': 'Design',
    'Assets': 'Mediathek',
    'Check': 'Prüfen',
    'New page': 'Neue Seite',
    'Duplicate': 'Duplizieren',
    'Find and replace': 'Suchen und ersetzen',
    'Load the college project': 'Schulprojekt laden',
    'Desktop': 'Desktop',
    'Tablet': 'Tablet',
    'Mobile': 'Mobil',
    'Fit': 'Anpassen',
    'Preview': 'Vorschau',
    'Inspector': 'Inspektor',
    'Studio tools': 'Studio-Werkzeuge',
    'Publishing': 'Veröffentlichen',
    'Actions': 'Aktionen',
    'Start with a section': 'Mit einem Abschnitt beginnen',
    'Save selection': 'Auswahl speichern',
    'Forward': 'Nach vorn',
    'Backward': 'Nach hinten',
    'Lock': 'Sperren',
    'Filter layers': 'Ebenen filtern',
    'Upload files': 'Dateien hochladen',
    'Show unused': 'Unbenutzte anzeigen',
    'Filter media': 'Medien filtern',
    'This page': 'Diese Seite',
    'Page name': 'Seitenname',
    'Address slug': 'Seitenadresse',
    'Page title': 'Seitentitel',
    'Description': 'Beschreibung',
    'Site': 'Website',
    'Language': 'Sprache',
    'Theme colour': 'Themenfarbe',
    'Project details': 'Projektdetails',
    'Author': 'Autor',
    'Version': 'Version',
    'Date': 'Datum',
    'History': 'Verlauf',
    'Named versions': 'Benannte Versionen',
    'Backup': 'Sicherung',
    'Project file': 'Projektdatei',
    'Import file': 'Datei importieren',
    'Reset this page': 'Diese Seite zurücksetzen',
    'Advanced': 'Erweitert',
    'Custom head tags': 'Eigene Head-Tags',
    'Custom site CSS': 'Eigenes Website-CSS',
    'CSS for this page only': 'CSS nur für diese Seite',
    'Site check': 'Website-Prüfung',
    'Run checks': 'Prüfung starten',
    'Fix titles': 'Titel korrigieren',
    'Accent colour': 'Akzentfarbe',
    'Page background': 'Seitenhintergrund',
    'Content width': 'Inhaltsbreite',
    'Design tokens': 'Design-Variablen',
    'Style presets': 'Stilvorlagen',
    'General': 'Allgemein',
    'Appearance': 'Darstellung',
    'Editor': 'Editor',
    'Data': 'Daten',
    'Studio theme': 'Studio-Design',
    'Light': 'Hell',
    'Dark': 'Dunkel',
    'System': 'System',
    'Layout density': 'Layout-Dichte',
    'Comfortable': 'Komfortabel',
    'Compact': 'Kompakt',
    'Reduce motion': 'Bewegung reduzieren',
    'Layout grid': 'Layout-Raster',
    'Smart guides': 'Intelligente Führungslinien',
    'Canvas dots': 'Rasterpunkte',
    'Reset the view': 'Ansicht zurücksetzen',
    'Heading font': 'Überschriftenschrift',
    'Body font': 'Textschrift',
    'Corner radius': 'Eckenradius',
    'Open': 'Öffnen',
    'Close': 'Schließen',
    'Done': 'Fertig',
    'Cancel': 'Abbrechen',
    'Delete': 'Löschen',
    'Edit': 'Bearbeiten',
    'File name': 'Dateiname',
    'Download': 'Herunterladen',
    'Clear': 'Leeren',
    'Reset': 'Zurücksetzen',
    'Import': 'Importieren',
    'Studio language': 'Studio-Sprache',
    'Site language': 'Website-Sprache',
    'Extra languages': 'Zusätzliche Sprachen',
    'Manage languages': 'Sprachen verwalten',
    'No other languages yet.': 'Noch keine weiteren Sprachen.',
    'Site language in the export': 'Website-Sprache im Export',
    'Changes the language of the WebForge interface. Your website can use a different language.': 'Ändert die Sprache der WebForge-Oberfläche. Ihre Website kann eine andere Sprache verwenden.',
    'The site language sets the html lang value in every export. Extra languages hold translated text for each block.': 'Die Website-Sprache legt den html-lang-Wert in jedem Export fest. Zusätzliche Sprachen enthalten übersetzten Text für jeden Block.',
    'Choose the language for WebForge and the default language for your website.': 'Wählen Sie die Sprache für WebForge und die Standardsprache Ihrer Website.',
    'Export a finished site': 'Fertige Website exportieren',
    'ZIP package': 'ZIP-Paket',
    'Website file': 'Website-Datei',
    'Separate files': 'Einzelne Dateien',
    'Elements': 'Elemente',
    'Total size': 'Gesamtgröße',
    'Copy': 'Kopieren',
    'Refresh': 'Aktualisieren',
    'Open in a tab': 'In neuem Tab öffnen',
    'Print': 'Drucken',
    'Close preview': 'Vorschau schließen',
    'Previous': 'Zurück',
    'Next': 'Weiter',
    'Review': 'Prüfung',
    'Table builder': 'Tabellen-Editor',
    'Insert table': 'Tabelle einfügen',
    'Add language': 'Sprache hinzufügen',
    'Search': 'Suchen',
    'Replace every result': 'Alle ersetzen',
    'Desktop 1440': 'Desktop 1440',
    'Laptop 1280': 'Laptop 1280',
    'Tablet 834': 'Tablet 834',
    'Phone 390': 'Smartphone 390',
    'Untitled project': 'Unbenanntes Projekt',
    'Search elements, blocks and templates': 'Elemente, Blöcke und Vorlagen suchen',
    'Type a command or an element name': 'Befehl oder Elementnamen eingeben',
    'Text to find': 'Gesuchter Text',
    'New text': 'Neuer Text',
    'Add token': 'Variable hinzufügen',
    'Download ZIP': 'ZIP herunterladen',
    'Download HTML': 'HTML herunterladen'
  });

  add('it', {
    'Studio settings': 'Impostazioni dello studio',
    'Project name': 'Nome del progetto',
    'Saved locally': 'Salvato localmente',
    'Save now': 'Salva ora',
    'Switch page': 'Cambia pagina',
    'Current page': 'Pagina corrente',
    'Visual': 'Visivo',
    'Code': 'Codice',
    'Search actions': 'Cerca azioni',
    'Websites': 'Siti',
    'Templates': 'Modelli',
    'Shortcuts': 'Scorciatoie',
    'Guide': 'Guida',
    'Export': 'Esporta',
    'About WebForge Studio': 'Informazioni su WebForge Studio',
    'More actions': 'Altre azioni',
    'Review this site': 'Controlla questo sito',
    'Code builder': 'Editor di codice',
    'Code and scripts': 'Codice e script',
    'Keyboard shortcuts': 'Scorciatoie da tastiera',
    'Undo, Ctrl Z': 'Annulla, Ctrl Z',
    'Redo, Ctrl Y': 'Ripeti, Ctrl Y',
    'Insert': 'Inserisci',
    'Style': 'Stile',
    'Components': 'Componenti',
    'Nothing selected': 'Nessuna selezione',
    'Layers': 'Livelli',
    'Pages': 'Pagine',
    'Page': 'Pagina',
    'Theme': 'Tema',
    'Assets': 'Risorse',
    'Check': 'Controlla',
    'New page': 'Nuova pagina',
    'Duplicate': 'Duplica',
    'Find and replace': 'Trova e sostituisci',
    'Load the college project': 'Carica il progetto scolastico',
    'Desktop': 'Desktop',
    'Tablet': 'Tablet',
    'Mobile': 'Cellulare',
    'Fit': 'Adatta',
    'Preview': 'Anteprima',
    'Inspector': 'Ispettore',
    'Studio tools': 'Strumenti dello studio',
    'Publishing': 'Pubblicazione',
    'Actions': 'Azioni',
    'Start with a section': 'Inizia con una sezione',
    'Save selection': 'Salva selezione',
    'Forward': 'Avanti',
    'Backward': 'Indietro',
    'Lock': 'Blocca',
    'Filter layers': 'Filtra livelli',
    'Upload files': 'Carica file',
    'Show unused': 'Mostra non usati',
    'Filter media': 'Filtra contenuti',
    'This page': 'Questa pagina',
    'Page name': 'Nome della pagina',
    'Address slug': 'Indirizzo della pagina',
    'Page title': 'Titolo della pagina',
    'Description': 'Descrizione',
    'Site': 'Sito',
    'Language': 'Lingua',
    'Theme colour': 'Colore del tema',
    'Project details': 'Dettagli del progetto',
    'Author': 'Autore',
    'Version': 'Versione',
    'Date': 'Data',
    'History': 'Cronologia',
    'Named versions': 'Versioni con nome',
    'Backup': 'Backup',
    'Project file': 'File del progetto',
    'Import file': 'Importa file',
    'Reset this page': 'Reimposta questa pagina',
    'Advanced': 'Avanzate',
    'Custom head tags': 'Tag head personalizzati',
    'Custom site CSS': 'CSS personalizzato del sito',
    'CSS for this page only': 'CSS solo per questa pagina',
    'Site check': 'Controllo del sito',
    'Run checks': 'Esegui controlli',
    'Fix titles': 'Correggi titoli',
    'Accent colour': 'Colore d’accento',
    'Page background': 'Sfondo della pagina',
    'Content width': 'Larghezza del contenuto',
    'Design tokens': 'Variabili di design',
    'Style presets': 'Stili predefiniti',
    'General': 'Generale',
    'Appearance': 'Aspetto',
    'Editor': 'Editor',
    'Data': 'Dati',
    'Studio theme': 'Tema dello studio',
    'Light': 'Chiaro',
    'Dark': 'Scuro',
    'System': 'Sistema',
    'Layout density': 'Densità dell’interfaccia',
    'Comfortable': 'Comoda',
    'Compact': 'Compatta',
    'Reduce motion': 'Riduci animazioni',
    'Layout grid': 'Griglia di layout',
    'Smart guides': 'Guide intelligenti',
    'Canvas dots': 'Punti dell’area di lavoro',
    'Reset the view': 'Reimposta la vista',
    'Heading font': 'Font dei titoli',
    'Body font': 'Font del testo',
    'Corner radius': 'Raggio degli angoli',
    'Open': 'Apri',
    'Close': 'Chiudi',
    'Done': 'Fine',
    'Cancel': 'Annulla',
    'Delete': 'Elimina',
    'Edit': 'Modifica',
    'File name': 'Nome del file',
    'Download': 'Scarica',
    'Clear': 'Svuota',
    'Reset': 'Reimposta',
    'Import': 'Importa',
    'Studio language': 'Lingua dello studio',
    'Site language': 'Lingua del sito',
    'Extra languages': 'Lingue aggiuntive',
    'Manage languages': 'Gestisci lingue',
    'No other languages yet.': 'Ancora nessun’altra lingua.',
    'Site language in the export': 'Lingua del sito nell’esportazione',
    'Changes the language of the WebForge interface. Your website can use a different language.': 'Cambia la lingua dell’interfaccia di WebForge. Il tuo sito può usare un’altra lingua.',
    'The site language sets the html lang value in every export. Extra languages hold translated text for each block.': 'La lingua del sito imposta il valore html lang in ogni esportazione. Le lingue aggiuntive contengono il testo tradotto di ogni blocco.',
    'Choose the language for WebForge and the default language for your website.': 'Scegli la lingua per WebForge e la lingua predefinita del tuo sito.',
    'Export a finished site': 'Esporta un sito finito',
    'ZIP package': 'Pacchetto ZIP',
    'Website file': 'File del sito',
    'Separate files': 'File separati',
    'Elements': 'Elementi',
    'Total size': 'Dimensione totale',
    'Copy': 'Copia',
    'Refresh': 'Aggiorna',
    'Open in a tab': 'Apri in una scheda',
    'Print': 'Stampa',
    'Close preview': 'Chiudi anteprima',
    'Previous': 'Precedente',
    'Next': 'Successivo',
    'Review': 'Controllo',
    'Table builder': 'Creatore di tabelle',
    'Insert table': 'Inserisci tabella',
    'Add language': 'Aggiungi lingua',
    'Search': 'Cerca',
    'Replace every result': 'Sostituisci tutto',
    'Desktop 1440': 'Desktop 1440',
    'Laptop 1280': 'Portatile 1280',
    'Tablet 834': 'Tablet 834',
    'Phone 390': 'Telefono 390',
    'Untitled project': 'Progetto senza titolo',
    'Search elements, blocks and templates': 'Cerca elementi, blocchi e modelli',
    'Type a command or an element name': 'Scrivi un comando o il nome di un elemento',
    'Text to find': 'Testo da trovare',
    'New text': 'Nuovo testo',
    'Add token': 'Aggiungi variabile',
    'Download ZIP': 'Scarica ZIP',
    'Download HTML': 'Scarica HTML'
  });

  add('pt', {
    'Studio settings': 'Definições do estúdio',
    'Project name': 'Nome do projeto',
    'Saved locally': 'Guardado localmente',
    'Save now': 'Guardar agora',
    'Switch page': 'Mudar de página',
    'Current page': 'Página atual',
    'Visual': 'Visual',
    'Code': 'Código',
    'Search actions': 'Procurar ações',
    'Websites': 'Sites',
    'Templates': 'Modelos',
    'Shortcuts': 'Atalhos',
    'Guide': 'Guia',
    'Export': 'Exportar',
    'About WebForge Studio': 'Acerca do WebForge Studio',
    'More actions': 'Mais ações',
    'Review this site': 'Rever este site',
    'Code builder': 'Editor de código',
    'Code and scripts': 'Código e scripts',
    'Keyboard shortcuts': 'Atalhos de teclado',
    'Undo, Ctrl Z': 'Anular, Ctrl Z',
    'Redo, Ctrl Y': 'Refazer, Ctrl Y',
    'Insert': 'Inserir',
    'Style': 'Estilo',
    'Components': 'Componentes',
    'Nothing selected': 'Nada selecionado',
    'Layers': 'Camadas',
    'Pages': 'Páginas',
    'Page': 'Página',
    'Theme': 'Tema',
    'Assets': 'Recursos',
    'Check': 'Verificar',
    'New page': 'Nova página',
    'Duplicate': 'Duplicar',
    'Find and replace': 'Localizar e substituir',
    'Load the college project': 'Carregar o projeto escolar',
    'Desktop': 'Computador',
    'Tablet': 'Tablet',
    'Mobile': 'Telemóvel',
    'Fit': 'Ajustar',
    'Preview': 'Pré-visualização',
    'Inspector': 'Inspetor',
    'Studio tools': 'Ferramentas do estúdio',
    'Publishing': 'Publicação',
    'Actions': 'Ações',
    'Start with a section': 'Comece com uma secção',
    'Save selection': 'Guardar seleção',
    'Forward': 'Avançar',
    'Backward': 'Recuar',
    'Lock': 'Bloquear',
    'Filter layers': 'Filtrar camadas',
    'Upload files': 'Carregar ficheiros',
    'Show unused': 'Mostrar não utilizados',
    'Filter media': 'Filtrar média',
    'This page': 'Esta página',
    'Page name': 'Nome da página',
    'Address slug': 'Endereço da página',
    'Page title': 'Título da página',
    'Description': 'Descrição',
    'Site': 'Site',
    'Language': 'Idioma',
    'Theme colour': 'Cor do tema',
    'Project details': 'Detalhes do projeto',
    'Author': 'Autor',
    'Version': 'Versão',
    'Date': 'Data',
    'History': 'Histórico',
    'Named versions': 'Versões com nome',
    'Backup': 'Cópia de segurança',
    'Project file': 'Ficheiro do projeto',
    'Import file': 'Importar ficheiro',
    'Reset this page': 'Repor esta página',
    'Advanced': 'Avançado',
    'Custom head tags': 'Etiquetas head personalizadas',
    'Custom site CSS': 'CSS personalizado do site',
    'CSS for this page only': 'CSS só para esta página',
    'Site check': 'Verificação do site',
    'Run checks': 'Executar verificações',
    'Fix titles': 'Corrigir títulos',
    'Accent colour': 'Cor de destaque',
    'Page background': 'Fundo da página',
    'Content width': 'Largura do conteúdo',
    'Design tokens': 'Variáveis de design',
    'Style presets': 'Estilos predefinidos',
    'General': 'Geral',
    'Appearance': 'Aspeto',
    'Editor': 'Editor',
    'Data': 'Dados',
    'Studio theme': 'Tema do estúdio',
    'Light': 'Claro',
    'Dark': 'Escuro',
    'System': 'Sistema',
    'Layout density': 'Densidade da interface',
    'Comfortable': 'Confortável',
    'Compact': 'Compacta',
    'Reduce motion': 'Reduzir animações',
    'Layout grid': 'Grelha de esquema',
    'Smart guides': 'Guias inteligentes',
    'Canvas dots': 'Pontos da tela',
    'Reset the view': 'Repor a vista',
    'Heading font': 'Tipo de letra dos títulos',
    'Body font': 'Tipo de letra do texto',
    'Corner radius': 'Raio dos cantos',
    'Open': 'Abrir',
    'Close': 'Fechar',
    'Done': 'Concluído',
    'Cancel': 'Cancelar',
    'Delete': 'Eliminar',
    'Edit': 'Editar',
    'File name': 'Nome do ficheiro',
    'Download': 'Transferir',
    'Clear': 'Limpar',
    'Reset': 'Repor',
    'Import': 'Importar',
    'Studio language': 'Idioma do estúdio',
    'Site language': 'Idioma do site',
    'Extra languages': 'Idiomas adicionais',
    'Manage languages': 'Gerir idiomas',
    'No other languages yet.': 'Ainda não há outros idiomas.',
    'Site language in the export': 'Idioma do site na exportação',
    'Changes the language of the WebForge interface. Your website can use a different language.': 'Muda o idioma da interface do WebForge. O seu site pode usar outro idioma.',
    'The site language sets the html lang value in every export. Extra languages hold translated text for each block.': 'O idioma do site define o valor html lang em cada exportação. Os idiomas adicionais guardam o texto traduzido de cada bloco.',
    'Choose the language for WebForge and the default language for your website.': 'Escolha o idioma do WebForge e o idioma predefinido do seu site.',
    'Export a finished site': 'Exportar um site concluído',
    'ZIP package': 'Pacote ZIP',
    'Website file': 'Ficheiro do site',
    'Separate files': 'Ficheiros separados',
    'Elements': 'Elementos',
    'Total size': 'Tamanho total',
    'Copy': 'Copiar',
    'Refresh': 'Atualizar',
    'Open in a tab': 'Abrir num separador',
    'Print': 'Imprimir',
    'Close preview': 'Fechar pré-visualização',
    'Previous': 'Anterior',
    'Next': 'Seguinte',
    'Review': 'Revisão',
    'Table builder': 'Criador de tabelas',
    'Insert table': 'Inserir tabela',
    'Add language': 'Adicionar idioma',
    'Search': 'Procurar',
    'Replace every result': 'Substituir tudo',
    'Desktop 1440': 'Computador 1440',
    'Laptop 1280': 'Portátil 1280',
    'Tablet 834': 'Tablet 834',
    'Phone 390': 'Telemóvel 390',
    'Untitled project': 'Projeto sem título',
    'Search elements, blocks and templates': 'Procurar elementos, blocos e modelos',
    'Type a command or an element name': 'Escreva um comando ou o nome de um elemento',
    'Text to find': 'Texto a localizar',
    'New text': 'Novo texto',
    'Add token': 'Adicionar variável',
    'Download ZIP': 'Transferir ZIP',
    'Download HTML': 'Transferir HTML'
  });

  /* LANGS_END */
})();
