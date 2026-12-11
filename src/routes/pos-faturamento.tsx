import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileWarning,
  FilterX,
  HandCoins,
  Hourglass,
  RotateCcw,
  Undo2,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatBRL, formatBRLCompacto, formatarData, HOJE } from "@/lib/mock-data";
import {
  CONTAS_POS,
  ETAPAS_POS,
  REPASSES,
  ROTULO_SITUACAO_REPASSE,
  bloqueioRepasse,
  diasAte,
  liquidoRepasse,
  situacaoRepasse,
  type ContaPos,
  type Repasse,
  type SituacaoRepasse,
} from "@/lib/pos-faturamento";

export const Route = createFileRoute("/pos-faturamento")({
  head: () => ({
    meta: [
      { title: "Pós-faturamento e repasse — HMV Financeiro" },
      {
        name: "description",
        content:
          "Depois do envio ao convênio: retorno com glosa, recurso, demonstrativo do médico, NF do prestador e contas a pagar.",
      },
    ],
  }),
  component: PosFaturamentoPage,
});

const soma = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const plural = (n: number, s: string, p: string) => `${n} ${n === 1 ? s : p}`;

const sel =
  "h-9 min-w-0 rounded-md border border-input bg-card px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

const TOM_REPASSE: Record<SituacaoRepasse, string> = {
  pago: "bg-ok-bg text-ok",
  "con-pag": "bg-info-bg text-info",
  pronto: "bg-warn-bg text-warn",
  bloqueado: "bg-bad-bg text-bad",
};

