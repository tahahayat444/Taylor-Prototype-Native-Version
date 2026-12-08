import { useAudioPlayer } from 'expo-audio';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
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
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Path, Svg, type SvgProps } from 'react-native-svg';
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
const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

const GAME_INFO: Array<{ id: GameId; label: string }> = [
  { id: 'safety', label: 'SAFETY CHECK' },
  { id: 'stick', label: 'STICK AND FIX' },
  { id: 'dress', label: 'DRESS UP' },
  { id: 'clean', label: 'CLEAN UP' },
  { id: 'morning', label: 'MORNING CLEANSE' },
];

const ABOUT_APP_COPY =
  'Taylor the Turtle is a collection of playful, hands-on games. Children can explore safety, caring for Taylor, getting dressed, tidying up, and daily routines through simple touch interactions.';

const GAME_DESCRIPTIONS: Record<GameId, string> = {
  safety: 'Choose a safety item for Taylor and see how it fits.',
  stick: 'Help Taylor ride along the sidewalk, then place bandages after a tumble.',
  dress: 'Explore clothing and colors by dressing Taylor in different outfits.',
  clean: 'Tap or drag toys and supplies into the basket to tidy the room.',
  morning: "Use the toothbrush to brush Taylor's teeth and clear away the foam.",
};

function Art({
  source: Source,
  style,
  fit = 'none',
}: {
  source: SvgComponent;
  style?: object;
  fit?: 'none' | 'xMidYMid meet' | 'xMidYMid slice' | 'xMidYMax slice';
}) {
  return (
    <View pointerEvents="none" style={[styles.artFrame, style]}>
      <Source width="100%" height="100%" preserveAspectRatio={fit} />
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

function useButtonWiggle(active = true) {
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
    outputRange: ['-1.2deg', '0deg', '1.2deg'],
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

function SceneBackground({
  pattern = 'home',
}: {
  pattern?: 'home' | 'opening' | 'game';
}) {
  const vertical =
    pattern === 'home'
      ? { start: 6.4, step: 12.5, width: 6.1 }
      : pattern === 'opening'
        ? { start: 1.465, step: 9.297, width: 4.614 }
        : { start: 6.1, step: 10.8, width: 4.7 };
  const horizontal =
    pattern === 'home'
      ? [22, 50, 78]
      : pattern === 'opening'
        ? [12.207, 33.984, 58.398, 82.617]
        : [18.2, 42.7, 67.2, 91.7];

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={styles.sceneBackground} />
      {Array.from({ length: 12 }, (_, index) => (
        <View
          key={`v-${index}`}
          style={[styles.backgroundStripe, {
            left: `${vertical.start + vertical.step * index}%` as `${number}%`,
            width: `${vertical.width}%` as `${number}%`,
          }]}
        />
      ))}
      {horizontal.map((top, index) => (
        <View
          key={`h-${index}`}
          style={[
            styles.backgroundStripeHorizontal,
            {
              top: `${top}%` as `${number}%`,
              height: `${pattern === 'home' ? 6 : pattern === 'opening' ? 6.2 : 6.3}%` as `${number}%`,
            },
          ]}
        />
      ))}
    </View>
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
  title,
  onStart,
  children,
}: {
  title: string;
  onStart: () => void;
  onHome: () => void;
  sound: (name: SoundName) => void;
  children: React.ReactNode;
}) {
  const { width, height } = useWindowDimensions();
  const designFrame = title === 'STICK AND FIX' || title === 'DRESS UP';
  const frame = designFrame ? aspectFrame(width, height, 1366 / 1024) : null;
  const titleText: Record<string, string> = {
    'SAFETY CHECK': 'SAFETY\nCHECK',
    'STICK AND FIX': 'STICK AND\nFIX',
    'DRESS UP': 'DRESS UP',
    'CLEAN UP': 'CLEAN UP',
    'MORNING CLEANSE': 'MORNING\nCLEANSE',
  };
  const titleStyle =
    title === 'SAFETY CHECK'
      ? {
          top: '12.5%',
          left: 0,
          width: '100%',
          fontSize: Math.min(Math.max(width * 0.1, 51.2), 121.6),
          lineHeight: Math.min(Math.max(width * 0.1, 51.2), 121.6) * 0.82,
        }
      : title === 'STICK AND FIX'
        ? {
            top: '12.59%',
            left: '19.05%',
            width: '61.2%',
            height: '26.17%',
            fontSize: (frame?.width ?? width) * 0.13177,
            lineHeight: (frame?.width ?? width) * 0.13177 * 0.791,
            letterSpacing: (frame?.width ?? width) * 0.00395,
          }
        : title === 'DRESS UP'
          ? {
              top: '12.7%',
              left: 0,
              width: '100%',
              fontSize: Math.min(Math.max(width * 0.1, 64), 110),
              lineHeight: Math.min(Math.max(width * 0.1, 64), 110) * 0.94,
            }
          : title === 'CLEAN UP'
            ? {
                top: '17%',
                left: 0,
                width: '100%',
                fontSize: Math.min(Math.max(width * 0.11, 48), 121.6),
                lineHeight: Math.min(Math.max(width * 0.11, 48), 121.6) * 0.9,
              }
            : {
                top: '12.7%',
                left: 0,
                width: '100%',
                fontSize: Math.min(Math.max(width * 0.1, 64), 110),
                lineHeight: Math.min(Math.max(width * 0.1, 64), 110) * 0.94,
              };
  const buttonPosition = {
    left: '50%',
    bottom: '8%',
  };
  const buttonStyle =
    title === 'SAFETY CHECK'
      ? {
          ...buttonPosition,
          width: Math.min(Math.max(width * 0.235, 180), 240),
          height: 72,
          transform: [{ translateX: -Math.min(Math.max(width * 0.235, 180), 240) / 2 }],
          borderWidth: 2,
          borderRadius: 15,
        }
      : title === 'STICK AND FIX' || title === 'DRESS UP'
        ? {
            ...buttonPosition,
            width: '24.231%',
            height: '9.375%',
            minWidth: 0,
            minHeight: 0,
            paddingHorizontal: 0,
            borderWidth: (frame?.width ?? width) * 0.0022,
            borderRadius: (frame?.width ?? width) * 0.01098,
            transform: [
              { translateX: -((frame?.width ?? width) * 0.24231) / 2 },
              { rotate: '0.53deg' },
            ],
          }
        : title === 'CLEAN UP'
          ? {
              ...buttonPosition,
              width: Math.min(Math.max(width * 0.246, 180), 260),
              height: Math.min(Math.max(height * 0.1, 60), 80),
              transform: [{ translateX: -Math.min(Math.max(width * 0.246, 180), 260) / 2 }],
              borderWidth: Math.min(Math.max(width * 0.003, 2), 3),
              borderRadius: Math.min(Math.max(width * 0.015, 10), 16),
            }
          : {
              ...buttonPosition,
              width: Math.min(Math.max(width * 0.247, 250), 332),
              height: Math.min(Math.max(height * 0.1, 70), 90),
              transform: [{ translateX: -Math.min(Math.max(width * 0.247, 250), 332) / 2 }],
              borderWidth: 3,
              borderRadius: 15,
            };
  const buttonFontSize =
    title === 'SAFETY CHECK'
      ? Math.min(Math.max(width * 0.033, 25.6), 40)
      : title === 'STICK AND FIX' || title === 'DRESS UP'
        ? (frame?.width ?? width) * 0.03514
        : title === 'CLEAN UP'
          ? Math.min(Math.max(width * 0.032, 20), 38.4)
          : Math.min(Math.max(width * 0.035, 32), 42);

  return (
    <View style={styles.startScene}>
      <View style={[styles.startCanvas, frame && { alignSelf: 'center', ...frame }]}>
        <SceneBackground pattern={designFrame ? 'opening' : 'game'} />
        <Label style={[styles.startTitle, titleStyle]}>{titleText[title]}</Label>
        {children}
        <PrimaryButton
          label="Start game"
          text="START"
          onPress={onStart}
          style={[styles.startAction, buttonStyle]}
          textStyle={{ fontSize: buttonFontSize, letterSpacing: buttonFontSize * 0.03 }}
        />
      </View>
    </View>
  );
}

function HoldForParents({
  sound,
  onComplete,
  size,
  offset,
}: {
  sound: (name: SoundName) => void;
  onComplete: () => void;
  size: number;
  offset: number;
}) {
  const [progress, setProgress] = useState(0);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    setProgress(0);
  };

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Press and hold for five seconds to open parent information"
      accessibilityHint="Keep holding until the progress circle is full."
      hitSlop={10}
      onPressIn={() => {
        startedAt.current = Date.now();
        timer.current = setInterval(() => {
          const next = Math.min((Date.now() - startedAt.current) / 5000, 1);
          setProgress(next);
          if (next >= 1) {
            if (timer.current) clearInterval(timer.current);
            timer.current = null;
            sound('click');
            onComplete();
          }
        }, 40);
      }}
      onPressOut={stop}
      style={({ pressed }) => [
        styles.parentsHold,
        { width: size, height: size, top: offset, right: offset },
        pressed && styles.buttonPressed,
      ]}
    >
      <Art source={art.menu.menuBase} style={styles.fill} />
      <View style={[styles.holdFill, { height: `${progress * 100}%` }]}>
        <Art source={art.menu.menuFill} style={styles.fill} />
      </View>
    </Pressable>
  );
}

