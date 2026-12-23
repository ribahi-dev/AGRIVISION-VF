// Retours au toucher. Un téléphone sans vibreur ne doit jamais bloquer une action.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const jouer = (action) => { if (Platform.OS !== 'web') action().catch(() => {}); };

export const vibrer = {
  touche: () => jouer(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  choix: () => jouer(Haptics.selectionAsync),
  succes: () => jouer(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  attention: () => jouer(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
