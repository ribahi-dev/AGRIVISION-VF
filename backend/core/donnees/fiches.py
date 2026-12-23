"""Données de base : cultures, maladies et fiches en français et en arabe.

Les codes viennent des dossiers de PlantVillage ; ceux de l'olivier, de
ml/photos_olivier.py. Contenu rédigé à titre pédagogique :
IL DOIT ÊTRE VÉRIFIÉ par le groupe avec une source fiable (ONSSA, ONCA, agronome).
"""

# (nom, code de la classe saine)
CULTURES = {
    "tomate": ("Tomate", "Tomato___healthy"),
    "pomme_de_terre": ("Pomme de terre", "Potato___healthy"),
    "poivron": ("Poivron", "Pepper,_bell___healthy"),
    "olivier": ("Olivier", "Olive___healthy"),
}

_CONSEIL_FR = (
    "Avant tout traitement chimique, demander l'avis d'un technicien et choisir un produit "
    "homologué par l'ONSSA pour cette culture."
)
_CONSEIL_AR = (
    "قبل أي معالجة كيميائية، استشر تقنيا فلاحيا "
    "واختر منتجا مرخصا من طرف أونسا لهذه الزراعة."
)


def _maladie(culture, code, fr, ar):
    """fr et ar : (nom, symptômes, causes, traitements)."""
    fiches = {}
    for langue, (nom, symptomes, causes, traitements), conseil in (
        ("fr", fr, _CONSEIL_FR), ("ar", ar, _CONSEIL_AR),
    ):
        fiches[langue] = {
            "nom": nom, "symptomes": symptomes, "causes": causes,
            "traitements": [*traitements, conseil], "images": [],
        }
    return {"culture": culture, "code": code, "fiches": fiches}


_TACHES_BACT_FR = (
    ["Petites taches brunes à noires, d'aspect graisseux, sur les feuilles",
     "Jaunissement puis chute des feuilles", "Taches rugueuses sur les fruits"],
    ["Bactéries du genre Xanthomonas", "Semences ou plants contaminés",
     "Temps chaud et humide, éclaboussures d'eau"],
    ["Retirer et détruire les plants très atteints", "Éviter l'arrosage par aspersion",
     "Utiliser des semences saines et pratiquer une rotation des cultures"],
)
_TACHES_BACT_AR = (
    ["بقع صغيرة بنية إلى سوداء ذات مظهر دهني على الأوراق", "اصفرار الأوراق ثم سقوطها",
     "بقع خشنة على الثمار"],
    ["بكتيريا من جنس زانثوموناس", "بذور أو شتلات ملوثة", "طقس حار ورطب ورذاذ الماء"],
    ["إزالة النباتات المصابة بشدة وإتلافها", "تجنب السقي بالرش",
     "استعمال بذور سليمة واتباع الدورة الزراعية"],
)
_ALTERNARIOSE_FR = (
    ["Taches brunes avec des anneaux concentriques, en forme de cible",
     "Atteinte des feuilles du bas en premier", "Jaunissement autour des taches"],
    ["Champignon du genre Alternaria", "Alternance de temps humide et sec",
     "Plantes affaiblies ou mal nourries"],
    ["Retirer les feuilles atteintes", "Arroser au pied et garder le feuillage sec",
     "Pratiquer une rotation d'au moins deux ans"],
)
_ALTERNARIOSE_AR = (
    ["بقع بنية بحلقات متداخلة تشبه الهدف", "تبدأ الإصابة بالأوراق السفلى", "اصفرار حول البقع"],
    ["فطر من جنس ألترناريا", "تناوب الرطوبة والجفاف", "نباتات ضعيفة أو سيئة التغذية"],
    ["إزالة الأوراق المصابة", "السقي عند قاعدة النبات وإبقاء الأوراق جافة",
     "دورة زراعية لا تقل عن سنتين"],
)
_MILDIOU_FR = (
    ["Grandes taches vert sombre puis brunes, d'aspect mouillé",
     "Duvet blanc sous les feuilles par temps humide",
     "Pourriture brune des fruits ou des tubercules"],
    ["Phytophthora infestans, proche d'un champignon", "Temps frais et humide",
     "Restes de culture ou tubercules contaminés"],
    ["Agir vite : la maladie se propage en quelques jours",
     "Retirer et détruire les plants atteints, sans les composter",
     "Aérer la culture et éviter de mouiller le feuillage"],
)
_MILDIOU_AR = (
    ["بقع كبيرة خضراء داكنة ثم بنية ذات مظهر مبلل", "زغب أبيض أسفل الأوراق في الجو الرطب",
     "تعفن بني للثمار أو الدرنات"],
    ["فيتوفثورا إنفستانس، كائن قريب من الفطريات", "طقس بارد ورطب",
     "بقايا المحصول أو درنات ملوثة"],
    ["التدخل بسرعة لأن المرض ينتشر في بضعة أيام",
     "إزالة النباتات المصابة وإتلافها دون تحويلها إلى سماد",
     "تهوية الزراعة وتجنب تبليل الأوراق"],
)

