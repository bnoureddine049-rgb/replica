// Langue de l'interface : français (texte du code) ou arabe (traduit à l'affichage, de droite à gauche).
const KEY = "replica.lang";
let lang = "ar";
try { lang = localStorage.getItem(KEY) || "ar"; } catch {}

const AR = {
  "Accueil": "الرئيسية", "Images": "الصور", "Animer": "تحريك", "Éditeur": "المحرر", "Projets": "المشاريع",
  "Bonjour": "مرحبًا",
  "Créez une image, animez-la, puis montez votre vidéo, depuis votre téléphone.": "أنشئ صورة، حرّكها، ثم اصنع فيديوك، كل ذلك من هاتفك.",
  "Le quota est remis à zéro chaque jour à 00:00 UTC. Images générées par IA (FLUX.1 schnell).": "تُعاد الحصة إلى الصفر كل يوم عند 00:00 UTC. الصور مولّدة بالذكاء الاصطناعي (FLUX.1 schnell).",
  "Commencer": "ابدأ",
  "Générer une image": "توليد صورة", "Décrivez-la en une phrase.": "صِفها بجملة واحدة.",
  "Animer une image": "تحريك صورة", "Zoom et panoramique, aperçu immédiat.": "تكبير وتحريك الكاميرا مع معاينة فورية.",
  "Monter une vidéo": "مونتاج فيديو", "Importez vos clips et assemblez-les.": "استورد مقاطعك وركّبها معًا.",
  "Projets récents": "المشاريع الأخيرة", "Voir": "عرض",
  "Aucun projet pour l’instant. Ouvrez l’éditeur pour en créer un.": "لا توجد مشاريع بعد. افتح المحرر لإنشاء مشروع.",
  "Décrivez ce que vous voulez voir.": "صِف ما تريد رؤيته.", "Description": "الوصف",
  "Un phare sur une falaise au lever du soleil": "منارة على جرف صخري عند شروق الشمس",
  "Format": "الشكل", "Style": "النمط",
  "Photo réaliste": "صورة واقعية", "Illustration": "رسم توضيحي", "Cinéma": "سينمائي", "Dessin animé": "رسوم متحركة",
  "Génération en cours…": "جارٍ التوليد…",
  "Images générées par IA. Le service est gratuit et limité : le quota du jour est partagé. Format carré, recadré selon le format choisi.": "الصور مولّدة بالذكاء الاصطناعي. الخدمة مجانية ومحدودة: حصة اليوم مشتركة بين الجميع. الصورة مربعة وتُقصّ حسب الشكل المختار.",
  "Retirer": "إزالة",
  "Aucune image pour l’instant. Écrivez une description, puis touchez Générer.": "لا توجد صور بعد. اكتب وصفًا ثم اضغط توليد.",
  "Ajoutez un mouvement de caméra à une image fixe.": "أضف حركة كاميرا إلى صورة ثابتة.",
  "Choisissez une image pour commencer.": "اختر صورة للبدء.", "Choisir une image": "اختيار صورة",
  "Mouvement": "الحركة", "Zoom avant": "تكبير", "Zoom arrière": "تصغير",
  "Panoramique vers la droite": "تحريك نحو اليمين", "Panoramique vers la gauche": "تحريك نحو اليسار",
  "Durée :": "المدة :", "Intensité :": "الشدة :", "s": "ث",
  "Lire l’aperçu": "تشغيل المعاينة", "Exporter la vidéo": "تصدير الفيديو",
  "Le mouvement est calculé sur votre téléphone, sans IA. L’export crée un fichier vidéo (sans son) enregistré en temps réel : gardez l’écran allumé pendant l’export.": "تُحسب الحركة على هاتفك دون ذكاء اصطناعي. يُنتج التصدير ملف فيديو (بلا صوت) يُسجَّل في الوقت الحقيقي: أبقِ الشاشة مضاءة أثناءه.",
  "Ajouter à l’éditeur": "إضافة إلى المحرر",
  "Importez vos clips, réglez-les, puis exportez le montage.": "استورد مقاطعك، اضبطها، ثم صدّر المونتاج.",
  "Nom du projet": "اسم المشروع", "Importer des clips": "استيراد مقاطع", "Exporter le montage": "تصدير المونتاج",
  "Enregistrer dans la bibliothèque": "حفظ في المشاريع",
  "L’export est enregistré en temps réel (le son des vidéos est conservé) : gardez l’écran allumé. Les médias restent dans la page ouverte : réimportez-les après fermeture.": "يُسجَّل التصدير في الوقت الحقيقي (ويُحفظ صوت الفيديوهات): أبقِ الشاشة مضاءة. تبقى الملفات في الصفحة المفتوحة فقط، فأعد استيرادها بعد الإغلاق.",
  "Piste vidéo": "مسار الفيديو", "Aucun clip. Touchez Importer des clips.": "لا توجد مقاطع. اضغط استيراد مقاطع.",
  "Importez un clip pour voir l’aperçu.": "استورد مقطعًا لرؤية المعاينة.",
  "Début :": "البداية :", "Fin :": "النهاية :", "Texte sur le clip": "نص على المقطع", "Position du texte": "موضع النص",
  "Haut": "أعلى", "Centre": "وسط", "Bas": "أسفل", "◀ Reculer": "◀ تأخير", "Avancer ▶": "تقديم ▶", "Supprimer": "حذف",
  "Retrouvez vos projets enregistrés.": "اعثر على مشاريعك المحفوظة.", "Nouveau projet": "مشروع جديد",
  "Ma première vidéo": "فيديوي الأول", "Créer": "إنشاء", "Ouvrir": "فتح",
  "Aucun projet. Donnez un nom ci-dessus, puis touchez Créer.": "لا توجد مشاريع. اكتب اسمًا أعلاه ثم اضغط إنشاء.",
  "Écrivez une description d’abord.": "اكتب وصفًا أولًا.", "Quota du jour épuisé. Il repart à 00:00 UTC.": "انتهت حصة اليوم. تتجدد عند 00:00 UTC.",
  "Connexion impossible. Vérifiez Internet.": "تعذّر الاتصال. تحقق من الإنترنت.", "Stockage local indisponible ou plein.": "التخزين المحلي غير متاح أو ممتلئ.",
  "Choisissez d’abord une image.": "اختر صورة أولًا.", "Export non pris en charge par ce navigateur.": "التصدير غير مدعوم في هذا المتصفح.",
  "Projet enregistré.": "تم حفظ المشروع.", "Importez d’abord un clip.": "استورد مقطعًا أولًا.", "Donnez un nom au projet.": "اكتب اسمًا للمشروع.",
  "Projet ouvert. Réimportez vos médias.": "فُتح المشروع. أعد استيراد ملفاتك.",
  "Vidéo illisible.": "الفيديو غير قابل للقراءة.", "Image illisible.": "الصورة غير قابلة للقراءة.", "Aucune image enregistrée.": "لم يُسجَّل أي إطار.",
  "Musique": "الموسيقى", "Aucune": "بلا", "Calme": "هادئة", "Dynamique": "حماسية", "Mystère": "غامضة",
  "Importer ma musique": "استيراد موسيقاي", "Volume :": "مستوى الصوت :", "Écouter": "استماع", "Arrêter": "إيقاف",
  "Choisissez d’abord une musique.": "اختر موسيقى أولًا.", "Musique illisible.": "الموسيقى غير قابلة للقراءة.",
  "Transition d’entrée": "انتقال الدخول", "Fondu": "تلاشٍ", "Glissement": "انزلاق", "Zoom": "تقريب",
  "Les musiques proposées sont créées par votre téléphone (libres de droits). Pour vos propres fichiers, vérifiez que vous avez le droit de les utiliser. La musique se mélange au son des vidéos et s’éteint doucement à la fin.": "الموسيقى المقترحة يولّدها هاتفك (بلا حقوق نشر). عند استيراد ملفاتك تأكد أن لديك حق استخدامها. تُمزج الموسيقى مع صوت الفيديوهات وتخفت تدريجيًا في النهاية.",
  "Les transitions apparaissent dans la vidéo exportée, pas dans l’aperçu.": "تظهر الانتقالات في الفيديو المُصدَّر وليس في المعاينة.",
  "Sous-titres automatiques": "ترجمة نصية تلقائية", "Langue parlée": "اللغة المنطوقة", "Arabe": "العربية", "Langue française": "الفرنسية", "Anglais": "الإنجليزية", "Détection auto": "اكتشاف تلقائي",
  "Générer les sous-titres": "توليد الترجمة النصية", "Préparation de l’audio…": "جارٍ تحضير الصوت…", "Chargement du modèle…": "جارٍ تحميل النموذج…", "Modèle prêt.": "النموذج جاهز.",
  "Transcription en cours… (peut prendre une minute)": "جارٍ تفريغ الكلام… (قد يستغرق دقيقة)",
  "Sous-titres prêts. Vérifiez-les avant l’export.": "الترجمة جاهزة. راجعها قبل التصدير.", "Aucune parole détectée.": "لم يُكتشف أي كلام.", "Impossible de lire le son de ce clip.": "تعذّر قراءة صوت هذا المقطع.",
  "Le modèle de reconnaissance (environ 80 Mo) se télécharge une seule fois, puis reste sur votre téléphone. Réglez d’abord Début et Fin. L’arabe standard est bien reconnu, les dialectes beaucoup moins : corrigez le texte si besoin.": "يُنزَّل نموذج التعرف على الكلام (نحو 80 MB) مرة واحدة ثم يبقى على هاتفك. اضبط البداية والنهاية أولًا. العربية الفصحى تُفهم جيدًا أما اللهجات فأقل بكثير: صحّح النص عند الحاجة.",
  "Voix off": "التعليق الصوتي", "● Enregistrer": "● تسجيل", "■ Arrêter": "■ إيقاف", "Aucun enregistrement.": "لا يوجد تسجيل.",
  "Début de la voix :": "بداية الصوت :", "Volume de la voix :": "مستوى الصوت :",
  "Micro refusé ou indisponible.": "الميكروفون مرفوض أو غير متاح.", "Enregistrez d’abord votre voix.": "سجّل صوتك أولًا.",
  "La voix off est ajoutée à l’export, à l’instant choisi. La musique baisse toute seule quand vous parlez. Un nouvel enregistrement remplace le précédent.": "يُضاف التعليق الصوتي إلى الفيديو المُصدَّر في اللحظة التي تختارها. وتنخفض الموسيقى تلقائيًا أثناء كلامك. التسجيل الجديد يحلّ محل السابق.",
  "Qualité d’export": "جودة التصدير",
  "1080p donne une image plus nette, mais un fichier plus lourd et un export plus exigeant : essayez 720p si la vidéo saccade.": "1080p يعطي صورة أوضح لكن الملف أثقل والتصدير أصعب على الهاتف: جرّب 720p إذا كان الفيديو متقطعًا.",
  "Personnage": "الشخصية", "Aucun personnage": "بلا شخصية", "Personnage +": "حفظ كشخصية", "Mes personnages": "شخصياتي", "Personnage enregistré.": "تم حفظ الشخصية.",
  "Choisissez un personnage pour garder le même visage et les mêmes vêtements dans une nouvelle scène. Le résultat reste approximatif, et une image avec personnage consomme environ deux fois plus du quota gratuit.": "اختر شخصية لتحافظ على الوجه والملابس نفسها في مشهد جديد. النتيجة تقريبية، والصورة مع شخصية تستهلك نحو ضعف الحصة المجانية.",
  "Image de référence invalide.": "الصورة المرجعية غير صالحة.",
  "Replica, accueil": "Replica، الرئيسية", "Navigation principale": "التنقل الرئيسي", "Quota du jour": "حصة اليوم", "Image à animer": "الصورة المراد تحريكها",
  "Description vide.": "الوصف فارغ.", "Description trop longue (400 caractères max).": "الوصف طويل جدًا (400 حرف كحد أقصى).",
  "Origine non autorisée.": "مصدر غير مسموح.", "Erreur du service d’images.": "خطأ في خدمة الصور.",
  "Génération impossible pour le moment (quota du jour peut-être épuisé).": "تعذّر التوليد حاليًا (ربما انتهت حصة اليوم).",
};
const RULES = [
  [/^(\d+) images? restantes? aujourd’hui$/, "$1 صورة متبقية اليوم"],
  [/^Générer \((\d+) restantes?\)$/, "توليد ($1 متبقية)"],
  [/^(\S+) · (\d+) clips? · (\d{2}\/\d{2}\/\d{4})$/, "$1 · $2 مقطع · $3"],
  [/^(\S+) · (\d+) clips?$/, "$1 · $2 مقطع"],
  [/^Export… (\d+) %$/, "جارٍ التصدير… $1 %"],
  [/^Télécharger \((\w+), (\d+×\d+)\)$/, "تحميل ($1، $2)"],
  [/^Animation (\d+)$/, "تحريك $1"],
  [/^Enregistrement… (\d+:\d+)$/, "جارٍ التسجيل… $1"],
  [/^Voix enregistrée · (\d+:\d+)$/, "تم تسجيل الصوت · $1"],
  [/^Téléchargement du modèle… (\d+) %$/, "جارٍ تنزيل النموذج… $1 %"],
  [/^Sous-titres impossibles : (.*)$/, "تعذّر إنشاء الترجمة : $1"],
  [/^Export impossible : (.*)$/, "تعذّر التصدير : $1"],
];
const tr = (s) => {
  const k = s.trim(); if (!k) return s;
  let v = AR[k];
  if (v === undefined) for (const [re, rep] of RULES) if (re.test(k)) { v = k.replace(re, rep); break; }
  if (v === undefined) { const m = k.match(/^(.*) · Replica$/); if (m && AR[m[1]]) v = AR[m[1]] + " · Replica"; }
  return v === undefined ? s : s.replace(k, v);
};

