import GlassPanel from "./GlassPanel";

// Card is a thin wrapper over GlassPanel so every existing usage shares one
// paper surface. Hover stays off by default, so dense cards remain static.
export default function Card(props) {
  return <GlassPanel {...props} />;
}
