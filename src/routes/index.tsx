import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  ChevronRight,
  Clock,
  FilterX,
  Hourglass,
  Percent,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppStore } from "@/lib/app-store";
import {
  CONVENIOS,
  FATURADAS_MES,
  HOJE,
  HOSPITAIS,
  INDICADORES_CONVENIO,
  META_DIAS_ALTA_ENVIO,
  META_MES,
  STAGES,
  categoriasDe,
  dataAlta,
  dataEntrada,
  dataUltimaMov,
  diasDesde,
  diasParaPrazo,
  formatBRL,
  formatBRLCompacto,
  nivelPrazo,
  pendenciaConta,
  rotuloConvenio,
  situacaoPrazo,
  stageName,
  type Conta,
} from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Visão geral — HMV Financeiro" },
      {
        name: "description",
        content:
          "Visão geral do ciclo da conta hospitalar: valor em esteira, prazos de envio, gargalos por etapa, convênios e prioridades do dia.",
      },
      { property: "og:title", content: "Visão geral — HMV Financeiro" },
    ],
  }),
  component: VisaoGeralPage,
});

/** Faixas de dias desde a alta (DNFB): quanto mais tempo, mais escura. */
const FAIXAS = [
  { id: "f1", nome: "Até 5 dias", ate: 5, cor: "var(--aging-1)" },
  { id: "f2", nome: "6 a 10 dias", ate: 10, cor: "var(--aging-2)" },
  { id: "f3", nome: "11 a 20 dias", ate: 20, cor: "var(--aging-3)" },
  { id: "f4", nome: "Mais de 20 dias", ate: Infinity, cor: "var(--aging-4)" },
] as const;

const faixaDe = (dias: number) => FAIXAS.find((f) => dias <= f.ate)!;

