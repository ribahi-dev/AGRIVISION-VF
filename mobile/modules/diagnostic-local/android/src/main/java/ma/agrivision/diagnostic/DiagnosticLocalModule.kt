// Exécute le modèle d'IA sur le téléphone, sans réseau (F14).
// L'application appelle « analyser » depuis src/services/diagnosticLocal.js.
package ma.agrivision.diagnostic

import ai.onnxruntime.OnnxTensor
import ai.onnxruntime.OrtEnvironment
import ai.onnxruntime.OrtSession
import android.graphics.BitmapFactory
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.nio.FloatBuffer

class DiagnosticLocalModule : Module() {
  private val moteur by lazy { OrtEnvironment.getEnvironment() }
  private var session: OrtSession? = null // ouvrir le modèle est lent : on le garde ouvert

  override fun definition() = ModuleDefinition {
    Name("DiagnosticLocal")

    /** Donne un score par classe pour une image carrée. Tourne hors du fil de l'interface. */
    AsyncFunction("analyser") { modele: String, image: String, moyenne: List<Double>, ecartType: List<Double> ->
      val ouverte = session ?: moteur.createSession(chemin(modele)).also { session = it }
      val bitmap = BitmapFactory.decodeFile(chemin(image)) ?: error("Image illisible")
      val (largeur, hauteur) = bitmap.width to bitmap.height
      val pixels = IntArray(largeur * hauteur)
      bitmap.getPixels(pixels, 0, largeur, 0, 0, largeur, hauteur)
      bitmap.recycle()

      // Le modèle attend tous les rouges, puis tous les verts, puis tous les bleus.
      val entree = FloatBuffer.allocate(3 * pixels.size)
      for (couleur in 0..2) {
        val decalage = 16 - 8 * couleur // un pixel est rangé ainsi : alpha, rouge, vert, bleu
        for (pixel in pixels) {
          val valeur = (pixel shr decalage and 0xFF) / 255.0
          entree.put(((valeur - moyenne[couleur]) / ecartType[couleur]).toFloat())
        }
      }
      entree.rewind()

      val forme = longArrayOf(1, 3, hauteur.toLong(), largeur.toLong())
      OnnxTensor.createTensor(moteur, entree, forme).use { tenseur ->
        ouverte.run(mapOf(ouverte.inputNames.first() to tenseur)).use { sorties ->
          @Suppress("UNCHECKED_CAST")
          (sorties[0].value as Array<FloatArray>)[0].map { it.toDouble() }
        }
      }
    }

    OnDestroy {
      session?.close()
      session = null
    }
  }

  private fun chemin(uri: String) = requireNotNull(Uri.parse(uri).path)
}
