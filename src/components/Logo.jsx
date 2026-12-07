export default function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 3h8l7 12h-8z" fill="#fbbc04" />
      <path d="M8 3 1 15l4 6 7-12z" fill="#34a853" />
      <path d="M5 21h15l3-6H8z" fill="#4285f4" />
    </svg>
  );
}
