import segno
from django.core.management.base import BaseCommand, CommandError
from django.utils.html import escape

PAGE = """<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><title>AgriVision Maroc : code QR</title>
<meta name="viewport" content="width=device-width, initial-scale=1"><style>
body{{margin:0;min-height:100vh;display:grid;place-items:center;background:#07070F;color:#F6F6FF;
font:18px/1.6 Inter,"Segoe UI",sans-serif}}
main{{display:flex;flex-wrap:wrap;gap:48px;align-items:center;justify-content:center;padding:32px}}
.code{{background:#fff;border-radius:28px;padding:16px;width:min(420px,80vw)}}
.code svg{{display:block;width:100%;height:auto}}section{{max-width:440px}}
h1{{font-size:40px;line-height:1.1;margin:0 0 16px}}a{{color:#67E8F9;word-break:break-all}}
.note{{color:#A9AFCB;font-size:16px}}
</style></head><body><main><div class="code">{code}</div><section>
<h1>AgriVision Maroc</h1><ol><li>Ouvrez l'appareil photo de l'iPhone ou du téléphone Android.</li>
<li>Visez le code, puis touchez le lien.</li>
<li>Créez un compte et photographiez une plante.</li></ol>
<p><a href="{adresse}">{adresse}</a></p><p class="note">{note}</p>
</section></main></body></html>
"""
NOTE_INTERNET = (
    "Tous les réseaux conviennent : Wi-Fi, 4G ou 5G. Toute personne qui a ce lien peut ouvrir"
    " l'application. Le lien change à chaque lancement et s'arrête avec le projet."
)
NOTE_WIFI = (
    "Le téléphone doit être sur le même Wi-Fi que ce PC. Le GPS ne marche pas avec cette"
    " adresse : placez le point sur la carte avec le doigt."
)


class Command(BaseCommand):
    help = "Écrit une page web avec le code QR d'une adresse."

    def add_arguments(self, parser):
        parser.add_argument("adresse")

    def handle(self, adresse, **options):
        if not adresse.startswith(("https://", "http://")):
            raise CommandError("L'adresse doit commencer par https:// ou http://.")
        code = segno.make(adresse, error="m").svg_inline(border=2, omitsize=True)
        note = NOTE_INTERNET if adresse.startswith("https://") else NOTE_WIFI
        self.stdout.write(PAGE.format(code=code, adresse=escape(adresse), note=note))
