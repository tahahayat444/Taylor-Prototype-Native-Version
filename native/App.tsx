import { useAudioPlayer } from 'expo-audio';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Animated,
  Easing,
  Image,
  Linking,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
  type LayoutChangeEvent,
  type ScrollViewInstance,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Path, Rect, Svg, type SvgProps } from 'react-native-svg';
import { DRESS_LAYERS } from './src/dress-layout';
import OpeningBandageBuddy from './assets/opening-bandage-buddy.svg';
import OpeningTaylorTeeth from './assets/opening-clean-up.svg';
import OpeningCleanUp from './assets/opening-dress-up.svg';
import OpeningDressUp from './assets/opening-taylors-teeth.svg';
import OpeningSafetyCheck from './assets/opening-safety-check.svg';
import SunBurstArt from './assets/art/effects/sun-burst.svg';
import OpeningStartLabel from './assets/opening-start-label.svg';
import OpeningScreenArtwork from './assets/opening-screen-artwork.svg';
import OpeningScreenGameClean from './assets/opening-screen-game-clean.svg';
import OpeningScreenGameTaylorTeeth from './assets/opening-screen-game-dress.svg';
import OpeningScreenGameBandageBuddy from './assets/opening-screen-game-morning.svg';
import OpeningScreenGameSafety from './assets/opening-screen-game-safety.svg';
import OpeningScreenGameDress from './assets/opening-screen-game-stick.svg';
import GameLaunchSplashArtwork from './assets/opening-game-splash.svg';
import WelcomeChoiceArtwork from './assets/welcome-choice-screen.svg';
import WelcomeChoicePlayLabel from './assets/welcome-choice-play-label.svg';
import ForCaringAdultsArtwork from './assets/art/parents/for-caring-adults.svg';
import ParentsSafetyArtwork from './assets/art/parents/safety-check.svg';
import ParentsBandageArtwork from './assets/art/parents/bandage-buddy.svg';
import ParentsDressArtwork from './assets/art/parents/dress-up.svg';
import ParentsCleanArtwork from './assets/art/parents/clean-up.svg';
import ParentsTeethArtwork from './assets/art/parents/taylors-teeth.svg';
import { art, rasterArt } from './src/art';

type GameId = 'safety' | 'stick' | 'dress' | 'clean' | 'morning';
type Screen = 'home' | 'parents' | GameId;
type SvgComponent = React.ComponentType<SvgProps>;
type SoundName = 'click' | 'yay' | 'incorrect';

const COLORS = {
  paper: '#f3f1e8',
  cream: '#fffef5',
  red: '#a70b0b',
  ink: '#463c36',
  green: '#347a39',
  blue: '#4ca2c7',
};
const GAME_BUTTON_GREEN = '#477745';
const GAME_BUTTON_TEXT = '#F3F1E8';
const HOME_MUSIC_VOLUME = 0.35;
const GAME_MUSIC_VOLUME = HOME_MUSIC_VOLUME * 0.75 * 0.85 * 0.9;
// The music dips to this share of its volume while the menu voiceover speaks.
const MENU_VOICEOVER_MUSIC_DUCK = 0.4;
const WELCOME_SPLASH_MAX_DURATION = 5_000;
// The Home button in the bottom right corner of every game.
const HOME_BUTTON = { width: 112, height: 50, inset: 16 };
// Buttons and hints are sized for a small tablet; bigger tablets scale them up to match.
function useUiScale() {
  const { width, height } = useWindowDimensions();
  return Math.min(1.4, Math.max(1, Math.min(width / 1000, height / 720)));
}
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// Visual cue that accompanies the happy sound, so success is not signalled by audio alone.
// Without a position the burst fills the middle of the screen; with one it is a small burst
// centred on that point (page coordinates), at the given size in pixels.
type CelebrationSpot = { x: number; y: number; size: number };
const celebrationListeners = new Set<(spot?: CelebrationSpot) => void>();
function celebrate(spot?: CelebrationSpot) {
  celebrationListeners.forEach((listener) => listener(spot));
}
const SUN_BURST_DURATION_MS = 1000;
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const GAME_INFO: Array<{ id: GameId; label: string }> = [
  { id: 'safety', label: 'SAFETY CHECK' },
  { id: 'stick', label: 'BANDAGE BUDDY' },
  { id: 'dress', label: 'DRESS UP' },
  { id: 'clean', label: 'CLEAN UP' },
  { id: 'morning', label: "TAYLOR'S TEETH" },
];

const OPENING_SCREENS: Record<GameId, { artwork: SvgComponent; closeButton: { x: number; y: number } }> = {
  safety: { artwork: OpeningSafetyCheck, closeButton: { x: 1192, y: 73 } },
  stick: { artwork: OpeningBandageBuddy, closeButton: { x: 1189, y: 87 } },
  dress: { artwork: OpeningDressUp, closeButton: { x: 1173, y: 87 } },
  clean: { artwork: OpeningCleanUp, closeButton: { x: 1194, y: 73 } },
  morning: { artwork: OpeningTaylorTeeth, closeButton: { x: 1161, y: 95 } },
};
const GAME_OPENING_STRIPE_X = [
  19.8925, 146.633, 273.373, 400.114, 526.854, 653.594,
  780.335, 907.076, 1033.82, 1160.56, 1287.3,
];
const HOME_ARTBOARD = { width: 1366, height: 1007, cardWidth: 276.476, cardHeight: 274 };
const HOME_CARD_CENTERS: Record<GameId, { x: number; y: number }> = {
  safety: { x: 345.678, y: 514.677 },
  stick: { x: 845.681, y: 798.984 },
  dress: { x: 670.979, y: 457.048 },
  clean: { x: 510.556, y: 809.773 },
  morning: { x: 1018.7, y: 520.953 },
};
const HOME_GAME_ARTWORK: Record<GameId, SvgComponent> = {
  safety: OpeningScreenGameSafety,
  stick: OpeningScreenGameBandageBuddy,
  dress: OpeningScreenGameDress,
  clean: OpeningScreenGameClean,
  morning: OpeningScreenGameTaylorTeeth,
};
const HOME_BACKGROUND_STRIPES = [
  { x: 67.7184, y: 4.00977 },
  { x: 186.985, y: 4.00977 },
  { x: 306.252, y: 4.00977 },
  { x: 425.518, y: 4.00977 },
  { x: 544.776, y: 4.00977 },
  { x: 664.042, y: 4.00977 },
  { x: 783.309, y: 4.00977 },
  { x: 902.577, y: 4.00977 },
  { x: 1021.85, y: 4.00977 },
  { x: 1141.12, y: 4.00977 },
  { x: 1260.39, y: 2.9209 },
];

const ABOUT_APP_COPY =
  'Taylor the Turtle is a collection of playful, hands-on games. Children can explore safety, caring for Taylor, getting dressed, tidying up, and daily routines through simple touch interactions.';
const SAC_BRANT_URL = 'https://sacbrant.ca';
const GANOHKWASRA_URL = 'https://ganohkwasra.com/';
const TAYLORS_RIGHTS_URL = 'https://www.taylorsrights.ca';
const PARENT_RESOURCE_LINKS = [
  {
    id: 'sac-brant',
    href: SAC_BRANT_URL,
    label: 'Sexual Assault Centre of Brant',
    x: 390.381,
    y: 396.754,
    width: 434.342,
    height: 48.492,
  },
  {
    id: 'ganohkwasra-first-line',
    href: GANOHKWASRA_URL,
    label: 'Ganohkwasra Family Assault Support Services',
    x: 895.759,
    y: 396.754,
    width: 305.066,
    height: 48.492,
  },
  {
    id: 'ganohkwasra-second-line',
    href: GANOHKWASRA_URL,
    label: 'Ganohkwasra Family Assault Support Services',
    x: 103,
    y: 444.754,
    width: 356.252,
    height: 48.492,
  },
  {
    id: 'taylors-rights',
    href: TAYLORS_RIGHTS_URL,
    label: 'www.taylorsrights.ca',
    x: 768.236,
    y: 1404.75,
    width: 300.441,
    height: 48.4919,
  },
];

const PARENTS_GAME_ARTWORK: Record<GameId, { artwork: SvgComponent; height: number }> = {
  safety: { artwork: ParentsSafetyArtwork, height: 2523 },
  stick: { artwork: ParentsBandageArtwork, height: 2765 },
  dress: { artwork: ParentsDressArtwork, height: 2767 },
  clean: { artwork: ParentsCleanArtwork, height: 3025 },
  morning: { artwork: ParentsTeethArtwork, height: 2740 },
};

const PARENTS_GAME_BUBBLES: Array<{
  game: (typeof GAME_INFO)[number];
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
}> = [
  { game: GAME_INFO[0], centerX: 289.236, centerY: 1959.95, radiusX: 186.866, radiusY: 129.947 },
  { game: GAME_INFO[2], centerX: 688.369, centerY: 1915.95, radiusX: 186.866, radiusY: 129.947 },
  { game: GAME_INFO[1], centerX: 1078.87, centerY: 1976.95, radiusX: 186.866, radiusY: 129.947 },
  { game: GAME_INFO[3], centerX: 417.735, centerY: 2245.65, radiusX: 186.866, radiusY: 129.947 },
  { game: GAME_INFO[4], centerX: 850.866, centerY: 2234.95, radiusX: 186.866, radiusY: 129.947 },
];

function SunBurstLayer() {
  const [bursts, setBursts] = useState<{ id: number; spot?: CelebrationSpot }[]>([]);
  const nextBurst = useRef(0);
  useEffect(() => {
    const listener = (spot?: CelebrationSpot) =>
      setBursts((current) => [...current, { id: nextBurst.current++, spot }]);
    celebrationListeners.add(listener);
    return () => {
      celebrationListeners.delete(listener);
    };
  }, []);
  const finish = useCallback((id: number) => {
    setBursts((current) => current.filter((burst) => burst.id !== id));
  }, []);
  return (
    <View pointerEvents="none" style={styles.sunBurstLayer}>
      {bursts.map(({ id, spot }) => (
        <SunBurst key={id} id={id} spot={spot} onDone={finish} />
      ))}
    </View>
  );
}

function SunBurst({
  id,
  spot,
  onDone,
}: {
  id: number;
  spot?: CelebrationSpot;
  onDone: (id: number) => void;
}) {
  const { width, height } = useWindowDimensions();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: SUN_BURST_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: USE_NATIVE_DRIVER,
    });
    animation.start(() => onDone(id));
    return () => animation.stop();
  }, [id, onDone, progress]);
  const size = spot ? spot.size : Math.min(width, height) * 0.75;
  return (
    <Animated.View
      style={{
        ...(spot ? { position: 'absolute' as const, left: spot.x - size / 2, top: spot.y - size / 2 } : null),
        width: size,
        height: size,
        opacity: progress.interpolate({ inputRange: [0, 0.15, 0.6, 1], outputRange: [0, 0.75, 0.6, 0] }),
        transform: [
          { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.6] }) },
          { rotate: progress.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '10deg'] }) },
        ],
      }}
    >
      <Art source={SunBurstArt} fit="xMidYMid meet" style={styles.fill} />
    </Animated.View>
  );
}

function Art({
  source: Source,
  style,
  fit = 'none',
  viewBox,
}: {
  source: SvgComponent;
  style?: object;
  fit?: 'none' | 'xMidYMid meet' | 'xMidYMid slice' | 'xMidYMax slice';
  viewBox?: string;
}) {
  return (
    <View pointerEvents="none" style={[styles.artFrame, style]}>
      <Source
        width="100%"
        height="100%"
        preserveAspectRatio={fit}
        {...(viewBox ? { viewBox } : {})}
      />
    </View>
  );
}

function SafetyArt({
  source,
  style,
  fit = 'xMidYMid meet',
  scale = 1,
}: {
  source: SvgComponent | number;
  style: object;
  fit?: 'none' | 'xMidYMid meet' | 'xMidYMid slice' | 'xMidYMax slice';
  scale?: number;
}) {
  // Only add a scale transform when needed, so a style's own transform (the sock's rotation) survives.
  const scaledStyle = scale === 1 ? style : [style, { transform: [{ scale }] }];
  return typeof source === 'function' ? (
    <Art source={source} fit={fit} style={scaledStyle} />
  ) : (
    <View pointerEvents="none" style={[styles.artFrame, scaledStyle]}>
      <Image source={source} resizeMode="contain" style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

function WelcomeStripeBackground() {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.welcomeSplashBackground]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 1366 1007"
        preserveAspectRatio="xMidYMid slice"
      >
        <Rect width={1366} height={1007} fill="#F3F1E8" />
        {Array.from({ length: 11 }, (_, index) => (
          <Rect
            key={index}
            x={25.8921 + 126.74 * index}
            width={63.3703}
            height={1007}
            fill="#E0D586"
            fillOpacity={0.15}
          />
        ))}
      </Svg>
    </View>
  );
}

function WelcomeSplash({
  onFadeStart,
  onComplete,
}: {
  onFadeStart: () => void;
  onComplete: () => void;
}) {
  const opacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    let completed = false;
    let choiceShown = false;
    const showChoice = () => {
      if (choiceShown) return;
      choiceShown = true;
      onFadeStart();
    };
    const finish = () => {
      if (completed) return;
      completed = true;
      onComplete();
    };
    const fadeTimer = setTimeout(() => {
      showChoice();
      Animated.timing(opacity, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: USE_NATIVE_DRIVER,
      }).start(finish);
    }, 2000);
    const fallbackTimer = setTimeout(() => {
      if (completed) return;
      showChoice();
      completed = true;
      opacity.stopAnimation();
      onComplete();
    }, WELCOME_SPLASH_MAX_DURATION);

    return () => {
      completed = true;
      clearTimeout(fadeTimer);
      clearTimeout(fallbackTimer);
      opacity.stopAnimation();
    };
  }, [onComplete, onFadeStart, opacity]);

  return (
    <Animated.View style={[styles.gameLaunchSplash, { opacity }]}>
      <WelcomeStripeBackground />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.welcomeSplashArtwork]}>
        <GameLaunchSplashArtwork width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
      </View>
    </Animated.View>
  );
}

// The partner logos sit in the same corners, at the same size, on the welcome
// screen and the game menu so the two screens feel continuous.
function BrandLogos({ scale }: { scale: number }) {
  const edgeInset = 16 * scale;
  return (
    <>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: edgeInset,
          top: edgeInset,
          width: 94 * scale,
          height: 94 * scale,
          overflow: 'hidden',
          borderRadius: 47 * scale,
        }}
      >
        <Image
          source={require('./assets/opening-screen-logo-top.jpg')}
          resizeMode="cover"
          style={{
            width: 93.999906 * scale,
            height: 94.0228608 * scale,
            borderRadius: 47 * scale,
          }}
        />
      </View>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: edgeInset,
          bottom: edgeInset,
          width: 125 * scale,
          height: 118 * scale,
          overflow: 'hidden',
        }}
      >
        <Image
          source={require('./assets/opening-screen-logo-bottom.png')}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            left: -0.33280125 * scale,
            top: 0,
            width: 125.665 * scale,
            height: 117.99969792 * scale,
          }}
        />
      </View>
    </>
  );
}

function WelcomeChoiceScreen({
  onPlay,
  onParents,
}: {
  onPlay: () => void;
  onParents: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(width / 1366, height / 1007);
  const artworkWidth = 1366 * scale;
  const artworkHeight = 1007 * scale;
  const offsetX = (width - artworkWidth) / 2;
  const offsetY = (height - artworkHeight) / 2;

  return (
    <View style={styles.welcomeChoiceScreen}>
      <WelcomeStripeBackground />
      <View
        style={[
          styles.welcomeChoiceCanvas,
          { left: offsetX, top: offsetY, width: artworkWidth, height: artworkHeight },
        ]}
      >
        <WelcomeChoiceArtwork width="100%" height="100%" preserveAspectRatio="none" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Let's play"
          onPress={onPlay}
          style={{
            position: 'absolute',
            left: 369.791 * scale,
            top: 456.477 * scale,
            width: 589.872 * scale,
            height: 140.826 * scale,
          }}
        >
          {({ pressed }) =>
            pressed ? (
              <>
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: -5.991 * scale,
                    top: -4.677 * scale,
                    width: 602 * scale,
                    height: 156 * scale,
                    borderRadius: 22 * scale,
                    borderWidth: 4 * scale,
                    borderColor: '#FFFFFF',
                    backgroundColor: GAME_BUTTON_GREEN,
                  }}
                />
                <WelcomeChoicePlayLabel
                  pointerEvents="none"
                  width={602 * scale}
                  height={156 * scale}
                  fill="#FFFFFF"
                  style={{
                    position: 'absolute',
                    left: -5.991 * scale,
                    top: -4.677 * scale,
                  }}
                />
              </>
            ) : null
          }
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="For caring adults"
          onPress={onParents}
          style={{
            position: 'absolute',
            left: 393.382 * scale,
            top: 647.486 * scale,
            width: 541.372 * scale,
            height: 95.9853 * scale,
          }}
        />
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.welcomeChoiceCornerArtwork]}>
        <BrandLogos scale={Math.min(1, width / HOME_ARTBOARD.width, height / HOME_ARTBOARD.height)} />
        <Image
          source={require('./assets/welcome-choice-character.png')}
          resizeMode="stretch"
          style={{
            position: 'absolute',
            right: -59 * scale,
            bottom: -145 * scale,
            width: 353 * scale,
            height: 422 * scale,
          }}
        />
      </View>
    </View>
  );
}

function Label({
  children,
  style,
  numberOfLines,
}: {
  children: React.ReactNode;
  style?: object;
  numberOfLines?: number;
}) {
  return (
    <Text numberOfLines={numberOfLines} style={[styles.label, style]}>
      {children}
    </Text>
  );
}

