import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowDownUp,
  CalendarX,
  ClipboardX,
  TrendingUp,
  Wallet,
  Layers,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAppStore } from "@/lib/app-store";
import {
  CONVENIOS,
  categoriasDe,
  FATURADAS_MES,
  HOJE,
  HOSPITAIS,
  META_MES,
  PRODUTIVIDADE,
  STAGES,
  dataEntrada,
  formatBRL,
  gerarFaturamentoDiario,
  diasParaPrazo,
  prazoProximo,
  prazoVencido,
  rotuloConvenio,
  situacaoPrazo,
} from "@/lib/mock-data";

export const Route = createFileRoute("/produtividade")({
  head: () => ({
    meta: [
      { title: "Produtividade e metas — HMV Financeiro" },
      {
        name: "description",
        content:
          "Indicadores do setor de faturamento: contas em fila, valor total, meta do mês e alertas de prazo das contas.",
      },
      { property: "og:title", content: "Produtividade e metas — HMV Financeiro" },
      {
        property: "og:description",
        content: "Painel de indicadores do faturamento hospitalar com KPIs, gráficos e alertas.",
      },
    ],
  }),
  component: ProdutividadePage,
});

function ProdutividadePage() {
  const { contas } = useAppStore();
  const [hospital, setHospital] = useState("todos");
  const [convenio, setConvenio] = useState("todos");
  const [categoria, setCategoria] = useState("todos");
  const categorias = categoriasDe(convenio);
  const [periodo, setPeriodo] = useState("30");
  const [usuario, setUsuario] = useState("todos");

  // Responsáveis vêm das próprias contas: é quem de fato tem fila na esteira.
  const responsaveis = useMemo(
    () => [...new Set(contas.map((c) => c.assistente))].sort((a, b) => a.localeCompare(b, "pt-BR")),
    [contas],
  );

  const dias = Number(periodo);
  // O período inclui o dia de hoje, por isso dias - 1.
  const limite = useMemo(() => new Date(HOJE.getTime() - (dias - 1) * 86400000), [dias]);

  // Com um usuário selecionado, faturamento e meta viram a fatia dele: o realizado
  // segue a participação dele no valor produzido e a meta é dividida igualmente
  // entre os assistentes da tabela de produtividade.
  const produtividadeUsuario = PRODUTIVIDADE.find((p) => p.assistente === usuario);
  const valorProduzido = PRODUTIVIDADE.reduce((s, p) => s + p.valor, 0);
  const fatiaValor = usuario === "todos" ? 1 : (produtividadeUsuario?.valor ?? 0) / valorProduzido;
  const fatiaMeta = usuario === "todos" ? 1 : 1 / PRODUTIVIDADE.length;
  const faturadasMes = usuario === "todos" ? FATURADAS_MES : (produtividadeUsuario?.contas ?? 0);

  const serie = useMemo(
    () =>
      gerarFaturamentoDiario(dias).map((d) => ({
        ...d,
        valor: Math.round(d.valor * fatiaValor),
        meta: Math.round(d.meta * fatiaMeta),
      })),
    [dias, fatiaValor, fatiaMeta],
  );
  const metaPeriodo = Math.max(1, Math.round(((META_MES * fatiaMeta) / 30) * dias));
  const faturadasPeriodo = Math.round((faturadasMes / 30) * dias);

  // Recorte sem o filtro de usuário: base do painel de prazo vencido por usuário,
  // que compara todos os responsáveis lado a lado.
  const doRecorte = useMemo(
    () =>
      contas.filter(
        (c) =>
          (hospital === "todos" || c.hospital === hospital) &&
          (convenio === "todos" || c.convenio === convenio) &&
          (categoria === "todos" || c.categoria === categoria) &&
          dataEntrada(c) >= limite,
      ),
    [contas, hospital, convenio, categoria, limite],
  );
  const filtradas = useMemo(
    () => doRecorte.filter((c) => usuario === "todos" || c.assistente === usuario),
    [doRecorte, usuario],
  );

  const vencidasPorUsuario = useMemo(
    () =>
      responsaveis
        .map((nome) => {
          const doUsuario = doRecorte.filter((c) => c.assistente === nome && prazoVencido(c));
          return {
            nome,
            vencidas: doUsuario.length,
            valor: doUsuario.reduce((s, c) => s + c.valor, 0),
            maiorAtraso: doUsuario.reduce((m, c) => Math.max(m, -diasParaPrazo(c)), 0),
          };
        })
        .sort((a, b) => b.vencidas - a.vencidas || a.nome.localeCompare(b.nome, "pt-BR")),
    [doRecorte, responsaveis],
  );

  const total = filtradas.length;
  const valorTotal = filtradas.reduce((s, c) => s + c.valor, 0);
  const proximas = filtradas.filter(prazoProximo);
  const vencidas = filtradas.filter(prazoVencido);
  const porEtapa = STAGES.map((s) => ({
    etapa: s.curto,
    nome: s.nome,
    contas: filtradas.filter((c) => c.stage === s.id).length,
  }));
  const problemasAbertos = filtradas.flatMap((c) =>
    c.problemas.filter((p) => !p.resolvido).map((p) => ({ conta: c, p })),
  );
  const devolvidas = filtradas.filter((c) => c.historico.some((h) => h.justificativa));

  return (
    <AppShell
      title="Produtividade e metas"
      sub="Faturamento diário contra a meta e o desempenho de cada assistente."
    >
      <div className="space-y-5 p-4 md:p-6">
        <div
          className={`card-surface grid gap-3 p-4 sm:grid-cols-2 ${
            categorias.length > 0 ? "lg:grid-cols-5" : "lg:grid-cols-4"
          }`}
        >
          <Filtro label="Hospital" value={hospital} onChange={setHospital} options={HOSPITAIS} />
          <Filtro
            label="Convênio"
            value={convenio}
            onChange={(v) => {
              setConvenio(v);
              // Categoria de outro convênio não faz sentido: volta para "Todas".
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
          <Filtro label="Usuário" value={usuario} onChange={setUsuario} options={responsaveis} />
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">Período</p>
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="h-9 w-full text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Últimos 7 dias</SelectItem>
                <SelectItem value="30">Últimos 30 dias</SelectItem>
                <SelectItem value="90">Últimos 90 dias</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <Kpi
            icon={Layers}
            label="Total de contas em fila"
            value={String(total)}
            hint={usuario === "todos" ? "Contas na esteira" : `Sob responsabilidade de ${usuario}`}
          />
          <Kpi
            icon={Wallet}
            label="Valor total em fila"
            value={formatBRL(valorTotal)}
            hint="Somatório das contas filtradas"
          />
          <div className="card-surface p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <TrendingUp className="size-4" /> Faturadas no período vs meta
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold">
              {faturadasPeriodo}
              <span className="text-base text-muted-foreground">/{metaPeriodo}</span>
            </p>
            <Progress value={(faturadasPeriodo / metaPeriodo) * 100} className="mt-3 h-2" />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {Math.round((faturadasPeriodo / metaPeriodo) * 100)}% da meta em {dias} dias
            </p>
          </div>
          <div className="card-surface border-l-4 border-l-warning p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-warning-foreground">
              <AlertTriangle className="size-4" /> Prazo próximo
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-warning-foreground">
              {proximas.length}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatBRL(proximas.reduce((s, c) => s + c.valor, 0))} vencendo em até 3 dias
            </p>
          </div>
          <div className="card-surface border-l-4 border-l-danger p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-danger-foreground">
              <CalendarX className="size-4" /> Prazo vencido
            </div>
            <p className="mt-2 font-mono text-2xl font-semibold text-danger">{vencidas.length}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {formatBRL(vencidas.reduce((s, c) => s + c.valor, 0))} fora do prazo
            </p>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="card-surface p-4">
            <h2 className="text-sm font-semibold">Contas por etapa</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={porEtapa}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="etapa" tick={{ fontSize: 11 }} stroke="var(--muted-foreground)" />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                  />
                  <RTooltip labelFormatter={(_, payload) => payload?.[0]?.payload?.nome ?? ""} />
                  <Bar dataKey="contas" fill="var(--stage-1)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card-surface p-4">
            <h2 className="text-sm font-semibold">Valor faturado por dia vs meta</h2>
            <div className="mt-4 h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={serie}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis
                    dataKey="dia"
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    interval={Math.max(0, Math.ceil(serie.length / 12) - 1)}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    tickFormatter={(v: number) =>
                      `${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`
                    }
                  />
                  <RTooltip formatter={(v) => formatBRL(Number(v))} />
                  <Line
                    type="monotone"
                    dataKey="valor"
                    stroke="var(--stage-2)"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="meta"
                    stroke="var(--stage-4)"
                    strokeDasharray="5 4"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="grid gap-4 xl:grid-cols-2">
          <div className="card-surface p-4">
            <h2 className="text-sm font-semibold">Produtividade por assistente</h2>
            <div className="mt-3 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Assistente</TableHead>
                    <TableHead className="text-right">Contas</TableHead>
                    <TableHead className="text-right">Valor total</TableHead>
                    <TableHead className="text-right">Tempo médio</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {PRODUTIVIDADE.filter((p) => usuario === "todos" || p.assistente === usuario).map(
                    (p) => (
                      <TableRow key={p.assistente}>
                        <TableCell className="font-medium">{p.assistente}</TableCell>
                        <TableCell className="text-right">{p.contas}</TableCell>
                        <TableCell className="text-right font-mono text-xs">
                          {formatBRL(p.valor)}
                        </TableCell>
                        <TableCell className="text-right">{p.tempoMedio}</TableCell>
                      </TableRow>
                    ),
                  )}
                  {usuario !== "todos" && !produtividadeUsuario && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-xs text-muted-foreground">
                        Sem produtividade registrada para {usuario} no mês.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="card-surface p-4">
            <h2 className="text-sm font-semibold">Contas com prazo vencido por usuário</h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Clique em um usuário para filtrar o painel.
            </p>
            <div className="mt-3 overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Usuário</TableHead>
                    <TableHead className="text-right">Vencidas</TableHead>
                    <TableHead className="text-right">Valor</TableHead>
                    <TableHead className="text-right">Maior atraso</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {vencidasPorUsuario.map((v) => (
                    <TableRow
                      key={v.nome}
                      onClick={() => setUsuario(v.nome === usuario ? "todos" : v.nome)}
                      data-state={v.nome === usuario ? "selected" : undefined}
                      className="cursor-pointer"
                    >
                      <TableCell className="font-medium">{v.nome}</TableCell>
                      <TableCell
                        className={`text-right font-mono ${v.vencidas > 0 ? "font-semibold text-danger" : "text-muted-foreground"}`}
                      >
                        {v.vencidas}
                      </TableCell>
                      <TableCell className="text-right font-mono text-xs">
                        {formatBRL(v.valor)}
                      </TableCell>
                      <TableCell className="text-right text-xs">
                        {v.maiorAtraso > 0
                          ? `${v.maiorAtraso} ${v.maiorAtraso === 1 ? "dia" : "dias"}`
                          : "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </div>

          <div className="card-surface p-4 xl:col-span-2">
            <h2 className="text-sm font-semibold">Alertas recentes</h2>
            <ul className="mt-3 space-y-2">
              {devolvidas.map((c) => (
                <Alerta
                  key={`d-${c.id}`}
                  icon={ArrowDownUp}
                  titulo={`${c.paciente} (${c.id}) — conta devolvida`}
                  texto={
                    c.historico.filter((h) => h.justificativa).at(-1)?.justificativa ??
                    "Retorno registrado no fluxo."
                  }
                />
              ))}
              {problemasAbertos.map(({ conta, p }) => (
                <Alerta
                  key={p.id}
                  icon={ClipboardX}
                  titulo={`${conta.paciente} (${conta.id}) — ${p.categoria}`}
                  texto={`${p.descricao} · sem resolução desde ${p.data}`}
                />
              ))}
              {vencidas.map((c) => (
                <Alerta
                  key={`v-${c.id}`}
                  icon={CalendarX}
                  titulo={`${c.paciente} (${c.id}) — prazo ${c.prazo}, ${situacaoPrazo(c)}`}
                  texto={`${c.assistente} · ${rotuloConvenio(c)} · ${formatBRL(c.valor)} · ${c.hospital}`}
                />
              ))}
              {proximas.map((c) => (
                <Alerta
                  key={`p-${c.id}`}
                  icon={AlertTriangle}
                  tom="aviso"
                  titulo={`${c.paciente} (${c.id}) — prazo ${c.prazo}, ${situacaoPrazo(c)}`}
                  texto={`${rotuloConvenio(c)} · ${formatBRL(c.valor)} · ${c.hospital}`}
                />
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function Filtro({
  label,
  value,
  onChange,
  options,
  rotuloTodos = "Todos",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: string[];
  rotuloTodos?: string;
}) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium text-muted-foreground">{label}</p>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="h-9 w-full text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="todos">{rotuloTodos}</SelectItem>
          {options.map((o) => (
            <SelectItem key={o} value={o}>
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Layers;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="card-surface p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
        <Icon className="size-4" /> {label}
      </div>
      <p className="mt-2 font-mono text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{hint}</p>
    </div>
  );
}

function Alerta({
  icon: Icon,
  titulo,
  texto,
  tom = "perigo",
}: {
  icon: typeof Layers;
  titulo: string;
  texto: string;
  /** "aviso" (amarelo) para prazo próximo; o resto é vermelho. */
  tom?: "perigo" | "aviso";
}) {
  return (
    <li className="flex gap-3 rounded-md border border-border p-3">
      <Icon
        className={`mt-0.5 size-4 shrink-0 ${tom === "aviso" ? "text-warning" : "text-danger"}`}
      />
      <div className="min-w-0">
        <p className="text-xs font-semibold text-foreground">{titulo}</p>
        <p className="text-xs text-muted-foreground">{texto}</p>
      </div>
    </li>
  );
}
