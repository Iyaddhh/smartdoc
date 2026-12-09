import { guestToolCapabilities, type GuestToolId } from "@/lib/guest-tools";

export default function GuestToolBadges({ tool, id }: { tool: GuestToolId; id?: string }) {
  const capabilities = guestToolCapabilities[tool];
  return <ul className="guest-tool-badges" id={id} aria-label={`Kemampuan tool: ${capabilities.join(", ")}`} role="list">
    {capabilities.map((capability) => <li className="badge badge-neutral" key={capability}>{capability}</li>)}
  </ul>;
}
