import {
  AbsoluteFill,
  Easing,
  Interactive,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

export type Props = {};

export const MyComponent: React.FC<Props> = () => {
  const frame = useCurrentFrame();
  const {fps, durationInFrames} = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        backgroundColor: "#0b1020",
        justifyContent: "center",
        alignItems: "center",
        fontFamily: "sans-serif",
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
          letterSpacing: 4,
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
        Clean TV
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
        My first video
      </Interactive.Div>
    </AbsoluteFill>
  );
};
