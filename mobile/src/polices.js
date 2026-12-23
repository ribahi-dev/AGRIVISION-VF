// Polices livrées dans l'application : elles s'affichent aussi sans réseau.
import Ionicons from '@expo/vector-icons/Ionicons';
import { IBMPlexSansArabic_400Regular } from '@expo-google-fonts/ibm-plex-sans-arabic/400Regular';
import { IBMPlexSansArabic_500Medium } from '@expo-google-fonts/ibm-plex-sans-arabic/500Medium';
import { IBMPlexSansArabic_600SemiBold } from '@expo-google-fonts/ibm-plex-sans-arabic/600SemiBold';
import { IBMPlexSansArabic_700Bold } from '@expo-google-fonts/ibm-plex-sans-arabic/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';

export const FICHIERS_POLICES = {
  ...Ionicons.font, // les icônes sont aussi une police : sans elle, elles apparaissent en retard
  'Inter-400': Inter_400Regular,
  'Inter-500': Inter_500Medium,
  'Inter-600': Inter_600SemiBold,
  'Inter-700': Inter_700Bold,
  'PlexArabe-400': IBMPlexSansArabic_400Regular,
  'PlexArabe-500': IBMPlexSansArabic_500Medium,
  'PlexArabe-600': IBMPlexSansArabic_600SemiBold,
  'PlexArabe-700': IBMPlexSansArabic_700Bold,
};
