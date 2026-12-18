import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {loadFont} from "@remotion/fonts";
import {staticFile} from "remotion";

const fontFamily = "Cairo";

loadFont({family: fontFamily, url: staticFile("Cairo-Regular.ttf"), weight: "400"});
loadFont({family: fontFamily, url: staticFile("Cairo-ExtraBold.ttf"), weight: "800"});

export type Props = {};

export const MyComponent: React.FC<Props> = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();

  return (
    <AbsoluteFill
      dir="rtl"
      lang="ar"
      style={{
        backgroundColor: "#0b1020",
        justifyContent: "center",
        alignItems: "center",
        fontFamily,
        opacity: interpolate(
          frame,
          [durationInFrames - 1 * fps, durationInFrames],
          [1, 0],
          {extrapolateLeft: "clamp", extrapolateRight: "clamp"},
        ),
      }}
    >
      <Interactive.Div
        name="Glow"
        style={{
          position: "absolute",
          width: 900,
          height: 900,
          borderRadius: 450,
          backgroundColor: "#2563eb",
          filter: "blur(220px)",
          opacity: 0.45,
          scale: interpolate(frame, [0, 10 * fps], [0.6, 1.3], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
      <Interactive.Div
        name="Title"
        style={{
          color: "#ffffff",
          fontSize: 200,
          fontWeight: 800,
          opacity: interpolate(frame, [0, 1 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          scale: interpolate(frame, [0, 1.5 * fps], [0.7, 1], {
            easing: Easing.out(Easing.cubic),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        كلين تي في
      </Interactive.Div>
      <Interactive.Div
        name="Accent line"
        style={{
          width: 600,
          height: 8,
          borderRadius: 4,
          backgroundColor: "#38bdf8",
          marginTop: 40,
          scale: interpolate(frame, [1 * fps, 2.5 * fps], [0, 1], {
            easing: Easing.out(Easing.cubic),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      />
      <Interactive.Div
        name="Subtitle"
        style={{
          color: "#bfdbfe",
          fontSize: 64,
          marginTop: 50,
          opacity: interpolate(frame, [2 * fps, 3 * fps], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
          translate: interpolate(frame, [2 * fps, 3 * fps], ["0px 30px", "0px 0px"], {
            easing: Easing.out(Easing.cubic),
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        أول فيديو لي
      </Interactive.Div>
    </AbsoluteFill>
  );
};
