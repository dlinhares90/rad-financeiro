import { CheckCircle2, Loader2, Sparkles, TrendingUp } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { formatBRL, type Conta } from "@/lib/mock-data";

export type IaFase = "analisando" | "vinculando" | "pronto";

export type IaEstado = {
  fase: IaFase;
  media: number;
  novas: Conta[];
};

const PASSOS: { fase: IaFase; label: string }[] = [
  { fase: "analisando", label: "Analisando seu histórico de produtividade" },
  { fase: "vinculando", label: "Buscando contas disponíveis e vinculando" },
  { fase: "pronto", label: "Vínculo concluído" },
];

const indice = (f: IaFase) => PASSOS.findIndex((p) => p.fase === f);

export function IaSugestaoDialog({
  estado,
  usuario,
  onClose,
}: {
  estado: IaEstado | null;
  usuario: string;
  onClose: () => void;
}) {
  if (!estado) return null;

  const atual = indice(estado.fase);
  const concluido = estado.fase === "pronto";

  return (
    <Dialog open onOpenChange={(aberto) => !aberto && concluido && onClose()}>
      <DialogContent
        className={`max-w-lg ${concluido ? "" : "[&>button]:hidden"}`}
        onEscapeKeyDown={(e) => !concluido && e.preventDefault()}
        onInteractOutside={(e) => !concluido && e.preventDefault()}
      >
        <DialogHeader>
          <div className="mb-1 flex items-center gap-3">
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-xl bg-navy text-navy-foreground ${
                concluido ? "" : "animate-pulse"
              }`}
            >
              <Sparkles className="size-5" />
            </span>
            <div className="min-w-0">
              <DialogTitle className="text-base">Assistente de IA</DialogTitle>
              <DialogDescription className="text-xs">
                Distribuição automática de contas
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="rounded-lg border border-border bg-secondary/60 p-4">
          <div className="flex items-start gap-3">
            <TrendingUp className="mt-0.5 size-4 shrink-0 text-stage-3" />
            <div className="text-sm">
              <p className="font-medium text-foreground">Padrão identificado</p>
              <p className="mt-1 text-muted-foreground">
                {usuario} avança em média{" "}
                <strong className="font-semibold text-foreground">
                  {estado.media} {estado.media === 1 ? "conta" : "contas"} por dia
                </strong>
                . Sua fila de Entrada da Conta ficou vazia, então serão vinculadas mais{" "}
                {estado.media} {estado.media === 1 ? "conta nova" : "contas novas"}.
              </p>
            </div>
          </div>
        </div>

        <ol className="space-y-3">
          {PASSOS.map((passo, i) => {
            const feito = i < atual || concluido;
            const rodando = i === atual && !concluido;
            return (
              <li key={passo.fase} className="flex items-center gap-3 text-sm">
                <span className="grid size-6 shrink-0 place-items-center">
                  {feito ? (
                    <CheckCircle2 className="size-5 text-success" />
                  ) : rodando ? (
                    <Loader2 className="size-5 animate-spin text-stage-3" />
                  ) : (
                    <span className="size-2 rounded-full bg-border" />
                  )}
                </span>
                <span
                  className={
                    feito || rodando ? "text-foreground" : "text-muted-foreground opacity-60"
                  }
                >
                  {passo.label}
                  {rodando && passo.fase === "vinculando" && (
                    <span className="text-muted-foreground"> a {usuario}…</span>
                  )}
                </span>
              </li>
            );
          })}
        </ol>

        {concluido && (
          <div className="rounded-lg border border-border p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Contas vinculadas
            </p>
            <ul className="space-y-2">
              {estado.novas.map((c) => (
                <li key={c.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="min-w-0">
                    <span className="font-semibold text-foreground">{c.id}</span>
                    <span className="ml-2 truncate text-xs text-muted-foreground">{c.hospital}</span>
                  </span>
                  <span className="shrink-0 font-mono text-xs font-medium text-foreground">
                    {formatBRL(c.valor)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogFooter>
          <Button onClick={onClose} disabled={!concluido}>
            {concluido ? "Ver no quadro" : "Aguarde…"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
