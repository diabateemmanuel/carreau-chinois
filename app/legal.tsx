// Confidentialité et mentions légales.
// ⚠ Les informations entre crochets [ ] sont à compléter par l'éditeur avant une exploitation commerciale.
import { useState, type ReactNode } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Screen } from '../src/components/Screen';
import { Btn } from '../src/components/Btn';
import { clearHistory } from '../src/store/history';
import { updateSettings, DEFAULT_SETTINGS } from '../src/store/settings';
import { supabase } from '../src/services/supabase';
import { fonts, radius, makeStyles } from '../src/constants/theme';

// ---- À compléter par l'éditeur ----
const EDITEUR = {
  nom: '[Nom de l’entreprise ou de l’éditeur]',
  adresse: '[Adresse postale]',
  contact: '[adresse e-mail de contact]',
  responsable: '[Nom du responsable de la publication]',
};
const MAJ = '10 décembre 2026';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const s = useS();
  return (
    <View style={s.section}>
      <Text style={s.h2} accessibilityRole="header">{title}</Text>
      {children}
    </View>
  );
}
function P({ children }: { children: ReactNode }) {
  const s = useS();
  return <Text style={s.p}>{children}</Text>;
}

export default function Legal() {
  const s = useS();
  const [erased, setErased] = useState(false);

  const eraseLocal = async () => {
    clearHistory();
    updateSettings(DEFAULT_SETTINGS);
    try { await supabase.auth.signOut(); } catch { /* hors ligne */ }
    setErased(true);
  };

  return (
    <Screen center={false} maxWidth={680}>
      <Text style={s.h1} accessibilityRole="header">Confidentialité et mentions</Text>
      <Text style={s.updated}>Dernière mise à jour : {MAJ}</Text>

      <Section title="Ce que le jeu garde sur ton appareil">
        <P>Tes réglages (son, vibrations, noms des joueurs) et l’historique de tes matchs sont enregistrés uniquement dans ton navigateur ou ton téléphone. Ils ne sont envoyés à personne.</P>
      </Section>

      <Section title="Parties en ligne">
        <P>Pour jouer en ligne, le jeu te connecte en invité, sans nom, sans e-mail et sans mot de passe. Le serveur conserve un identifiant d’invité, le code de la salle, les coups joués et les résultats, pour faire fonctionner la partie et empêcher la triche.</P>
        <P>Les réactions rapides sont choisies dans une liste fixe (aucun message libre) et effacées au bout de 10 minutes.</P>
        <P>Ces données sont hébergées par Supabase. Les salles abandonnées sont supprimées automatiquement après 2 heures, et les salles inactives après 7 jours.</P>
      </Section>

      <Section title="Chat vocal">
        <P>Le micro ne s’ouvre que lorsque tu appuies sur le bouton micro, et ton navigateur te demande l’autorisation. La voix passe directement d’un joueur à l’autre, chiffrée. Elle n’est ni écoutée ni enregistrée.</P>
        <P>Seules les informations techniques de mise en relation transitent par le serveur ; elles sont effacées au bout de 2 minutes. Si un relais réseau est nécessaire, la voix chiffrée peut passer par le service Metered (Open Relay), sans y être stockée.</P>
      </Section>

      <Section title="Publicité et traceurs">
        <P>Le jeu n’affiche pas de publicité et n’utilise ni cookies publicitaires ni outils de mesure d’audience.</P>
      </Section>

      <Section title="Tes droits">
        <P>Tu peux à tout moment effacer les données gardées sur cet appareil avec le bouton ci-dessous. Pour toute demande sur les données en ligne (accès, suppression), écris à {EDITEUR.contact}.</P>
        <View style={{ marginTop: 8, alignSelf: 'flex-start' }}>
          <Btn
            title={erased ? 'Données de cet appareil effacées' : 'Effacer mes données sur cet appareil'}
            variant="outline"
            size="sm"
            disabled={erased}
            onPress={eraseLocal}
          />
        </View>
      </Section>

      <Section title="Musique et sons">
        <P>Les musiques et les sons utilisés appartiennent à leurs auteurs respectifs. [Préciser ici les autorisations ou licences obtenues pour chaque titre avant toute diffusion commerciale.]</P>
      </Section>

      <Section title="Éditeur">
        <P>{EDITEUR.nom}{'\n'}{EDITEUR.adresse}{'\n'}Contact : {EDITEUR.contact}{'\n'}Responsable de la publication : {EDITEUR.responsable}</P>
        <P>Hébergement du site : GitHub Pages (GitHub, Inc.). Données en ligne : Supabase.</P>
      </Section>
    </Screen>
  );
}

const useS = makeStyles((colors) => ({
  h1: { fontFamily: fonts.heavy, fontSize: 30, lineHeight: 33, letterSpacing: -1, color: colors.text, marginTop: 8 },
  updated: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted, marginTop: 6, marginBottom: 8 },
  section: {
    backgroundColor: colors.card, borderRadius: radius, borderWidth: 1, borderColor: colors.border,
    padding: 18, marginTop: 14, gap: 8,
  },
  h2: { fontFamily: fonts.bold, fontSize: 18, color: colors.text },
  p: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 23, color: colors.text, maxWidth: 620 },
}));
