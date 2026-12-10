import { useEffect, useState } from "react";
import {
  AlertTriangle,
  FileText,
  ImageUp,
  History,
  Paperclip,
  Stethoscope,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  formatBRL,
  prazoCritico,
  prazoVencido,
  situacaoPrazo,
  stageName,
  type Conta,
} from "@/lib/mock-data";
import { useAppStore } from "@/lib/app-store";

const CATEGORIAS = ["Documentação", "Lançamento", "Regra de convênio", "Glosa", "Outros"];

export function ContaDetalhesDialog({
  conta,
  onOpenChange,
}: {
  conta: Conta | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    anexarDocumento,
    atualizarConsideracoes,
    registrarProblema,
    usuarios,
    podeVincular,
    vincularResponsavel,
  } = useAppStore();
  const [consideracoes, setConsideracoes] = useState("");
  const [categoria, setCategoria] = useState(CATEGORIAS[0]!);
  const [descricao, setDescricao] = useState("");
  const [anexo, setAnexo] = useState("");

  useEffect(() => {
    setConsideracoes(conta?.consideracoes ?? "");
    setDescricao("");
    setAnexo("");
  }, [conta]);

  if (!conta) return null;

  // internacao vem como "DD/MM/AAAA - DD/MM/AAAA": entrada e saída do paciente.
  const [dataInternacao = "—", dataAlta = "—"] = conta.internacao.split(" - ");

  return (
    <Dialog open={!!conta} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {conta.id}
            {conta.tipo === "Honorários médicos" && (
              <span className="inline-flex items-center gap-1 rounded bg-honorario-soft px-2 py-0.5 text-xs font-medium text-honorario-foreground">
                <Stethoscope className="size-3" />
                Honorários médicos
              </span>
            )}
            {prazoCritico(conta) && (
              <span
                className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${
                  prazoVencido(conta)
                    ? "bg-danger-soft text-danger-foreground"
                    : "bg-warning-soft text-warning-foreground"
                }`}
              >
                <AlertTriangle className="size-3" />
                {prazoVencido(conta) ? "Prazo vencido" : "Prazo próximo"}
              </span>
            )}
          </DialogTitle>
          <DialogDescription>
            Etapa atual: {stageName(conta.stage)} · Atendimento {conta.atendimento}
          </DialogDescription>
        </DialogHeader>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Info label="Nome" value={conta.paciente} />
          {conta.medico && <Info label="Médico" value={conta.medico} />}
          {conta.crm && <Info label="CRM" value={conta.crm} />}
          <Info label="Convênio" value={conta.convenio} />
          {conta.categoria && <Info label="Categoria" value={conta.categoria} />}
          <Info label="Matrícula" value={conta.matricula} />
          <Info label="Guia" value={conta.guia} />
          <Info label="Senha" value={conta.senha} />
          <Info label="NF" value={conta.notaFiscal} />
          <Info label="Data de entrada" value={dataInternacao} />
          <Info label="Data de saída" value={dataAlta} />
          <Info label="Hospital" value={conta.hospital} />
          <Info label="Valor" value={formatBRL(conta.valor)} />
          <Info label="Itens" value={String(conta.itens)} />
          <Info label="Prazo" value={`${conta.prazo} · ${situacaoPrazo(conta)}`} />
          <Info label="Responsável" value={conta.assistente} />
        </section>

        <section className="rounded-lg border border-border p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Paperclip className="size-4" /> Anexos ({conta.anexos.length})
            </h3>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                const nome = `documento-${conta.anexos.length + 1}-${conta.id}.pdf`;
                anexarDocumento(conta.id, nome);
                toast.success(`${nome} anexado.`);
              }}
            >
              <Upload className="size-4" /> Anexar documento
            </Button>
          </div>
          {conta.anexos.length === 0 ? (
            <p className="mt-2 text-xs font-medium text-danger-foreground">
              Nenhum documento anexado a esta conta.
            </p>
          ) : (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {conta.anexos.map((a) => (
                <li
                  key={a}
                  className="inline-flex items-center gap-1 rounded bg-secondary px-2 py-1 text-xs text-secondary-foreground"
                >
                  <FileText className="size-3" /> {a}
                </li>
              ))}
            </ul>
          )}
        </section>

        {podeVincular && (
          <section className="rounded-lg border border-border p-4">
            <Label htmlFor="responsavel" className="text-sm font-semibold">
              Vincular responsável
            </Label>
            <p className="mt-1 text-xs text-muted-foreground">
              Define quem conduz o processo desta conta.
            </p>
            <Select
              value={conta.assistente}
              onValueChange={(v) => {
                vincularResponsavel(conta.id, v);
                toast.success(`${conta.id} vinculada a ${v}.`);
              }}
            >
              <SelectTrigger id="responsavel" className="mt-2 w-full sm:w-80">
                <SelectValue placeholder="Selecione o responsável" />
              </SelectTrigger>
              <SelectContent>
                {usuarios
                  .filter((u) => u.ativo)
                  .map((u) => (
                    <SelectItem key={u.id} value={u.nome}>
                      {u.nome} — {u.perfil}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </section>
        )}

        <section>
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold">
            <History className="size-4" /> Histórico de movimentações
          </h3>
          <ol className="space-y-2 border-l border-border pl-4">
            {conta.historico.map((m, i) => (
              <li key={i} className="relative text-xs">
                <span className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-stage-1" />
                <p className="font-medium text-foreground">{m.etapa}</p>
                <p className="text-muted-foreground">
                  {m.usuario} · {m.data}
                </p>
                {m.justificativa && (
                  <p className="mt-1 rounded bg-secondary px-2 py-1 text-muted-foreground">
                    Justificativa: {m.justificativa}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section>
          <Label htmlFor="consideracoes" className="text-sm font-semibold">
            Considerações
          </Label>
          <Textarea
            id="consideracoes"
            className="mt-2"
            rows={3}
            value={consideracoes}
            placeholder="Registre observações sobre esta conta..."
            onChange={(e) => setConsideracoes(e.target.value)}
          />
          <Button
            size="sm"
            className="mt-2"
            onClick={() => {
              atualizarConsideracoes(conta.id, consideracoes);
              toast.success("Considerações salvas.");
            }}
          >
            Salvar considerações
          </Button>
        </section>

        <section className="rounded-lg border border-border p-4">
          <h3 className="text-sm font-semibold">Registro de Problemas</h3>

          {conta.problemas.length > 0 && (
            <ul className="mt-3 space-y-2">
              {conta.problemas.map((p) => (
                <li key={p.id} className="rounded-md bg-danger-soft px-3 py-2 text-xs">
                  <p className="font-semibold text-danger-foreground">{p.categoria}</p>
                  <p className="text-danger-foreground/80">{p.descricao}</p>
                  <p className="mt-0.5 text-[10px] text-danger-foreground/60">
                    {p.data}
                    {p.anexo ? ` · anexo: ${p.anexo}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <Label className="text-xs">Categoria</Label>
              <Select value={categoria} onValueChange={setCategoria}>
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CATEGORIAS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="anexo" className="text-xs">
                Anexar imagem
              </Label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  id="anexo"
                  readOnly
                  value={anexo}
                  placeholder="Nenhum arquivo"
                  className="text-xs"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={() => setAnexo(`evidencia-${conta.id}.jpg`)}
                  aria-label="Selecionar imagem"
                >
                  <ImageUp className="size-4" />
                </Button>
              </div>
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="desc" className="text-xs">
                Descrição
              </Label>
              <Textarea
                id="desc"
                rows={2}
                className="mt-1"
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                placeholder="Descreva o problema identificado..."
              />
            </div>
          </div>

          <Button
            variant="destructive"
            size="sm"
            className="mt-3"
            onClick={() => {
              if (!descricao.trim()) {
                toast.error("Informe a descrição do problema.");
                return;
              }
              registrarProblema(conta.id, {
                categoria,
                descricao: descricao.trim(),
                ...(anexo ? { anexo } : {}),
              });
              setDescricao("");
              setAnexo("");
              toast.success("Problema registrado e notificação enviada.");
            }}
          >
            Registrar problema
          </Button>
        </section>
      </DialogContent>
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-secondary px-3 py-2">
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-0.5 text-sm font-medium text-foreground">{value || "—"}</p>
    </div>
  );
}
