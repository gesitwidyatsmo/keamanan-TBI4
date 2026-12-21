import Image from "next/image";

interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Circular emblem for Keamanan & Kesehatan Tebuireng 4 Al-Ishlah.
 */
export function BrandLogo({ size = 40, className = "" }: BrandLogoProps) {
  return (
    <Image
      src="/Logo-Tebuireng-4-v2.svg"
      alt="Logo Keamanan & Kesehatan Tebuireng 4"
      width={size}
      height={size}
      unoptimized
      priority
      className={`shrink-0 rounded-full object-contain ${className}`.trim()}
    />
  );
}
