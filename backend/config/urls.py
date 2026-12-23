from django.urls import path

from core.vues import alertes, compte, diagnostics, maladies, meteo, signalements, statistiques

urlpatterns = [
    path("api/health", statistiques.Sante.as_view()),
    path("api/auth/register", compte.Inscription.as_view()),
    path("api/auth/login", compte.Connexion.as_view()),
    path("api/auth/refresh", compte.Renouvellement.as_view()),
    path("api/auth/logout", compte.Deconnexion.as_view()),
    path("api/me", compte.MonCompte.as_view()),
    path("api/users", compte.Comptes.as_view()),
    path("api/users/<int:id>", compte.Comptes.as_view()),
    path("api/scans", diagnostics.Diagnostics.as_view()),
    path("api/scans/<uuid:id>", diagnostics.DetailDiagnostic.as_view()),
    path("api/scans/<uuid:id>/image", diagnostics.ImageDiagnostic.as_view()),
    path("api/scans/<uuid:id>/complet", diagnostics.DiagnosticComplet.as_view()),
    path("api/diseases", maladies.Maladies.as_view()),
    path("api/diseases/<int:id>", maladies.DetailMaladie.as_view()),
    path("api/reports", signalements.Signalements.as_view()),
    path("api/reports/<uuid:id>", signalements.DetailSignalement.as_view()),
    path("api/alerts", alertes.Alertes.as_view()),
    path("api/alerts/<str:id>", alertes.DetailAlerte.as_view()),
    path("api/weather", meteo.Meteo.as_view()),
    path("api/stats", statistiques.Statistiques.as_view()),
]
