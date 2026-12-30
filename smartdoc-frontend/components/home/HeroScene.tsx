/** Outline of a sheet with a folded corner, the same shape as the logo and the file art. */
function Paper({ className, lines }: { className: string; lines: number[] }) {
  return <svg className={`hero-paper ${className}`} viewBox="0 0 300 390">
    <path d="M28 0h182l90 90v272a28 28 0 0 1-28 28H28a28 28 0 0 1-28-28V28A28 28 0 0 1 28 0z" fill="#fff" fillOpacity=".34" />
    <path d="M28 1h181.6L299 90.4V362a27 27 0 0 1-27 27H28a27 27 0 0 1-27-27V28A27 27 0 0 1 28 1z" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="2" />
    <path d="M210 0l90 90h-68a22 22 0 0 1-22-22z" fill="#fff" fillOpacity=".55" />
    {lines.map((width, index) => <rect key={index} x="38" y={150 + index * 36} width={width} height="10" rx="5" fill="#fff" fillOpacity=".5" />)}
  </svg>;
}

/** Decorative depth behind the home hero and the account forms: soft light, a fine dot grid and large sheets of paper. */
export default function HeroScene({ variant = "home" }: { variant?: "home" | "auth" }) {
  return <div className={`hero-scene hero-scene--${variant}`} aria-hidden="true">
    <div className="hero-dots" />
    <Paper className="hero-paper--back" lines={[190, 224, 150]} />
    <Paper className="hero-paper--front" lines={[224, 180, 210, 120]} />
    <Paper className="hero-paper--corner" lines={[210, 160]} />
  </div>;
}
