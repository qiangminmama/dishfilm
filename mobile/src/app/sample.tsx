import { StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FilmPlayer } from '../components/FilmPlayer';
import { Button, IconButton } from '../components/ui';
import { getLanguage, t } from '../lib/i18n';
import { colors, radius, space, type } from '../lib/theme';

/**
 * A full-bleed look at what DishFilm actually produces: a real, generated
 * cooking film with a chef on camera and narration. Linked from the home hero
 * so a first-time visitor can judge the output before paying.
 */
export default function Sample() {
  const lang = getLanguage();

  return (
    <View style={styles.root}>
      <FilmPlayer sample rounded={0} showBadge={false} contentFit="contain" />
      <LinearGradient
        colors={['rgba(7,6,5,0.72)', 'rgba(7,6,5,0)', 'rgba(7,6,5,0.9)']}
        locations={[0, 0.4, 1]}
        pointerEvents="none"
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.top}>
          <IconButton name="close" onPress={() => router.back()} label={t('Close')} />
          <View style={styles.badge}>
            <Ionicons name="film-outline" size={12} color={colors.gold} />
            <Text style={styles.badgeText}>{t('Sample film')}</Text>
          </View>
          <View style={styles.spacer} />
        </View>

        <View style={styles.bottom}>
          <Text style={styles.kicker}>{t('Made with DishFilm')}</Text>
          <Text style={styles.title}>{t('Street-style steak tacos')}</Text>
          <Text style={styles.body}>
            {lang === 'zh'
              ? '真实生成的美食短片：厨师出镜讲解、分步做法、中文旁白。'
              : 'A real generated food film: a chef on camera, step-by-step method and narration.'}
          </Text>
          <View style={styles.metaRow}>
            <Meta icon="time-outline" text={t('5 min recipe')} />
            <Meta icon="person-outline" text={t('Chef on camera')} />
            <Meta icon="language-outline" text={lang === 'zh' ? '中文' : 'English'} />
          </View>
          <Button
            title={t('Make my own film')}
            size="lg"
            icon="camera"
            onPress={() => router.replace('/analyse')}
          />
        </View>
      </SafeAreaView>
    </View>
  );
}

function Meta({ icon, text }: { icon: 'time-outline' | 'person-outline' | 'language-outline'; text: string }) {
  return (
    <View style={styles.meta}>
      <Ionicons name={icon} size={13} color={colors.inkDim} />
      <Text style={styles.metaText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000000' },
  safe: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'space-between' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
  },
  spacer: { width: 40 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radius.pill,
    paddingHorizontal: 11,
    paddingVertical: 6,
    backgroundColor: 'rgba(7,6,5,0.5)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(245,199,126,0.45)',
  },
  badgeText: { ...type.tiny, color: colors.gold },
  bottom: {
    paddingHorizontal: space.xl,
    paddingBottom: space.xl,
    gap: space.sm,
  },
  kicker: { ...type.kicker, color: colors.gold },
  title: { ...type.title, color: colors.white },
  body: { ...type.body, color: colors.inkDim, maxWidth: 360 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md, marginTop: space.xs, marginBottom: space.sm },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { ...type.tiny, color: colors.inkDim },
});
