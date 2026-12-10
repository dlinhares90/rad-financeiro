import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAppStore } from "@/lib/app-store";
import { SUGESTOES, responder, type Resposta } from "@/lib/assistente";
import { formatBRL, nivelPrazo, situacaoPrazo } from "@/lib/mock-data";

type Mensagem = { id: number; autor: "usuario" | "assistente" } & Resposta;

const COR_PRAZO = {
  vencido: "font-medium text-danger",
  proximo: "font-medium text-warning-foreground",
  ok: "text-muted-foreground",
} as const;

/** Tempo de "digitando" antes da resposta, só para a conversa não parecer instantânea. */
const ATRASO_RESPOSTA_MS = 600;

export function AssistenteChat({ onAbrirConta }: { onAbrirConta: (id: string) => void }) {
  const { contas, usuarioAtual, podeVerTodas } = useAppStore();
  const [aberto, setAberto] = useState(false);
  const [texto, setTexto] = useState("");
  const [digitando, setDigitando] = useState(false);
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const proximoId = useRef(1);
  const fimRef = useRef<HTMLDivElement>(null);
  const primeiroNome = usuarioAtual.nome.split(" ")[0];

  // Conversa é por usuário: trocar o usuário simulado recomeça do zero.
  useEffect(() => {
    setMensagens([]);
    setDigitando(false);
  }, [usuarioAtual.id]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ block: "end" });
  }, [mensagens, digitando, aberto]);

  const perguntar = (pergunta: string) => {
    const limpa = pergunta.trim();
    if (!limpa || digitando) return;
    setTexto("");
    setMensagens((m) => [...m, { id: proximoId.current++, autor: "usuario", texto: limpa }]);
    setDigitando(true);
    setTimeout(() => {
      const resposta = responder(limpa, { contas, usuario: usuarioAtual.nome, podeVerTodas });
      setMensagens((m) => [...m, { id: proximoId.current++, autor: "assistente", ...resposta }]);
      setDigitando(false);
    }, ATRASO_RESPOSTA_MS);
  };

  return (
    <>
      {aberto && (
        <div className="card-surface fixed right-4 bottom-24 z-40 flex h-[560px] max-h-[calc(100vh-8rem)] w-[min(400px,calc(100vw-2rem))] flex-col overflow-hidden md:right-6">
          <header className="flex items-center gap-3 bg-navy px-4 py-3 text-navy-foreground">
            <span className="grid size-8 place-items-center rounded-lg bg-navy-active">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Assistente de contas</p>
              <p className="truncate text-[11px] text-navy-foreground/70">
                Respostas sobre as contas de {usuarioAtual.nome}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAberto(false)}
              className="cursor-pointer rounded p-1 text-navy-foreground/70 hover:bg-navy-active hover:text-navy-foreground"
              aria-label="Fechar assistente"
            >
              <X className="size-4" />
            </button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            <Bolha autor="assistente">
              Olá, {primeiroNome}! Pergunte sobre suas contas: valores, prazos, tipos de conta,
              etapas ou uma conta específica pelo número.
            </Bolha>

            {mensagens.length === 0 && (
              <div className="flex flex-wrap gap-1.5">
                {SUGESTOES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => perguntar(s)}
                    className="cursor-pointer rounded-full border border-border bg-card px-2.5 py-1 text-left text-[11px] text-foreground hover:bg-secondary"
                  >
                    {s}
                  </button>
                ))}
              </div>
            )}

            {mensagens.map((m) => (
              <Bolha key={m.id} autor={m.autor}>
                <p className="whitespace-pre-line">{m.texto}</p>
                {m.contas && m.contas.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {m.contas.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => onAbrirConta(c.id)}
                          className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md border border-border bg-card px-2 py-1.5 text-left text-[11px] hover:bg-secondary"
                        >
                          <span className="min-w-0 truncate">
                            <span className="font-semibold">{c.id}</span>
                            {c.tipo === "Honorários médicos" && (
                              <span className="text-honorario-foreground"> · Honorários</span>
                            )}{" "}
                            · {formatBRL(c.valor)}
                          </span>
                          <span className={`shrink-0 ${COR_PRAZO[nivelPrazo(c)]}`}>
                            {situacaoPrazo(c)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Bolha>
            ))}

            {digitando && (
              <Bolha autor="assistente">
                <span className="inline-flex gap-1" aria-label="Assistente digitando">
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:120ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:240ms]" />
                </span>
              </Bolha>
            )}
            <div ref={fimRef} />
          </div>

          <form
            className="flex gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              perguntar(texto);
            }}
          >
            <Input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Pergunte sobre suas contas..."
              className="h-9 text-sm"
              aria-label="Pergunta para o assistente"
            />
            <Button
              type="submit"
              size="icon"
              className="size-9 shrink-0"
              disabled={!texto.trim() || digitando}
              aria-label="Enviar pergunta"
            >
              <Send className="size-4" />
            </Button>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setAberto((a) => !a)}
        className="fixed right-4 bottom-6 z-40 flex cursor-pointer items-center gap-2 rounded-full bg-navy px-4 py-3 text-sm font-medium text-navy-foreground shadow-lg transition-transform hover:scale-105 md:right-6"
        aria-expanded={aberto}
      >
        {aberto ? <X className="size-4" /> : <MessageCircle className="size-4" />}
        Assistente
      </button>
    </>
  );
}

function Bolha({ autor, children }: { autor: Mensagem["autor"]; children: React.ReactNode }) {
  const doUsuario = autor === "usuario";
  return (
    <div className={`flex ${doUsuario ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
          doUsuario
            ? "rounded-br-sm bg-navy text-navy-foreground"
            : "rounded-bl-sm bg-secondary text-foreground"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