// Chaque texte garde son original français : on peut revenir en arrière sans rien perdre.
const ATTRS = ["placeholder", "aria-label", "alt", "title"];
function text(n) {
  if (n._out === undefined || n.nodeValue !== n._out) n._fr = n.nodeValue;
  const v = lang === "ar" ? tr(n._fr) : n._fr; n._out = v;
  if (n.nodeValue !== v) n.nodeValue = v;
}
function attrs(el) {
  for (const a of ATTRS) {
    if (!el.hasAttribute(a)) continue;
    const o = (el._o ||= {}), fr = (el._fr ||= {}), cur = el.getAttribute(a);
    if (o[a] === undefined || cur !== o[a]) fr[a] = cur;
    const v = lang === "ar" ? tr(fr[a]) : fr[a]; o[a] = v;
    if (cur !== v) el.setAttribute(a, v);
  }
}
function walk(n) {
  if (n.nodeType === 3) return text(n);
  if (n.nodeType !== 1 || n.tagName === "SCRIPT" || n.tagName === "STYLE") return;
  attrs(n); n.childNodes.forEach(walk);
}
new MutationObserver((ms) => {
  for (const m of ms) {
    if (m.type === "childList") m.addedNodes.forEach(walk);
    else if (m.type === "characterData") { if (m.target.parentNode && !/^(SCRIPT|STYLE)$/.test(m.target.parentNode.tagName)) text(m.target); }
    else attrs(m.target);
  }
}).observe(document, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });

const btn = document.getElementById("lang");
function setLang(l) {
  lang = l; try { localStorage.setItem(KEY, l); } catch {}
  document.documentElement.lang = l; document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
  btn.textContent = l === "ar" ? "Français" : "العربية"; walk(document.documentElement);
}
btn.onclick = () => setLang(lang === "ar" ? "fr" : "ar");
setLang(lang);