const soma = (cs: Conta[]) => cs.reduce((s, c) => s + c.valor, 0);
const media = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);
const fmtDias = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtPct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function VisaoGeralPage() {
  const { contas, abrirConta, usuarioAtual } = useAppStore();
  const navigate = useNavigate();

  const [unidade, setUnidade] = useState("todos");
  const [convenio, setConvenio] = useState("todos");
  const [categoria, setCategoria] = useState("todos");
  const [tipo, setTipo] = useState("todos");
  const [periodo, setPeriodo] = useState("todos");
  const categorias = categoriasDe(convenio);
  const filtrosAtivos =
    unidade !== "todos" ||
    convenio !== "todos" ||
    categoria !== "todos" ||
    tipo !== "todos" ||
    periodo !== "todos";

  const limparFiltros = () => {
    setUnidade("todos");
    setConvenio("todos");
    setCategoria("todos");
    setTipo("todos");
    setPeriodo("todos");
  };

  const filtradas = useMemo(() => {
    const limite =
      periodo === "todos" ? null : new Date(HOJE.getTime() - (Number(periodo) - 1) * 86400000);
    return contas.filter(
      (c) =>
        (unidade === "todos" || c.hospital === unidade) &&
        (convenio === "todos" || c.convenio === convenio) &&
        (categoria === "todos" || c.categoria === categoria) &&
        (tipo === "todos" || c.tipo === tipo) &&
        (!limite || dataEntrada(c) >= limite),
    );
  }, [contas, unidade, convenio, categoria, tipo, periodo]);

  // ---------- KPIs ----------
  const valorEsteira = soma(filtradas);
  const vencidas = filtradas.filter((c) => nivelPrazo(c) === "vencido");
  const proximas = filtradas.filter((c) => nivelPrazo(c) === "proximo");
  const valorRisco = soma(vencidas) + soma(proximas);
  const diasAltaMedio = media(filtradas.map((c) => diasDesde(dataAlta(c))));

  const diasNoMes = new Date(HOJE.getFullYear(), HOJE.getMonth() + 1, 0).getDate();
  const ritmoEsperado = (HOJE.getDate() / diasNoMes) * 100;
  const pctMeta = (FATURADAS_MES / META_MES) * 100;

  // Glosa ponderada pelo valor em esteira de cada convênio.
  const glosaPonderada =
    valorEsteira > 0
      ? filtradas.reduce(
          (s, c) => s + c.valor * (INDICADORES_CONVENIO[c.convenio]?.glosa ?? 0),
          0,
        ) / valorEsteira
      : 0;
  const recuperacaoPonderada =
    valorEsteira > 0
      ? filtradas.reduce(
          (s, c) => s + c.valor * (INDICADORES_CONVENIO[c.convenio]?.recuperado ?? 0),
          0,
        ) / valorEsteira
      : 0;

  // ---------- Esteira por etapa ----------
  const etapas = STAGES.map((s) => {
    const cs = filtradas.filter((c) => c.stage === s.id);
    return {
      ...s,
      qtd: cs.length,
      valor: soma(cs),
      tempoMedio: media(cs.map((c) => diasDesde(dataUltimaMov(c)))),
      vencidas: cs.filter((c) => nivelPrazo(c) === "vencido").length,
    };
  });
  const gargalo = etapas
    .filter((e) => e.qtd > 0)
    .reduce<(typeof etapas)[number] | null>(
      (pior, e) => (!pior || e.tempoMedio > pior.tempoMedio ? e : pior),
      null,
    );

  const aging = STAGES.map((s) => {
    const linha: Record<string, number | string> = { etapa: s.curto };
    for (const f of FAIXAS) linha[f.id] = 0;
    for (const c of filtradas.filter((x) => x.stage === s.id)) {
      const f = faixaDe(diasDesde(dataAlta(c)));
      linha[f.id] = (linha[f.id] as number) + 1;
    }
    return linha;
  });

  // ---------- Agenda de prazos (próximos 7 dias) ----------
  const agenda = Array.from({ length: 7 }, (_, i) => {
    const cs = filtradas.filter((c) => diasParaPrazo(c) === i);
    const d = new Date(HOJE.getTime() + i * 86400000);
    const rotulo =
      i === 0
        ? "Hoje"
        : i === 1
          ? "Amanhã"
          : `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { rotulo, qtd: cs.length, valor: soma(cs) };
  });
  const maxAgenda = Math.max(1, ...agenda.map((a) => a.valor));

  // ---------- Convênios ----------
  const porConvenio = CONVENIOS.map((nome) => {
    const cs = filtradas.filter((c) => c.convenio === nome);
    return {
      nome,
      qtd: cs.length,
      valor: soma(cs),
      vencidas: cs.filter((c) => nivelPrazo(c) === "vencido").length,
      diasAlta: media(cs.map((c) => diasDesde(dataAlta(c)))),
      ind: INDICADORES_CONVENIO[nome],
    };
  })
    .filter((x) => x.qtd > 0)
    .sort((a, b) => b.valor - a.valor);

  // ---------- Pendências ----------
  const pendencias = Object.entries(
    filtradas.reduce<Record<string, { qtd: number; valor: number }>>((acc, c) => {
      const p = pendenciaConta(c) ?? (c.anexos.length === 0 ? "Sem documentação" : undefined);
      if (!p) return acc;
      acc[p] ??= { qtd: 0, valor: 0 };
      acc[p].qtd += 1;
      acc[p].valor += c.valor;
      return acc;
    }, {}),
  )
    .map(([motivo, v]) => ({ motivo, ...v }))
    .sort((a, b) => b.qtd - a.qtd || b.valor - a.valor);

  // ---------- Prioridades ----------
  const prioridades = [...vencidas, ...proximas]
    .sort((a, b) => diasParaPrazo(a) - diasParaPrazo(b) || b.valor - a.valor)
    .slice(0, 8);

  const hojeExtenso = HOJE.toLocaleDateString("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const primeiroNome = usuarioAtual.nome.split(" ")[0];

  return (
    <AppShell title="Visão geral">
      <div className="space-y-5 p-4 md:p-6">
        {/* Saudação + contexto */}
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground first-letter:uppercase">{hojeExtenso}</p>
            <h2 className="text-2xl font-semibold tracking-tight">Olá, {primeiroNome}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {filtradas.length} contas em esteira somando {formatBRL(valorEsteira)}
              {vencidas.length > 0 && (
                <>
                  {" · "}
                  <span className="font-medium text-danger-foreground">
                    {vencidas.length} fora do prazo de envio
                  </span>
                </>
              )}
            </p>
          </div>
          <p className="text-xs text-muted-foreground">Protótipo · dados simulados</p>
        </div>

        {/* Filtros: uma linha, acima de tudo que eles afetam */}
        <div className="card-surface flex flex-wrap items-end gap-3 p-3">
          <Filtro
            label="Unidade"
            value={unidade}
            onChange={setUnidade}
            options={HOSPITAIS}
            rotuloTodos="Todas"
          />
          <Filtro
            label="Convênio"
            value={convenio}
            onChange={(v) => {
              setConvenio(v);
              setCategoria("todos");
            }}
            options={CONVENIOS}
          />
          {categorias.length > 0 && (
            <Filtro
              label="Categoria"
              value={categoria}
              onChange={setCategoria}
              options={categorias}
              rotuloTodos="Todas"
            />
          )}
          <Filtro
            label="Tipo de conta"
            value={tipo}
            onChange={setTipo}
            options={["Conta hospitalar", "Honorários médicos"]}
          />
          <Filtro
            label="Entrada na esteira"
            value={periodo}
            onChange={setPeriodo}
            rotuloTodos="Qualquer data"
            options={["7", "30", "90"]}
            rotular={(o) => `Últimos ${o} dias`}
          />
          {filtrosAtivos && (
            <Button variant="ghost" size="sm" className="h-9 text-xs" onClick={limparFiltros}>
              <FilterX className="size-4" /> Limpar filtros
            </Button>
          )}
        </div>

        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi icon={Wallet} label="Valor em esteira">
            <p className="font-mono text-3xl font-semibold tracking-tight">
              {formatBRLCompacto(valorEsteira)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {filtradas.length} contas ainda não enviadas ao convênio
            </p>
          </Kpi>

          <Kpi
            icon={AlertTriangle}
            label="Receita em risco de prazo"
            tom={vencidas.length > 0 ? "danger" : proximas.length > 0 ? "warning" : undefined}
          >
            <p className="font-mono text-3xl font-semibold tracking-tight">
              {formatBRLCompacto(valorRisco)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium text-danger-foreground">{vencidas.length} vencidas</span>
              {" · "}
              <span className="font-medium text-warning-foreground">
                {proximas.length} vencem em até 3 dias
              </span>
            </p>
          </Kpi>

          <Kpi
            icon={Hourglass}
            label="Dias desde a alta (média)"
            tom={diasAltaMedio > META_DIAS_ALTA_ENVIO ? "warning" : undefined}
          >
            <p className="font-mono text-3xl font-semibold tracking-tight">
              {fmtDias(diasAltaMedio)}
              <span className="ml-1 text-base font-normal text-muted-foreground">dias</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Meta: enviar em até {META_DIAS_ALTA_ENVIO} dias após a alta
            </p>
          </Kpi>

          <Kpi icon={TrendingUp} label="Contas faturadas no mês">
            <p className="font-mono text-3xl font-semibold tracking-tight">
              {FATURADAS_MES.toLocaleString("pt-BR")}
              <span className="text-base font-normal text-muted-foreground">
                /{META_MES.toLocaleString("pt-BR")}
              </span>
            </p>
            <div className="relative mt-2">
              <Progress value={pctMeta} className="h-2" aria-label="Meta do mês" />
              <span
                className="absolute -top-1 h-4 w-0.5 rounded bg-foreground/60"
                style={{ left: `${ritmoEsperado}%` }}
                title={`Ritmo esperado para hoje: ${Math.round(ritmoEsperado)}%`}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {Math.round(pctMeta)}% da meta · esperado hoje {Math.round(ritmoEsperado)}%
            </p>
          </Kpi>

          <Kpi icon={Percent} label="Glosa inicial estimada">
            <p className="font-mono text-3xl font-semibold tracking-tight">
              {fmtPct(glosaPonderada)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              ≈ {formatBRLCompacto((valorEsteira * glosaPonderada) / 100)} · recuperação média{" "}
              {Math.round(recuperacaoPonderada)}%
            </p>
          </Kpi>
        </div>

        {/* Esteira agora */}
        <section className="card-surface p-4 md:p-5">
          <CabecalhoSecao
            titulo="Esteira agora"
            descricao="Contas por etapa, tempo médio parado na etapa atual e vencidas"
            acao={
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => navigate({ to: "/fluxo-de-contas" })}
              >
                Abrir fluxo de contas <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
            {etapas.map((e, i) => {
              const ehGargalo = gargalo?.id === e.id && etapas.filter((x) => x.qtd > 0).length > 1;
              return (
                <li key={e.id} className="relative">
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/fluxo-de-contas" })}
                    className={`h-full w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent ${
                      ehGargalo ? "border-warning ring-1 ring-warning/40" : "border-border"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: e.dot }}
                      />
                      <span className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {i + 1}. {e.curto}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-2xl font-semibold">{e.qtd}</p>
                    <p className="text-xs text-muted-foreground">{formatBRLCompacto(e.valor)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="size-3" /> {fmtDias(e.tempoMedio)} d na etapa
                      </span>
                      {e.vencidas > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-danger-foreground">
                          <AlertTriangle className="size-3" /> {e.vencidas} vencida
                          {e.vencidas > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {ehGargalo && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning-foreground">
                        <Hourglass className="size-3" /> Gargalo: maior tempo parado
                      </span>
                    )}
                  </button>
                  {i < etapas.length - 1 && (
                    <ChevronRight
                      aria-hidden
                      className="absolute -right-2.5 top-1/2 hidden size-4 -translate-y-1/2 text-muted-foreground lg:block"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {/* Aging + agenda de prazos */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="card-surface p-4 md:p-5 lg:col-span-2">
            <CabecalhoSecao
              titulo="Contas por etapa e dias desde a alta"
              descricao="Quanto mais escuro, mais tempo a conta está sem ser enviada ao convênio"
            />
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1" aria-label="Legenda">
              {FAIXAS.map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <span className="size-2.5 rounded-sm" style={{ background: f.cor }} />
                  {f.nome}
                </span>
              ))}
            </div>
            <div className="mt-2 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={aging}
                  layout="vertical"
                  margin={{ left: 8, right: 16, top: 4, bottom: 0 }}
                >
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="etapa"
                    width={118}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <RTooltip cursor={{ fill: "var(--muted)" }} content={<TooltipAging />} />
                  {FAIXAS.map((f, i) => (
                    <Bar
                      key={f.id}
                      dataKey={f.id}
                      name={f.nome}
                      stackId="a"
                      fill={f.cor}
                      stroke="var(--card)"
                      strokeWidth={2}
                      barSize={18}
                      radius={i === FAIXAS.length - 1 ? [0, 4, 4, 0] : 0}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="card-surface p-4 md:p-5">
            <CabecalhoSecao
              titulo="Prazos de envio"
              descricao="Próximos 7 dias"
              icone={CalendarClock}
            />
            {vencidas.length > 0 && (
              <div className="mt-3 flex items-center justify-between rounded-md bg-danger-soft px-3 py-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-danger-foreground">
                  <AlertTriangle className="size-4" /> Já vencidas
                </span>
                <span className="font-mono text-danger-foreground">
                  {vencidas.length} · {formatBRLCompacto(soma(vencidas))}
                </span>
              </div>
            )}
            <ul className="mt-3 space-y-2.5">
              {agenda.map((a, i) => (
                <li
                  key={a.rotulo}
                  className="grid grid-cols-[80px_1fr_auto] items-center gap-3 text-sm"
                >
                  <span className={i <= 3 && a.qtd > 0 ? "font-medium" : "text-muted-foreground"}>
                    {a.rotulo}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(a.valor / maxAgenda) * 100}%`,
                        background: i <= 3 ? "var(--warning)" : "var(--aging-2)",
                      }}
                    />
                  </span>
                  <span className="w-[112px] text-right font-mono text-xs text-muted-foreground">
                    {a.qtd > 0 ? `${a.qtd} · ${formatBRLCompacto(a.valor)}` : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Convênios + pendências */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="card-surface p-4 md:p-5 lg:col-span-2">
            <CabecalhoSecao
              titulo="Convênios"
              descricao="Clique numa linha para filtrar a página pelo convênio"
            />
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Convênio</th>
                    <th className="py-2 pr-3 text-right font-medium">Contas</th>
                    <th className="py-2 pr-3 font-medium">Valor em esteira</th>
                    <th className="py-2 pr-3 text-right font-medium">Vencidas</th>
                    <th className="py-2 pr-3 text-right font-medium">Dias desde alta</th>
                    <th className="py-2 pr-3 text-right font-medium">Glosa inicial</th>
                    <th className="py-2 text-right font-medium">Prazo de envio</th>
                  </tr>
                </thead>
                <tbody>
                  {porConvenio.map((x) => (
                    <tr
                      key={x.nome}
                      className="cursor-pointer border-b last:border-0 hover:bg-accent/60"
                      onClick={() => {
                        setConvenio(x.nome);
                        setCategoria("todos");
                      }}
                    >
                      <td className="py-2 pr-3 font-medium">{x.nome}</td>
                      <td className="py-2 pr-3 text-right font-mono">{x.qtd}</td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                            <span
                              className="block h-full rounded-full bg-[var(--aging-3)]"
                              style={{
                                width: `${(x.valor / (porConvenio[0]?.valor || 1)) * 100}%`,
                              }}
                            />
                          </span>
                          <span className="whitespace-nowrap font-mono text-xs">
                            {formatBRLCompacto(x.valor)}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`py-2 pr-3 text-right font-mono ${x.vencidas > 0 ? "font-semibold text-danger-foreground" : "text-muted-foreground"}`}
                      >
                        {x.vencidas}
                      </td>
                      <td
                        className={`py-2 pr-3 text-right font-mono ${x.diasAlta > META_DIAS_ALTA_ENVIO ? "text-warning-foreground" : ""}`}
                      >
                        {fmtDias(x.diasAlta)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {x.ind ? fmtPct(x.ind.glosa) : "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-muted-foreground">
                        {x.ind ? `${x.ind.prazoEnvio} d` : "—"}
                      </td>
                    </tr>
                  ))}
                  {porConvenio.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-muted-foreground">
                        Nenhuma conta com esses filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card-surface p-4 md:p-5">
            <CabecalhoSecao
              titulo="Pendências que travam a conta"
              descricao="Motivo principal de cada conta pendente"
            />
            <ul className="mt-4 space-y-3">
              {pendencias.map((p) => (
                <li key={p.motivo} title={`${p.qtd} contas · ${formatBRL(p.valor)}`}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span>{p.motivo}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.qtd} · {formatBRLCompacto(p.valor)}
                    </span>
                  </div>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-[var(--aging-2)]"
                      style={{ width: `${(p.qtd / (pendencias[0]?.qtd || 1)) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
              {pendencias.length === 0 && (
                <li className="py-6 text-center text-sm text-muted-foreground">Sem pendências.</li>
              )}
            </ul>
          </section>
        </div>

        {/* Prioridades */}
        <section className="card-surface p-4 md:p-5">
          <CabecalhoSecao
            titulo="Prioridades de hoje"
            descricao="Vencidas primeiro, depois as que vencem em até 3 dias, por valor"
          />
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Conta</th>
                  <th className="py-2 pr-3 font-medium">Convênio</th>
                  <th className="py-2 pr-3 font-medium">Etapa</th>
                  <th className="py-2 pr-3 font-medium">Prazo</th>
                  <th className="py-2 pr-3 font-medium">Pendência</th>
                  <th className="py-2 pr-3 text-right font-medium">Valor</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {prioridades.map((c) => {
                  const nivel = nivelPrazo(c);
                  return (
                    <tr key={c.id} className="border-b last:border-0">
                      <td className="py-2 pr-3">
                        <div className="font-medium">{c.id}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.tipo === "Honorários médicos" ? c.medico : c.paciente} · {c.hospital}
                        </div>
                      </td>
                      <td className="py-2 pr-3">{rotuloConvenio(c)}</td>
                      <td className="py-2 pr-3 text-muted-foreground">{stageName(c.stage)}</td>
                      <td className="py-2 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium ${
                            nivel === "vencido"
                              ? "bg-danger-soft text-danger-foreground"
                              : "bg-warning-soft text-warning-foreground"
                          }`}
                        >
                          <AlertTriangle className="size-3" />
                          {situacaoPrazo(c)}
                        </span>
                      </td>
                      <td className="py-2 pr-3 text-muted-foreground">
                        {pendenciaConta(c) ?? "—"}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">{formatBRL(c.valor)}</td>
                      <td className="py-2 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 text-xs"
                          onClick={() => abrirConta(c.id)}
                        >
                          Abrir
                        </Button>
                      </td>
                    </tr>
                  );
                })}
                {prioridades.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-muted-foreground">
                      Nenhuma conta vencida ou perto de vencer com esses filtros.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}

function Kpi({
  icon: Icon,
  label,
  tom,
  children,
}: {
  icon: typeof Wallet;
  label: string;
  tom?: "danger" | "warning" | undefined;
  children: ReactNode;
}) {
  const borda =
    tom === "danger"
      ? "border-l-4 border-l-danger"
      : tom === "warning"
        ? "border-l-4 border-l-warning"
        : "";
  const corLabel =
    tom === "danger"
      ? "text-danger-foreground"
      : tom === "warning"
        ? "text-warning-foreground"
        : "text-muted-foreground";
  return (
    <div className={`card-surface p-4 ${borda}`}>
      <div className={`flex items-center gap-2 text-xs font-medium ${corLabel}`}>
        <Icon className="size-4" /> {label}
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function CabecalhoSecao({
  titulo,
  descricao,
  acao,
  icone: Icone,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  icone?: typeof Wallet;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          {Icone && <Icone className="size-4 text-muted-foreground" />}
          {titulo}
        </h3>
        {descricao && <p className="mt-0.5 text-xs text-muted-foreground">{descricao}</p>}
      </div>
      {acao}
    </div>
  );
}

function TooltipAging({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number; name?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">
        {label} · {total} conta{total === 1 ? "" : "s"}
      </p>
      {FAIXAS.map((f) => {
        const v = payload.find((p) => p.dataKey === f.id)?.value ?? 0;
        return (
          <p key={f.id} className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2 rounded-sm" style={{ background: f.cor }} />
            <span className="flex-1">{f.nome}</span>
            <span className="font-mono text-foreground">{v}</span>
          </p>
        );
      })}
    </div>
  );
}

function Filtro({
  label,
  value,
  onChange,
  options,
  rotuloTodos = "Todos",
  rotular = (o: string) => o,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  rotuloTodos?: string;
  rotular?: (o: string) => string;
}) {
  return (
    <div className="min-w-[150px] flex-1 sm:flex-none">
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full text-xs sm:w-[180px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{rotuloTodos}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {rotular(o)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
