import { WhatsAppIcon } from "./icons";

export function whatsappLink(number: string, message: string) {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

/** Mensagem pré-preenchida conforme a página em que o cliente está. */
export function contextMessage(pathname: string, title?: string) {
  if (pathname.startsWith("/produtos/") && title) return `Olá! Tenho uma dúvida sobre o produto "${title}".`;
  if (pathname.startsWith("/produtos")) return "Olá! Quero ajuda para escolher produtos para o meu pet.";
  if (pathname.startsWith("/servicos")) return "Olá! Gostaria de saber mais sobre os serviços de banho e tosa.";
  if (pathname.startsWith("/agendar") || pathname.startsWith("/conta/agendamentos")) return "Olá! Quero falar sobre um agendamento.";
  if (pathname.startsWith("/conta/pedidos") || pathname.startsWith("/pagamento") || pathname.startsWith("/checkout"))
    return "Olá! Preciso de ajuda com o meu pedido.";
  if (pathname.startsWith("/carrinho")) return "Olá! Estou com uma dúvida antes de finalizar minha compra.";
  return "Olá! Vim pelo site do Cheiroso pra Cachorro e tenho uma dúvida.";
}

/** Link de WhatsApp com mensagem específica (pedido, agendamento, produto). */
export function WhatsAppLink({ number, message, children, className = "btn-outline btn-sm" }: { number: string; message: string; children: React.ReactNode; className?: string }) {
  if (!number) return null;
  return (
    <a href={whatsappLink(number, message)} target="_blank" rel="noopener noreferrer" className={className}>
      <WhatsAppIcon className="h-5 w-5" /> {children}
    </a>
  );
}
