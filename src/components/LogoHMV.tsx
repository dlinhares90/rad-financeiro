/**
 * Marca provisória do protótipo: cata-vento de quatro pás em torno de um eixo.
 * Desenhada com currentColor para acompanhar a cor do contexto onde é usada.
 */
export function LogoHMV({
  className,
  titulo = "Hospital Moinhos de Vento",
}: {
  className?: string;
  titulo?: string;
}) {
  return (
    <svg viewBox="0 0 120 120" role="img" aria-label={titulo} className={className} fill="currentColor">
      <path d="M60 60 L60 10 Q82 26 60 60 Z" />
      <path d="M60 60 L110 60 Q94 82 60 60 Z" />
      <path d="M60 60 L60 110 Q38 94 60 60 Z" />
      <path d="M60 60 L10 60 Q26 38 60 60 Z" />
      <circle cx="60" cy="60" r="7" fill="none" stroke="currentColor" strokeWidth="5" />
    </svg>
  );
}
