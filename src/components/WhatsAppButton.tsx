"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "./icons";
import { contextMessage, whatsappLink } from "./whatsapp";


export function WhatsAppButton({ number }: { number: string }) {
  const pathname = usePathname();
  if (!number || pathname.startsWith("/admin")) return null;
  return (
    <a
      href={whatsappLink(number, contextMessage(pathname))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a gente pelo WhatsApp"
      className="group fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-[#25D366] p-3.5 text-white shadow-lg transition-transform hover:scale-105 md:bottom-7 md:right-7"
    >
      <WhatsAppIcon className="h-7 w-7" />
      <span className="hidden max-w-0 overflow-hidden whitespace-nowrap font-bold transition-all duration-300 group-hover:max-w-40 md:inline">Fale com a gente</span>
    </a>
  );
}