MALADIES = [
    _maladie("olivier", "Olive___Peacock_spot",
             ("Œil de paon de l'olivier",
              ["Taches rondes brunes à noires sur la face supérieure des feuilles",
               "Halo jaune autour des taches, comme un œil de plume de paon",
               "Jaunissement puis chute des feuilles, rameaux dégarnis"],
              ["Champignon Venturia oleaginea (ancien nom : Spilocaea oleagina)",
               "Pluies d'automne, d'hiver et de début de printemps, autour de 15 °C",
               "Feuilles mouillées pendant plus de 12 heures"],
              ["Tailler pour aérer l'arbre et faire sécher les feuilles plus vite",
               "Éviter l'excès d'azote et l'arrosage du feuillage",
               "Surveiller les arbres avant les pluies d'automne et décider avec un technicien "
               "d'un traitement préventif",
               "Choisir des variétés peu sensibles pour les nouvelles plantations"]),
             ("عين الطاووس على الزيتون",
              ["بقع دائرية بنية إلى سوداء على الوجه العلوي للأوراق",
               "هالة صفراء حول البقع تشبه عين ريشة الطاووس",
               "اصفرار الأوراق ثم سقوطها وتعري الأغصان"],
              ["فطر فنتوريا أولياجينيا (الاسم القديم: سبيلوسيا أولياجينا)",
               "أمطار الخريف والشتاء وبداية الربيع، في حرارة تقارب 15 درجة",
               "بقاء الأوراق مبللة أكثر من 12 ساعة"],
              ["تقليم الشجرة لتهويتها حتى تجف الأوراق بسرعة",
               "تجنب الإفراط في الأزوت وتبليل الأوراق عند السقي",
               "مراقبة الأشجار قبل أمطار الخريف واتخاذ قرار المعالجة الوقائية مع تقني",
               "اختيار أصناف قليلة الحساسية عند الغرس الجديد"])),
    _maladie("olivier", "Olive___Aculus_olearius",
             ("Acarien des bourgeons de l'olivier",
              ["Feuilles déformées, courbées ou enroulées",
               "Taches claires et creux sur les feuilles",
               "Bourgeons et fleurs qui sèchent puis tombent"],
              ["Acarien Aculus olearius, invisible à l'œil nu (un ravageur, pas un champignon)",
               "Multiplication au printemps sur les jeunes pousses",
               "Disparition de ses ennemis naturels"],
              ["Observer les jeunes pousses au printemps avec une forte loupe",
               "Tolérer une faible présence : les dégâts sont rarement graves",
               "Protéger les ennemis naturels, comme les acariens prédateurs et les coccinelles",
               "En cas de forte attaque, demander un avis avant la floraison"]),
             ("حلم براعم الزيتون",
              ["أوراق مشوهة أو مقوسة أو ملتفة", "بقع فاتحة وانخفاضات على الأوراق",
               "جفاف البراعم والأزهار ثم سقوطها"],
              ["حلم أكولوس أولياريوس، لا يرى بالعين المجردة (آفة وليس فطرا)",
               "تكاثره في الربيع على النموات الحديثة", "اختفاء أعدائه الطبيعيين"],
              ["فحص النموات الحديثة في الربيع بعدسة قوية",
               "تقبل الإصابة الخفيفة لأن أضرارها نادرا ما تكون خطيرة",
               "حماية الأعداء الطبيعيين مثل الحلم المفترس والدعسوقة",
               "عند الإصابة الشديدة، طلب استشارة قبل الإزهار"])),
    _maladie("poivron", "Pepper,_bell___Bacterial_spot",
             ("Tache bactérienne du poivron", *_TACHES_BACT_FR),
             ("التبقع البكتيري للفلفل", *_TACHES_BACT_AR)),
    _maladie("pomme_de_terre", "Potato___Early_blight",
             ("Alternariose de la pomme de terre", *_ALTERNARIOSE_FR),
             ("اللفحة المبكرة للبطاطس", *_ALTERNARIOSE_AR)),
    _maladie("pomme_de_terre", "Potato___Late_blight",
             ("Mildiou de la pomme de terre", *_MILDIOU_FR),
             ("اللفحة المتأخرة للبطاطس", *_MILDIOU_AR)),
    _maladie("tomate", "Tomato___Bacterial_spot",
             ("Tache bactérienne de la tomate", *_TACHES_BACT_FR),
             ("التبقع البكتيري للطماطم", *_TACHES_BACT_AR)),
    _maladie("tomate", "Tomato___Early_blight",
             ("Alternariose de la tomate", *_ALTERNARIOSE_FR),
             ("اللفحة المبكرة للطماطم", *_ALTERNARIOSE_AR)),
    _maladie("tomate", "Tomato___Late_blight",
             ("Mildiou de la tomate", *_MILDIOU_FR),
             ("اللفحة المتأخرة للطماطم", *_MILDIOU_AR)),
    _maladie("tomate", "Tomato___Leaf_Mold",
             ("Cladosporiose de la tomate",
              ["Taches jaune pâle sur le dessus des feuilles",
               "Duvet olive à brun sous les feuilles", "Dessèchement des feuilles atteintes"],
              ["Champignon Passalora fulva", "Humidité élevée, surtout sous serre",
               "Manque d'aération"],
              ["Aérer la serre et réduire l'humidité", "Espacer et effeuiller les plants",
               "Choisir des variétés résistantes"]),
             ("عفن أوراق الطماطم",
              ["بقع صفراء باهتة على سطح الأوراق", "زغب زيتوني إلى بني أسفل الأوراق",
               "جفاف الأوراق المصابة"],
              ["فطر باسالورا فولفا", "رطوبة مرتفعة خاصة داخل البيوت المغطاة", "ضعف التهوية"],
              ["تهوية البيت المغطى وخفض الرطوبة", "ترك مسافة بين النباتات وإزالة بعض الأوراق",
               "اختيار أصناف مقاومة"])),
    _maladie("tomate", "Tomato___Septoria_leaf_spot",
             ("Septoriose de la tomate",
              ["Nombreuses petites taches rondes à centre gris et bord foncé",
               "Points noirs au centre des taches", "Chute des feuilles du bas"],
              ["Champignon Septoria lycopersici", "Pluie et feuillage mouillé",
               "Restes de culture contaminés"],
              ["Retirer les feuilles atteintes", "Pailler le sol pour limiter les éclaboussures",
               "Détruire les restes de culture"]),
             ("تبقع سبتوريا على الطماطم",
              ["بقع صغيرة مستديرة كثيرة بمركز رمادي وحافة داكنة", "نقط سوداء وسط البقع",
               "سقوط الأوراق السفلى"],
              ["فطر سبتوريا ليكوبيرسيسي", "المطر وتبلل الأوراق", "بقايا محصول ملوثة"],
              ["إزالة الأوراق المصابة", "تغطية التربة للحد من رذاذ الماء", "إتلاف بقايا المحصول"])),
    _maladie("tomate", "Tomato___Spider_mites Two-spotted_spider_mite",
             ("Acariens tétranyques",
              ["Petits points jaunes ou blancs sur les feuilles",
               "Fines toiles sous les feuilles", "Feuilles bronzées puis sèches"],
              ["Acarien Tetranychus urticae (un ravageur, pas un champignon)",
               "Temps chaud et sec", "Poussière sur les plants"],
              ["Vérifier le dessous des feuilles avec une loupe",
               "Retirer les feuilles très atteintes",
               "Favoriser les prédateurs naturels, comme Phytoseiulus persimilis"]),
             ("العنكبوت الأحمر",
              ["نقط صغيرة صفراء أو بيضاء على الأوراق", "خيوط رقيقة أسفل الأوراق",
               "أوراق برونزية ثم جافة"],
              ["حلم تترانيكوس أورتيكا (آفة وليس فطرا)", "طقس حار وجاف", "غبار على النباتات"],
              ["فحص أسفل الأوراق بعدسة مكبرة", "إزالة الأوراق المصابة بشدة",
               "تشجيع الأعداء الطبيعيين مثل فيتوسيولوس"])),
    _maladie("tomate", "Tomato___Target_Spot",
             ("Corynesporiose de la tomate",
              ["Petites taches brunes qui s'agrandissent avec des anneaux clairs et foncés",
               "Taches creuses sur les fruits", "Chute de feuilles"],
              ["Champignon Corynespora cassiicola", "Chaleur et humidité",
               "Plantation trop dense"],
              ["Aérer la culture", "Retirer les feuilles du bas atteintes",
               "Éviter de mouiller le feuillage"]),
             ("التبقع الهدفي للطماطم",
              ["بقع بنية صغيرة تكبر بحلقات فاتحة وداكنة", "بقع غائرة على الثمار", "سقوط الأوراق"],
              ["فطر كورينسبورا كاسيكولا", "الحرارة والرطوبة", "كثافة الزراعة"],
              ["تهوية الزراعة", "إزالة الأوراق السفلى المصابة", "تجنب تبليل الأوراق"])),
    _maladie("tomate", "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
             ("Virus des feuilles jaunes en cuillère (TYLCV)",
              ["Feuilles petites, jaunes et enroulées vers le haut", "Plant rabougri",
               "Chute des fleurs et peu de fruits"],
              ["Virus transmis par la mouche blanche Bemisia tabaci",
               "Plants infectés achetés ou voisins"],
              ["Aucun traitement ne guérit un plant infecté : l'arracher et le détruire",
               "Lutter contre les mouches blanches : filets, pièges jaunes",
               "Choisir des variétés tolérantes"]),
             ("فيروس اصفرار وتجعد أوراق الطماطم",
              ["أوراق صغيرة صفراء ملتفة نحو الأعلى", "تقزم النبات", "سقوط الأزهار وقلة الثمار"],
              ["فيروس تنقله الذبابة البيضاء بيميسيا تاباسي", "شتلات مصابة أو نباتات مجاورة"],
              ["لا يوجد علاج للنبات المصاب: يجب اقتلاعه وإتلافه",
               "مكافحة الذبابة البيضاء بالشباك والمصائد الصفراء", "اختيار أصناف متحملة"])),
    _maladie("tomate", "Tomato___Tomato_mosaic_virus",
             ("Virus de la mosaïque de la tomate",
              ["Zones vert clair et vert foncé en mosaïque", "Feuilles déformées ou étroites",
               "Croissance ralentie"],
              ["Virus transmis par contact : mains, outils, vêtements", "Semences contaminées"],
              ["Aucun traitement ne guérit un plant infecté : l'arracher et le détruire",
               "Se laver les mains et désinfecter les outils",
               "Utiliser des semences saines ou des variétés résistantes"]),
             ("فيروس موزاييك الطماطم",
              ["مناطق خضراء فاتحة وداكنة على شكل فسيفساء", "أوراق مشوهة أو ضيقة", "بطء النمو"],
              ["فيروس ينتقل باللمس: الأيدي والأدوات والملابس", "بذور ملوثة"],
              ["لا يوجد علاج للنبات المصاب: يجب اقتلاعه وإتلافه", "غسل اليدين وتعقيم الأدوات",
               "استعمال بذور سليمة أو أصناف مقاومة"])),
]