function PosFaturamentoPage() {
  const [contas, setContas] = useState<ContaPos[]>(CONTAS_POS);
  const [repasses, setRepasses] = useState<Repasse[]>(REPASSES);
  const [convenio, setConvenio] = useState("todos");
  const [medico, setMedico] = useState("todos");
  const [nfDe, setNfDe] = useState<Repasse | null>(null);

  const convenios = useMemo(() => [...new Set(CONTAS_POS.map((c) => c.convenio))].sort(), []);
  const filtradas = contas.filter(
    (c) =>
      (convenio === "todos" || c.convenio === convenio) &&
      (medico === "todos" || c.medico === medico),
  );
  const repassesFiltrados = repasses.filter((r) => medico === "todos" || r.medico === medico);
  const qtdFiltros = [convenio, medico].filter((v) => v !== "todos").length;

  // ---------- KPIs ----------
  const aguardando = filtradas.filter((c) => c.etapa === "enviada");
  const aTratar = filtradas.filter((c) => c.situacaoGlosa === "a-tratar");
  const emRecurso = filtradas.filter((c) => c.situacaoGlosa === "em-recurso");
  const comGlosa = filtradas.filter((c) => c.valorGlosado > 0);
  const glosadoTotal = soma(comGlosa.map((c) => c.valorGlosado));
  const apresentadoRetornado = soma(
    filtradas.filter((c) => c.etapa !== "enviada").map((c) => c.valorApresentado),
  );
  const recuperado = soma(filtradas.map((c) => c.valorRecuperado));
  const decididas = comGlosa.filter(
    (c) => c.situacaoGlosa === "aceita" || c.situacaoGlosa === "revertida",
  );
  const taxaRecuperacao =
    soma(decididas.map((c) => c.valorGlosado)) > 0
      ? (recuperado / soma(decididas.map((c) => c.valorGlosado))) * 100
      : 0;
  const aPagar = repassesFiltrados.filter((r) => !r.pago);
  const bloqueados = aPagar.filter((r) => situacaoRepasse(r) === "bloqueado");
  const prazoMaisCurto = [...aTratar]
    .filter((c) => c.prazoRecurso)
    .sort((a, b) => diasAte(a.prazoRecurso!) - diasAte(b.prazoRecurso!))[0];

  const etapas = ETAPAS_POS.map((e) => {
    const cs = filtradas.filter((c) => c.etapa === e.id);
    return { ...e, qtd: cs.length, valor: soma(cs.map((c) => c.valorApresentado)) };
  });

  const glosasAbertas = [...aTratar, ...emRecurso].sort(
    (a, b) => diasAte(a.prazoRecurso ?? "31/12/2999") - diasAte(b.prazoRecurso ?? "31/12/2999"),
  );

  // ---------- Ações ----------
  const decidirGlosa = (id: string, decisao: "recorrer" | "aceitar") => {
    setContas((cs) =>
      cs.map((c) =>
        c.id !== id
          ? c
          : decisao === "recorrer"
            ? { ...c, situacaoGlosa: "em-recurso", etapa: "recurso" }
            : { ...c, situacaoGlosa: "aceita", etapa: "repasse" },
      ),
    );
    toast.success(
      decisao === "recorrer"
        ? `Recurso aberto para a conta ${id}.`
        : `Glosa da conta ${id} aceita: o valor será descontado do repasse do médico.`,
    );
  };

  const gerarDebito = (r: Repasse) => {
    const motivo = bloqueioRepasse(r);
    if (motivo) {
      toast.error(`${r.medico}: ${motivo}. O débito não será gerado.`);
      return;
    }
    const numero = 918400 + repasses.findIndex((x) => x.medico === r.medico);
    setRepasses((rs) => rs.map((x) => (x.medico === r.medico ? { ...x, conPag: numero } : x)));
    toast.success(`Débito gerado no contas a pagar nº ${numero} para ${r.medico}.`);
  };

  const salvarNf = (medicoNf: string, nf: string, data: string) => {
    setRepasses((rs) =>
      rs.map((x) => (x.medico === medicoNf ? { ...x, nf, dataEmissaoNf: data } : x)),
    );
    setNfDe(null);
    toast.success(`Nota fiscal ${nf} registrada para ${medicoNf}.`);
  };

  return (
    <AppShell
      title="Pós-faturamento e repasse"
      sub={
        <>
          Depois do envio ao convênio: retorno com glosa, recurso, demonstrativo do médico e contas
          a pagar. Regras de bloqueio do débito como no FFAG.
        </>
      }
    >
      <div className="space-y-6 p-4 md:p-6">
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border bg-card/60 p-2"
          role="group"
          aria-label="Filtros"
        >
          <label className="min-w-0">
            <span className="sr-only">Convênio</span>
            <select
              className={`${sel} max-w-52`}
              value={convenio}
              onChange={(e) => setConvenio(e.target.value)}
            >
              <option value="todos">Todos os convênios</option>
              {convenios.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="sr-only">Médico</span>
            <select
              className={`${sel} max-w-60`}
              value={medico}
              onChange={(e) => setMedico(e.target.value)}
            >
              <option value="todos">Todos os médicos</option>
              {REPASSES.map((r) => (
                <option key={r.medico} value={r.medico}>
                  {r.medico}
                </option>
              ))}
            </select>
          </label>
          {qtdFiltros > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => {
                setConvenio("todos");
                setMedico("todos");
              }}
            >
              <FilterX className="size-4" aria-hidden="true" />
              Limpar ({qtdFiltros})
            </Button>
          )}
        </div>

        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Situação agora · {filtradas.length} contas enviadas no filtro
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi icon={Hourglass} rotulo="Aguardando retorno do convênio">
            <p className="text-3xl font-medium tabular-nums">
              {formatBRLCompacto(soma(aguardando.map((c) => c.valorApresentado)))}
            </p>
            <p className="text-xs text-muted-foreground">
              {plural(aguardando.length, "conta enviada", "contas enviadas")} sem retorno
            </p>
          </Kpi>
          <Kpi icon={FileWarning} rotulo="Glosas a tratar" tom={aTratar.length ? "bad" : undefined}>
            <p className="valor text-3xl font-medium tabular-nums">
              {formatBRLCompacto(soma(aTratar.map((c) => c.valorGlosado)))}
            </p>
            <p className="text-xs text-muted-foreground">
              {plural(aTratar.length, "glosa", "glosas")}
              {prazoMaisCurto?.prazoRecurso &&
                ` · prazo mais curto: ${textoPrazo(prazoMaisCurto.prazoRecurso)}`}
            </p>
          </Kpi>
          <Kpi icon={RotateCcw} rotulo="Glosa e recuperação">
            <p className="text-3xl font-medium tabular-nums">
              {apresentadoRetornado > 0
                ? `${((glosadoTotal / apresentadoRetornado) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`
                : "—"}
            </p>
            <p className="text-xs text-muted-foreground">
              glosado {formatBRLCompacto(glosadoTotal)} · recuperado {Math.round(taxaRecuperacao)}%
              em recurso
            </p>
          </Kpi>
          <Kpi
            icon={HandCoins}
            rotulo="Repasse médico a pagar"
            tom={bloqueados.length ? "warn" : undefined}
          >
            <p className="valor text-3xl font-medium tabular-nums">
              {formatBRLCompacto(soma(aPagar.map(liquidoRepasse)))}
            </p>
            <p className="text-xs text-muted-foreground">
              {plural(aPagar.length, "médico", "médicos")} ·{" "}
              {bloqueados.length > 0 ? (
                <span className="font-medium text-warn">
                  {plural(bloqueados.length, "bloqueado", "bloqueados")} por falta de NF
                </span>
              ) : (
                "nenhum bloqueio"
              )}
            </p>
          </Kpi>
        </div>

        {/* Esteira pós */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h3 className="text-base font-medium">Depois do envio</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Onde estão as contas que já saíram da esteira de auditoria
          </p>
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
            {etapas.map((e, i) => (
              <li key={e.id} className="relative rounded-lg border p-3">
                <div className="flex items-center gap-2">
                  <span className="size-2 rounded-full" style={{ background: e.dot }} />
                  <span className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    {i + 1}. {e.curto}
                  </span>
                </div>
                <p className="mt-2 text-2xl font-medium tabular-nums">{e.qtd}</p>
                <p className="text-xs text-muted-foreground">{formatBRLCompacto(e.valor)}</p>
                {i < etapas.length - 1 && (
                  <ChevronRight
                    aria-hidden
                    className="absolute -right-2.5 top-1/2 hidden size-4 -translate-y-1/2 text-muted-foreground lg:block"
                  />
                )}
              </li>
            ))}
          </ol>
        </section>

        {/* Glosas a tratar */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h3 className="text-base font-medium">Glosas a tratar</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Em ordem de prazo de recurso. Aceitar desconta o valor do repasse do médico; recorrer
            mantém a conta em aberto até a resposta do convênio.
          </p>
          {glosasAbertas.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-ok-bg px-4 py-6 text-sm text-ok">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              Nenhuma glosa em aberto com esses filtros.
            </div>
          ) : (
            <ol className="mt-3 divide-y">
              {glosasAbertas.map((c) => {
                const d = c.prazoRecurso ? diasAte(c.prazoRecurso) : 99;
                const recurso = c.situacaoGlosa === "em-recurso";
                return (
                  <li
                    key={c.id}
                    className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3"
                  >
                    <span
                      className={`h-10 w-1 rounded-full ${recurso ? "bg-info" : d < 0 ? "bg-bad" : d <= 3 ? "bg-destaque" : "bg-info"}`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {c.paciente}{" "}
                        <span className="font-normal text-muted-foreground">· {c.motivoGlosa}</span>
                      </span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.id} · {c.convenio} · {c.medico} · glosado {formatBRL(c.valorGlosado)} de{" "}
                        {formatBRL(c.valorApresentado)}
                      </span>
                    </span>
                    <span className="flex flex-wrap items-center justify-end gap-2">
                      {recurso ? (
                        <Chip tom="bg-info-bg text-info">Em recurso</Chip>
                      ) : (
                        <>
                          {c.prazoRecurso && (
                            <Chip
                              tom={
                                d < 0
                                  ? "bg-bad-bg text-bad"
                                  : d <= 3
                                    ? "bg-warn-bg text-warn"
                                    : "bg-muted text-muted-foreground"
                              }
                            >
                              <Clock className="mr-1 size-3" aria-hidden="true" />
                              {textoPrazo(c.prazoRecurso)}
                            </Chip>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => decidirGlosa(c.id, "aceitar")}
                          >
                            Aceitar
                          </Button>
                          <Button
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => decidirGlosa(c.id, "recorrer")}
                          >
                            <Undo2 className="size-3.5" aria-hidden="true" /> Recorrer
                          </Button>
                        </>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Repasse médico */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <h3 className="text-base font-medium">Repasse médico · demonstrativo do mês</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            Produção menos glosa aceita e impostos. Sem NF (ou RPA) e data de emissão, o débito no
            contas a pagar não é gerado.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Médico</th>
                  <th className="py-2 pr-3 text-right font-medium">Contas</th>
                  <th className="py-2 pr-3 text-right font-medium">Produção</th>
                  <th className="py-2 pr-3 text-right font-medium">Glosa descontada</th>
                  <th className="py-2 pr-3 text-right font-medium">Impostos</th>
                  <th className="py-2 pr-3 text-right font-medium">Líquido</th>
                  <th className="py-2 pr-3 font-medium">NF / RPA</th>
                  <th className="py-2 pr-3 font-medium">Situação</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {repassesFiltrados.map((r) => {
                  const sit = situacaoRepasse(r);
                  const motivo = bloqueioRepasse(r);
                  return (
                    <tr key={r.medico} className="border-b last:border-0">
                      <td className="py-2.5 pr-3">
                        <div className="font-medium">{r.medico}</div>
                        <div className="text-xs text-muted-foreground">
                          {r.crm} · {r.especialidade} · {r.tipoPrestador}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">{r.contas}</td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatBRL(r.producao)}
                      </td>
                      <td
                        className={`py-2.5 pr-3 text-right tabular-nums ${r.glosaDescontada ? "text-bad" : "text-muted-foreground"}`}
                      >
                        {r.glosaDescontada ? `− ${formatBRL(r.glosaDescontada)}` : "—"}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums text-muted-foreground">
                        {r.percentualImposto.toLocaleString("pt-BR")}%
                      </td>
                      <td className="py-2.5 pr-3 text-right font-medium tabular-nums">
                        {formatBRL(liquidoRepasse(r))}
                      </td>
                      <td className="py-2.5 pr-3 text-xs">
                        {r.nf ? (
                          <>
                            <div>{r.nf}</div>
                            <div className="text-muted-foreground">
                              {r.dataEmissaoNf
                                ? `emitida ${r.dataEmissaoNf}`
                                : "sem data de emissão"}
                            </div>
                          </>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3">
                        <Chip tom={TOM_REPASSE[sit]}>
                          {sit === "bloqueado" && (
                            <AlertTriangle className="mr-1 size-3" aria-hidden="true" />
                          )}
                          {sit === "bloqueado" ? motivo : ROTULO_SITUACAO_REPASSE[sit]}
                          {sit === "con-pag" && r.conPag ? ` nº ${r.conPag}` : ""}
                        </Chip>
                      </td>
                      <td className="py-2.5 text-right">
                        {sit === "bloqueado" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs"
                            onClick={() => setNfDe(r)}
                          >
                            Informar NF
                          </Button>
                        )}
                        {sit === "pronto" && (
                          <Button size="sm" className="h-7 text-xs" onClick={() => gerarDebito(r)}>
                            Gerar débito
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <p className="text-xs text-muted-foreground">
          Dados simulados. Quando virar sistema, as fontes são as do FFAG: DBAHMV.GLOSA_POS e
          GLOSA_PRE, DEMONST_MEDICO, as views V_DEMONS_* e o pacote PKG_HMV_FFAG.
        </p>
      </div>

      <DialogNf
        key={nfDe?.medico ?? "fechado"}
        repasse={nfDe}
        onCancel={() => setNfDe(null)}
        onSave={salvarNf}
      />
    </AppShell>
  );
}

function textoPrazo(dataBR: string) {
  const d = diasAte(dataBR);
  if (d < 0) return `prazo vencido há ${plural(-d, "dia", "dias")}`;
  if (d === 0) return "recorrer hoje";
  return `recorrer até ${dataBR.slice(0, 5)} (${plural(d, "dia", "dias")})`;
}

function DialogNf({
  repasse,
  onCancel,
  onSave,
}: {
  repasse: Repasse | null;
  onCancel: () => void;
  onSave: (medico: string, nf: string, data: string) => void;
}) {
  // O componente é remontado a cada médico (key), então o estado nasce com os dados dele.
  const [nf, setNf] = useState(repasse?.nf ?? "");
  const [data, setData] = useState(repasse?.dataEmissaoNf ?? formatarData(HOJE));
  const pf = repasse?.tipoPrestador === "PF";
  const valido = nf.trim().length > 0 && /^\d{2}\/\d{2}\/\d{4}$/.test(data);
  return (
    <Dialog open={!!repasse} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{pf ? "Informar RPA" : "Informar nota fiscal"}</DialogTitle>
          <DialogDescription>
            {repasse?.medico} · líquido {repasse ? formatBRL(liquidoRepasse(repasse)) : ""}. Sem
            número e data de emissão o débito não é gerado.
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (repasse && valido) onSave(repasse.medico, nf.trim(), data);
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="nf">{pf ? "Número do RPA" : "Número da NF"}</Label>
            <Input id="nf" value={nf} onChange={(e) => setNf(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="emissao">Data de emissão (DD/MM/AAAA)</Label>
            <Input id="emissao" value={data} onChange={(e) => setData(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onCancel}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!valido}>
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Kpi({
  icon: Icon,
  rotulo,
  tom,
  children,
}: {
  icon: typeof Hourglass;
  rotulo: string;
  tom?: "bad" | "warn" | undefined;
  children: ReactNode;
}) {
  const casca =
    tom === "bad"
      ? "border-bad/40 bg-bad-bg/40 [&_.valor]:text-bad"
      : tom === "warn"
        ? "[&_.valor]:text-warn"
        : "";
  return (
    <div className={`h-full space-y-1 rounded-xl border bg-card p-4 ${casca}`}>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Icon
          className={`size-4 ${tom === "bad" ? "text-bad" : tom === "warn" ? "text-warn" : ""}`}
          aria-hidden="true"
        />
        {rotulo}
      </p>
      {children}
    </div>
  );
}

function Chip({ tom, children }: { tom: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${tom}`}
    >
      {children}
    </span>
  );
}
