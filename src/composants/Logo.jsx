export default function Logo({ className = 'logo' }) {
  return (
    <img className={className} src={`${import.meta.env.BASE_URL}logo.png`}
      alt="Atelier Jean-Loup Bouvier" width="322" height="90" />
  );
}