function HomeScreen({
  sound,
  onSelect,
  onParents,
}: {
  sound: (name: SoundName) => void;
  onSelect: (id: GameId) => void;
  onParents: () => void;
}) {
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(Math.max(width * 0.23, 190), 320);
  const cardHeight = cardWidth / 1.05;
  const parentButtonSize = Math.min(Math.max(width * 0.07, 64), 100);
  const parentButtonOffset = Math.min(Math.max(width * 0.04, 20), 44);
  const menuArt: Record<GameId, React.ReactNode> = {
    safety: (
      <>
        <Art source={art.menu.safety[0]} fit="xMidYMid meet" style={styles.tileArt} />
        <Art source={art.menu.safety[1]} fit="xMidYMid meet" style={styles.tileArt} />
      </>
    ),
    stick: <Art source={art.menu.stick} fit="xMidYMid meet" style={[styles.tileArt, styles.stickTileArt]} />,
    dress: (
      <>
        <Art source={art.menu.dress[0]} fit="xMidYMid meet" style={styles.tileArt} />
        <Art source={art.menu.dress[1]} fit="xMidYMid meet" style={styles.tileArt} />
      </>
    ),
    clean: (
      <>
        <Art source={art.menu.clean[0]} fit="xMidYMid meet" style={[styles.tileArt, styles.cleanTileBook]} />
        <Art source={art.menu.clean[1]} fit="xMidYMid meet" style={[styles.tileArt, styles.cleanTilePencil]} />
      </>
    ),
    morning: (
      <>
        <Image
          source={rasterArt.openingBrush}
          resizeMode="contain"
          style={[styles.tileArt, styles.morningTileBrush]}
        />
        <Art
          source={art.menu.morningBrush}
          fit="xMidYMid meet"
          style={[styles.tileArt, styles.morningTileBubbles]}
        />
      </>
    ),
  };

  return (
    <View style={styles.homeScreen}>
      <SceneBackground />
      <HoldForParents
        sound={sound}
        onComplete={onParents}
        size={parentButtonSize}
        offset={parentButtonOffset}
      />
      {GAME_INFO.map((game) => {
        const placement: Record<GameId, object> = {
          safety: { top: '21%', left: '7%' },
          stick: { top: '14%', left: '38%' },
          dress: { top: '21%', right: '7%' },
          clean: { bottom: '7%', left: '21%' },
          morning: { bottom: '6%', right: '21%' },
        };
        return (
          <Wiggle
            key={game.id}
            style={[
              styles.homeCardMotion,
              { width: cardWidth, height: cardHeight, ...placement[game.id] },
            ]}
            reverse={game.id === 'stick'}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Play ${game.label}`}
              hitSlop={6}
              onPress={() => {
                sound('click');
                onSelect(game.id);
              }}
              style={({ pressed }) => [styles.homeCard, pressed && styles.cardPressed]}
            >
              {menuArt[game.id]}
              <Label
                style={[
                  styles.homeCardText,
                  {
                    fontSize: Math.min(Math.max(width * 0.03, 19.2), 40),
                    lineHeight: Math.min(Math.max(width * 0.03, 19.2), 40) * 0.85,
                  },
                ]}
              >
                {game.label}
              </Label>
            </Pressable>
          </Wiggle>
        );
      })}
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

function ParentGameCard({
  game,
  width,
  onPress,
}: {
  game: (typeof GAME_INFO)[number];
  width: number;
  onPress?: () => void;
}) {
  const contents = (
    <>
      <ParentGameIllustration gameId={game.id} />
      <Label style={styles.parentCardLabel}>{game.label}</Label>
    </>
  );
  if (!onPress) return <View style={[styles.parentGameCard, { width }]}>{contents}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Learn about ${game.label}`}
      onPress={onPress}
      style={({ pressed }) => [styles.parentGameCard, { width }, pressed && styles.cardPressed]}
    >
      {contents}
    </Pressable>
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

function ParentsBackButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back to games"
      onPress={onPress}
      style={({ pressed }) => [styles.parentsBackButton, pressed && styles.buttonPressed]}
    >
      <Art source={art.menu.back} fit="xMidYMid meet" style={styles.parentsBackIcon} />
      <Label style={styles.parentsBackLabel}>BACK</Label>
    </Pressable>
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
  const details = GAME_INFO.find((game) => game.id === selected);
  const { width } = useWindowDimensions();
  const pagePadding = Math.min(Math.max(width * 0.07, 24), 96);
  const cardWidth = Math.min(Math.max((width - pagePadding * 2 - 48) / 3, 210), 390);
  const copyFontSize = Math.min(Math.max(width * 0.022, 18), 34);
  const headingFontSize = Math.min(Math.max(width * 0.028, 20), 38);

  return (
    <View style={styles.parentsScreen}>
      <ScrollView contentContainerStyle={[styles.parentsContent, { paddingHorizontal: pagePadding }]}>
        <View style={styles.parentsHeader}>
          <Label style={styles.pageTitle}>FOR PARENTS</Label>
          <ParentsHomeButton
            onPress={() => {
              sound('click');
              onHome();
            }}
          />
        </View>
        <View style={styles.parentsIntro}>
          <Label style={styles.parentsAboutTitle}>ABOUT THE APP</Label>
          <Label style={[styles.parentsBodyCopy, { fontSize: copyFontSize, lineHeight: copyFontSize * 1.25 }]}>
            {ABOUT_APP_COPY}
          </Label>
        </View>
        <View style={styles.parentsGameInfo}>
          <Label style={[styles.parentsGameHeading, { fontSize: headingFontSize, lineHeight: headingFontSize * 1.2 }]}>
            TAP ON A GAME TO LEARN HOW TO INCORPORATE ITS TEACHINGS
          </Label>
          {!details ? (
            <View style={styles.parentsGameGrid}>
              {GAME_INFO.map((game) => (
                <ParentGameCard
                  key={game.id}
                  game={game}
                  width={cardWidth}
                  onPress={() => {
                    sound('click');
                    setSelected(game.id);
                  }}
                />
              ))}
            </View>
          ) : (
            <View style={styles.parentsGameDetail}>
              <View style={[styles.parentsDetailLeft, { width: cardWidth }]}>
                <ParentGameCard game={details} width={cardWidth} />
                <ParentsBackButton
                  onPress={() => {
                    sound('click');
                    setSelected(null);
                  }}
                />
              </View>
              <Label style={[styles.parentsDetailCopy, { fontSize: copyFontSize, lineHeight: copyFontSize * 1.25 }]}>
                {GAME_DESCRIPTIONS[details.id]}
              </Label>
            </View>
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
        pressed && styles.buttonPressed,
      ]}
    >
      <Label style={styles.returnHomeText}>HOME</Label>
    </Pressable>
  );
}

function SwipeSafetyChoice({
  label,
  source,
  style,
  artScale = 1,
  onSelect,
}: {
  label: string;
  source: SvgComponent;
  style: object;
  artScale?: number;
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
        hitSlop={18}
        onPress={onSelect}
        style={styles.fill}
      >
        <Art
          source={source}
          fit="xMidYMid meet"
          style={[styles.fill, { transform: [{ scale: artScale }] }]}
        />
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

function SafetyGame({ onHome, sound }: { onHome: () => void; sound: (name: SoundName) => void }) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 1.3731);
  const turtleStyle = {
    left: '10.5%',
    bottom: '22%',
    width: '27%',
    height: '43%',
  };
  const helmetStyle = {
    right: '7%',
    bottom: '22%',
    width: '27%',
    height: '39%',
  };
  const [started, setStarted] = useState(false);
  const [equipped, setEquipped] = useState<number | null>(null);
  const labels = ['sock', 'helmet', 'apple', 'basketball', 'bookset', 'bowl', 'cookie'];
  const [choiceOrder, setChoiceOrder] = useState(() => shuffledIndices(labels.length));
  const equippedArt = art.safety.equipped;
  const equippedExtraStyles = [
    styles.safetyBasketballOn,
    styles.safetyBooksetOn,
    styles.safetyBowlOn,
    styles.safetyCookieOn,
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
        title="SAFETY CHECK"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          setChoiceOrder(shuffledIndices(labels.length));
          setStarted(true);
        }}
      >
        <FloatingArt source={art.safety.startTurtle[0]} fit="xMidYMid meet" style={[styles.safetyTurtle, turtleStyle]} />
        <Art source={art.safety.startTurtle[1]} fit="xMidYMid meet" style={[styles.safetyTurtleOverlay, turtleStyle]} />
        <FloatingArt source={art.safety.startHelmet[0]} fit="xMidYMid meet" style={[styles.safetyHelmet, helmetStyle]} reverse />
        <Art source={art.safety.startHelmet[1]} fit="xMidYMid meet" style={[styles.safetyHelmetOverlay, helmetStyle]} />
      </StartScreen>
    );
  }

  const onChoice = (index: number) => {
    sound(index === 1 ? 'yay' : 'incorrect');
    setEquipped(index);
  };

  return (
    <View style={styles.gameScreen}>
      <SceneBackground pattern="game" />
      <View style={[styles.safetyGameFrame, frame]}>
        {equipped === null ? (
          <View style={[styles.safetyStage, styles.safetyIdleStage]}>
            <Art source={art.safety.idle} style={styles.safetySceneArt} />
            <View style={styles.safetyChoiceRow}>
              {choiceOrder.map((itemIndex, position) => (
                <View
                  key={labels[itemIndex]}
                  style={[styles.safetyChoiceCell, choiceCurveStyles[position]]}
                >
                  <Wiggle style={styles.fill}>
                    <SwipeSafetyChoice
                      label={labels[itemIndex]}
                      source={art.safety.choices[itemIndex]}
                      style={styles.fill}
                      artScale={itemIndex === 2 || itemIndex === 6 ? 0.8 : 1}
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
            {equipped === 2 && (
              <Art source={art.safety.apple} fit="xMidYMid meet" style={styles.safetyAppleOn} />
            )}
            {equipped >= 3 && (
              <Art
                source={art.safety.extrasOn[equipped - 3]}
                fit="xMidYMid meet"
                style={[styles.safetyExtraOn, equippedExtraStyles[equipped - 3]]}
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
        <Label style={styles.hint}>
          {equipped === null
            ? 'Tap or swipe an item to try it on Taylor'
            : `Tap the ${labels[equipped]} on Taylor to take it off`}
        </Label>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Restart"
          onPress={() => {
            sound('click');
            setEquipped(null);
            setStarted(false);
          }}
          style={({ pressed }) => [styles.restartButton, pressed && styles.buttonPressed]}
        >
          <Label style={styles.restartText}>RESTART</Label>
        </Pressable>
      </View>
    </View>
  );
}

function isArmPosition(x: number, y: number) {
  const sceneX = (x / 100) * 3724;
  const sceneY = (y / 100) * 2866;
  const inPalm =
    ((sceneX - 2190.28) / 226.03) ** 2 + ((sceneY - 1689.02) / 269.05) ** 2 <= 1;
  const inForearm =
    sceneX >= 2058.1 && sceneX <= 2328.714 && sceneY >= 1856 && sceneY <= 2834;
  return inPalm || inForearm;
}

function isInjuryPosition(x: number, y: number) {
  const sceneX = (x / 100) * 3724;
  const sceneY = (y / 100) * 2866;
  return ((sceneX - 2218.2) / 80) ** 2 + ((sceneY - 2205.8) / 180) ** 2 <= 1;
}

type PlacedBandage = { id: number; x: number; y: number; size: number; rotation: number };

const RUNNER_GROUND_SCROLL_DURATION_MS = 4500;
const RUNNER_GROUND_TILE_HEIGHT = 939;
const RUNNER_HORIZON_Y = 2923.6;
const RUNNER_MAX_CONE_WIDTH_RATIO = 0.15;
const TOTAL_BANDAGES = 5;

function StickGame({ onHome, sound }: { onHome: () => void; sound: (name: SoundName) => void }) {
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
  const [runnerLane, setRunnerLane] = useState(1);
  const runnerLaneRef = useRef(1);
  const runnerActiveRef = useRef(false);
  const setLaneRef = useRef(setRunnerLane);
  const soundRef = useRef(sound);
  const laneTransition = useRef(new Animated.Value(1)).current;
  const coneProgress = useRef(new Animated.Value(0)).current;
  const [cone, setCone] = useState<{ id: number; lane: number } | null>(null);
  const nextConeId = useRef(0);
  const [round, setRound] = useState(0);
  const groundScroll = useRef(new Animated.Value(0)).current;
  const startRideWiggle = useButtonWiggle(!started);
  const bandageButtonWiggle = useButtonWiggle(fallen && !treatment);
  const runnerWidth = runnerStageSize.width > 1 ? runnerStageSize.width : width;
  const runnerHeight = runnerStageSize.height > 1 ? runnerStageSize.height : height;
  const runnerLanePositions = [0.252, 0.544, 0.836];
  const playerWidth = runnerWidth * 0.3;
  const playerHeight = playerWidth * (1564 / 1919);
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
    const obstacle = { id: nextConeId.current++, lane: Math.floor(Math.random() * 3) };
    setCone(obstacle);
    coneProgress.setValue(0);
    const animation = Animated.timing(coneProgress, {
      toValue: coneContactProgress,
      duration: coneContactProgress * RUNNER_GROUND_SCROLL_DURATION_MS,
      easing: Easing.linear,
      useNativeDriver: false,
    });
    obstacleAnimation.current = animation;
    animation.start(({ finished }) => {
      if (!finished || !runnerActiveRef.current) return;
      if (runnerLaneRef.current === obstacle.lane) {
        setFallen(true);
        soundRef.current('incorrect');
        return;
      }

      const passAnimation = Animated.timing(coneProgress, {
        toValue: coneExitProgress,
        duration: (coneExitProgress - coneContactProgress) * RUNNER_GROUND_SCROLL_DURATION_MS,
        easing: Easing.linear,
        useNativeDriver: false,
      });
      obstacleAnimation.current = passAnimation;
      passAnimation.start(({ finished: passed }) => {
        if (!passed || !runnerActiveRef.current) return;
        setCone(null);
        obstacleTimer.current = setTimeout(spawnObstacle, 1000 + Math.random() * 1100);
      });
    });
  }, [coneContactProgress, coneExitProgress, coneProgress]);

  useEffect(() => {
    if (!started || fallen || treatment) return;
    obstacleTimer.current = setTimeout(spawnObstacle, 700);
    return () => {
      if (obstacleTimer.current) clearTimeout(obstacleTimer.current);
      obstacleAnimation.current?.stop();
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
        duration: RUNNER_GROUND_SCROLL_DURATION_MS,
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
  }, [fallen, groundScroll, started, treatment]);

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

  const addBandage = (event: GestureResponderEvent) => {
    if (bandages.length >= TOTAL_BANDAGES) return;
    const { pageX, pageY } = event.nativeEvent;
    const x = Math.max(
      0,
      Math.min(100, ((pageX - treatmentStageOrigin.current.x) / Math.max(stageSize.width, 1)) * 100),
    );
    const y = Math.max(
      0,
      Math.min(100, ((pageY - treatmentStageOrigin.current.y) / Math.max(stageSize.height, 1)) * 100),
    );
    const id = bandages.length;
    sound(isInjuryPosition(x, y) ? 'yay' : isArmPosition(x, y) ? 'click' : 'incorrect');
    setBandages((current) => [
      ...current,
      { id, x, y, size: isArmPosition(x, y) ? 5.2 : 3.2, rotation: ((id * 37) % 50) - 25 },
    ]);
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
    const turtleWidth = Math.min(Math.max(width * 0.26, 215), 298);
    const bandageWidth = Math.min(Math.max(width * 0.265, 200), 310);
    return (
      <StartScreen
        title="STICK AND FIX"
        onHome={onHome}
        sound={sound}
        onStart={() => {
          sound('click');
          setOpeningComplete(true);
        }}
      >
        <FloatingArt
          source={art.stick.openingTurtle}
          fit="xMidYMid meet"
          style={[
            styles.stickOpeningTurtle,
            { left: '7%', top: '35%', width: turtleWidth, height: turtleWidth * (100 / 85) },
          ]}
        />
        <FloatingArt
          source={art.stick.openingBandage}
          fit="xMidYMid meet"
          reverse
          style={[
            styles.stickOpeningBandage,
            { right: '7.2%', top: '38.5%', width: bandageWidth, height: bandageWidth },
          ]}
        />
      </StartScreen>
    );
  }

  if (!started) {
    const startScale = Math.max(width / 5939, height / 4637);
    const startOffsetY = height - 4637 * startScale;
    const startButtonStyle = {
      left: (width - 5939 * startScale) / 2 + 1862 * startScale,
      top: startOffsetY + 1934 * startScale,
      width: 2420.23 * startScale,
      height: 691 * startScale,
    };
    return (
      <View style={styles.startScene}>
        <Art source={art.stick.startRiding} fit="xMidYMax slice" style={styles.fill} />
        <Animated.View
          pointerEvents="none"
          style={[
            styles.stickStartButton,
            startButtonStyle,
            { transform: [{ rotate: startRideWiggle }] },
          ]}
        >
          <Art source={art.stick.startRidingButton} fit="xMidYMid meet" style={styles.fill} />
        </Animated.View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Start the sidewalk ride"
          onPress={() => {
            sound('click');
            setRunnerLane(1);
            runnerLaneRef.current = 1;
            setCone(null);
            setStarted(true);
          }}
          style={[styles.stickRideStartHotspot, startButtonStyle]}
        />
      </View>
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
        <Art source={art.stick.bandageStartScreen} style={styles.fill} />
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
            <Animated.View
              key={cone.id}
              pointerEvents="none"
              style={[
                styles.runnerCone,
                {
                  left: runnerWidth * runnerLanePositions[cone.lane],
                  bottom: coneBottom,
                  width: coneWidth,
                  height: coneHeight,
                  marginLeft: coneMarginLeft,
                },
              ]}
            >
              <Art source={art.stick.trafficCone} fit="xMidYMid meet" style={styles.fill} />
            </Animated.View>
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
              {
                left: runnerWidth * (3479.81 / 18288),
                top: runnerHeight * (4040 / 14280),
                width: runnerWidth * (11819.1 / 18288),
                height: runnerHeight * (3374.47 / 14280),
                transform: [{ rotate: bandageButtonWiggle }],
              },
            ]}
          >
            <Art source={art.stick.bandageStartButton} style={styles.fill} />
          </AnimatedPressable>
        </View>
      )}
      {treatment && (
        <View style={styles.treatmentScreen}>
          <View style={styles.treatmentLeftGutter} />
          <View style={styles.treatmentRightGutter} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tap or swipe anywhere to place a bandage on Taylor"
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
            style={[styles.treatmentStage, aspectFrame(width, height, 3724 / 2866)]}
          >
            <Art source={art.stick.treatment} style={styles.fill} />
            <Art source={art.stick.injuredTaylor} style={styles.injuredTaylor} />
            <View pointerEvents="none" style={styles.treatmentInjury}>
              <Art source={art.stick.injuryPatch} style={styles.fill} />
              <Art source={art.stick.injuryPatchFill} style={styles.treatmentInjuryFill} />
            </View>
            {bandages.length === 0 && (
              <Label
                style={[
                  styles.tapBandagePrompt,
                  {
                    fontSize: stageSize.width * 0.057,
                    transform: [
                      { translateX: -(stageSize.width * 0.46) / 2 },
                      { translateY: -(stageSize.width * 0.46 / (3222 / 690)) / 2 },
                    ],
                  },
                ]}
              >
                Tap or swipe
              </Label>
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
type Clothing = {
  id: string;
  label: string;
  slot: Slot;
  source: SvgComponent;
  placement: string;
};

const CLOTHING: Clothing[] = [
  { id: 'blue-shirt', label: 'Blue shirt', slot: 'top', source: art.dress.blueShirt, placement: 'blue-shirt' },
  { id: 'coral-shirt', label: 'Coral shirt', slot: 'top', source: art.dress.coralShirt, placement: 'blue-shirt' },
  { id: 'purple-sweater', label: 'Purple sweater', slot: 'top', source: art.dress.purpleSweater, placement: 'purple-sweater' },
  { id: 'pants', label: 'Blue pants', slot: 'bottom', source: art.dress.pants, placement: 'pants' },
  { id: 'sage-pants', label: 'Sage pants', slot: 'bottom', source: art.dress.sagePants, placement: 'pants' },
  { id: 'shorts', label: 'Yellow shorts', slot: 'bottom', source: art.dress.shorts, placement: 'shorts' },
  { id: 'orange-shorts', label: 'Orange shorts', slot: 'bottom', source: art.dress.orangeShorts, placement: 'shorts' },
  { id: 'skirt', label: 'Red skirt', slot: 'bottom', source: art.dress.skirt, placement: 'skirt' },
  { id: 'violet-skirt', label: 'Violet skirt', slot: 'bottom', source: art.dress.violetSkirt, placement: 'skirt' },
  { id: 'dress', label: 'Pink dress', slot: 'outfit', source: art.dress.dress, placement: 'dress' },
  { id: 'mint-dress', label: 'Mint dress', slot: 'outfit', source: art.dress.mintDress, placement: 'dress' },
  { id: 'beanie', label: 'Red beanie', slot: 'head', source: art.dress.beanie, placement: 'beanie' },
  { id: 'blue-beanie', label: 'Blue beanie', slot: 'head', source: art.dress.blueBeanie, placement: 'beanie' },
  { id: 'top-hat', label: 'Black top hat', slot: 'head', source: art.dress.topHat, placement: 'top-hat' },
  { id: 'socks', label: 'Red and grey socks', slot: 'shoes', source: art.dress.socks, placement: 'socks' },
  { id: 'black-shoes', label: 'Black shoes', slot: 'shoes', source: art.dress.shoes, placement: 'black-shoes' },
  { id: 'glasses', label: 'Black sunglasses', slot: 'accessory', source: art.dress.glasses, placement: 'glasses' },
];

const WORN_PLACEMENTS: Record<string, object> = {
  'blue-shirt': { left: '10.25%', top: '46.8%', width: '27%', height: '27.5%' },
  'purple-sweater': { left: '7.54%', top: '45.96%', width: '32.73%', height: '30.45%' },
  pants: { left: '17.67%', top: '70.16%', width: '12.33%', height: '14.92%' },
  shorts: { left: '17.75%', top: '72.15%', width: '12.3%', height: '11.1%' },
  skirt: { left: '15.25%', top: '67.25%', width: '17.15%', height: '15.9%' },
  dress: { left: '12.35%', top: '45.25%', width: '23.5%', height: '34.8%' },
  beanie: { left: '14.38%', top: '10.2%', width: '19.2%', height: '18.3%' },
  'top-hat': { left: '15.58%', top: '2.5%', width: '16.8%', height: '24%' },
  socks: { left: '14.88%', top: '80.87%', width: '18.48%', height: '12.35%' },
  'black-shoes': { left: '14.88%', top: '81.65%', width: '18.48%', height: '10.85%' },
  glasses: { left: '14.98%', top: '27.18%', width: '18.25%', height: '7.05%' },
};

function SocksPairArt({ style }: { style?: object }) {
  return (
    <View pointerEvents="none" style={[styles.artFrame, style]}>
      <Art source={art.dress.sockPair[0]} fit="xMidYMid meet" style={{ left: 0, top: 0, width: '45.3%', height: '100%' }} />
      <Art
        source={art.dress.sockPair[1]}
        fit="xMidYMid meet"
        style={{ right: 0, top: 0, width: '45.3%', height: '100%', transform: [{ scaleX: -1 }] }}
      />
    </View>
  );
}

function SweaterArt({ style }: { style?: object }) {
  return (
    <View pointerEvents="none" style={[styles.artFrame, style]}>
      <Art source={art.dress.purpleSweater} style={styles.sweaterBody} />
      <View style={styles.sweaterCollarWrap}>
        <Art source={art.dress.sweaterCollar} style={styles.sweaterCollar} />
      </View>
      <SweaterCuff side="left" />
      <SweaterCuff side="right" />
    </View>
  );
}

function SweaterCuff({ side }: { side: 'left' | 'right' }) {
  const left = side === 'left';
  return (
    <View
      pointerEvents="none"
      style={[styles.sweaterCuff, left ? styles.sweaterCuffLeft : styles.sweaterCuffRight]}
    >
      <View style={[styles.sweaterCuffBand, left ? styles.sweaterCuffBandLeft : styles.sweaterCuffBandRight]} />
      <Art
        source={art.dress.sweaterCuffs[left ? 0 : 1]}
        fit="xMidYMid meet"
        style={[styles.sweaterCuffArt, left ? styles.sweaterCuffArtLeft : styles.sweaterCuffArtRight]}
      />
    </View>
  );
}

function ClothingArtwork({
  item,
  style,
  fit = 'none',
}: {
  item: Clothing;
  style?: object;
  fit?: 'none' | 'xMidYMid meet';
}) {
  if (item.id === 'socks') return <SocksPairArt style={style} />;
  if (item.id === 'purple-sweater') return <SweaterArt style={style} />;
  return <Art source={item.source} fit={fit} style={style} />;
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
            { translateY: item.placement === 'pants' ? -4 : 0 },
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
          fit={item.id === 'black-shoes' ? 'xMidYMid meet' : 'none'}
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

function DressGame({ onHome, sound }: { onHome: () => void; sound: (name: SoundName) => void }) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 1370 / 1030);
  const wardrobeItemHeight = Math.min(Math.max(frame.height * 0.18, 96), 160);
  const [started, setStarted] = useState(false);
  const [selected, setSelected] = useState<Partial<Record<Slot, string>>>({});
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
      <StartScreen title="DRESS UP" onHome={onHome} sound={sound} onStart={() => { sound('click'); setStarted(true); }}>
        <FloatingArt
          source={art.dress.openingShadow}
          fit="xMidYMid meet"
          style={{ position: 'absolute', top: '33.581%', left: '4.157%', width: '28.079%', height: '54.648%' }}
        />
        <Art
          source={art.dress.openingTurtle}
          fit="xMidYMid meet"
          style={{ position: 'absolute', top: '34.251%', left: '7.222%', width: '26.924%', height: '52.809%' }}
        />
        <FloatingArt
          source={art.dress.openingCard}
          fit="xMidYMid meet"
          style={{ position: 'absolute', top: '40.723%', left: '60.835%', width: '26.428%', height: '31.152%' }}
          reverse
        />
        <Art
          source={art.dress.openingShirt}
          fit="xMidYMid meet"
          style={{ position: 'absolute', top: '39.935%', left: '59.384%', width: '28.223%', height: '31.919%' }}
        />
      </StartScreen>
    );
  }

  const worn = CLOTHING.filter((item) => selected[item.slot] === item.id);
  const footItems = worn.filter((item) => item.slot === 'shoes');
  const legItems = worn.filter((item) => item.slot === 'bottom');
  const frontItems = worn.filter((item) => item.slot !== 'bottom' && item.slot !== 'shoes');

  return (
    <View style={styles.dressScreen}>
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
          {Array.from({ length: 7 }, (_, index) => (
            <View key={index} style={[styles.dressWallStripe, { left: `${index * 8.46}%` }]} />
          ))}
        </View>
        <View style={styles.dressFloor} />
        <View style={styles.wardrobePanel} />
        <Art source={art.dress.character} style={styles.characterArea} />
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
          style={styles.wardrobeScroll}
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

const CLEAN_OBJECTS: CleanObject[] = [
  { id: 'blue-book', name: 'blue coloring book', unsorted: { left: 27, top: 25, width: 5.6, height: 8.4, rotation: -8 }, sorted: { left: 74.25, top: 55.7, width: 5.35, height: 8, rotation: -0.74 } },
  { id: 'orange-book', name: 'orange coloring book', unsorted: { left: 42, top: 55, width: 5.6, height: 8.4, rotation: 7 }, sorted: { left: 67.25, top: 54.8, width: 5.35, height: 8, rotation: 0.2 } },
  { id: 'green-block-one', name: 'green building block', unsorted: { left: 24, top: 48, width: 3.9, height: 7, rotation: -16 }, sorted: { left: 66.3, top: 35.5, width: 3.4, height: 6.35, rotation: -8.73 } },
  { id: 'green-block-two', name: 'second green building block', unsorted: { left: 35, top: 67, width: 3.9, height: 7, rotation: 13 }, sorted: { left: 69.9, top: 35.5, width: 3.4, height: 6.35, rotation: -8.73 } },
  { id: 'red-block-one', name: 'red building block', unsorted: { left: 34.5, top: 37.8, width: 3.8, height: 7, rotation: 10 }, sorted: { left: 73.3, top: 35.7, width: 3.4, height: 6.35, rotation: -8.73 } },
  { id: 'red-block-two', name: 'second red building block', unsorted: { left: 46.5, top: 27.5, width: 3.8, height: 7, rotation: -12 }, sorted: { left: 76.8, top: 35.7, width: 3.4, height: 6.35, rotation: -8.73 } },
  { id: 'purple-marker', name: 'purple marker', unsorted: { left: 48.5, top: 64.5, width: 4.25, height: 11.8, rotation: 18 }, sorted: { left: 69.8, top: 42.8, width: 4.25, height: 11.8, rotation: -3.33 } },
  { id: 'red-marker', name: 'red marker', unsorted: { left: 30.5, top: 57.5, width: 4.25, height: 11.8, rotation: -20 }, sorted: { left: 74.1, top: 42.7, width: 4.25, height: 11.8, rotation: 0 } },
  { id: 'green-marker', name: 'green marker', unsorted: { left: 40.5, top: 21.5, width: 1.75, height: 12, rotation: -6 }, sorted: { left: 78.4, top: 43.1, width: 1.75, height: 12, rotation: -3.33 } },
];

function CleanObjectItem({
  object,
  index,
  sorted,
  onToggle,
}: {
  object: CleanObject;
  index: number;
  sorted: boolean;
  onToggle: () => void;
}) {
  const progress = useRef(new Animated.Value(sorted ? 1 : 0)).current;
  const dragOffset = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const dragResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          Math.hypot(gesture.dx, gesture.dy) > 10,
        onPanResponderMove: (_, gesture) => dragOffset.setValue({ x: gesture.dx, y: gesture.dy }),
        onPanResponderRelease: (_, gesture) => {
          if (sorted ? gesture.dx < -30 : gesture.dx > 30) onToggle();
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        },
        onPanResponderTerminate: () => {
          Animated.spring(dragOffset, {
            toValue: { x: 0, y: 0 },
            speed: 24,
            bounciness: 5,
            useNativeDriver: USE_NATIVE_DRIVER,
          }).start();
        },
      }),
    [dragOffset, onToggle],
  );
  useEffect(() => {
    Animated.timing(progress, {
      toValue: sorted ? 1 : 0,
      duration: 520,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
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
        accessibilityHint={sorted ? 'Swipe left or tap to take it back out' : 'Swipe right or tap to put it away'}
        hitSlop={12}
        onPress={onToggle}
        style={styles.fill}
      >
        <Art source={sorted ? sortedSource : unsortedSource} fit="xMidYMid meet" style={styles.fill} />
      </Pressable>
    </Animated.View>
  );
}

function CleanGame({ onHome, sound }: { onHome: () => void; sound: (name: SoundName) => void }) {
  const { width, height } = useWindowDimensions();
  const frame = aspectFrame(width, height, 4 / 3);
  const [started, setStarted] = useState(false);
  const [sorted, setSorted] = useState<string[]>([]);
  const phoneSwing = useRef(new Animated.Value(0)).current;

  const wigglePhone = () => {
    sound('incorrect');
    phoneSwing.setValue(0);
    Animated.sequence([
      Animated.timing(phoneSwing, { toValue: 1, duration: 280, useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.timing(phoneSwing, { toValue: 0, duration: 280, useNativeDriver: USE_NATIVE_DRIVER }),
    ]).start();
  };

  if (!started) {
    const turtleWidth = Math.min(Math.max(width * 0.26, 215), 298);
    const pensWidth = Math.min(Math.max(width * 0.185, 180), 245);
    const pensHeight = Math.min(Math.max(height * 0.49, 300), 380);
    return (
      <StartScreen title="CLEAN UP" onHome={onHome} sound={sound} onStart={() => { sound('click'); setStarted(true); }}>
        <FloatingArt
          source={art.clean.openingTurtle}
          fit="xMidYMid meet"
          style={[styles.cleanOpeningTurtle, { left: '7%', top: '35%', width: turtleWidth, height: turtleWidth * (501.706 / 298.499) }]}
        />
        <FloatingArt
          source={art.clean.openingPens}
          style={[styles.cleanOpeningPens, { right: '7%', top: '32%', width: pensWidth, height: pensHeight }]}
          reverse
        />
      </StartScreen>
    );
  }

  const phoneRotation = phoneSwing.interpolate({
    inputRange: [0, 1],
    outputRange: ['-10deg', '8deg'],
  });

  return (
    <View style={styles.cleanGameRoot}>
      <View style={[styles.cleanStage, frame, { transform: [{ scale: 1.1 }] }]}>
        <Label style={styles.cleanPrompt}>TAP OR SWIPE RIGHT TO PUT TOYS AWAY</Label>
        <Art source={art.clean.rugFringe} style={styles.rugFringe} />
        <View style={styles.rug} />
        <Art source={art.clean.basket} style={styles.cleanBasket} />
        {CLEAN_OBJECTS.map((object, index) => (
          <CleanObjectItem
            key={object.id}
            object={object}
            index={index}
            sorted={sorted.includes(object.id)}
            onToggle={() => {
              sound('yay');
              setSorted((current) =>
                current.includes(object.id)
                  ? current.filter((id) => id !== object.id)
                  : [...current, object.id],
              );
            }}
          />
        ))}
        <Animated.View style={[styles.phone, { transform: [{ rotate: phoneRotation }] }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Wiggle phone"
            hitSlop={20}
            onPress={wigglePhone}
            style={styles.fill}
          >
            <Art source={art.clean.phone} fit="xMidYMid meet" style={styles.fill} />
          </Pressable>
        </Animated.View>
      </View>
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
  sound,
  brushPlayer,
}: {
  onHome: () => void;
  sound: (name: SoundName) => void;
  brushPlayer: ReturnType<typeof useAudioPlayer>;
}) {
  const { width, height } = useWindowDimensions();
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

  useEffect(() => {
    if (!isFullyClean) return;
    setWindowState((current) => (current === 0 ? 1 : 0));
    const resetTimer = setTimeout(() => {
      progressRef.current = 0;
      setCleaningProgress(0);
    }, 2500);
    return () => clearTimeout(resetTimer);
  }, [isFullyClean]);

  useEffect(() => {
    brushPlayer.loop = true;
    brushPlayer.volume = 0.18;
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
    const turtleWidth = Math.min(Math.max(width * 0.26, 215), 298);
    const turtleHeight = turtleWidth * (501.706 / 298.499);
    const turtleLeft = width * 0.075;
    const turtleTop = height - turtleHeight - height * 0.02;
    const brushWidth = Math.min(Math.max(width * 0.28, 280), 350);
    const brushHeight = brushWidth * (108.655 / 392.93);
    const bubblesWidth = Math.min(Math.max(width * 0.065, 60), 82);
    return (
      <StartScreen title="MORNING CLEANSE" onHome={onHome} sound={sound} onStart={() => { sound('click'); setStarted(true); }}>
        <FloatingArt
          source={art.morning.turtleShadow}
          fit="xMidYMid meet"
          style={{ position: 'absolute', left: turtleLeft - turtleWidth * 0.045, top: turtleTop - turtleHeight * 0.017, width: turtleWidth * 1.045, height: turtleHeight }}
        />
        <Art
          source={art.morning.turtle}
          fit="xMidYMid meet"
          style={{ position: 'absolute', left: turtleLeft, top: turtleTop, width: turtleWidth, height: turtleHeight }}
        />
        <Wiggle
          style={{
            position: 'absolute',
            right: width * 0.08,
            bottom: height * 0.31,
            width: brushWidth,
            height: brushHeight,
          }}
          reverse
        >
          <View style={styles.morningBrushRotation}>
            <Art source={art.morning.brushShadow} fit="xMidYMid meet" style={styles.fill} />
            <Image
              source={rasterArt.openingBrush}
              resizeMode="contain"
              style={styles.morningBrushColor}
            />
          </View>
        </Wiggle>
        <Art
          source={art.morning.bubbles}
          fit="xMidYMid meet"
          style={{
            position: 'absolute',
            top: '43.5%',
            right: '19.2%',
            width: bubblesWidth,
            height: bubblesWidth * (70 / 122.373),
          }}
        />
      </StartScreen>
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
        <View style={styles.brushHint}>
          <View style={styles.tapRing} />
          <Label style={styles.brushHintText}>Touch and swipe to brush Taylor's teeth</Label>
        </View>
      )}
    </View>
  );
}

function GameRouter({
  screen,
  onHome,
  onSelect,
  onParents,
  sound,
  brushPlayer,
}: {
  screen: Screen;
  onHome: () => void;
  onSelect: (id: GameId) => void;
  onParents: () => void;
  sound: (name: SoundName) => void;
  brushPlayer: ReturnType<typeof useAudioPlayer>;
}) {
  if (screen === 'home') {
    return <HomeScreen sound={sound} onSelect={onSelect} onParents={onParents} />;
  }
  if (screen === 'parents') {
    return <ParentsScreen sound={sound} onHome={onHome} />;
  }
  if (screen === 'safety') return <SafetyGame onHome={onHome} sound={sound} />;
  if (screen === 'stick') return <StickGame onHome={onHome} sound={sound} />;
  if (screen === 'dress') return <DressGame onHome={onHome} sound={sound} />;
  if (screen === 'clean') return <CleanGame onHome={onHome} sound={sound} />;
  return <MorningGame onHome={onHome} sound={sound} brushPlayer={brushPlayer} />;
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home');
  const { width } = useWindowDimensions();
  const logoSize = Math.min(Math.max(width * 0.09, 88), 128);
  const [fontsLoaded] = useFonts({
    Nunito: require('./assets/fonts/nunito-latin-variable.ttf'),
  });
  const clickPlayer = useAudioPlayer(require('./assets/sounds/click.wav'));
  const yayPlayer = useAudioPlayer(require('./assets/sounds/yay.wav'));
  const incorrectPlayer = useAudioPlayer(require('./assets/sounds/incorrect.wav'));
  const brushPlayer = useAudioPlayer(require('./assets/sounds/brush-loop.wav'));

  useEffect(() => {
    if (Platform.OS === 'web') return;
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch((error) => {
      console.error('Could not lock the game to landscape orientation.', error);
    });
  }, []);

  const sound = (name: SoundName) => {
    const player = name === 'yay' ? yayPlayer : name === 'incorrect' ? incorrectPlayer : clickPlayer;
    void player.seekTo(0).then(() => player.play()).catch((error) => {
      console.error(`Could not play the ${name} sound.`, error);
    });
  };

  const goHome = () => setScreen('home');
  const selectGame = (id: GameId | 'parents') => setScreen(id);

  return (
    <SafeAreaProvider>
      <StatusBar hidden />
      <SafeAreaView edges={[]} style={styles.safeArea}>
        <View style={styles.appContent}>
          {fontsLoaded ? (
            <>
              <GameRouter
                screen={screen}
                onHome={goHome}
                onSelect={selectGame}
                onParents={() => setScreen('parents')}
                sound={sound}
                brushPlayer={brushPlayer}
              />
              {screen !== 'home' && screen !== 'parents' && (
                <ReturnHomeButton onHome={goHome} sound={sound} />
              )}
              <View
                pointerEvents="none"
                style={[
                  styles.appLogo,
                  { width: logoSize, height: logoSize, borderRadius: logoSize / 2 },
                ]}
              >
                <Image
                  source={require('./assets/logos/sac-brant.jpg')}
                  resizeMode="contain"
                  style={[
                    styles.appLogoImage,
                    {
                      width: logoSize,
                      height: logoSize,
                      borderRadius: logoSize / 2,
                    },
                  ]}
                />
              </View>
            </>
          ) : (
            <View style={styles.loading}>
              <Label style={styles.loadingText}>TAYLOR THE TURTLE</Label>
            </View>
          )}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.paper },
  appContent: { flex: 1, overflow: 'hidden' },
  appLogo: {
    position: 'absolute',
    zIndex: 40,
    top: 16,
    left: 16,
    overflow: 'hidden',
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
  appLogoImage: { overflow: 'hidden' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.paper },
  loadingText: { color: COLORS.red, fontSize: 28, fontWeight: '900' },
  artFrame: { position: 'absolute', overflow: 'visible' },
  fill: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 },
  label: { color: COLORS.red, fontFamily: 'Nunito', fontWeight: '900', includeFontPadding: false },
  buttonPressed: { transform: [{ scale: 0.97 }] },
  cardPressed: { transform: [{ scale: 0.96 }], backgroundColor: '#f7e9d7' },
  sceneBackground: { ...StyleSheet.absoluteFill, backgroundColor: COLORS.paper },
  backgroundStripe: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(224, 213, 134, 0.15)',
  },
  backgroundStripeHorizontal: {
    position: 'absolute',
    left: 0,
    right: 0,
    backgroundColor: 'rgba(224, 213, 134, 0.15)',
  },
  homeScreen: { flex: 1, overflow: 'hidden', backgroundColor: COLORS.paper },
  homeCardMotion: { position: 'absolute' },
  homeCard: {
    flex: 1,
    backgroundColor: COLORS.paper,
    borderWidth: 5,
    borderColor: COLORS.red,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tileArt: { position: 'absolute', left: '20%', top: '15%', width: '60%', height: '48%' },
  stickTileArt: { transform: [{ rotate: '-8deg' }] },
  cleanTileBook: { transform: [{ rotate: '-46deg' }] },
  cleanTilePencil: { transform: [{ rotate: '134deg' }, { scaleY: -1 }] },
  morningTileBrush: { left: '20%', top: '24%', width: '60%', height: '55%', transform: [{ rotate: '-14deg' }] },
  morningTileBubbles: { left: '35%', top: '-10%', width: '55%', height: '65%' },
  homeCardText: {
    position: 'absolute',
    left: '8%',
    right: '8%',
    bottom: '10%',
    textAlign: 'center',
    letterSpacing: 1,
  },
  parentsHold: {
    position: 'absolute',
    zIndex: 5,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    overflow: 'hidden',
  },
  holdFill: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: COLORS.red },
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
  returnHomeButton: {
    position: 'absolute',
    zIndex: 30,
    right: 16,
    bottom: 16,
    minWidth: 80,
    minHeight: 48,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: 13,
    backgroundColor: COLORS.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  returnHomeText: { fontSize: 16 },
  startScene: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.paper },
  startCanvas: { position: 'relative', width: '100%', height: '100%', overflow: 'hidden', backgroundColor: COLORS.paper },
  startTitle: {
    position: 'absolute',
    textAlign: 'center',
    color: COLORS.red,
    fontWeight: '900',
    includeFontPadding: false,
  },
  startAction: {
    position: 'absolute',
    zIndex: 5,
    minWidth: 180,
    minHeight: 60,
    paddingHorizontal: 0,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: 15,
    backgroundColor: COLORS.cream,
  },
  safetyTurtle: { position: 'absolute' },
  safetyTurtleOverlay: { position: 'absolute' },
  safetyHelmet: { position: 'absolute' },
  safetyHelmetOverlay: { position: 'absolute' },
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
  safetyChoiceCell: { width: '12.6%', height: '100%' },
  safetyChoiceCurveOuter: { top: '35%' },
  safetyChoiceCurveMiddle: { top: '20%' },
  safetyChoiceCurveInner: { top: '7%' },
  safetyChoiceCurveCenter: { top: '0%' },
  safetyAppleOn: { position: 'absolute', left: '41.1%', top: '3.8%', width: '18%', height: '25%' },
  safetyExtraOn: { position: 'absolute' },
  safetyBasketballOn: { left: '40%', top: '7%', width: '20%', height: '21%' },
  safetyBooksetOn: { left: '33%', top: '12%', width: '34%', height: '16%' },
  safetyBowlOn: { left: '35%', top: '17%', width: '30%', height: '15%' },
  safetyCookieOn: { left: '38%', top: '20%', width: '24%', height: '9%' },
  safetySadFace: { position: 'absolute', left: 0, top: 0, width: '100%', height: '115.6%' },
  safetyRemoveTarget: { position: 'absolute', left: '28%', top: '13%', width: '45%', height: '61%' },
  hint: {
    position: 'absolute',
    zIndex: 10,
    bottom: 12,
    left: '50%',
    transform: [{ translateX: -130 }],
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: 'rgba(255,254,245,0.9)',
    color: '#7c4d3d',
    fontSize: 16,
    textAlign: 'center',
    fontWeight: '700',
  },
  restartButton: {
    position: 'absolute',
    zIndex: 12,
    top: 14,
    right: 16,
    minWidth: 104,
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: COLORS.red,
    borderRadius: 12,
    backgroundColor: 'rgba(255,254,245,0.94)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  restartText: { fontSize: 14.7, letterSpacing: 0.6 },
  stickStage: { flex: 1, overflow: 'hidden', backgroundColor: '#acacac' },
  runnerBackground: { ...StyleSheet.absoluteFill, zIndex: 0 },
  runnerGroundClip: { position: 'absolute', left: 0, right: 0, overflow: 'hidden', zIndex: 1 },
  runnerGroundLayer: { position: 'absolute', left: 0 },
  stickRideStartHotspot: {
    position: 'absolute',
    zIndex: 5,
    left: '31.35%',
    top: '41.73%',
    width: '40.75%',
    height: '14.92%',
    backgroundColor: 'transparent',
  },
  stickStartButton: { position: 'absolute', zIndex: 4 },
  runnerCone: { position: 'absolute', zIndex: 3 },
  runnerPlayer: { position: 'absolute', zIndex: 4 },
  fallenLayer: { ...StyleSheet.absoluteFill, zIndex: 10 },
  bandageStartButton: { position: 'absolute', zIndex: 20 },
  treatmentScreen: { ...StyleSheet.absoluteFill, zIndex: 25, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  treatmentLeftGutter: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#439a1a' },
  treatmentRightGutter: { position: 'absolute', right: 0, top: 0, bottom: 0, width: '50%', backgroundColor: '#acacac' },
  treatmentStage: { position: 'relative', overflow: 'hidden', backgroundColor: '#439a1a' },
  injuredTaylor: { position: 'absolute', left: '51.27%', top: '47.79%', width: '16.48%', height: '52.2%' },
  treatmentInjury: { position: 'absolute', zIndex: 7, left: '58.18%', top: '72.6%', width: '2.8%', height: '8.8%' },
  treatmentInjuryFill: { position: 'absolute', left: '10%', top: '11%', width: '80%', height: '78%' },
  tapBandagePrompt: {
    position: 'absolute',
    zIndex: 7,
    left: '52.3%',
    top: '42%',
    width: '46%',
    aspectRatio: 3222 / 690,
    borderRadius: 999,
    backgroundColor: '#f24747',
    color: COLORS.cream,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontWeight: '900',
    letterSpacing: -1,
    transform: [{ translateX: -240 }, { translateY: -40 }],
  },
  bandageCounter: {
    position: 'absolute',
    zIndex: 10,
    top: '3%',
    left: '50%',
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
  stickOpeningTurtle: { position: 'absolute' },
  stickOpeningBandage: { position: 'absolute' },
  dressScreen: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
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
  characterArea: { position: 'absolute', zIndex: 2, left: '3.285%', top: '18.738%', width: '41.453%', height: '73.796%' },
  feetItemsLayer: { ...StyleSheet.absoluteFill, zIndex: 3 },
  legItemsLayer: { ...StyleSheet.absoluteFill, zIndex: 5 },
  draggingWornLayer: { zIndex: 14, elevation: 14 },
  shellForeground: { position: 'absolute', zIndex: 4, left: '15.18%', top: '46.28%', width: '17.45%', height: '28.28%', borderRadius: 999, overflow: 'hidden' },
  shellForegroundImage: { position: 'absolute', left: '-68.2%', top: '-97.4%', width: '237.6%', height: '260.8%' },
  frontItemsLayer: { ...StyleSheet.absoluteFill, zIndex: 6 },
  wornItem: { position: 'absolute' },
  sweaterBody: { position: 'absolute', left: '2.188%', top: '8.61%', width: '95.536%', height: '91.39%' },
  sweaterCollarWrap: { position: 'absolute', left: '38.205%', top: 0, width: '25.204%', height: '8.61%', overflow: 'hidden', backgroundColor: '#7f5db0' },
  sweaterCollar: { position: 'absolute', left: '4.64%', top: '11.46%', width: '90.92%', height: '78.32%' },
  sweaterCuff: { position: 'absolute', overflow: 'visible' },
  sweaterCuffLeft: { left: 0, top: '54.967%', width: '10.642%', height: '17.722%' },
  sweaterCuffRight: { left: '88.826%', top: '49.007%', width: '11.153%', height: '22.866%' },
  sweaterCuffBand: { position: 'absolute' },
  sweaterCuffBandLeft: { left: '-8.825%', top: '35.195%', width: '117.65%', height: '29.61%', backgroundColor: '#7f5db0', transform: [{ rotate: '-129.1deg' }] },
  sweaterCuffBandRight: { left: '-19.715%', top: '37.36%', width: '139.43%', height: '25.28%', backgroundColor: '#7f5db0', transform: [{ rotate: '120.01deg' }] },
  sweaterCuffArt: { position: 'absolute' },
  sweaterCuffArtLeft: { left: '-4.535%', top: '37.63%', width: '109.07%', height: '24.74%', transform: [{ rotate: '-129.1deg' }] },
  sweaterCuffArtRight: { left: '-14.15%', top: '39.605%', width: '128.3%', height: '20.79%', transform: [{ rotate: '120.01deg' }] },
  cleanGameRoot: { flex: 1, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f0edd9' },
  cleanStage: { position: 'relative', overflow: 'hidden', backgroundColor: '#f0edd9' },
  cleanPrompt: { position: 'absolute', zIndex: 10, top: '2.5%', left: 0, right: 0, color: COLORS.ink, fontSize: 14, fontWeight: '900', textAlign: 'center' },
  rugFringe: { position: 'absolute', zIndex: 0, top: '17.3%', left: '9.2%', width: '13.2%', height: '64.3%' },
  rug: { position: 'absolute', zIndex: 1, top: '17.3%', left: '16%', width: '73%', height: '64.3%', backgroundColor: '#a58e8e' },
  cleanBasket: { position: 'absolute', zIndex: 2, top: '32.3%', left: '63.3%', width: '19.6%', height: '33.6%' },
  cleanObject: { position: 'absolute', zIndex: 4 },
  phone: { position: 'absolute', zIndex: 4, top: '66.5%', left: '56.7%', width: '5.2%', height: '11.4%', transform: [{ rotate: '-10deg' }] },
  cleanOpeningTurtle: { position: 'absolute' },
  cleanOpeningPens: { position: 'absolute' },
  parentsScreen: { flex: 1, overflow: 'hidden', backgroundColor: COLORS.paper },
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
  parentsBackButton: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 20, marginLeft: 20 },
  parentsBackIcon: { position: 'relative', width: 42, height: 46, transform: [{ rotate: '-90deg' }] },
  parentsBackLabel: { fontSize: 25, letterSpacing: 0.8 },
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
  brushHint: {
    position: 'absolute',
    zIndex: 3,
    left: '50%',
    bottom: 22,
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
    transform: [{ translateX: -165 }],
  },
  tapRing: { width: 18, height: 18, borderWidth: 2, borderColor: '#5eae52', borderRadius: 9 },
  brushHintText: { color: '#3f5e3c', fontSize: 16, fontWeight: '600' },
  morningBrushRotation: { ...StyleSheet.absoluteFill, transform: [{ rotate: '125deg' }] },
  morningBrushColor: { position: 'absolute', left: 0, top: '0.5%', width: '100%', height: '84%' },
});
