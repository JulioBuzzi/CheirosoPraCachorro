import Image from "next/image";

/**
 * Imagem de produto/serviço. Ilustrações SVG locais são servidas diretamente;
 * fotos (JPG/PNG/WEBP) passam pela otimização do next/image (AVIF/WEBP, lazy loading).
 */
export function PetImage({
  src,
  alt,
  className = "",
  sizes = "(max-width: 768px) 50vw, 25vw",
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  const url = src || "/illustrations/produto-brinquedos.svg";
  if (url.endsWith(".svg")) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={alt} className={`h-full w-full object-cover ${className}`} loading={priority ? "eager" : "lazy"} decoding="async" />;
  }
  return <Image src={url} alt={alt} fill sizes={sizes} priority={priority} className={`object-cover ${className}`} />;
}