function useButtonWiggle(active = true, reverse = false) {
  const wiggle = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) return;
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(wiggle, {
          toValue: 1,
          duration: 650,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(wiggle, {
          toValue: -1,
          duration: 1300,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(wiggle, {
          toValue: 0,
          duration: 650,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [active, wiggle]);

  return wiggle.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: reverse ? ['1.2deg', '0deg', '-1.2deg'] : ['-1.2deg', '0deg', '1.2deg'],
  });
}

function PrimaryButton({
  label,
  text = label,
  onPress,
  style,
  textStyle,
}: {
  label: string;
  text?: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const wiggle = useButtonWiggle();
  const buttonStyle: ViewStyle =
    StyleSheet.flatten([styles.primaryButton, style]) ?? styles.primaryButton;
  const transforms = Array.isArray(buttonStyle.transform) ? buttonStyle.transform : [];

  return (
    <Animated.View
      style={[
        buttonStyle,
        { transform: [...transforms, { rotate: wiggle }] },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
        onPress={onPress}
        style={({ pressed }) => [
          styles.primaryButtonContent,
          pressed && styles.buttonPressed,
        ]}
      >
        <Label style={[styles.primaryButtonText, textStyle]}>{text}</Label>
      </Pressable>
    </Animated.View>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      style={({ pressed }) => [styles.headerButton, pressed && styles.buttonPressed]}
    >
      <Label style={styles.headerButtonText}>{label}</Label>
    </Pressable>
  );
}

// A striped wall that fills its parent edge to edge, whatever the screen shape.
// originX is where one stripe starts; the pattern carries on both ways from there.
function StripedWall({
  width,
  originX,
  step,
  stripeWidth,
}: {
  width: number;
  originX: number;
  step: number;
  stripeWidth: number;
}) {
  const first = originX - Math.ceil((originX + stripeWidth) / step) * step;
  const count = Math.ceil((width - first) / step);
  return (
    <View pointerEvents="none" style={styles.sceneBackground}>
      {Array.from({ length: count }, (_, index) => (
        <View
          key={index}
          style={[styles.backgroundStripe, { left: first + index * step, width: stripeWidth }]}
        />
      ))}
    </View>
  );
}

// The rounded instruction shown inside a game, always centred on the screen.
function GameHint({ text, position = 'bottom' }: { text: string; position?: 'top' | 'bottom' }) {
  const uiScale = useUiScale();
  return (
    <View pointerEvents="none" style={[styles.hintRow, { [position]: 12 * uiScale }]}>
      <Label
        style={[
          styles.hint,
          {
            fontSize: 16 * uiScale,
            paddingHorizontal: 18 * uiScale,
            paddingVertical: 10 * uiScale,
          },
        ]}
      >
        {text}
      </Label>
    </View>
  );
}

function OpeningScreenBackground() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox={`0 0 ${HOME_ARTBOARD.width} ${HOME_ARTBOARD.height}`}
      preserveAspectRatio="xMidYMid slice"
      style={StyleSheet.absoluteFill}
    >
      <Rect width={1366} height={1007} fill="#f2f4e9" />
      <Rect x={7} y={4.00977} width={1358.56} height={1002.99} fill="#f3f1e8" />
      {HOME_BACKGROUND_STRIPES.map(({ x, y }) => (
        <Rect
          key={x}
          x={x}
          y={y}
          width={59.6333}
          height={1002.99}
          fill="#f0edd9"
        />
      ))}
    </Svg>
  );
}

function FloatingArt({
  source,
  style,
  reverse = false,
  fit = 'none',
}: {
  source: SvgComponent;
  style: object;
  reverse?: boolean;
  fit?: 'none' | 'xMidYMid meet';
}) {
  const swing = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const motion = Animated.loop(
      Animated.sequence([
        Animated.timing(swing, {
          toValue: 1,
          duration: reverse ? 1250 : 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(swing, {
          toValue: 0,
          duration: reverse ? 1250 : 1450,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    motion.start();
    return () => motion.stop();
  }, [reverse, swing]);

  const rotate = swing.interpolate({
    inputRange: [0, 1],
    outputRange: reverse ? ['2deg', '-2deg'] : ['-1.5deg', '1.5deg'],
  });
  const translateY = swing.interpolate({ inputRange: [0, 1], outputRange: [0, -7] });

  return (
    <Animated.View style={[style, { transform: [{ rotate }, { translateY }] }]}>
      <Art source={source} fit={fit} style={styles.fill} />
    </Animated.View>
  );
}

function Wiggle({
  children,
  style,
  reverse = false,
}: {
  children: React.ReactNode;
  style?: object;
  reverse?: boolean;
}) {
  const movement = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(movement, {
          toValue: 1,
          duration: reverse ? 1050 : 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(movement, {
          toValue: 0,
          duration: reverse ? 1050 : 1400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [movement, reverse]);

  const rotate = movement.interpolate({
    inputRange: [0, 1],
    outputRange: reverse ? ['2deg', '-2deg'] : ['-2deg', '2deg'],
  });
  const translateY = movement.interpolate({ inputRange: [0, 1], outputRange: [0, -4] });

  return (
    <Animated.View style={[style, { transform: [{ rotate }, { translateY }] }]}>
      {children}
    </Animated.View>
  );
}

function aspectFrame(width: number, height: number, ratio: number) {
  const frameHeight = Math.min(height, width / ratio);
  return { width: frameHeight * ratio, height: frameHeight };
}

function shuffledIndices(length: number) {
  const indices = Array.from({ length }, (_, index) => index);
  for (let index = indices.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [indices[index], indices[swapIndex]] = [indices[swapIndex], indices[index]];
  }
  return indices;
}

function Pulse({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 750,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1.035] });
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

function StartScreen({
  onStart,
  game,
  onHome,
  sound,
}: {
  onStart: () => void;
  game: GameId;
  onHome: () => void;
  sound: (name: SoundName) => void;
}) {
  const { width, height } = useWindowDimensions();
  const artworkScale = Math.min(1, width / 1366, height / 1024);
  const frame = { width: 1366 * artworkScale, height: 1024 * artworkScale };
  const { artwork: Artwork, closeButton } = OPENING_SCREENS[game];

  return (
    <View style={styles.startScene}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 1366 1024"
        preserveAspectRatio="xMidYMid slice"
        style={StyleSheet.absoluteFill}
      >
        <Rect width={1366} height={1024} fill="#F3F1E8" />
        {GAME_OPENING_STRIPE_X.map((x) => (
          <Rect
            key={x}
            x={x}
            y={-20.8428}
            width={63.3703}
            height={1065.84}
            fill="#E0D586"
            fillOpacity={0.15}
          />
        ))}
      </Svg>
      <View style={[styles.startCanvas, { alignSelf: 'center', ...frame }]}>
        <Artwork width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start game"
          onPress={onStart}
          style={({ pressed }) => [
            styles.openingStartButton,
            {
              left: `${(507.41 / 1366) * 100}%`,
              top: `${(772.486 / 1024) * 100}%`,
              width: `${(338 / 1366) * 100}%`,
              height: `${(103 / 1024) * 100}%`,
              borderRadius: 18 * artworkScale,
              backgroundColor: pressed ? GAME_BUTTON_GREEN : '#FFFFFF',
            },
          ]}
        >
          {({ pressed }) => (
            <OpeningStartLabel
              width="100%"
              height="100%"
              fill={pressed ? '#FFFFFF' : GAME_BUTTON_GREEN}
            />
          )}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Return to game selection"
          onPress={() => {
            sound('click');
            onHome();
          }}
          style={{
            position: 'absolute',
            left: `${(closeButton.x / 1366) * 100}%`,
            top: `${(closeButton.y / 1024) * 100}%`,
            width: `${(102 / 1366) * 100}%`,
            height: `${(103 / 1024) * 100}%`,
          }}
        />
      </View>
    </View>
  );
}

function HoldForMenu({
  sound,
  onComplete,
  size,
  left,
  top,
  showBaseArtwork = true,
}: {
  sound: (name: SoundName) => void;
  onComplete: () => void;
  size: number;
  left: number;
  top: number;
  showBaseArtwork?: boolean;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const hintTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const completed = useRef(false);
  const holdRef = useRef<ComponentRef<typeof View>>(null);
  const onCompleteRef = useRef(onComplete);
  const soundRef = useRef(sound);
  useEffect(() => {
    onCompleteRef.current = onComplete;
    soundRef.current = sound;
  });
  const holdDuration = 5000;

  const clearTimer = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };

  const flashHint = () => {
    setShowHint(true);
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = setTimeout(() => {
      setShowHint(false);
      hintTimer.current = null;
    }, 2400);
  };

  const complete = () => {
    if (completed.current) return;
    completed.current = true;
    clearTimer();
    setProgress(1);
    soundRef.current('click');
    onCompleteRef.current();
  };

  // One timer drives both the fill and the opening, so they can never disagree.
  const beginHold = () => {
    clearTimer();
    completed.current = false;
    if (hintTimer.current) clearTimeout(hintTimer.current);
    hintTimer.current = null;
    setShowHint(false);
    setHolding(true);
    setProgress(0);
    startedAt.current = Date.now();
    timer.current = setInterval(() => {
      const next = Math.min((Date.now() - startedAt.current) / holdDuration, 1);
      setProgress(next);
      if (next >= 1) complete();
    }, 40);
  };

  const endHold = (showTapHint: boolean) => {
    const wasCompleted = completed.current;
    clearTimer();
    setHolding(false);
    setProgress(0);
    if (showTapHint && !wasCompleted) flashHint();
  };

  useEffect(() => {
    // On the web, stop the browser from turning a long touch into scrolling,
    // zooming or a context menu, which would cancel the hold part way through.
    let node: HTMLElement | null = null;
    const block = (event: Event) => event.preventDefault();
    if (Platform.OS === 'web') {
      node = holdRef.current as unknown as HTMLElement | null;
      if (node?.style) {
        node.style.touchAction = 'none';
        node.addEventListener('contextmenu', block);
      }
    }
    return () => {
      node?.removeEventListener?.('contextmenu', block);
      if (timer.current) clearInterval(timer.current);
      if (hintTimer.current) clearTimeout(hintTimer.current);
    };
  }, []);

  return (
    <>
      <View
        ref={holdRef}
        accessible
        accessibilityRole="button"
        accessibilityLabel="Press and hold for five seconds to open the menu"
        accessibilityHint="Keep holding for five seconds to open the menu."
        accessibilityActions={[{ name: 'activate' }, { name: 'longpress' }]}
        onAccessibilityAction={() => {
          completed.current = false;
          complete();
        }}
        hitSlop={10}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        // Keep the touch even if the finger drifts or a parent wants it.
        onResponderTerminationRequest={() => false}
        onResponderGrant={beginHold}
        onResponderRelease={() => endHold(true)}
        onResponderTerminate={() => endHold(false)}
        style={[
          styles.parentsHold,
          { width: size, height: size, top, left },
          holding && styles.buttonPressed,
        ]}
      >
        {showBaseArtwork && <Art source={art.menu.menuBase} style={styles.fill} />}
        <View pointerEvents="none" style={[styles.holdFill, { height: `${progress * 100}%` }]}>
          <Art source={art.menu.menuFill} style={styles.fill} />
        </View>
      </View>
      {showHint && (
        <View
          pointerEvents="none"
          style={[
            styles.menuTapHint,
            {
              top: top + size + 8,
              left: left + size - 210,
            },
          ]}
        >
          <Label style={styles.menuTapHintText}>Tap and hold the button</Label>
        </View>
      )}
    </>
  );
}

function HomeGameCard({
  game,
  scale,
  offsetX,
  offsetY,
  sound,
  onSelect,
}: {
  game: (typeof GAME_INFO)[number];
  scale: number;
  offsetX: number;
  offsetY: number;
  sound: (name: SoundName) => void;
  onSelect: (id: GameId) => void;
}) {
  const Artwork = HOME_GAME_ARTWORK[game.id];
  const center = HOME_CARD_CENTERS[game.id];
  const wiggle = useButtonWiggle(true, game.id === 'stick' || game.id === 'clean');
  const width = HOME_ARTBOARD.cardWidth * scale;
  const height = HOME_ARTBOARD.cardHeight * scale;

  return (
    <Animated.View
      style={{
        position: 'absolute',
        width,
        height,
        left: offsetX + center.x * scale - width / 2,
        top: offsetY + center.y * scale - height / 2,
        transform: [{ rotate: wiggle }],
      }}
    >
      <Artwork width="100%" height="100%" preserveAspectRatio="xMidYMid meet" />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Play ${game.label}`}
        hitSlop={6}
        onPress={() => {
          sound('click');
          onSelect(game.id);
        }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}

function HomeScreen({
  sound,
  onSelect,
  onMenu,
  musicMuted,
  onToggleMusic,
}: {
  sound: (name: SoundName) => void;
  onSelect: (id: GameId) => void;
  onMenu: () => void;
  musicMuted: boolean;
  onToggleMusic: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const scale = Math.min(1, width / HOME_ARTBOARD.width, height / HOME_ARTBOARD.height);
  const artworkWidth = HOME_ARTBOARD.width * scale;
  const artworkHeight = HOME_ARTBOARD.height * scale;
  const artworkOffsetX = (width - artworkWidth) / 2;
  const artworkOffsetY = (height - artworkHeight) / 2;
  const edgeInset = 16 * scale;
  const parentButtonSize = 94.103 * scale;

  return (
    <View style={styles.homeScreen}>
      <View style={styles.homeCanvas}>
        <OpeningScreenBackground />
        <OpeningScreenArtwork
          width={artworkWidth}
          height={artworkHeight}
          preserveAspectRatio="xMidYMid meet"
          style={{ position: 'absolute', left: artworkOffsetX, top: artworkOffsetY }}
        />
        <BrandLogos scale={scale} />
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            right: 0,
            bottom: 0,
            width: 283 * scale,
            height: 321 * scale,
            overflow: 'hidden',
          }}
        >
          <Image
            source={require('./assets/opening-screen-turtle.png')}
            resizeMode="stretch"
            style={{ width: 353 * scale, height: 422 * scale }}
          />
        </View>
        <Svg
          pointerEvents="none"
          width={94.103 * scale}
          height={93.162 * scale}
          viewBox="1225.64 48.0908 94.103 93.162"
          preserveAspectRatio="xMidYMid meet"
          style={{ position: 'absolute', right: edgeInset, top: edgeInset }}
        >
          <Rect
            x={1225.64}
            y={48.0908}
            width={94.103}
            height={93.162}
            rx={46.581}
            fill="white"
          />
          <Path
            d="M1257.69 81.6719H1287.69M1257.69 93.9628H1287.69M1257.69 107.672H1287.69"
            strokeWidth={6}
            strokeLinecap="round"
            stroke="#477745"
          />
        </Svg>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={musicMuted ? 'Unmute music' : 'Mute music'}
          accessibilityHint="Toggles background music only; sound effects remain on."
          hitSlop={8}
          onPress={() => {
            sound('click');
            onToggleMusic();
          }}
          style={[
            styles.musicToggle,
            {
              right: edgeInset + parentButtonSize + 12 * scale,
              top: edgeInset,
              width: parentButtonSize,
              height: parentButtonSize,
              borderRadius: parentButtonSize / 2,
            },
          ]}
        >
          <Svg width="54%" height="54%" viewBox="0 0 24 24">
            <Path d="M3 9v6h4l5 4V5L7 9H3Z" fill="#477745" />
            {musicMuted ? (
              <Path
                d="M16 9l5 6m0-6-5 6"
                fill="none"
                stroke="#477745"
                strokeWidth={2}
                strokeLinecap="round"
              />
            ) : (
              <Path
                d="M16 9a5 5 0 0 1 0 6m2.5-9a9 9 0 0 1 0 12"
                fill="none"
                stroke="#477745"
                strokeWidth={2}
                strokeLinecap="round"
              />
            )}
          </Svg>
        </Pressable>
        <HoldForMenu
          sound={sound}
          onComplete={onMenu}
          size={parentButtonSize}
          left={width - edgeInset - parentButtonSize}
          top={edgeInset}
          showBaseArtwork={false}
        />
        {GAME_INFO.map((game) => (
          <HomeGameCard
            key={game.id}
            game={game}
            scale={scale}
            offsetX={artworkOffsetX}
            offsetY={artworkOffsetY}
            sound={sound}
            onSelect={onSelect}
          />
        ))}
      </View>
    </View>
  );
}

function MenuDrawer({
  onClose,
  onParents,
  sound,
}: {
  onClose: () => void;
  onParents: () => void;
  sound: (name: SoundName) => void;
}) {
  // The drawer opens while the grown-up's finger is still on the hold button,
  // which sits right under the drawer's close spot. Only act on touches that
  // began inside the drawer, so lifting that finger can't close it again.
  const pressBegan = useRef(false);
  const armPress = () => {
    pressBegan.current = true;
  };
  const guarded = (action: () => void) => () => {
    if (!pressBegan.current) return;
    pressBegan.current = false;
    action();
  };

  return (
    <View style={styles.menuOverlay}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close menu"
        onPressIn={armPress}
        onPress={guarded(onClose)}
        style={styles.menuBackdrop}
      />
      <View style={styles.menuDrawer}>
        <Art source={art.menu.drawer} style={styles.fill} />
        <View pointerEvents="none" style={styles.menuLogoLayer}>
          <Image
            source={rasterArt.menuLogos[0]}
            resizeMode="stretch"
            style={styles.menuFamilyLogo}
          />
          <View
            style={[
              styles.menuBrantLogo,
              { borderRadius: 999, overflow: 'hidden' },
            ]}
          >
            <Image
              source={rasterArt.menuLogos[1]}
              resizeMode="cover"
              style={{ width: '100%', height: '100%', borderRadius: 999 }}
            />
          </View>
          <Image
            source={rasterArt.menuLogos[2]}
            resizeMode="stretch"
            style={styles.menuTaylorLogo}
          />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close menu"
          onPressIn={armPress}
          onPress={guarded(onClose)}
          style={styles.menuCloseHotspot}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open parent information"
          onPressIn={armPress}
          onPress={guarded(() => {
            sound('click');
            onParents();
          })}
          style={styles.menuParentsHotspot}
        />
      </View>
    </View>
  );
}

function ParentGameIllustration({ gameId }: { gameId: GameId }) {
  if (gameId === 'safety') {
    return (
      <>
        <Art source={art.menu.safety[0]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentSafetyArt]} />
        <Art source={art.menu.safety[1]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentSafetyArt]} />
      </>
    );
  }
  if (gameId === 'stick') {
    return <Art source={art.menu.stick} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentStickArt]} />;
  }
  if (gameId === 'dress') {
    return (
      <>
        <Art source={art.menu.dress[0]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentDressTurtleArt]} />
        <Art source={art.menu.dress[1]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentDressShirtArt]} />
      </>
    );
  }
  if (gameId === 'clean') {
    return (
      <>
        <Art source={art.menu.clean[0]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentCleanBookArt]} />
        <Art source={art.menu.clean[1]} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentCleanPencilArt]} />
      </>
    );
  }
  return (
    <>
      <Image source={rasterArt.openingBrush} resizeMode="contain" style={[styles.parentCardArt, styles.parentMorningBrushArt]} />
      <Art source={art.menu.morningBrush} fit="xMidYMid meet" style={[styles.parentCardArt, styles.parentMorningBubblesArt]} />
    </>
  );
}

function ParentsHomeButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      onPress={onPress}
      style={styles.parentsHomeButton}
    >
      <Art source={art.menu.home} fit="xMidYMid meet" style={styles.parentsHomeIcon} />
      <Label style={styles.parentsHomeLabel}>HOME</Label>
    </Pressable>
  );
}

function ParentResourceLink({
  href,
  label,
  style,
}: {
  href: string;
  label: string;
  style: StyleProp<ViewStyle>;
}) {
  const webLinkProps =
    Platform.OS === 'web'
      ? {
          href,
          hrefAttrs: { target: '_blank', rel: 'noopener noreferrer' },
        }
      : {};

  return (
    <Pressable
      {...webLinkProps}
      accessibilityRole="link"
      accessibilityLabel={label}
      accessibilityHint="Opens the website in a browser"
      onPress={
        Platform.OS === 'web'
          ? undefined
          : () => {
              Linking.openURL(href).catch((error: unknown) => {
                console.error(`Unable to open ${label} website.`, error);
              });
            }
      }
      style={style}
    />
  );
}

function ParentsScreen({
  onHome,
  sound,
}: {
  onHome: () => void;
  sound: (name: SoundName) => void;
}) {
  const [selected, setSelected] = useState<GameId | null>(null);
  const { width } = useWindowDimensions();
  const scrollView = useRef<ScrollViewInstance>(null);
  const listScrollOffset = useRef(0);
  const restoringListOffset = useRef(false);
  const selectedArtwork = selected ? PARENTS_GAME_ARTWORK[selected] : null;
  const artwork = selectedArtwork?.artwork ?? ForCaringAdultsArtwork;
  const artworkHeight = selectedArtwork?.height ?? 2538;
  const scaledArtworkHeight = width * (artworkHeight / 1366);

  useEffect(() => {
    if (!selected) {
      scrollView.current?.scrollTo({
        y: listScrollOffset.current,
        animated: false,
      });
    }
  }, [selected]);

  const openGame = (gameId: GameId) => {
    sound('click');
    setSelected(gameId);
  };

  return (
    <View style={styles.parentsScreen}>
      <ScrollView
        ref={scrollView}
        bounces={false}
        contentContainerStyle={{ width, height: scaledArtworkHeight }}
        onScroll={(event) => {
          if (selected) return;
          const offset = event.nativeEvent.contentOffset.y;
          if (restoringListOffset.current) {
            if (Math.abs(offset - listScrollOffset.current) < 1) {
              restoringListOffset.current = false;
            }
            return;
          }
          listScrollOffset.current = offset;
        }}
        onScrollBeginDrag={() => {
          restoringListOffset.current = false;
        }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ position: 'relative', width, height: scaledArtworkHeight }}>
          <Art
            source={artwork}
            fit="none"
            style={{ width, height: scaledArtworkHeight }}
          />
          {!selected &&
            PARENT_RESOURCE_LINKS.map((link) => (
              <ParentResourceLink
                key={link.id}
                href={link.href}
                label={link.label}
                style={[
                  styles.parentsGameHotspot,
                  {
                    left: (width * link.x) / 1366,
                    top: (width * link.y) / 1366,
                    width: (width * link.width) / 1366,
                    height: (width * link.height) / 1366,
                  },
                ]}
              />
            ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Home"
            onPress={() => {
              sound('click');
              onHome();
            }}
            style={[
              styles.parentsArtworkHomeHotspot,
              {
                width: width * (157 / 1366),
                height: width * (70 / 1366),
                left: width * (1150 / 1366),
                top: width * (66 / 1366),
              },
            ]}
          />
          {!selected &&
            PARENTS_GAME_BUBBLES.map(({ game, centerX, centerY, radiusX, radiusY }) => (
              <Pressable
                key={game.id}
                accessibilityRole="button"
                accessibilityLabel={`Open ${game.label} description`}
                onPress={() => openGame(game.id)}
                style={[
                  styles.parentsGameHotspot,
                  {
                    left: (width * (centerX - radiusX)) / 1366,
                    top: (width * (centerY - radiusY)) / 1366,
                    width: (width * radiusX * 2) / 1366,
                    height: (width * radiusY * 2) / 1366,
                  },
                ]}
              />
            ))}
          {selected && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back to game buttons"
              onPress={() => {
                sound('click');
                restoringListOffset.current = true;
                setSelected(null);
              }}
              style={[
                styles.parentsArtworkBackHotspot,
                {
                  left: (width * 160) / 1366,
                  top: (width * 2140) / 1366,
                  width: (width * 280) / 1366,
                  height: (width * 180) / 1366,
                },
              ]}
            />
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function ReturnHomeButton({
  onHome,
  sound,
}: {
  onHome: () => void;
  sound: (name: SoundName) => void;
}) {
  const uiScale = useUiScale();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Home"
      onPress={() => {
        sound('click');
        onHome();
      }}
      style={({ pressed }) => [
        styles.returnHomeButton,
        { width: HOME_BUTTON.width * uiScale, height: HOME_BUTTON.height * uiScale },
        pressed && styles.buttonPressed,
      ]}
    >
      <Art source={art.menu.homeButton} fit="xMidYMid meet" style={styles.fill} />
    </Pressable>
  );
}

function SwipeSafetyChoice({
  label,
  source,
  style,
  artScale = 1,
  hitSlop = 18,
  onSelect,
}: {
  label: string;
  source: SvgComponent | number;
  style: object;
  artScale?: number;
  hitSlop?: number;
  onSelect: () => void;
}) {
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 8,
        onPanResponderGrant: () => dragOffset.setValue({ x: 0, y: 0 }),
        onPanResponderMove: (_, gesture) => dragOffset.setValue({ x: gesture.dx, y: gesture.dy }),
        onPanResponderRelease: (_, gesture) => {
          if (Math.hypot(gesture.dx, gesture.dy) > 24) onSelect();
          else dragOffset.setValue({ x: 0, y: 0 });
        },
        onPanResponderTerminate: () => dragOffset.setValue({ x: 0, y: 0 }),
      }),
    [dragOffset, onSelect],
  );
  return (
    <Animated.View
      style={[
        style,
        { transform: [{ translateX: dragOffset.x }, { translateY: dragOffset.y }] },
      ]}
      {...responder.panHandlers}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Put the ${label} on Taylor`}
        hitSlop={hitSlop}
        onPress={onSelect}
        style={styles.fill}
      >
        <SafetyArt source={source} style={styles.fill} scale={artScale} />
      </Pressable>
    </Animated.View>
  );
}

function SwipeSafetyRemove({ label, onRemove }: { label: string; onRemove: () => void }) {
  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 8,
        onPanResponderRelease: (_, gesture) => {
          if (Math.hypot(gesture.dx, gesture.dy) > 24) onRemove();
        },
      }),
    [onRemove],
  );

  return (
    <Animated.View {...responder.panHandlers} style={styles.fill}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove the ${label}`}
        accessibilityHint="Tap or swipe to remove it"
        hitSlop={24}
        onPress={onRemove}
        style={styles.fill}
      />
    </Animated.View>
  );
}

function SafetySadFace() {
  return (
    <View pointerEvents="none" style={styles.safetySadFace}>
      <Svg width="100%" height="100%" viewBox="0 0 2783.92 2530.81" preserveAspectRatio="none">
        <Path
          d="M1155 1325C1155 1260 1238 1210 1343 1210C1448 1210 1531 1260 1531 1325C1531 1390 1448 1440 1343 1440C1238 1440 1155 1390 1155 1325Z"
          fill="#85EB66"
        />
        <Path
          d="M1219.47 1306.85C1272.95 1230 1397.82 1230 1469.5 1297.34"
          fill="none"
          stroke="#1C1C1C"
          strokeWidth={7}
          strokeLinecap="round"
        />
      </Svg>
    </View>
  );
}

function SafetyGame({
  onHome,
  onOpeningComplete,
  sound,
}: {
  onHome: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
}) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 1.3731);
  const [started, setStarted] = useState(false);
  const [equipped, setEquipped] = useState<number | null>(null);
  const labels = ['sock', 'helmet', 'apple', 'basketball', 'pot', 'strainer', 'sandwich'];
  const [choiceOrder, setChoiceOrder] = useState(() => shuffledIndices(labels.length));
  const equippedArt = art.safety.equipped;
  const equippedExtraStyles = [
    styles.safetyBasketballOn,
    styles.safetyPotOn,
    styles.safetyStrainerOn,
  ];
  const choiceCurveStyles = [
    styles.safetyChoiceCurveOuter,
    styles.safetyChoiceCurveMiddle,
    styles.safetyChoiceCurveInner,
    styles.safetyChoiceCurveCenter,
    styles.safetyChoiceCurveInner,
    styles.safetyChoiceCurveMiddle,
    styles.safetyChoiceCurveOuter,
  ];

  if (!started) {
    return (
      <StartScreen
        game="safety"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          onOpeningComplete();
          setChoiceOrder(shuffledIndices(labels.length));
          setStarted(true);
        }}
      />
    );
  }

  const onChoice = (index: number) => {
    sound(index === 1 ? 'yay' : 'incorrect');
    setEquipped(index);
  };
  const equippedExtra =
    equipped !== null && equipped >= 3 && equipped < 6
      ? {
          source: art.safety.extrasOn[equipped - 3],
          style: equippedExtraStyles[equipped - 3],
        }
      : null;

  return (
    <View style={styles.gameScreen}>
      <StripedWall
        width={width}
        originX={(width - frame.width) / 2}
        step={frame.width * 0.0952}
        stripeWidth={frame.width * 0.0477}
      />
      <View style={[styles.safetyGameFrame, frame]}>
        {equipped === null ? (
          <View style={[styles.safetyStage, styles.safetyIdleStage]}>
            <Art source={art.safety.idle} style={styles.safetySceneArt} />
            <View style={styles.safetyChoiceRow}>
              {choiceOrder.map((itemIndex, position) => (
                <View
                  key={position}
                  style={[styles.safetyChoiceCell, choiceCurveStyles[position]]}
                >
                  <Wiggle style={styles.fill}>
                    <SwipeSafetyChoice
                      label={labels[itemIndex]}
                      source={art.safety.choices[itemIndex]}
                      style={
                        itemIndex === 1 ? styles.safetyHelmetChoiceHitArea : styles.fill
                      }
                      artScale={
                        itemIndex === 0
                          ? 1.75
                          : itemIndex === 1 || itemIndex === 6
                            ? 1.32
                            : itemIndex === 3
                              ? 0.96
                              : 1.2
                      }
                      hitSlop={itemIndex === 1 ? 0 : 18}
                      onSelect={() => onChoice(itemIndex)}
                    />
                  </Wiggle>
                </View>
              ))}
            </View>
          </View>
        ) : (
          <View style={[styles.safetyStage, styles.safetyEquippedStage]}>
            <Art
              source={equipped < equippedArt.length ? equippedArt[equipped] : equippedArt[2]}
              style={styles.safetySceneArt}
            />
            {equipped === 0 && (
              <SafetyArt source={art.safety.sock} style={styles.safetySockOn} />
            )}
            {equipped === 1 && (
              <SafetyArt source={art.safety.helmet} style={styles.safetyHelmetOn} />
            )}
            {equipped === 2 && (
              <SafetyArt source={art.safety.apple} style={styles.safetyAppleOn} />
            )}
            {equippedExtra && (
              <SafetyArt
                source={equippedExtra.source}
                style={[styles.safetyExtraOn, equippedExtra.style]}
              />
            )}
            {equipped === 6 && (
              <SafetyArt
                source={art.safety.sandwich}
                style={[styles.safetyExtraOn, styles.safetySandwichOn]}
              />
            )}
            {equipped !== 1 && <SafetySadFace />}
            <Pulse style={styles.safetyRemoveTarget}>
              <SwipeSafetyRemove
                label={labels[equipped]}
                onRemove={() => {
                  sound('click');
                  setEquipped(null);
                }}
              />
            </Pulse>
          </View>
        )}
      </View>
      <GameHint
        text={
          equipped === null
            ? 'Tap or swipe an item to try it on Taylor'
            : `Tap the ${labels[equipped]} on Taylor to take it off`
        }
      />
    </View>
  );
}

// Where the injured arm art sits on the treatment stage (percent of the stage).
const TREATMENT_ARM_BOX = { left: 50.03, top: 39.96, width: 18.95, height: 60.03 };
// Silhouette of taylor-arm-injured.svg (1194 x 2767) traced on a 40-unit grid
// and padded by one cell, so taps on any finger count as "on Taylor".
// Each row lists inclusive [startColumn, endColumn] pairs of filled cells.
const TREATMENT_ARM_CELL = 40;
const TREATMENT_ARM_ROWS: number[][] = [
  [5,10,17,21],
  [5,12,15,22],
  [5,22],
  [4,22],
  [4,22],
  [4,22],
  [4,22],
  [5,22],
  [5,28],
  [1,29],
  [0,29],
  [0,29],
  [0,29],
  [0,29],
  [0,29],
  [0,28],
  [0,28],
  [0,27],
  [0,27],
  [1,26],
  [2,25],
  [3,25],
  [3,24],
  [3,24],
  [4,24],
  [4,23],
  [5,22],
  [6,22],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
  [6,21],
];

function isArmPosition(x: number, y: number) {
  const { left, top, width, height } = TREATMENT_ARM_BOX;
  const armX = ((x - left) / width) * 1194;
  const armY = ((y - top) / height) * 2767;
  const row = TREATMENT_ARM_ROWS[Math.floor(armY / TREATMENT_ARM_CELL)];
  if (!row || armX < 0) return false;
  const column = Math.floor(armX / TREATMENT_ARM_CELL);
  for (let i = 0; i < row.length; i += 2) {
    if (column >= row[i] && column <= row[i + 1]) return true;
  }
  return false;
}

// The drawn injury (an oval filling this box) and its tap target share these
// numbers so the tap area always sits exactly on the visible injury.
const TREATMENT_INJURY_BOX = { left: 58, top: 68.53, width: 3.22, height: 10.12 };
// Extra reach around the injury so small fingers do not need to be precise.
const TREATMENT_INJURY_TAP_PADDING = 1.4;

function isInjuryPosition(x: number, y: number) {
  const { left, top, width, height } = TREATMENT_INJURY_BOX;
  const radiusX = (width / 2) * TREATMENT_INJURY_TAP_PADDING;
  const radiusY = (height / 2) * TREATMENT_INJURY_TAP_PADDING;
  return ((x - (left + width / 2)) / radiusX) ** 2 + ((y - (top + height / 2)) / radiusY) ** 2 <= 1;
}

type PlacedBandage = { id: number; x: number; y: number; size: number; rotation: number };

const RUNNER_GROUND_SCROLL_DURATION_MS = 4500;
const RUNNER_GROUND_TILE_HEIGHT = 939;
const RUNNER_HORIZON_Y = 2923.6;
const RUNNER_MAX_CONE_WIDTH_RATIO = 0.15;
const RUNNER_MAX_SPEED_MULTIPLIER = 1.2;
const RUNNER_SPEED_INCREMENT = 0.04;
const RUNNER_CONES_BEFORE_ESCALATION = 4;
// How long a cone takes from the far end of the sidewalk to Taylor, before speeding up.
const RUNNER_MAX_CONE_APPROACH_MS = 3600;
const RUNNER_CONE_PASS_MS = 800;
const TOTAL_BANDAGES = 5;
// The sidewalk lines in treatment-scene.svg (y positions, in the scene's 3724 x 2866 units).
// On screens wider than the scene they are carried on into the grey gutter so they
// stop just short of the screen's right edge instead of at the scene's edge.
const TREATMENT_SIDEWALK_LINES_Y = [221.688, 948.331, 1733.48, 2483.21];
const TREATMENT_SIDEWALK_LINE_WIDTH = 35.9776;
const TREATMENT_SIDEWALK_LINE_END = 3690;
const TREATMENT_SCENE_WIDTH = 3724;
const TREATMENT_SCENE_HEIGHT = 2866;
// Taylor's arm (and the prompt above it) sit this far across the scene, right next to
// where the grass meets the sidewalk. The scene is shifted so this point is mid-screen.
const TREATMENT_FOCUS_X = 0.595;

// The grass area of treatment-scene.svg ends where the grey path begins (x = 2189.5).
const TREATMENT_GRASS_VIEWBOX = '0 0 2189.5 2866';
const TREATMENT_GRASS_TILE_RATIO = 2189.5 / 2866;

function StickGame({
  onHome,
  onOpeningComplete,
  sound,
}: {
  onHome: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
}) {
  const { width, height } = useWindowDimensions();
  const [openingComplete, setOpeningComplete] = useState(false);
  const [started, setStarted] = useState(false);
  const [fallen, setFallen] = useState(false);
  const [treatment, setTreatment] = useState(false);
  const [bandages, setBandages] = useState<PlacedBandage[]>([]);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const obstacleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const obstacleAnimation = useRef<Animated.CompositeAnimation | null>(null);
  const treatmentStageRef = useRef<React.ElementRef<typeof View>>(null);
  const treatmentStageOrigin = useRef({ x: 0, y: 0 });
  const [stageSize, setStageSize] = useState({ width: 1, height: 1 });
  const [runnerStageSize, setRunnerStageSize] = useState({ width: 1, height: 1 });
  const treatmentFrame = aspectFrame(width, height, TREATMENT_SCENE_WIDTH / TREATMENT_SCENE_HEIGHT);
  const treatmentShift = treatmentFrame.width * (TREATMENT_FOCUS_X - 0.5);
  const sidewalkExtension = (() => {
    const stage = treatmentFrame;
    const scale = stage.height / TREATMENT_SCENE_HEIGHT;
    const gutter = (width - stage.width) / 2 + treatmentShift;
    // Keep the same small gap from the edge that the artwork leaves inside the scene.
    const edgeGap = Math.max((TREATMENT_SCENE_WIDTH - TREATMENT_SIDEWALK_LINE_END) * scale, 12);
    const capRadius = (TREATMENT_SIDEWALK_LINE_WIDTH * scale) / 2;
    if (gutter < edgeGap + capRadius + 4) return null;
    // Start a little under the stage so the seam at the scene edge is hidden.
    const overlap = 40;
    const svgWidth = gutter + overlap;
    return {
      scale,
      stageHeight: stage.height,
      left: width - svgWidth,
      top: (height - stage.height) / 2,
      svgWidth,
      lineEnd: svgWidth - edgeGap - capRadius,
    };
  })();
  const [runnerLane, setRunnerLane] = useState(1);
  const runnerLaneRef = useRef(1);
  const runnerActiveRef = useRef(false);
  const setLaneRef = useRef(setRunnerLane);
  const soundRef = useRef(sound);
  const runnerSpeedRef = useRef(1);
  const conesDodgedRef = useRef(0);
  const laneTransition = useRef(new Animated.Value(1)).current;
  const coneProgress = useRef(new Animated.Value(0)).current;
  const [cone, setCone] = useState<{ id: number; lanes: number[] } | null>(null);
  const nextConeId = useRef(0);
  const [round, setRound] = useState(0);
  const groundScroll = useRef(new Animated.Value(0)).current;
  const bandageButtonWiggle = useButtonWiggle(fallen && !treatment);
  const runnerWidth = runnerStageSize.width > 1 ? runnerStageSize.width : width;
  const runnerHeight = runnerStageSize.height > 1 ? runnerStageSize.height : height;
  const runnerLanePositions = [0.252, 0.544, 0.836];
  const playerWidth = runnerWidth * 0.3;
  const playerHeight = playerWidth * (1564 / 1919);
  const bandageButtonWidth = runnerWidth * 0.3;
  const bandageButtonHeight = runnerHeight * 0.14;
  const backgroundScale = Math.max(runnerWidth / 7189, runnerHeight / 5403);
  const backgroundOffsetY = (runnerHeight - 5403 * backgroundScale) / 2;
  const horizonY = Math.max(0, RUNNER_HORIZON_Y * backgroundScale + backgroundOffsetY);
  const coneAspectRatio = 680 / 663;
  const minimumConeWidth = runnerWidth * 0.045;
  const maximumConeWidth = runnerWidth * RUNNER_MAX_CONE_WIDTH_RATIO;
  const maximumConeHeight = maximumConeWidth * coneAspectRatio;
  const playerTop = runnerHeight - playerHeight;
  const coneProgressPerGroundTile = RUNNER_GROUND_TILE_HEIGHT * backgroundScale;
  const coneContactProgress = Math.max(
    0.1,
    (playerTop + maximumConeHeight - horizonY) / coneProgressPerGroundTile,
  );
  const coneExitProgress = Math.max(
    coneContactProgress + 0.1,
    (runnerHeight + maximumConeHeight - horizonY) / coneProgressPerGroundTile,
  );

  // Tall screens have a longer sidewalk, so the ground moves faster there. Cones always
  // start at the far end, move with the ground, and still arrive in good time.
  const groundScrollDuration = Math.min(
    RUNNER_GROUND_SCROLL_DURATION_MS,
    RUNNER_MAX_CONE_APPROACH_MS / coneContactProgress,
  );

  runnerActiveRef.current = started && !fallen && !treatment;
  setLaneRef.current = setRunnerLane;
  soundRef.current = sound;

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
    if (obstacleTimer.current) clearTimeout(obstacleTimer.current);
    obstacleAnimation.current?.stop();
  }, []);

  useEffect(() => {
    if (bandages.length !== TOTAL_BANDAGES || !treatment) return;
    resetTimer.current = setTimeout(() => {
      setBandages([]);
      setFallen(false);
      setTreatment(false);
      setStarted(true);
      setRunnerLane(1);
      runnerLaneRef.current = 1;
      conesDodgedRef.current = 0;
      setCone(null);
      coneProgress.setValue(0);
      setRound((current) => current + 1);
    }, 650);
    return () => {
      if (resetTimer.current) clearTimeout(resetTimer.current);
    };
  }, [bandages.length, coneProgress, treatment]);

  const spawnObstacle = useCallback(() => {
    if (!runnerActiveRef.current) return;
    const conesSinceEscalation = Math.max(
      0,
      conesDodgedRef.current - RUNNER_CONES_BEFORE_ESCALATION,
    );
    const lanesToBlock =
      conesDodgedRef.current < RUNNER_CONES_BEFORE_ESCALATION
        ? 1
        : Math.min(3, 2 + Math.floor(conesSinceEscalation / 2));
    const openLane = Math.floor(Math.random() * 3);
    const obstacle = {
      id: nextConeId.current++,
      lanes:
        lanesToBlock === 1
          ? [openLane]
          : [0, 1, 2].filter((lane) => lanesToBlock === 3 || lane !== openLane),
    };
    const obstacleSpeed = runnerSpeedRef.current;
    const approachDuration = (coneContactProgress * groundScrollDuration) / obstacleSpeed;
    setCone(obstacle);
    coneProgress.setValue(0);
    const animation = Animated.timing(coneProgress, {
      toValue: coneContactProgress,
      duration: approachDuration,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    obstacleAnimation.current = animation;
    animation.start(({ finished }) => {
      if (!finished || !runnerActiveRef.current) return;
      if (obstacle.lanes.includes(runnerLaneRef.current)) {
        setFallen(true);
        soundRef.current('incorrect');
        return;
      }

      // Leave at the speed the cone arrived, then hurry it off so the next one can come.
      const naturalPassDuration =
        ((coneExitProgress - coneContactProgress) * groundScrollDuration) / obstacleSpeed;
      const passDuration = Math.min(RUNNER_CONE_PASS_MS, naturalPassDuration);
      const startSpeed = passDuration / naturalPassDuration;
      const passAnimation = Animated.timing(coneProgress, {
        toValue: coneExitProgress,
        duration: passDuration,
        easing: (t) => startSpeed * t + (1 - startSpeed) * t * t,
        useNativeDriver: false,
      });
      obstacleAnimation.current = passAnimation;
      passAnimation.start(({ finished: passed }) => {
        if (!passed || !runnerActiveRef.current) return;
        conesDodgedRef.current += 1;
        runnerSpeedRef.current = Math.min(
          RUNNER_MAX_SPEED_MULTIPLIER,
          runnerSpeedRef.current + RUNNER_SPEED_INCREMENT,
        );
        setCone(null);
        const escalation = Math.max(
          0,
          conesDodgedRef.current - RUNNER_CONES_BEFORE_ESCALATION,
        );
        const delay = Math.max(350, 600 - escalation * 50);
        const delayVariation = Math.max(300, 700 - escalation * 75);
        obstacleTimer.current = setTimeout(
          spawnObstacle,
          delay + Math.random() * delayVariation,
        );
      });
    });
  }, [coneContactProgress, coneExitProgress, coneProgress, groundScrollDuration]);

  useEffect(() => {
    if (!started || fallen || treatment) return;
    obstacleTimer.current = setTimeout(spawnObstacle, 700);
    return () => {
      if (obstacleTimer.current) clearTimeout(obstacleTimer.current);
      obstacleAnimation.current?.stop();
      // A resize lands here mid-run. Take the interrupted cone away before the next one
      // is sent: swapping one cone straight for another stops the new one's animation.
      setCone(null);
    };
  }, [fallen, round, spawnObstacle, started, treatment]);

  useEffect(() => {
    Animated.spring(laneTransition, {
      toValue: runnerLane,
      stiffness: 190,
      damping: 22,
      mass: 0.8,
      useNativeDriver: false,
    }).start();
  }, [laneTransition, runnerLane, runnerStageSize.width]);

  useEffect(() => {
    if (!started || fallen || treatment) {
      groundScroll.setValue(0);
      return;
    }

    let active = true;
    let scroll: Animated.CompositeAnimation;
    const startScroll = () => {
      if (!active) return;
      groundScroll.setValue(0);
      scroll = Animated.timing(groundScroll, {
        toValue: 1,
        duration: groundScrollDuration / runnerSpeedRef.current,
        easing: Easing.linear,
        useNativeDriver: true,
      });
      scroll.start(({ finished }) => {
        if (finished && active) startScroll();
      });
    };
    startScroll();
    return () => {
      active = false;
      scroll.stop();
    };
  }, [fallen, groundScroll, groundScrollDuration, started, treatment]);

  const runnerControls = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => runnerActiveRef.current,
        onMoveShouldSetPanResponder: () => runnerActiveRef.current,
        onPanResponderRelease: (event, gesture) => {
          if (!runnerActiveRef.current) return;

          let nextLane: number;
          if (Math.abs(gesture.dx) > 24) {
            nextLane = Math.max(0, Math.min(2, runnerLaneRef.current + (gesture.dx < 0 ? -1 : 1)));
          } else {
            const tappedLane = Math.max(
              0,
              Math.min(2, Math.floor((event.nativeEvent.locationX / Math.max(runnerWidth, 1)) * 3)),
            );
            nextLane =
              tappedLane === runnerLaneRef.current
                ? (runnerLaneRef.current === 2 ? 1 : runnerLaneRef.current + 1)
                : tappedLane;
          }

          if (nextLane !== runnerLaneRef.current) {
            runnerLaneRef.current = nextLane;
            setLaneRef.current(nextLane);
            soundRef.current('click');
          }
        },
      }),
    [runnerWidth],
  );

  const placeBandageAt = (pageX: number, pageY: number, originX: number, originY: number) => {
    const x = Math.max(0, Math.min(100, ((pageX - originX) / Math.max(stageSize.width, 1)) * 100));
    const y = Math.max(0, Math.min(100, ((pageY - originY) / Math.max(stageSize.height, 1)) * 100));
    // Decide the sound from the same point the bandage is drawn at.
    const onInjury = isInjuryPosition(x, y);
    const onArm = isArmPosition(x, y);
    sound(onInjury ? 'yay' : onArm ? 'click' : 'incorrect');
    if (onInjury) {
      // A small burst around each bandage on the injury; the last bandage gets the full-size one.
      const isLastBandage = bandages.length === TOTAL_BANDAGES - 1;
      celebrate(
        isLastBandage
          ? undefined
          : { x: pageX, y: pageY, size: (stageSize.width * 6.5 * 3) / 100 },
      );
    }
    setBandages((current) => {
      if (current.length >= TOTAL_BANDAGES) return current;
      const id = current.length;
      return [...current, { id, x, y, size: onArm || onInjury ? 6.5 : 3.2, rotation: ((id * 37) % 50) - 25 }];
    });
  };

  const addBandage = (event: GestureResponderEvent) => {
    if (bandages.length >= TOTAL_BANDAGES) return;
    const { pageX, pageY } = event.nativeEvent;
    const stage = treatmentStageRef.current;
    if (!stage) {
      placeBandageAt(pageX, pageY, treatmentStageOrigin.current.x, treatmentStageOrigin.current.y);
      return;
    }
    // Re-measure on every tap: the stage can move after its last layout (for example
    // while the screen settles), which would otherwise offset taps from the injury.
    stage.measureInWindow((originX, originY) => {
      treatmentStageOrigin.current = { x: originX, y: originY };
      placeBandageAt(pageX, pageY, originX, originY);
    });
  };
  const bandageSwipe = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 12,
        onPanResponderRelease: (event, gesture) => {
          if (Math.hypot(gesture.dx, gesture.dy) > 30) addBandage(event);
        },
      }),
    [addBandage],
  );

  if (!openingComplete) {
    return (
      <StartScreen
        game="stick"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          onOpeningComplete();
          setOpeningComplete(true);
          setStarted(true);
        }}
      />
    );
  }

  const coneWidth = coneProgress.interpolate({
    inputRange: [0, coneContactProgress, coneExitProgress],
    outputRange: [minimumConeWidth, maximumConeWidth, maximumConeWidth],
  });
  const coneHeight = coneProgress.interpolate({
    inputRange: [0, coneContactProgress, coneExitProgress],
    outputRange: [minimumConeWidth * coneAspectRatio, maximumConeHeight, maximumConeHeight],
  });
  const coneBottom = coneProgress.interpolate({
    inputRange: [0, coneContactProgress, coneExitProgress],
    outputRange: [
      runnerHeight - horizonY,
      runnerHeight - playerTop - maximumConeHeight,
      -maximumConeHeight,
    ],
  });
  // Fades in over the first stretch so it comes into view instead of popping up.
  const coneOpacity = coneProgress.interpolate({
    inputRange: [0, coneContactProgress * 0.08],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const coneMarginLeft = coneProgress.interpolate({
    inputRange: [0, coneContactProgress, coneExitProgress],
    outputRange: [-minimumConeWidth / 2, -maximumConeWidth / 2, -maximumConeWidth / 2],
  });
  const playerTranslateX = laneTransition.interpolate({
    inputRange: [0, 1, 2],
    outputRange: runnerLanePositions.map((position) => (position - 0.544) * runnerWidth),
  });
  const groundClipTop = Math.max(0, RUNNER_HORIZON_Y * backgroundScale + backgroundOffsetY);
  const groundClipBottom = Math.min(runnerHeight, 5403 * backgroundScale + backgroundOffsetY);
  const groundTranslateY = groundScroll.interpolate({
    inputRange: [0, 1],
    outputRange: [0, RUNNER_GROUND_TILE_HEIGHT * backgroundScale],
  });
  return (
    <View
      style={styles.stickStage}
      onLayout={(event: LayoutChangeEvent) => setRunnerStageSize(event.nativeEvent.layout)}
      {...runnerControls.panHandlers}
    >
      {fallen ? (
        <Art source={art.stick.bandageStartScreen} fit="xMidYMax slice" style={styles.fill} />
      ) : (
        <>
          <View pointerEvents="none" style={styles.runnerBackground}>
            <Art source={art.stick.runnerEnvironment} fit="xMidYMid slice" style={styles.fill} />
          </View>
          <View
            pointerEvents="none"
            style={[
              styles.runnerGroundClip,
              { top: groundClipTop, height: groundClipBottom - groundClipTop },
            ]}
          >
            <Animated.View
              style={[
                styles.runnerGroundLayer,
                {
                  width: runnerWidth,
                  height: runnerHeight,
                  top: -groundClipTop,
                  transform: [{ translateY: groundTranslateY }],
                },
              ]}
            >
              <Art source={art.stick.runnerGroundDetails} fit="xMidYMid slice" style={styles.fill} />
            </Animated.View>
          </View>
        </>
      )}
      {!fallen && !treatment && (
        <>
          {cone && (
            cone.lanes.map((lane) => (
              <Animated.View
                key={`${cone.id}-${lane}`}
                pointerEvents="none"
                style={[
                  styles.runnerCone,
                  {
                    left: runnerWidth * runnerLanePositions[lane],
                    bottom: coneBottom,
                    width: coneWidth,
                    height: coneHeight,
                    marginLeft: coneMarginLeft,
                    opacity: coneOpacity,
                  },
                ]}
              >
                <Art source={art.stick.trafficCone} fit="xMidYMid meet" style={styles.fill} />
              </Animated.View>
            ))
          )}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.runnerPlayer,
              {
                left: '54.4%',
                width: playerWidth,
                height: playerHeight,
                bottom: 0,
                marginLeft: -playerWidth / 2,
                transform: [{ translateX: playerTranslateX }],
              },
            ]}
          >
            <Art source={art.stick.taylorBikeBack} fit="xMidYMid meet" style={styles.fill} />
          </Animated.View>
        </>
      )}
      {fallen && !treatment && (
        <View style={styles.fallenLayer}>
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Bandage Taylor"
            onPress={() => { sound('click'); setBandages([]); setTreatment(true); }}
            style={[
              styles.bandageStartButton,
              styles.bandageBuddyButton,
              {
                left: runnerWidth * 0.513 - bandageButtonWidth / 2,
                top: runnerHeight * 0.401 - bandageButtonHeight / 2,
                width: bandageButtonWidth,
                height: bandageButtonHeight,
                borderRadius: bandageButtonHeight * 0.22,
                transform: [{ rotate: bandageButtonWiggle }],
              },
            ]}
          >
            <Label
              style={[
                styles.bandageBuddyButtonText,
                {
                  fontSize: Math.min(
                    bandageButtonHeight * 0.65,
                    runnerWidth * 0.05,
                  ),
                },
              ]}
            >
              BANDAGE
            </Label>
          </AnimatedPressable>
        </View>
      )}
      {treatment && (
        <View style={styles.treatmentScreen}>
          <View style={styles.treatmentLeftGutter} />
          <View style={styles.treatmentRightGutter} />
          {sidewalkExtension && (
            <Svg
              pointerEvents="none"
              width={sidewalkExtension.svgWidth}
              height={sidewalkExtension.stageHeight}
              style={{
                position: 'absolute',
                left: sidewalkExtension.left,
                top: sidewalkExtension.top,
              }}
            >
              {TREATMENT_SIDEWALK_LINES_Y.map((lineY) => (
                <Path
                  key={lineY}
                  d={`M0 ${lineY * sidewalkExtension.scale}H${sidewalkExtension.lineEnd}`}
                  stroke="#929292"
                  strokeWidth={TREATMENT_SIDEWALK_LINE_WIDTH * sidewalkExtension.scale}
                  strokeLinecap="round"
                />
              ))}
            </Svg>
          )}
          {/* Repeat the grass half of the scene to fill the space left of the stage. */}
          <View
            pointerEvents="none"
            style={[
              styles.treatmentGrassGutter,
              // Tuck the grass 2px under the scene's edge so no seam shows between them.
              { transform: [{ translateX: -stageSize.width / 2 - treatmentShift + 2 }] },
            ]}
          >
            {Array.from(
              {
                length:
                  Math.ceil(width / 2 / Math.max(stageSize.height * TREATMENT_GRASS_TILE_RATIO, 1)) + 1,
              },
              (_, index) => (
                <View
                  key={index}
                  style={{
                    width: stageSize.height * TREATMENT_GRASS_TILE_RATIO,
                    height: stageSize.height,
                  }}
                >
                  <Art source={art.stick.treatment} viewBox={TREATMENT_GRASS_VIEWBOX} style={styles.fill} />
                </View>
              ),
            )}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tap anywhere to place a bandage on Taylor"
            {...bandageSwipe.panHandlers}
            ref={treatmentStageRef}
            onPress={addBandage}
            onLayout={(event) => {
              const { width: stageWidth, height: stageHeight } = event.nativeEvent.layout;
              setStageSize({ width: stageWidth, height: stageHeight });
              treatmentStageRef.current?.measureInWindow((x, y) => {
                treatmentStageOrigin.current = { x, y };
              });
            }}
            style={[styles.treatmentStage, treatmentFrame, { left: -treatmentShift }]}
          >
            <Art source={art.stick.treatment} style={styles.fill} />
            {sidewalkExtension && (
              <Svg
                pointerEvents="none"
                width="100%"
                height="100%"
                viewBox={`0 0 ${TREATMENT_SCENE_WIDTH} ${TREATMENT_SCENE_HEIGHT}`}
                preserveAspectRatio="none"
                style={StyleSheet.absoluteFill}
              >
                {TREATMENT_SIDEWALK_LINES_Y.map((lineY) => (
                  <Path
                    key={lineY}
                    d={`M${TREATMENT_SIDEWALK_LINE_END - 20} ${lineY}H${TREATMENT_SCENE_WIDTH + 40}`}
                    stroke="#929292"
                    strokeWidth={TREATMENT_SIDEWALK_LINE_WIDTH}
                  />
                ))}
              </Svg>
            )}
            <Art source={art.stick.injuredTaylor} style={styles.injuredTaylor} />
            <View pointerEvents="none" style={styles.treatmentInjury}>
              <Art source={art.stick.injuryPatch} style={styles.fill} />
              <Art source={art.stick.injuryPatchFill} style={styles.treatmentInjuryFill} />
            </View>
            {bandages.length === 0 && (
              <View
                pointerEvents="none"
                style={[
                  styles.tapBandagePrompt,
                  {
                    transform: [
                      { translateX: -(stageSize.width * 0.4) / 2 },
                      { translateY: -(stageSize.width * 0.4 / 3.5) / 2 },
                    ],
                  },
                ]}
              >
                <Label
                  style={[
                    styles.tapBandagePromptText,
                    { fontSize: stageSize.width * 0.035 },
                  ]}
                >
                  Tap on Taylor's arm
                </Label>
              </View>
            )}
            <Label
              style={[
                styles.bandageCounter,
                {
                  fontSize: Math.min(Math.max(stageSize.width * 0.032, 14.4), 32),
                  transform: [{ translateX: -(stageSize.width * 0.22) / 2 }],
                },
              ]}
            >
              {bandages.length} / {TOTAL_BANDAGES}
            </Label>
            {bandages.map((bandage) => (
              <Art
                key={bandage.id}
                source={art.stick.bandage}
                fit="xMidYMid meet"
                style={{
                  position: 'absolute',
                  zIndex: 8,
                  elevation: 8,
                  left: `${bandage.x}%`,
                  top: `${bandage.y}%`,
                  width: `${bandage.size}%`,
                  height: `${bandage.size * (64 / 88.086)}%`,
                  transform: [
                    { translateX: -(stageSize.width * bandage.size) / 200 },
                    { translateY: -(stageSize.height * bandage.size * (64 / 88.086)) / 200 },
                    { rotate: `${bandage.rotation}deg` },
                  ],
                }}
              />
            ))}
          </Pressable>
        </View>
      )}
    </View>
  );
}

type Slot = 'top' | 'bottom' | 'outfit' | 'head' | 'shoes' | 'accessory';
type ClothingBase = {
  id: string;
  label: string;
  slot: Slot;
  placement: string;
  viewBox?: string;
};
type Clothing = ClothingBase & { source: SvgComponent };

const CLOTHING: Clothing[] = [
  { id: 'blue-shirt', label: 'Red shirt', slot: 'top', source: art.dress.blueShirt, placement: 'blue-shirt', viewBox: '44.01 156.21 986.31 716.06' },
  { id: 'coral-shirt', label: 'Yellow leaf shirt', slot: 'top', source: art.dress.coralShirt, placement: 'blue-shirt', viewBox: '42.93 144.74 987.88 732.67' },
  { id: 'striped-shirt', label: 'Blue striped shirt', slot: 'top', source: art.dress.stripedShirt, placement: 'blue-shirt', viewBox: '52.94 152.01 986.28 716.39' },
  { id: 'shorts', label: 'Tan shorts', slot: 'bottom', source: art.dress.shorts, placement: 'coral-bow-shorts', viewBox: '48.6 179.57 982.8 655.97' },
  { id: 'orange-shorts', label: 'Blue shorts', slot: 'bottom', source: art.dress.orangeShorts, placement: 'coral-bow-shorts', viewBox: '47.16 179.76 985.66 655.41' },
  { id: 'coral-bow-shorts', label: 'Coral bow shorts', slot: 'bottom', source: art.dress.coralBowShorts, placement: 'coral-bow-shorts', viewBox: '73.76 208.17 932.48 633.86' },
  { id: 'flower-skirt', label: 'Yellow flower skirt', slot: 'bottom', source: art.dress.flowerSkirt, placement: 'flower-skirt', viewBox: '42.22 148.17 995.56 785.33' },
  { id: 'pleated-skirt', label: 'Purple pleated skirt', slot: 'bottom', source: art.dress.pleatedSkirt, placement: 'pleated-skirt', viewBox: '57.05 219.67 962.36 648.62' },
  { id: 'dress', label: 'Pink dress', slot: 'outfit', source: art.dress.dress, placement: 'dress', viewBox: '37.64 51.32 1004.72 973.26' },
  { id: 'mint-dress', label: 'Purple dress', slot: 'outfit', source: art.dress.mintDress, placement: 'dress', viewBox: '37.64 51.32 1004.72 973.26' },
  { id: 'beanie', label: 'Red beanie', slot: 'head', source: art.dress.beanie, placement: 'beanie', viewBox: '63.67 160.41 917.12 715.17' },
  { id: 'blue-beanie', label: 'Blue beanie', slot: 'head', source: art.dress.blueBeanie, placement: 'blue-beanie', viewBox: '83.15 91.15 913.47 734.52' },
  { id: 'red-band-top-hat', label: 'Black top hat with red band', slot: 'head', source: art.dress.redBandTopHat, placement: 'top-hat', viewBox: '45.43 122.02 991.38 789.52' },
  { id: 'socks', label: 'Red shoes', slot: 'shoes', source: art.dress.socks, placement: 'socks', viewBox: '105.51 385.37 856.97 397.03' },
  { id: 'black-shoes', label: 'Black boots', slot: 'shoes', source: art.dress.shoes, placement: 'black-shoes', viewBox: '60.93 324.23 958.15 451.7' },
  { id: 'glasses', label: 'Red sunglasses', slot: 'accessory', source: art.dress.glasses, placement: 'glasses', viewBox: '92.42 365.04 895.15 369.11' },
  { id: 'yellow-glasses', label: 'Yellow sunglasses', slot: 'accessory', source: art.dress.yellowGlasses, placement: 'glasses', viewBox: '92.42 365.04 895.15 369.11' },
  { id: 'round-glasses', label: 'Black round glasses', slot: 'accessory', source: art.dress.roundGlasses, placement: 'round-glasses', viewBox: '120.56 371.64 835.02 336.71' },
];

const WORN_PLACEMENTS: Record<string, object> = {
  'blue-shirt': { left: '10.42%', top: '46.5%', width: '27%', height: '29.1%' },
  'coral-bow-shorts': { left: '16.08%', top: '70.3%', width: '15.64%', height: '13.32%' },
  'flower-skirt': { left: '14.39%', top: '67.75%', width: '18.87%', height: '17.49%' },
  'pleated-skirt': { left: '14.71%', top: '68.75%', width: '18.24%', height: '14.44%' },
  dress: { left: '8.98%', top: '46.25%', width: '29.45%', height: '34.8%' },
  beanie: { left: '14.38%', top: '9.12%', width: '19.2%', height: '19.38%' },
  'blue-beanie': { left: '14.38%', top: '8.53%', width: '19.2%', height: '19.97%' },
  'top-hat': { left: '15.58%', top: '2.5%', width: '16.8%', height: '24%' },
  socks: { left: '15.72%', top: '82.02%', width: '16.57%', height: '11.28%' },
  'black-shoes': { left: '13.61%', top: '79.9%', width: '20.13%', height: '13%' },
  glasses: { left: '15.66%', top: '26.27%', width: '17.28%', height: '9.22%' },
  'round-glasses': { left: '15.9%', top: '26.57%', width: '16.47%', height: '8.6%' },
};

function ClothingArtwork({
  item,
  style,
  fit = 'none',
}: {
  item: Clothing;
  style?: object;
  fit?: 'none' | 'xMidYMid meet';
}) {
  if ((item.id === 'flower-skirt' || item.id === 'pleated-skirt') && fit === 'xMidYMid meet') {
    return (
      <View pointerEvents="none" style={[styles.artFrame, style]}>
        <View style={styles.flowerSkirtMenuFrame}>
          <Art
            source={item.source}
            fit="none"
            style={styles.flowerSkirtMenuArt}
            viewBox={item.viewBox}
          />
        </View>
      </View>
    );
  }
  if ((item.id === 'coral-bow-shorts' || item.id === 'shorts' || item.id === 'orange-shorts') && fit === 'xMidYMid meet') {
    return (
      <View pointerEvents="none" style={[styles.artFrame, style]}>
        <View style={styles.coralBowShortsMenuFrame}>
          <Art
            source={item.source}
            fit="none"
            style={styles.coralBowShortsMenuArt}
            viewBox={item.viewBox}
          />
        </View>
      </View>
    );
  }
  if (item.id === 'red-band-top-hat' && fit === 'xMidYMid meet') {
    return (
      <View pointerEvents="none" style={[styles.artFrame, style]}>
        <View style={styles.redBandTopHatMenuFrame}>
          <Art
            source={item.source}
            fit="none"
            style={styles.redBandTopHatMenuArt}
            viewBox={item.viewBox}
          />
        </View>
      </View>
    );
  }
  return <Art source={item.source} fit={fit} style={style} viewBox={item.viewBox} />;
}

function WardrobeItem({
  item,
  selected,
  height,
  dragging,
  onSelect,
  onDragStart,
  onDragMove,
  onDragEnd,
}: {
  item: Clothing;
  selected: boolean;
  height: number;
  dragging: boolean;
  onSelect: () => void;
  onDragStart: (item: Clothing, x: number, y: number) => void;
  onDragMove: (x: number, y: number) => void;
  onDragEnd: () => void;
}) {
  const itemRef = useRef(item);
  const onSelectRef = useRef(onSelect);
  const onDragStartRef = useRef(onDragStart);
  const onDragMoveRef = useRef(onDragMove);
  const onDragEndRef = useRef(onDragEnd);
  itemRef.current = item;
  onSelectRef.current = onSelect;
  onDragStartRef.current = onDragStart;
  onDragMoveRef.current = onDragMove;
  onDragEndRef.current = onDragEnd;
  const swipe = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.abs(gesture.dx) > 8 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
        onPanResponderGrant: (_, gesture) =>
          onDragStartRef.current(itemRef.current, gesture.moveX, gesture.moveY),
        onPanResponderMove: (_, gesture) =>
          onDragMoveRef.current(gesture.moveX, gesture.moveY),
        onPanResponderRelease: (_, gesture) => {
          if (Math.abs(gesture.dx) > 24) onSelectRef.current();
          onDragEndRef.current();
        },
        onPanResponderTerminate: () => onDragEndRef.current(),
      }),
    [],
  );

  return (
    <View {...swipe.panHandlers} style={[styles.wardrobeItem, { height, opacity: dragging ? 0.1 : 1 }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${selected ? 'Remove' : 'Put on'} ${item.label}`}
        accessibilityState={{ selected }}
        onPress={onSelect}
        style={styles.wardrobePressable}
      >
        <View style={styles.wardrobeItemArt}>
          <ClothingArtwork item={item} fit="xMidYMid meet" style={styles.fill} />
        </View>
      </Pressable>
    </View>
  );
}

function WornClothing({
  item,
  onRemove,
  onDragStateChange,
}: {
  item: Clothing;
  onRemove: () => void;
  onDragStateChange: (dragging: boolean) => void;
}) {
  const entrance = useRef(new Animated.Value(0.7)).current;
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const onRemoveRef = useRef(onRemove);
  const onDragStateChangeRef = useRef(onDragStateChange);
  onRemoveRef.current = onRemove;
  onDragStateChangeRef.current = onDragStateChange;
  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 8,
        onPanResponderGrant: () => {
          dragOffset.setValue({ x: 0, y: 0 });
          onDragStateChangeRef.current(true);
        },
        onPanResponderMove: (_, gesture) => dragOffset.setValue({ x: gesture.dx, y: gesture.dy }),
        onPanResponderRelease: (_, gesture) => {
          if (Math.hypot(gesture.dx, gesture.dy) > 24) onRemoveRef.current();
          onDragStateChangeRef.current(false);
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 4,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        },
        onPanResponderTerminate: () => {
          onDragStateChangeRef.current(false);
          dragOffset.setValue({ x: 0, y: 0 });
        },
      }),
    [dragOffset],
  );

  useEffect(() => {
    Animated.spring(entrance, {
      toValue: 1,
      speed: 22,
      bounciness: 5,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  }, [entrance]);

  return (
    <Animated.View
      {...dragResponder.panHandlers}
      style={[
        styles.wornItem,
        WORN_PLACEMENTS[item.placement],
        {
          opacity: entrance,
          transform: [
            { translateX: dragOffset.x },
            { translateY: dragOffset.y },
            { scale: entrance },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Remove ${item.label}`}
        hitSlop={12}
        onPress={onRemove}
        style={styles.fill}
      >
        <ClothingArtwork
          item={item}
          fit="none"
          style={styles.fill}
        />
      </Pressable>
    </Animated.View>
  );
}

function DressShellForeground() {
  return (
    <View pointerEvents="none" style={styles.shellForeground}>
      <Art source={art.dress.character} style={styles.shellForegroundImage} />
    </View>
  );
}

function DressGame({
  onHome,
  onOpeningComplete,
  sound,
}: {
  onHome: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
}) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 1370 / 1030);
  // End the wardrobe above the Home button wherever the two would share a corner,
  // so the button never covers any clothes.
  const wardrobeRightEdge = (width + frame.width) / 2;
  const uiScale = useUiScale();
  const homeButtonLeft = width - HOME_BUTTON.inset - HOME_BUTTON.width * uiScale;
  const wardrobeBottomInset =
    wardrobeRightEdge > homeButtonLeft
      ? Math.max(0, HOME_BUTTON.inset + HOME_BUTTON.height * uiScale + 8 - (height - frame.height) / 2)
      : 0;
  // With a shortened wardrobe, size the rows so whole ones fit: all six on big
  // tablets, otherwise five, with the glasses a scroll away.
  const rowHeightFor = (rows: number) =>
    (frame.height - wardrobeBottomInset - 20 - (rows - 1) * 16) / rows;
  const wardrobeItemHeight =
    wardrobeBottomInset > 0
      ? Math.min(rowHeightFor(6) >= 130 ? rowHeightFor(6) : rowHeightFor(5), 160)
      : Math.min(Math.max(frame.height * 0.18, 96), 160);
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<Partial<Record<Slot, string>>>({});
  // A full outfit is headwear, shoes, and either a shirt with bottoms or a dress. Eyewear is optional.
  const isOutfitComplete =
    Boolean(selected.head) &&
    Boolean(selected.shoes) &&
    (Boolean(selected.outfit) || (Boolean(selected.top) && Boolean(selected.bottom)));
  const outfitSoundRef = useRef(sound);
  outfitSoundRef.current = sound;
  useEffect(() => {
    // The happy sound also triggers the sun burst.
    if (isOutfitComplete) outfitSoundRef.current('yay');
  }, [isOutfitComplete]);
  const [draggingWornItem, setDraggingWornItem] = useState(false);
  const [draggingClothing, setDraggingClothing] = useState<Clothing | null>(null);
  const dressStageRef = useRef<React.ElementRef<typeof View>>(null);
  const dressStageOrigin = useRef({ x: 0, y: 0 });
  const dragPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const startClothingDrag = useCallback((item: Clothing, x: number, y: number) => {
    setDraggingClothing(item);
    dragPosition.setValue({
      x: x - dressStageOrigin.current.x,
      y: y - dressStageOrigin.current.y,
    });
  }, [dragPosition]);
  const moveClothingDrag = useCallback((x: number, y: number) => {
    dragPosition.setValue({
      x: x - dressStageOrigin.current.x,
      y: y - dressStageOrigin.current.y,
    });
  }, [dragPosition]);
  const endClothingDrag = useCallback(() => setDraggingClothing(null), []);
  const toggleItem = (item: Clothing) => {
    sound('click');
    setSelected((current) => {
      if (current[item.slot] === item.id) {
        const next = { ...current };
        delete next[item.slot];
        return next;
      }
      const next = { ...current, [item.slot]: item.id };
      if (item.slot === 'outfit') {
        delete next.top;
        delete next.bottom;
      } else if (item.slot === 'top' || item.slot === 'bottom') {
        delete next.outfit;
      }
      return next;
    });
  };

  if (!started) {
    return (
      <StartScreen
        game="dress"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          onOpeningComplete();
          setStarted(true);
        }}
      />
    );
  }

  const worn = CLOTHING.filter((item) => selected[item.slot] === item.id);
  const footItems = worn.filter((item) => item.slot === 'shoes');
  const legItems = worn.filter((item) => item.slot === 'bottom');
  // Eyewear draws before headwear so hats and beanies sit on top of the frames.
  const frontItems = worn
    .filter((item) => item.slot !== 'bottom' && item.slot !== 'shoes')
    .sort((a, b) => Number(a.slot === 'head') - Number(b.slot === 'head'));

  return (
    <View style={styles.dressScreen}>
      {/* Carries the room on to the left edge of screens wider than the scene. */}
      <View
        style={[
          styles.dressRoomExtension,
          { top: (height - frame.height) / 2, width: (width - frame.width) / 2 + 1, height: frame.height },
        ]}
      >
        <StripedWall
          width={(width - frame.width) / 2 + 1}
          originX={(width - frame.width) / 2}
          step={frame.width * 0.5015 * 0.0846}
          stripeWidth={frame.width * 0.5015 * 0.0423}
        />
        <View style={styles.dressFloor} />
      </View>
      <View
        ref={dressStageRef}
        style={[styles.dressStage, frame]}
        onLayout={() => {
          dressStageRef.current?.measureInWindow((x, y) => {
            dressStageOrigin.current = { x, y };
          });
        }}
      >
        <View style={styles.dressStripedWall}>
          {Array.from({ length: 12 }, (_, index) => (
            <View key={index} style={[styles.dressWallStripe, { left: `${index * 8.46}%` }]} />
          ))}
        </View>
        <View style={styles.dressFloor} />
        <View style={styles.wardrobePanel} />
        <Art
          source={footItems.length > 0 ? art.dress.characterNoFeet : art.dress.character}
          style={styles.characterArea}
        />
        <View
          pointerEvents="box-none"
          style={[styles.feetItemsLayer, draggingWornItem && styles.draggingWornLayer]}
        >
          {footItems.map((item) => (
            <WornClothing
              key={item.id}
              item={item}
              onRemove={() => toggleItem(item)}
              onDragStateChange={setDraggingWornItem}
            />
          ))}
        </View>
        <View
          pointerEvents="box-none"
          style={[styles.legItemsLayer, draggingWornItem && styles.draggingWornLayer]}
        >
          {legItems.map((item) => (
            <WornClothing
              key={item.id}
              item={item}
              onRemove={() => toggleItem(item)}
              onDragStateChange={setDraggingWornItem}
            />
          ))}
        </View>
        <DressShellForeground />
        <View
          pointerEvents="box-none"
          style={[styles.frontItemsLayer, draggingWornItem && styles.draggingWornLayer]}
        >
          {frontItems.map((item) => (
            <WornClothing
              key={item.id}
              item={item}
              onRemove={() => toggleItem(item)}
              onDragStateChange={setDraggingWornItem}
            />
          ))}
        </View>
        <ScrollView
          accessibilityLabel="Scrollable clothing wardrobe"
          style={[styles.wardrobeScroll, { bottom: wardrobeBottomInset }]}
          contentContainerStyle={styles.wardrobeContent}
          showsVerticalScrollIndicator
          nestedScrollEnabled
        >
          {CLOTHING.map((item) => (
            <WardrobeItem
              key={item.id}
              item={item}
              selected={selected[item.slot] === item.id}
              height={wardrobeItemHeight}
              dragging={draggingClothing?.id === item.id}
              onSelect={() => toggleItem(item)}
              onDragStart={startClothingDrag}
              onDragMove={moveClothingDrag}
              onDragEnd={endClothingDrag}
            />
          ))}
        </ScrollView>
        {draggingClothing && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.draggedClothing,
              {
                left: dragPosition.x,
                top: dragPosition.y,
                width: frame.width * 0.15,
                height: wardrobeItemHeight,
                transform: [
                  { translateX: -(frame.width * 0.15) / 2 },
                  { translateY: -wardrobeItemHeight / 2 },
                ],
              },
            ]}
          >
            <ClothingArtwork item={draggingClothing} fit="xMidYMid meet" style={styles.fill} />
          </Animated.View>
        )}
      </View>
    </View>
  );
}

type CleanObject = {
  id: string;
  name: string;
  unsorted: { left: number; top: number; width: number; height: number; rotation: number };
  sorted: { left: number; top: number; width: number; height: number; rotation: number };
};

type CleanTrash = {
  id: string;
  name: string;
  layout: CleanObject['unsorted'];
};

const CLEAN_OBJECTS: CleanObject[] = [
  { id: 'blue-book', name: 'blue book', unsorted: { left: 26.47, top: 24.76, width: 6.67, height: 8.89, rotation: 0 }, sorted: { left: 78.15, top: 72.12, width: 6.2, height: 8.27, rotation: 10 } },
  { id: 'red-book', name: 'red book', unsorted: { left: 41.47, top: 54.76, width: 6.67, height: 8.89, rotation: 12 }, sorted: { left: 72.48, top: 72.12, width: 6.2, height: 8.27, rotation: 10 } },
  { id: 'teddy-bear', name: 'teddy bear', unsorted: { left: 24, top: 46, width: 6.32, height: 10, rotation: 0 }, sorted: { left: 75.83, top: 45.88, width: 5.33, height: 8.44, rotation: 90 } },
  { id: 'dinosaur', name: 'toy dinosaur', unsorted: { left: 33.5, top: 36, width: 6.98, height: 9, rotation: 0 }, sorted: { left: 75.67, top: 53.57, width: 5.67, height: 7.31, rotation: 90 } },
  { id: 'purple-marker', name: 'blue marker', unsorted: { left: 48.82, top: 65.58, width: 3.61, height: 9.63, rotation: 18 }, sorted: { left: 74.36, top: 61.49, width: 3.61, height: 9.63, rotation: 20.5 } },
  { id: 'red-marker', name: 'blue crayon', unsorted: { left: 30.87, top: 58.58, width: 3.51, height: 9.63, rotation: -20 }, sorted: { left: 76.91, top: 61.49, width: 3.51, height: 9.63, rotation: -21 } },
  { id: 'green-marker', name: 'green crayon', unsorted: { left: 40.45, top: 22.49, width: 1.85, height: 10.01, rotation: -6 }, sorted: { left: 80.24, top: 61.3, width: 1.85, height: 10.01, rotation: 0 } },
];

// Slightly enlarged to fill the screen; any more and the trash can lid leaves the top.
const CLEAN_STAGE_SCALE = 1.05;
const CLEAN_BASKET_DROP_ZONE = { left: 65.938, top: 39.708, width: 28.224, height: 48.384 };
const CLEAN_BASKET_POSITION = { left: 62.41, top: 39.708, width: 35.28, height: 48.384 };
const CLEAN_TRASH_CAN_POSITION = { left: 73.91, top: 2.95, width: 12.396, height: 39.48 };
const CLEAN_TRASH_CAN_ARTBOARD = { width: 536, height: 1282 };
const CLEAN_TRASH_CAN_OPENING = {
  centerX: 263.391,
  centerY: 597.481,
  radiusX: 223.461,
  radiusY: 173.648,
};
const CLEAN_TRASH_ITEMS: CleanTrash[] = [
  {
    id: 'paper-ball',
    name: 'crumpled paper',
    layout: { left: 20.5, top: 31, width: 5.23, height: 7.11, rotation: 0 },
  },
  {
    id: 'red-apple',
    name: 'red apple core',
    layout: { left: 51.28, top: 29.68, width: 8.08, height: 10.78, rotation: 0 },
  },
  {
    id: 'paper-ball-three',
    name: 'crumpled paper',
    layout: { left: 18.7, top: 58.6, width: 5.23, height: 7.11, rotation: 0 },
  },
  {
    id: 'paper-ball-four',
    name: 'crumpled paper',
    layout: { left: 52.4, top: 45.1, width: 5.23, height: 7.11, rotation: 0 },
  },
  {
    id: 'paper-ball-five',
    name: 'crumpled paper',
    layout: { left: 55.5, top: 35.4, width: 5.23, height: 7.11, rotation: 0 },
  },
  {
    id: 'paper-ball-two',
    name: 'crumpled paper',
    layout: { left: 56.7, top: 68.65, width: 5.23, height: 7.11, rotation: 0 },
  },
  {
    id: 'blue-glass',
    name: 'tipped-over blue cup',
    layout: { left: 41, top: 42, width: 6, height: 8, rotation: -72 },
  },
  {
    id: 'cream-glass',
    name: 'cream cup',
    layout: { left: 24.5, top: 70, width: 6, height: 8, rotation: 8 },
  },
  {
    id: 'green-apple',
    name: 'green apple core',
    layout: { left: 40, top: 66.6, width: 8.08, height: 10.78, rotation: -28 },
  },
];

type CleanLayout = CleanObject['unsorted'];

// Open rug area left of the basket and below the prompt, in stage percent.
const CLEAN_SCATTER_AREA = { left: 17.5, top: 20.5, right: 61, bottom: 79.5 };
// Each item keeps its designed angle, give or take this many degrees.
const CLEAN_SCATTER_TILT = 12;
// Minimum space between items, in stage units (stage is 400 x 300 units).
const CLEAN_SCATTER_GAP = 3;

type ScatterBox = { cx: number; cy: number; ex: number; ey: number; angle: number };

function scatterBoxCorners(box: ScatterBox) {
  const cos = Math.cos(box.angle);
  const sin = Math.sin(box.angle);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => [
    box.cx + a * box.ex * cos - b * box.ey * sin,
    box.cy + a * box.ex * sin + b * box.ey * cos,
  ]);
}

// Separating-axis test on the two rotated boxes, with a gap between them.
function scatterBoxesApart(p: ScatterBox, q: ScatterBox) {
  const pc = scatterBoxCorners(p);
  const qc = scatterBoxCorners(q);
  for (const angle of [p.angle, p.angle + Math.PI / 2, q.angle, q.angle + Math.PI / 2]) {
    const ax = Math.cos(angle);
    const ay = Math.sin(angle);
    const pp = pc.map(([x, y]) => x * ax + y * ay);
    const qp = qc.map(([x, y]) => x * ax + y * ay);
    if (
      Math.min(...pp) - Math.max(...qp) >= CLEAN_SCATTER_GAP ||
      Math.min(...qp) - Math.max(...pp) >= CLEAN_SCATTER_GAP
    ) {
      return true;
    }
  }
  return false;
}

// Places every toy and piece of trash at a random spot on the rug, without overlaps.
// Falls back to the designed layout if no arrangement is found.
function scatterCleanLayouts(): Record<string, CleanLayout> {
  const items = [
    ...CLEAN_OBJECTS.map((object) => ({ id: object.id, base: object.unsorted })),
    ...CLEAN_TRASH_ITEMS.map((item) => ({ id: item.id, base: item.layout })),
  ].sort((a, b) => b.base.width * b.base.height - a.base.width * a.base.height);
  const fallback = Object.fromEntries(items.map((item) => [item.id, item.base]));
  const area = {
    left: CLEAN_SCATTER_AREA.left * 4,
    right: CLEAN_SCATTER_AREA.right * 4,
    top: CLEAN_SCATTER_AREA.top * 3,
    bottom: CLEAN_SCATTER_AREA.bottom * 3,
  };

  for (let attempt = 0; attempt < 30; attempt += 1) {
    const placed: ScatterBox[] = [];
    const layouts: Record<string, CleanLayout> = {};
    let complete = true;
    for (const { id, base } of items) {
      const rotation = Math.round((base.rotation + (Math.random() * 2 - 1) * CLEAN_SCATTER_TILT) * 10) / 10;
      const angle = (rotation * Math.PI) / 180;
      const ex = base.width * 2;
      const ey = base.height * 1.5;
      const cos = Math.abs(Math.cos(angle));
      const sin = Math.abs(Math.sin(angle));
      const halfWidth = ex * cos + ey * sin;
      const halfHeight = ex * sin + ey * cos;
      let spot: ScatterBox | null = null;
      for (let tries = 0; tries < 150 && !spot; tries += 1) {
        const box = {
          cx: area.left + halfWidth + Math.random() * (area.right - area.left - 2 * halfWidth),
          cy: area.top + halfHeight + Math.random() * (area.bottom - area.top - 2 * halfHeight),
          ex,
          ey,
          angle,
        };
        if (placed.every((other) => scatterBoxesApart(box, other))) spot = box;
      }
      if (!spot) {
        complete = false;
        break;
      }
      placed.push(spot);
      layouts[id] = {
        left: Math.round(((spot.cx - ex) / 4) * 100) / 100,
        top: Math.round(((spot.cy - ey) / 3) * 100) / 100,
        width: base.width,
        height: base.height,
        rotation,
      };
    }
    if (complete) return layouts;
  }
  return fallback;
}

function CleanObjectItem({
  object,
  index,
  sorted,
  onToggle,
  stageWidth,
  stageHeight,
}: {
  object: CleanObject;
  index: number;
  sorted: boolean;
  onToggle: () => void;
  stageWidth: number;
  stageHeight: number;
}) {
  const progress = useRef(new Animated.Value(sorted ? 1 : 0)).current;
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [isDragging, setIsDragging] = useState(false);
  const gestureActive = useRef(false);
  const dragSession = useRef(0);
  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 10,
        onPanResponderGrant: () => {
          dragSession.current += 1;
          gestureActive.current = true;
          setIsDragging(true);
        },
        onPanResponderMove: (_, gesture) =>
          dragOffset.setValue({
            x: gesture.dx / CLEAN_STAGE_SCALE,
            y: gesture.dy / CLEAN_STAGE_SCALE,
          }),
        onPanResponderRelease: (_, gesture) => {
          const layout = sorted ? object.sorted : object.unsorted;
          const dropX =
            ((layout.left + layout.width / 2) * stageWidth) / 100 +
            gesture.dx / CLEAN_STAGE_SCALE;
          const dropY =
            ((layout.top + layout.height / 2) * stageHeight) / 100 +
            gesture.dy / CLEAN_STAGE_SCALE;
          const isInsideBasket =
            dropX >= (CLEAN_BASKET_DROP_ZONE.left * stageWidth) / 100 &&
            dropX <=
              ((CLEAN_BASKET_DROP_ZONE.left + CLEAN_BASKET_DROP_ZONE.width) * stageWidth) / 100 &&
            dropY >= (CLEAN_BASKET_DROP_ZONE.top * stageHeight) / 100 &&
            dropY <=
              ((CLEAN_BASKET_DROP_ZONE.top + CLEAN_BASKET_DROP_ZONE.height) * stageHeight) / 100;

          const currentDragSession = dragSession.current;
          const shouldToggle = isInsideBasket !== sorted;
          gestureActive.current = false;
          if (shouldToggle) onToggle();
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(({ finished }) => {
            if (
              finished &&
              !shouldToggle &&
              dragSession.current === currentDragSession
            ) {
              setIsDragging(false);
            }
          });
        },
        onPanResponderTerminate: () => {
          const currentDragSession = dragSession.current;
          gestureActive.current = false;
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(({ finished }) => {
            if (finished && dragSession.current === currentDragSession) {
              setIsDragging(false);
            }
          });
        },
      }),
    [dragOffset, object, onToggle, sorted, stageHeight, stageWidth],
  );
  useEffect(() => {
    const currentDragSession = dragSession.current;
    Animated.timing(progress, {
      toValue: sorted ? 1 : 0,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (
        finished &&
        !gestureActive.current &&
        dragSession.current === currentDragSession
      ) {
        setIsDragging(false);
      }
    });
  }, [progress, sorted]);
  const from = object.unsorted;
  const to = object.sorted;
  const position = (a: number, b: number) =>
    progress.interpolate({ inputRange: [0, 1], outputRange: [`${a}%`, `${b}%`] });
  const rotation = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [`${from.rotation}deg`, `${to.rotation}deg`],
  });
  const [unsortedSource, sortedSource] = art.clean.objects[index];

  return (
    <Animated.View
      {...dragResponder.panHandlers}
      style={[
        styles.cleanObject,
        isDragging && styles.cleanObjectDragging,
        {
          left: position(from.left, to.left),
          top: position(from.top, to.top),
          width: position(from.width, to.width),
          height: position(from.height, to.height),
          transform: [
            { translateX: dragOffset.x },
            { translateY: dragOffset.y },
            { rotate: rotation },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${sorted ? 'Take out' : 'Put away'} ${object.name}`}
        accessibilityState={{ selected: sorted }}
        accessibilityHint={sorted ? 'Drag out of the basket to take it back out' : 'Drag into the basket to put it away'}
        hitSlop={12}
        style={styles.fill}
      >
        <Art source={sorted ? sortedSource : unsortedSource} fit="xMidYMid meet" style={styles.fill} />
      </Pressable>
    </Animated.View>
  );
}

function CleanTrashItem({
  item,
  source,
  onDispose,
  stageWidth,
  stageHeight,
}: {
  item: CleanTrash;
  source: SvgComponent;
  onDispose: () => void;
  stageWidth: number;
  stageHeight: number;
}) {
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [isDragging, setIsDragging] = useState(false);
  const dragSession = useRef(0);
  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 10,
        onPanResponderGrant: () => {
          dragSession.current += 1;
          setIsDragging(true);
        },
        onPanResponderMove: (_, gesture) =>
          dragOffset.setValue({
            x: gesture.dx / CLEAN_STAGE_SCALE,
            y: gesture.dy / CLEAN_STAGE_SCALE,
          }),
        onPanResponderRelease: (_, gesture) => {
          const dropX =
            item.layout.left +
            item.layout.width / 2 +
            (gesture.dx / CLEAN_STAGE_SCALE / stageWidth) * 100;
          const dropY =
            item.layout.top +
            item.layout.height / 2 +
            (gesture.dy / CLEAN_STAGE_SCALE / stageHeight) * 100;
          const openingCenterX =
            CLEAN_TRASH_CAN_POSITION.left +
            (CLEAN_TRASH_CAN_POSITION.width * CLEAN_TRASH_CAN_OPENING.centerX) /
              CLEAN_TRASH_CAN_ARTBOARD.width;
          const openingCenterY =
            CLEAN_TRASH_CAN_POSITION.top +
            (CLEAN_TRASH_CAN_POSITION.height * CLEAN_TRASH_CAN_OPENING.centerY) /
              CLEAN_TRASH_CAN_ARTBOARD.height;
          const openingRadiusX =
            (CLEAN_TRASH_CAN_POSITION.width * CLEAN_TRASH_CAN_OPENING.radiusX) /
            CLEAN_TRASH_CAN_ARTBOARD.width;
          const openingRadiusY =
            (CLEAN_TRASH_CAN_POSITION.height * CLEAN_TRASH_CAN_OPENING.radiusY) /
            CLEAN_TRASH_CAN_ARTBOARD.height;
          const normalizedX = (dropX - openingCenterX) / openingRadiusX;
          const normalizedY = (dropY - openingCenterY) / openingRadiusY;

          if (normalizedX ** 2 + normalizedY ** 2 <= 1) {
            onDispose();
            return;
          }

          const currentDragSession = dragSession.current;
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(({ finished }) => {
            if (finished && dragSession.current === currentDragSession) {
              setIsDragging(false);
            }
          });
        },
        onPanResponderTerminate: () => {
          const currentDragSession = dragSession.current;
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start(({ finished }) => {
            if (finished && dragSession.current === currentDragSession) {
              setIsDragging(false);
            }
          });
        },
      }),
    [dragOffset, item, onDispose, stageHeight, stageWidth],
  );
  const { left, top, width, height, rotation } = item.layout;

  return (
    <Animated.View
      {...dragResponder.panHandlers}
      style={[
        styles.cleanObject,
        isDragging && styles.cleanObjectDragging,
        {
          left: `${left}%`,
          top: `${top}%`,
          width: `${width}%`,
          height: `${height}%`,
          transform: [
            { translateX: dragOffset.x },
            { translateY: dragOffset.y },
            { rotate: `${rotation}deg` },
          ],
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Throw away ${item.name}`}
        accessibilityHint="Drag into the red trash can to throw it away"
        hitSlop={12}
        style={styles.fill}
      >
        <Art source={source} fit="xMidYMid meet" style={styles.fill} />
      </Pressable>
    </Animated.View>
  );
}

// The Clean Up replay button: flat green like the in-game Home button, on a
// slim darker edge. Pressing clicks and sinks the face onto the edge; on
// release it springs back up, then the round restarts.
const REPLAY_LIP = 4;

function TactileReplayButton({
  onPress,
  sound,
}: {
  onPress: () => void;
  sound: (name: SoundName) => void;
}) {
  const press = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);

  const animateTo = (toValue: number) => {
    Animated.spring(press, {
      toValue,
      speed: 40,
      bounciness: toValue === 0 ? 8 : 0,
      useNativeDriver: USE_NATIVE_DRIVER,
    }).start();
  };

  const translateY = press.interpolate({ inputRange: [0, 1], outputRange: [0, REPLAY_LIP] });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Replay clean up game"
      onPressIn={() => {
        if (busy.current) return;
        sound('click');
        animateTo(1);
      }}
      onPressOut={() => {
        if (!busy.current) animateTo(0);
      }}
      onPress={() => {
        if (busy.current) return;
        busy.current = true;
        // Let the button visibly pop back up before the scene resets.
        setTimeout(onPress, 180);
      }}
      style={styles.cleanReplayBase}
    >
      <View pointerEvents="none" style={styles.cleanReplayLip} />
      <Animated.View style={[styles.cleanReplayButton, { transform: [{ translateY }] }]}>
        <Svg width={30} height={30} viewBox="0 0 24 24" fill="none">
          <Path d="M20 12a8 8 0 1 1-2.34-5.66" stroke="#F3F1E8" strokeWidth={3} strokeLinecap="round" />
          <Path
            d="M18.5 2.5v4.5H14"
            stroke="#F3F1E8"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
        <Text style={styles.cleanReplayText}>REPLAY</Text>
      </Animated.View>
    </Pressable>
  );
}

function CleanGame({
  onHome,
  onOpeningComplete,
  sound,
}: {
  onHome: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
}) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 4 / 3);
  const [started, setStarted] = useState(false);
  const [sorted, setSorted] = useState<string[]>([]);
  const [disposedTrash, setDisposedTrash] = useState<string[]>([]);
  // A fresh random arrangement each time the game opens or is replayed.
  const [scatter, setScatter] = useState(scatterCleanLayouts);
  const cleanObjects = useMemo(
    () => CLEAN_OBJECTS.map((object) => ({ ...object, unsorted: scatter[object.id] ?? object.unsorted })),
    [scatter],
  );
  const trashItems = useMemo(
    () => CLEAN_TRASH_ITEMS.map((item) => ({ ...item, layout: scatter[item.id] ?? item.layout })),
    [scatter],
  );

  if (!started) {
    return (
      <StartScreen
        game="clean"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          onOpeningComplete();
          setStarted(true);
        }}
      />
    );
  }

  const isComplete =
    CLEAN_OBJECTS.every((object) => sorted.includes(object.id)) &&
    CLEAN_TRASH_ITEMS.every((item) => disposedTrash.includes(item.id));

  return (
    <View style={styles.cleanGameRoot}>
      <View style={[styles.cleanStage, frame, { transform: [{ scale: CLEAN_STAGE_SCALE }] }]}>
        <Art source={art.clean.rug} style={styles.rug} />
        <Art source={art.clean.trashCan} style={styles.cleanTrashCan} />
        <Image
          pointerEvents="none"
          source={art.clean.basket}
          resizeMode="contain"
          style={styles.cleanBasket}
        />
        {cleanObjects.map((object, index) => (
          <CleanObjectItem
            key={object.id}
            object={object}
            index={index}
            sorted={sorted.includes(object.id)}
            stageWidth={frame.width}
            stageHeight={frame.height}
            onToggle={() => {
              // Putting a toy away is praised; taking it back out of the basket is not.
              sound(sorted.includes(object.id) ? 'incorrect' : 'yay');
              setSorted((current) =>
                current.includes(object.id)
                  ? current.filter((id) => id !== object.id)
                  : [...current, object.id],
              );
            }}
          />
        ))}
        {trashItems.map((item, index) =>
          disposedTrash.includes(item.id) ? null : (
            <CleanTrashItem
              key={item.id}
              item={item}
              source={art.clean.trash[index]}
              stageWidth={frame.width}
              stageHeight={frame.height}
              onDispose={() => {
                sound('yay');
                setDisposedTrash((current) =>
                  current.includes(item.id) ? current : [...current, item.id],
                );
              }}
            />
          ),
        )}
        {isComplete && (
          <View style={styles.cleanCompletionOverlay}>
            <TactileReplayButton
              sound={sound}
              onPress={() => {
                setScatter(scatterCleanLayouts());
                setSorted([]);
                setDisposedTrash([]);
              }}
            />
          </View>
        )}
      </View>
      {!isComplete && (
        <GameHint text="Drag objects into the basket or trash can" position="top" />
      )}
    </View>
  );
}

function MorningWindowScene({
  windowState,
  width,
}: {
  windowState: 0 | 1;
  width: number;
}) {
  const cloudDrift = useRef(new Animated.Value(0)).current;
  const morningOpacity = useRef(new Animated.Value(windowState === 0 ? 1 : 0)).current;
  const nightOpacity = useRef(new Animated.Value(windowState === 1 ? 1 : 0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudDrift, {
          toValue: 1,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
        Animated.timing(cloudDrift, {
          toValue: 0,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: USE_NATIVE_DRIVER,
        }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [cloudDrift]);

  useEffect(() => {
    const transition = Animated.parallel([
      Animated.timing(morningOpacity, {
        toValue: windowState === 0 ? 1 : 0,
        duration: 1800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      Animated.timing(nightOpacity, {
        toValue: windowState === 1 ? 1 : 0,
        duration: 1800,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
    ]);
    transition.start();
    return () => transition.stop();
  }, [morningOpacity, nightOpacity, windowState]);

  const cloudTranslate = cloudDrift.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.2, width * 0.2],
  });
  const height = width * (577 / 941);
  const paneTop = height * 0.08;
  const paneHeight = height * 0.83;
  const panes = [
    { left: width * 0.052, width: width * 0.424 },
    { left: width * 0.525, width: width * 0.421 },
  ];

  const renderWindowLayer = (state: 0 | 1, opacity: Animated.Value) => (
    <Animated.View
      key={state}
      pointerEvents="none"
      style={[styles.morningWindow, { width, opacity }]}
    >
      <Art source={art.morning.windows[state]} fit="xMidYMid meet" style={styles.fill} />
      {panes.map((pane, index) => (
        <View
          key={index}
          style={[
            styles.morningWindowPane,
            { left: pane.left, top: paneTop, width: pane.width, height: paneHeight },
          ]}
        >
          <Animated.View
            style={[
              styles.morningWindowCloudArt,
              {
                left: -pane.left,
                top: -paneTop,
                width,
                height,
                transform: [{ translateX: cloudTranslate }],
              },
            ]}
          >
            <Art
              source={art.morning.windowClouds[state]}
              fit="xMidYMid meet"
              style={styles.fill}
            />
          </Animated.View>
        </View>
      ))}
    </Animated.View>
  );

  return (
    <>
      {renderWindowLayer(0, morningOpacity)}
      {renderWindowLayer(1, nightOpacity)}
    </>
  );
}

function MorningGame({
  onHome,
  onOpeningComplete,
  sound,
  brushPlayer,
}: {
  onHome: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
  brushPlayer: ReturnType<typeof useAudioPlayer>;
}) {
  const { width, height } = useWindowDimensions();
  const uiScale = useUiScale();
  const [started, setStarted] = useState(false);
  const [cleaningProgress, setCleaningProgress] = useState(0);
  const [windowState, setWindowState] = useState<0 | 1>(() => (Math.random() < 0.5 ? 0 : 1));
  const [brushVisible, setBrushVisible] = useState(false);
  const [isBrushing, setIsBrushing] = useState(false);
  const dimensions = useRef({ width: 1, height: 1 });
  const [gameSize, setGameSize] = useState({ width: 1, height: 1 });
  const lastPoint = useRef<{ x: number; y: number; inside: boolean } | null>(null);
  const brushPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const progressRef = useRef(0);

  useEffect(() => {
    progressRef.current = cleaningProgress;
  }, [cleaningProgress]);

  const isFullyClean = cleaningProgress >= 0.9;
  const cleanSoundRef = useRef(sound);
  cleanSoundRef.current = sound;

  useEffect(() => {
    if (!isFullyClean) return;
    // The happy sound also triggers the sun burst.
    cleanSoundRef.current('yay');
    setWindowState((current) => (current === 0 ? 1 : 0));
    const resetTimer = setTimeout(() => {
      progressRef.current = 0;
      setCleaningProgress(0);
    }, 2500);
    return () => clearTimeout(resetTimer);
  }, [isFullyClean]);

  useEffect(() => {
    brushPlayer.loop = true;
    brushPlayer.volume = 0.4;
    return () => brushPlayer.pause();
  }, [brushPlayer]);

  const setBrushAudio = (active: boolean) => {
    setIsBrushing(active);
    if (active && !brushPlayer.playing) brushPlayer.play();
    if (!active && brushPlayer.playing) brushPlayer.pause();
  };

  const updateBrush = (x: number, y: number, shouldClean: boolean) => {
    brushPosition.setValue({ x, y });
    const { width, height } = dimensions.current;
    const characterWidth = width * 0.38;
    const characterHeight = characterWidth * (1003.69 / 604);
    const characterLeft = (width - characterWidth) / 2;
    const characterTop = height - characterHeight + characterHeight * 0.3;
    const target = {
      left: characterLeft + characterWidth * 0.11,
      right: characterLeft + characterWidth * 0.89,
      top: characterTop + characterHeight * 0.325,
      bottom: characterTop + characterHeight * 0.445,
    };
    const inTarget =
      x >= target.left && x <= target.right && y >= target.top && y <= target.bottom;
    const inTeeth = shouldClean && inTarget;
    setBrushAudio(inTeeth);
    const previous = lastPoint.current;
    if (inTeeth && previous?.inside) {
      const distance = Math.min(
        Math.hypot(x - previous.x, y - previous.y),
        (target.right - target.left) * 0.25,
      );
      const previousProgress = progressRef.current;
      const next = Math.min(
        1,
        previousProgress + distance / ((target.right - target.left) * 8),
      );
      progressRef.current = next;
      if (Math.floor(previousProgress * 100) < Math.floor(next * 100)) {
        setCleaningProgress(next);
      }
    }
    lastPoint.current = { x, y, inside: inTarget };
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          setBrushVisible(true);
          updateBrush(event.nativeEvent.locationX, event.nativeEvent.locationY, false);
        },
        onPanResponderMove: (event) => {
          updateBrush(event.nativeEvent.locationX, event.nativeEvent.locationY, true);
        },
        onPanResponderRelease: () => {
          lastPoint.current = null;
          setBrushVisible(false);
          setBrushAudio(false);
        },
        onPanResponderTerminate: () => {
          lastPoint.current = null;
          setBrushVisible(false);
          setBrushAudio(false);
        },
      }),
    // The gesture callbacks intentionally use refs so that a single responder remains stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  if (!started) {
    return (
      <StartScreen
        game="morning"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          onOpeningComplete();
          setStarted(true);
        }}
      />
    );
  }

  const teethState = cleaningProgress >= 0.9 ? 3 : cleaningProgress >= 0.58 ? 2 : cleaningProgress >= 0.28 ? 1 : 0;
  const characterWidth = gameSize.width * 0.38;
  const characterHeight = characterWidth * (1003.69 / 604);
  const teethFrameWidth = characterWidth * 0.6445;
  const teethFrameHeight = characterHeight * 0.111;
  // Normalize the state SVGs' slightly different viewBoxes to the first state's frame.
  const teethViewBoxCorrection = teethState === 0 ? 1 : 111 / 116.078;
  const teethAlignmentOffset = teethState === 0 ? 0 : teethFrameHeight * (5.0781 / 116.078);
  const teethStyle = {
    width: teethFrameWidth * (teethState === 0 ? 1 : 389 / 389.371),
    height: teethFrameHeight * teethViewBoxCorrection,
    transform: [{ translateY: teethAlignmentOffset }],
  };
  const brushWidth = Math.min(Math.max(width * 0.32, 220), 430);
  const brushHeight = brushWidth * (190 / 804);
  const foamWidth = brushWidth * 0.54;
  const foamHeight = foamWidth * (330 / 620);
  const tileGap = Math.min(Math.max(width * 0.0055, 5), 8);

  return (
    <View
      style={styles.morningGame}
      onLayout={(event) => {
        const layout = event.nativeEvent.layout;
        dimensions.current = layout;
        setGameSize({ width: layout.width, height: layout.height });
      }}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={styles.morningGridBackground}>
        {Array.from({ length: 5 }, (_, index) => (
          <View key={`v-${index}`} style={[styles.morningGridVertical, { left: `${((index + 1) * 100) / 6}%`, width: tileGap }]} />
        ))}
        {Array.from({ length: 5 }, (_, index) => (
          <View key={`h-${index}`} style={[styles.morningGridHorizontal, { top: `${(index + 1) * 19.65}%`, height: tileGap }]} />
        ))}
      </View>
      <MorningWindowScene windowState={windowState} width={gameSize.width * 0.4} />
      <View
        pointerEvents="none"
        style={[
          styles.morningCharacter,
          {
            left: (dimensions.current.width - characterWidth) / 2,
            width: characterWidth,
            height: characterHeight,
            transform: [{ translateY: characterHeight * 0.3 }],
          },
        ]}
      >
        <Art source={art.morning.character} style={styles.fill} />
        <Art source={art.morning.teeth[teethState]} style={[styles.morningTeeth, teethStyle]} />
        <Art source={art.morning.bodyLineV} style={styles.morningLineVertical} />
        <Art source={art.morning.bodyLineH} style={styles.morningLineHorizontal} />
      </View>
      {brushVisible ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.brushCursor,
            { width: brushWidth, height: brushHeight },
            {
              transform: [
                { translateX: brushPosition.x },
                { translateY: brushPosition.y },
              ],
            },
          ]}
        >
          {isBrushing && (
            <Image
              source={rasterArt.brushingBubbles}
              resizeMode="contain"
              style={[
                styles.foamArt,
                {
                  width: foamWidth,
                  height: foamHeight,
                  left: -foamWidth * 0.4,
                  top: -foamHeight * 0.43,
                },
              ]}
            />
          )}
          <Animated.Image
            source={require('./assets/art/morning/game/toothbrush.png')}
            style={[
              styles.toothbrushImage,
              {
                width: brushWidth,
                height: brushHeight,
                transform: [
                  { translateX: -brushWidth * 0.18 },
                  { translateY: -brushHeight * 0.42 },
                ],
              },
            ]}
          />
        </Animated.View>
      ) : (
        <View pointerEvents="none" style={styles.brushHintRow}>
          <View style={styles.brushHint}>
            <View style={styles.tapRing} />
            <Label style={[styles.brushHintText, { fontSize: 16 * uiScale }]}>
              Touch and swipe to brush Taylor's teeth
            </Label>
          </View>
        </View>
      )}
    </View>
  );
}

function GameRouter({
  screen,
  onHome,
  onSelect,
  onMenu,
  onOpeningComplete,
  sound,
  brushPlayer,
  musicMuted,
  onToggleMusic,
}: {
  screen: Screen;
  onHome: () => void;
  onSelect: (id: GameId) => void;
  onMenu: () => void;
  onOpeningComplete: () => void;
  sound: (name: SoundName) => void;
  brushPlayer: ReturnType<typeof useAudioPlayer>;
  musicMuted: boolean;
  onToggleMusic: () => void;
}) {
  if (screen === 'home') {
    return (
      <HomeScreen
        sound={sound}
        onSelect={onSelect}
        onMenu={onMenu}
        musicMuted={musicMuted}
        onToggleMusic={onToggleMusic}
      />
    );
  }
  if (screen === 'parents') {
    return <ParentsScreen sound={sound} onHome={onHome} />;
  }
  if (screen === 'safety') return <SafetyGame onHome={onHome} onOpeningComplete={onOpeningComplete} sound={sound} />;
  if (screen === 'stick') return <StickGame onHome={onHome} onOpeningComplete={onOpeningComplete} sound={sound} />;
  if (screen === 'dress') return <DressGame onHome={onHome} onOpeningComplete={onOpeningComplete} sound={sound} />;
  if (screen === 'clean') return <CleanGame onHome={onHome} onOpeningComplete={onOpeningComplete} sound={sound} />;
  return <MorningGame onHome={onHome} onOpeningComplete={onOpeningComplete} sound={sound} brushPlayer={brushPlayer} />;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const [isOpeningScreen, setIsOpeningScreen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isWelcomeSplashVisible, setIsWelcomeSplashVisible] = useState(true);
  const [isWelcomeChoiceVisible, setIsWelcomeChoiceVisible] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [isMenuVoiceoverPlaying, setIsMenuVoiceoverPlaying] = useState(false);
  const { width } = useWindowDimensions();
  const [, fontError] = useFonts({
    Nunito: require('./assets/fonts/nunito-latin-variable.ttf'),
    Fraunces: require('./assets/fonts/fraunces-variable.ttf'),
  });
  const clickPlayer = useAudioPlayer(require('./assets/sounds/click.wav'));
  const yayPlayer = useAudioPlayer(require('./assets/sounds/yay.wav'));
  const incorrectPlayer = useAudioPlayer(require('./assets/sounds/incorrect.wav'));
  const brushPlayer = useAudioPlayer(require('./assets/sounds/brush-loop.wav'));
  const openingMusicPlayer = useAudioPlayer(require('./assets/sounds/sub-clair-kids.mp3'));
  const menuVoiceoverPlayer = useAudioPlayer(require('./assets/sounds/menu-voiceover.m4a'));
  const dressVoiceoverPlayer = useAudioPlayer(
    require('./assets/sounds/dress-up-voiceover.m4a'),
  );
  const safetyBandageVoiceoverPlayer = useAudioPlayer(
    require('./assets/sounds/safe-body-voiceover.m4a'),
  );
  const cleanVoiceoverPlayer = useAudioPlayer(
    require('./assets/sounds/clean-up-voiceover.m4a'),
  );
  const teethVoiceoverPlayer = useAudioPlayer(
    require('./assets/sounds/taylors-teeth-voiceover.m4a'),
  );

  useEffect(() => {
    if (fontError) {
      console.error('Could not load the app fonts; using system fallbacks.', fontError);
    }
  }, [fontError]);

  useEffect(() => {
    openingMusicPlayer.loop = true;
    if (Platform.OS !== 'web') {
      void openingMusicPlayer.seekTo(0).then(() => openingMusicPlayer.play()).catch((error) => {
        console.error('Could not play the opening music.', error);
      });
    }
    return () => openingMusicPlayer.pause();
  }, [openingMusicPlayer]);

  useEffect(() => {
    if (screen !== 'dress' || !isOpeningScreen) return;

    let active = true;
    dressVoiceoverPlayer.loop = false;
    void dressVoiceoverPlayer.seekTo(0).then(() => {
      if (active) dressVoiceoverPlayer.play();
    }).catch((error) => {
      console.error('Could not play the Dress Up voiceover.', error);
    });

    return () => {
      active = false;
      dressVoiceoverPlayer.pause();
    };
  }, [dressVoiceoverPlayer, isOpeningScreen, screen]);

  useEffect(() => {
    if (!isOpeningScreen || (screen !== 'safety' && screen !== 'stick')) return;

    let active = true;
    safetyBandageVoiceoverPlayer.loop = false;
    void safetyBandageVoiceoverPlayer.seekTo(0).then(() => {
      if (active) safetyBandageVoiceoverPlayer.play();
    }).catch((error) => {
      console.error('Could not play the Safety Check and Bandage Buddy voiceover.', error);
    });

    return () => {
      active = false;
      safetyBandageVoiceoverPlayer.pause();
    };
  }, [isOpeningScreen, safetyBandageVoiceoverPlayer, screen]);

  useEffect(() => {
    if (screen !== 'clean' || !isOpeningScreen) return;

    let active = true;
    cleanVoiceoverPlayer.loop = false;
    void cleanVoiceoverPlayer.seekTo(0).then(() => {
      if (active) cleanVoiceoverPlayer.play();
    }).catch((error) => {
      console.error('Could not play the Clean Up voiceover.', error);
    });

    return () => {
      active = false;
      cleanVoiceoverPlayer.pause();
    };
  }, [cleanVoiceoverPlayer, isOpeningScreen, screen]);

  useEffect(() => {
    if (screen !== 'morning' || !isOpeningScreen) return;

    let active = true;
    teethVoiceoverPlayer.loop = false;
    void teethVoiceoverPlayer.seekTo(0).then(() => {
      if (active) teethVoiceoverPlayer.play();
    }).catch((error) => {
      console.error("Could not play Taylor's Teeth voiceover.", error);
    });

    return () => {
      active = false;
      teethVoiceoverPlayer.pause();
    };
  }, [isOpeningScreen, screen, teethVoiceoverPlayer]);

  // The menu voiceover is started by the "Let's play" tap itself. Here it is only
  // stopped, when it ends or when the child leaves the selection menu.
  useEffect(() => {
    if (!isMenuVoiceoverPlaying) return;
    if (screen !== 'home' || isMenuOpen) {
      setIsMenuVoiceoverPlaying(false);
      return;
    }

    return () => menuVoiceoverPlayer.pause();
  }, [isMenuOpen, isMenuVoiceoverPlaying, menuVoiceoverPlayer, screen]);

  // Always listening, so a device that refuses to play the voice straight away
  // still brings the music back up.
  useEffect(() => {
    const subscription = menuVoiceoverPlayer.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish || status.error) setIsMenuVoiceoverPlaying(false);
    });
    return () => subscription.remove();
  }, [menuVoiceoverPlayer]);

  useEffect(() => {
    const isGameScreen = screen !== 'home' && screen !== 'parents';
    openingMusicPlayer.volume = musicMuted
      ? 0
      : isGameScreen
        ? GAME_MUSIC_VOLUME
        : HOME_MUSIC_VOLUME * (isMenuVoiceoverPlaying ? MENU_VOICEOVER_MUSIC_DUCK : 1);
  }, [isMenuVoiceoverPlaying, musicMuted, screen, openingMusicPlayer]);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch((error) => {
      console.error('Could not lock the game to landscape orientation.', error);
    });
  }, []);

  const sound = (name: SoundName) => {
    // Bandage Buddy places its own bursts around each bandage.
    if (name === 'yay' && screen !== 'stick') celebrate();
    const player = name === 'yay' ? yayPlayer : name === 'incorrect' ? incorrectPlayer : clickPlayer;
    void player.seekTo(0).then(() => player.play()).catch((error) => {
      console.error(`Could not play the ${name} sound.`, error);
    });
  };

  const goHome = () => {
    setScreen('home');
    setIsOpeningScreen(false);
  };
  const selectGame = (id: GameId | 'parents') => {
    setScreen(id);
    setIsOpeningScreen(id !== 'parents');
  };
  const showWelcomeChoice = useCallback(() => setIsWelcomeChoiceVisible(true), []);
  const hideWelcomeSplash = useCallback(() => setIsWelcomeSplashVisible(false), []);

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <SafeAreaView edges={[]} style={styles.safeArea}>
        <View style={styles.appContent}>
          <GameRouter
            screen={screen}
            onHome={goHome}
            onSelect={selectGame}
            onMenu={() => setIsMenuOpen(true)}
            onOpeningComplete={() => {
              setIsOpeningScreen(false);
            }}
            sound={sound}
            brushPlayer={brushPlayer}
            musicMuted={musicMuted}
            onToggleMusic={() => {
              if (musicMuted) openingMusicPlayer.play();
              setMusicMuted((muted) => !muted);
            }}
          />
          {isMenuOpen && (
            <MenuDrawer
              onClose={() => setIsMenuOpen(false)}
              onParents={() => {
                setIsMenuOpen(false);
                setScreen('parents');
                setIsOpeningScreen(false);
              }}
              sound={sound}
            />
          )}
          {screen !== 'home' && screen !== 'parents' && !isOpeningScreen && (
            <ReturnHomeButton onHome={goHome} sound={sound} />
          )}
          <SunBurstLayer />
          {isWelcomeSplashVisible && (
            <WelcomeSplash
              onFadeStart={showWelcomeChoice}
              onComplete={hideWelcomeSplash}
            />
          )}
          {isWelcomeChoiceVisible && (
            <WelcomeChoiceScreen
              onPlay={() => {
                openingMusicPlayer.play();
                sound('click');
                menuVoiceoverPlayer.play();
                setIsMenuVoiceoverPlaying(true);
                setIsWelcomeChoiceVisible(false);
              }}
              onParents={() => {
                openingMusicPlayer.play();
                sound('click');
                setScreen('parents');
                setIsOpeningScreen(false);
                setIsWelcomeChoiceVisible(false);
              }}
            />
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.paper },
  appContent: { flex: 1, overflow: 'hidden' },
  sunBurstLayer: { ...StyleSheet.absoluteFill, zIndex: 50, elevation: 50, alignItems: 'center', justifyContent: 'center' },
  gameLaunchSplash: {
    ...StyleSheet.absoluteFill,
    zIndex: 60,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.paper,
  },
  welcomeChoiceScreen: {
    ...StyleSheet.absoluteFill,
    zIndex: 55,
    backgroundColor: COLORS.paper,
  },
  welcomeChoiceCanvas: { position: 'absolute', overflow: 'hidden', zIndex: 1 },
  welcomeChoiceCornerArtwork: { zIndex: 2 },
  welcomeSplashBackground: { zIndex: 0 },
  welcomeSplashArtwork: { zIndex: 1 },
  menuOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 50,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  menuBackdrop: { ...StyleSheet.absoluteFill },
  menuDrawer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    aspectRatio: 363 / 1007,
    overflow: 'hidden',
  },
  menuLogoLayer: { ...StyleSheet.absoluteFill },
  menuFamilyLogo: {
    position: 'absolute',
    left: '31.68%',
    top: '87.19%',
    width: '36.91%',
    height: '12.51%',
  },
  menuBrantLogo: {
    position: 'absolute',
    left: '4.41%',
    top: '88.38%',
    width: '27.27%',
    height: '9.83%',
  },
  menuTaylorLogo: {
    position: 'absolute',
    left: '64.74%',
    top: '87.69%',
    width: '31.96%',
    height: '11.52%',
  },
  menuCloseHotspot: {
    position: 'absolute',
    top: '3.8%',
    right: '8%',
    width: '13%',
    height: '4.5%',
  },
  menuParentsHotspot: {
    position: 'absolute',
    left: '9.8%',
    top: '14%',
    width: '81%',
    height: '7.7%',
  },
  artFrame: { position: 'absolute', overflow: 'visible' },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  flowerSkirtMenuFrame: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  flowerSkirtMenuArt: { position: 'relative', width: '100%', aspectRatio: 164.858 / 119.859 },
  coralBowShortsMenuFrame: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  coralBowShortsMenuArt: { position: 'relative', width: '120%', aspectRatio: 138.481 / 89.8936 },
  redBandTopHatMenuFrame: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  redBandTopHatMenuArt: { position: 'relative', width: '100%', aspectRatio: 991.38 / 789.52 },
  label: { color: COLORS.red, fontFamily: 'Nunito', fontWeight: '900', includeFontPadding: false },
  buttonPressed: { transform: [{ scale: 0.97 }] },
  cardPressed: { transform: [{ scale: 0.96 }], backgroundColor: '#f7e9d7' },
  sceneBackground: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.paper },
  homeBackgroundFrame: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#f2f4e9',
  },
  homeBackgroundSurface: {
    position: 'absolute',
    left: '0.512%',
    top: '0.398%',
    right: '0.032%',
    bottom: 0,
    backgroundColor: COLORS.paper,
  },
  homeBackgroundStripe: {
    position: 'absolute',
    top: '0.398%',
    bottom: 0,
    backgroundColor: '#f0edd9',
  },
  backgroundStripe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(224, 213, 134, 0.15)',
  },
  homeScreen: {
    flex: 1,
    overflow: 'hidden',
    backgroundColor: '#f2f4e9',
  },
  homeCanvas: { flex: 1, width: '100%', height: '100%', position: 'relative', overflow: 'hidden' },
  parentsHold: {
    position: 'absolute',
    zIndex: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  menuTapHint: {
    position: 'absolute',
    zIndex: 30,
    width: 210,
    paddingHorizontal: 10,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
    backgroundColor: COLORS.ink,
    elevation: 8,
  },
  menuTapHintText: { color: COLORS.cream, fontSize: 14, lineHeight: 18, textAlign: 'center' },
  holdFill: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: COLORS.green },
  primaryButton: {
    minWidth: 180,
    minHeight: 58,
    paddingHorizontal: 28,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: 15,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonContent: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  primaryButtonText: { fontSize: 25, letterSpacing: 1, lineHeight: 1.05, textAlign: 'center' },
  headerButton: {
    minWidth: 90,
    minHeight: 46,
    paddingHorizontal: 15,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: 13,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerButtonText: { fontSize: 17 },
  musicToggle: {
    position: 'absolute',
    zIndex: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  returnHomeButton: {
    position: 'absolute',
    zIndex: 30,
    right: HOME_BUTTON.inset,
    bottom: HOME_BUTTON.inset,
  },
  startScene: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.paper },
  startCanvas: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden' },
  openingStartButton: {
    position: 'absolute',
    borderWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameScreen: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  safetyGameFrame: { position: 'relative', overflow: 'hidden' },
  safetyStage: { position: 'absolute', width: '100%', height: '100%' },
  safetyIdleStage: { transform: [{ translateY: 4 }] },
  safetyEquippedStage: { top: '5.8%' },
  safetySceneArt: { position: 'absolute', left: 0, top: 0, width: '100%', height: '115.6%' },
  safetyChoiceRow: {
    position: 'absolute',
    top: '5%',
    left: '2%',
    right: '2%',
    height: '27%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  safetyChoiceCell: { position: 'relative', width: '12.6%', height: '100%' },
  safetyChoiceCurveOuter: { top: '35%' },
  safetyChoiceCurveMiddle: { top: '20%' },
  safetyChoiceCurveInner: { top: '7%' },
  safetyChoiceCurveCenter: { top: '0%' },
  safetyHelmetChoiceHitArea: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: '8%',
    height: '55%',
  },
  safetyHelmetOn: { position: 'absolute', left: '19%', top: '12%', width: '62%', height: '62%' },
  safetySockOn: {
    position: 'absolute',
    left: '36%',
    top: '8.5%',
    width: '28%',
    height: '38.2%',
    transform: [{ rotate: '-136.8deg' }],
  },
  safetyAppleOn: { position: 'absolute', left: '35%', top: '2.1%', width: '30%', height: '30%' },
  safetyExtraOn: { position: 'absolute' },
  safetyBasketballOn: { left: '40%', top: '7%', width: '20%', height: '21%' },
  safetyPotOn: { left: '24%', top: '4%', width: '52%', height: '40%' },
  safetyStrainerOn: { left: '29%', top: '4%', width: '42%', height: '42%' },
  safetySandwichOn: { left: '26%', top: '10%', width: '48%', height: '32%' },
  safetySadFace: { position: 'absolute', left: 0, top: 0, width: '100%', height: '115.6%' },
  safetyRemoveTarget: { position: 'absolute', left: '28%', top: '13%', width: '45%', height: '61%' },
  hintRow: { position: 'absolute', zIndex: 10, left: 0, right: 0, alignItems: 'center' },
  hint: {
    borderRadius: 999,
    backgroundColor: 'rgba(255,254,245,0.9)',
    color: '#7c4d3d',
    textAlign: 'center',
    fontWeight: '700',
  },
  stickStage: { flex: 1, overflow: 'hidden', backgroundColor: '#acacac' },
  runnerBackground: { ...StyleSheet.absoluteFill, zIndex: 0 },
  runnerGroundClip: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', zIndex: 1 },
  runnerGroundLayer: { position: 'absolute', left: 0 },
  bandageBuddyButton: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GAME_BUTTON_GREEN,
  },
  bandageBuddyButtonText: {
    color: GAME_BUTTON_TEXT,
    fontFamily: 'Nunito',
    fontWeight: '900',
    letterSpacing: 1,
    lineHeight: 1.05,
    textAlign: 'center',
    includeFontPadding: false,
  },
  runnerCone: { position: 'absolute', zIndex: 3 },
  runnerPlayer: { position: 'absolute', zIndex: 4 },
  fallenLayer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  bandageStartButton: { position: 'absolute', zIndex: 20 },
  treatmentScreen: { ...StyleSheet.absoluteFill, zIndex: 25, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  treatmentLeftGutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#439a1a' },
  treatmentRightGutter: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#acacac' },
  treatmentGrassGutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', flexDirection: 'row-reverse', alignItems: 'center', overflow: 'hidden' },
  // No background colour: the scene art covers the stage, and a solid fill would bleed
  // through as a thin line at the stage's anti-aliased edges.
  treatmentStage: { position: 'relative', overflow: 'hidden' },
  injuredTaylor: {
    position: 'absolute',
    left: `${TREATMENT_ARM_BOX.left}%`,
    top: `${TREATMENT_ARM_BOX.top}%`,
    width: `${TREATMENT_ARM_BOX.width}%`,
    height: `${TREATMENT_ARM_BOX.height}%`,
  },
  treatmentInjury: {
    position: 'absolute',
    zIndex: 7,
    left: `${TREATMENT_INJURY_BOX.left}%`,
    top: `${TREATMENT_INJURY_BOX.top}%`,
    width: `${TREATMENT_INJURY_BOX.width}%`,
    height: `${TREATMENT_INJURY_BOX.height}%`,
  },
  treatmentInjuryFill: { position: 'absolute', left: '10%', top: '11%', width: '80%', height: '78%' },
  tapBandagePrompt: {
    position: 'absolute',
    zIndex: 7,
    left: '59.51%',
    top: '28%',
    width: '40%',
    aspectRatio: 3.5,
    borderRadius: 999,
    backgroundColor: '#245B3A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tapBandagePromptText: {
    color: GAME_BUTTON_TEXT,
    fontFamily: 'Nunito',
    textAlign: 'center',
    fontWeight: '900',
    letterSpacing: -1,
    includeFontPadding: false,
  },
  bandageCounter: {
    position: 'absolute',
    zIndex: 10,
    top: '3%',
    // Centred over Taylor's arm, which is the middle of the screen (see TREATMENT_FOCUS_X).
    left: '59.5%',
    minWidth: '22%',
    paddingHorizontal: '3%',
    paddingVertical: '1.4%',
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.8)',
    borderRadius: 999,
    backgroundColor: '#e53e3e',
    color: COLORS.cream,
    fontSize: 20,
    lineHeight: 1.2,
    textAlign: 'center',
    transform: [{ translateX: -100 }],
  },
  dressScreen: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  dressRoomExtension: { position: 'absolute', left: 0, overflow: 'hidden' },
  dressStage: { position: 'relative', overflow: 'hidden', backgroundColor: COLORS.paper },
  dressStripedWall: { position: 'absolute', left: 0, top: 0, bottom: '16.7%', width: '50.15%', backgroundColor: COLORS.paper },
  dressWallStripe: { position: 'absolute', top: 0, bottom: 0, width: '4.23%', backgroundColor: 'rgba(224,213,134,0.15)' },
  dressFloor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '16.7%', backgroundColor: '#d9d9d9' },
  wardrobePanel: { position: 'absolute', zIndex: 6, top: 0, right: 0, bottom: 0, width: '50.15%', backgroundColor: COLORS.paper },
  wardrobeScroll: { position: 'absolute', zIndex: 8, elevation: 8, top: 0, right: 0, bottom: 0, width: '50.15%', backgroundColor: 'transparent' },
  wardrobeContent: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignContent: 'flex-start', paddingHorizontal: 16, paddingTop: 20, paddingBottom: 32, gap: 16 },
  wardrobeItem: { width: '29%', alignItems: 'center', justifyContent: 'center' },
  wardrobePressable: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  wardrobeItemArt: { position: 'relative', flex: 1, width: '100%', minHeight: 0 },
  draggedClothing: { position: 'absolute', zIndex: 12, elevation: 12 },
  characterArea: { position: 'absolute', zIndex: DRESS_LAYERS.character, left: '3.285%', top: '18.738%', width: '41.453%', height: '73.796%' },
  feetItemsLayer: { ...StyleSheet.absoluteFill, zIndex: DRESS_LAYERS.feet },
  legItemsLayer: { ...StyleSheet.absoluteFill, zIndex: DRESS_LAYERS.bottoms },
  draggingWornLayer: { zIndex: 14, elevation: 14 },
  shellForeground: { position: 'absolute', zIndex: DRESS_LAYERS.shell, left: '15.18%', top: '46.28%', width: '17.45%', height: '28.28%', borderRadius: 999, overflow: 'hidden' },
  shellForegroundImage: { position: 'absolute', left: '-68.2%', top: '-97.4%', width: '237.6%', height: '260.8%' },
  frontItemsLayer: { ...StyleSheet.absoluteFill, zIndex: DRESS_LAYERS.front },
  wornItem: { position: 'absolute' },
  cleanGameRoot: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0edd9' },
  cleanStage: { position: 'relative', overflow: 'hidden', backgroundColor: '#f0edd9' },
  cleanCompletionOverlay: { position: 'absolute', zIndex: 15, top: '35%', left: 0, right: 0, alignItems: 'center' },
  cleanReplayBase: { width: 210, height: 86 + REPLAY_LIP },
  cleanReplayLip: { position: 'absolute', top: REPLAY_LIP, left: 0, width: 210, height: 86, borderRadius: 21, backgroundColor: '#355A33', boxShadow: '0px 3px 8px rgba(0, 0, 0, 0.18)' },
  cleanReplayButton: { width: 210, height: 86, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: '#477745', borderRadius: 21 },
  cleanReplayText: { color: '#F3F1E8', fontFamily: 'Nunito', fontSize: 30, fontWeight: '900', letterSpacing: 0.5, lineHeight: 36, textAlign: 'center', includeFontPadding: false },
  // Rug art is stretched into this box; its body (between the tassels) covers 16%-89% of the
  // stage width, the same area the old flat rug used, so the toy scatter area stays on the rug.
  rug: { position: 'absolute', zIndex: 1, top: '17.3%', left: '11.8%', width: '81.41%', height: '64.3%' },
  cleanBasket: {
    position: 'absolute',
    zIndex: 2,
    top: `${CLEAN_BASKET_POSITION.top}%`,
    left: `${CLEAN_BASKET_POSITION.left}%`,
    width: `${CLEAN_BASKET_POSITION.width}%`,
    height: `${CLEAN_BASKET_POSITION.height}%`,
    transform: [{ rotate: '90deg' }],
  },
  cleanTrashCan: {
    position: 'absolute',
    zIndex: 2,
    top: `${CLEAN_TRASH_CAN_POSITION.top}%`,
    left: `${CLEAN_TRASH_CAN_POSITION.left}%`,
    width: `${CLEAN_TRASH_CAN_POSITION.width}%`,
    height: `${CLEAN_TRASH_CAN_POSITION.height}%`,
  },
  cleanObject: { position: 'absolute', zIndex: 4 },
  cleanObjectDragging: { zIndex: 20, elevation: 20 },
  parentsScreen: { flex: 1, overflow: 'hidden', backgroundColor: COLORS.paper },
  parentsArtworkHomeHotspot: { position: 'absolute', zIndex: 10 },
  parentsGameHotspot: { position: 'absolute', zIndex: 10 },
  parentsArtworkBackHotspot: { position: 'absolute', zIndex: 10 },
  parentsContent: { paddingTop: 36, paddingBottom: 80 },
  parentsHeader: { minHeight: 74, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  pageTitle: { paddingTop: 8, fontSize: 32, letterSpacing: 1 },
  parentsHomeButton: { width: 76, alignItems: 'center', justifyContent: 'flex-start' },
  parentsHomeIcon: { position: 'relative', width: 50, height: 54 },
  parentsHomeLabel: { marginTop: 3, fontSize: 17, letterSpacing: 0.6 },
  parentsIntro: { marginTop: 44 },
  parentsAboutTitle: { marginBottom: 14, fontSize: 48, letterSpacing: 1.2 },
  parentsBodyCopy: { maxWidth: 1400, color: COLORS.ink, fontSize: 23, letterSpacing: 0.3, fontWeight: '600' },
  parentsGameInfo: { marginTop: 72 },
  parentsGameHeading: { marginBottom: 26, fontSize: 30, letterSpacing: 0.7 },
  parentsGameGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 24 },
  parentGameCard: {
    position: 'relative',
    aspectRatio: 1.6,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
    borderWidth: 4,
    borderColor: COLORS.red,
    borderRadius: 58,
    backgroundColor: COLORS.paper,
    transform: [{ rotate: '3deg' }],
  },
  parentCardArt: { position: 'absolute', top: '18%', left: '8%', width: '45%', height: '62%' },
  parentSafetyArt: {},
  parentStickArt: { transform: [{ rotate: '-8deg' }] },
  parentDressTurtleArt: {},
  parentDressShirtArt: {},
  parentCleanBookArt: { transform: [{ rotate: '-46deg' }] },
  parentCleanPencilArt: { transform: [{ rotate: '134deg' }, { scaleY: -1 }] },
  parentMorningBrushArt: { top: '24%', left: '8%', height: '55%', transform: [{ rotate: '-14deg' }] },
  parentMorningBubblesArt: { top: '-10%', left: '35%', width: '55%', height: '65%' },
  parentCardLabel: {
    position: 'absolute',
    right: '5%',
    bottom: '35%',
    left: '55%',
    color: COLORS.red,
    fontSize: 20,
    lineHeight: 20,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  parentsGameDetail: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 54, marginTop: 36 },
  parentsDetailLeft: { alignItems: 'flex-start' },
  parentsDetailCopy: { flex: 1, maxWidth: 1100, color: COLORS.ink, letterSpacing: 0.3, fontWeight: '600' },
  morningGame: { flex: 1, overflow: 'hidden', backgroundColor: '#d6dae4' },
  morningGridBackground: { ...StyleSheet.absoluteFill, backgroundColor: '#d6dae4' },
  morningGridVertical: { position: 'absolute', top: 0, bottom: 0, backgroundColor: COLORS.paper, marginLeft: -4 },
  morningGridHorizontal: { position: 'absolute', left: 0, right: 0, backgroundColor: COLORS.paper, marginTop: -4 },
  morningWindow: { position: 'absolute', top: '6.7%', left: '7.3%', aspectRatio: 941 / 577, overflow: 'hidden' },
  morningWindowPane: { position: 'absolute', overflow: 'hidden' },
  morningWindowCloudArt: { position: 'absolute' },
  morningCharacter: { position: 'absolute', bottom: 0 },
  morningTeeth: { position: 'absolute', top: '33.35%', left: '17.45%', width: '64.45%', height: '11.1%' },
  morningLineVertical: { position: 'absolute', top: '59.3%', left: '49.7%', width: '0.83%', height: '14.5%' },
  morningLineHorizontal: { position: 'absolute', top: '68.2%', left: '23.3%', width: '0.83%', height: '32.9%', transform: [{ rotate: '-90deg' }] },
  brushCursor: { position: 'absolute', zIndex: 5, left: 0, top: 0 },
  foamArt: { position: 'absolute', zIndex: 2, elevation: 2 },
  toothbrushImage: { position: 'absolute', left: 0, top: 0, zIndex: 3, elevation: 3, resizeMode: 'contain' },
  brushHintRow: { position: 'absolute', zIndex: 3, left: 0, right: 0, bottom: 22, alignItems: 'center' },
  brushHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    paddingRight: 16,
    paddingBottom: 10,
    paddingLeft: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.82)',
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.74)',
    shadowColor: '#444f6b',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  tapRing: { width: 18, height: 18, borderWidth: 2, borderColor: '#5eae52', borderRadius: 9 },
  brushHintText: { color: '#3f5e3c', fontWeight: '600' },
});
